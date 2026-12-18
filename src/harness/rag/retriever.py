"""Layer 04 — RAG over pgvector."""
from __future__ import annotations

import hashlib
import json
import math
import re
from typing import Protocol

from pydantic import BaseModel, ConfigDict, Field

from ..config import settings
from ..db import vector_literal
from ..tools.registry import ToolContext, ToolRegistry


class Embedder(Protocol):
    dim: int
    name: str  # stored with every chunk: vectors of different embedders are not comparable

    async def embed(self, texts: list[str]) -> list[list[float]]: ...


class HashEmbedder:
    """Deterministic bag-of-words hashing embedder.

    DEV ONLY: no semantics beyond shared words. Swap in a real embedding model
    (e.g. Voyage) for production and keep `dim` equal to the documents column.
    """

    name = "hash"

    def __init__(self, dim: int | None = None) -> None:
        self.dim = dim or settings.embedding_dim

    async def embed(self, texts: list[str]) -> list[list[float]]:
        out = []
        for text in texts:
            vec = [0.0] * self.dim
            for tok in re.findall(r"\w+", text.lower()):
                h = int.from_bytes(hashlib.blake2b(tok.encode(), digest_size=8).digest(), "big")
                vec[h % self.dim] += 1.0 if (h >> 63) == 0 else -1.0
            norm = math.sqrt(sum(v * v for v in vec)) or 1.0
            out.append([v / norm for v in vec])
        return out


class BgeM3Embedder:
    """BAAI/bge-m3 (MIT): multilingual (Vietnamese included), 1024-dim dense vectors, up to 8192 tokens.

    Runs locally with sentence-transformers on CPU; the model (~2.3 GB) is downloaded once from
    Hugging Face into HF_HOME. No query/passage prefix is needed. Loaded lazily, once per process.
    """

    name = "bge-m3"
    _model = None

    def __init__(self, model_id: str | None = None, batch_size: int = 8) -> None:
        self.model_id = model_id or settings.embedder_model
        self.batch_size = batch_size
        self.dim = 1024

    def _load(self):
        if BgeM3Embedder._model is None:
            from sentence_transformers import SentenceTransformer
            BgeM3Embedder._model = SentenceTransformer(self.model_id, device="cpu")
            BgeM3Embedder._model.max_seq_length = 8192
        return BgeM3Embedder._model

    async def embed(self, texts: list[str]) -> list[list[float]]:
        import asyncio

        def run():
            vecs = self._load().encode(texts, batch_size=self.batch_size, normalize_embeddings=True,
                                       convert_to_numpy=True, show_progress_bar=False)
            return [v.tolist() for v in vecs]
        return await asyncio.to_thread(run)  # CPU-bound: keep the event loop free


def default_embedder() -> Embedder:
    if settings.embedder == "bge-m3":
        return BgeM3Embedder()
    if settings.embedder != "hash":
        raise ValueError(f"unknown embedder {settings.embedder!r} (hash | bge-m3)")
    return HashEmbedder()


def chunk_text(text: str, max_chars: int = 1200, overlap: int = 150) -> list[str]:
    """Paragraph-aware chunking with a small overlap between chunks."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []
    cur = ""
    for p in paras:
        while len(p) > max_chars:  # very long paragraph: hard split
            chunks.append(p[:max_chars])
            p = p[max_chars - overlap:]
        if len(cur) + len(p) + 2 > max_chars and cur:
            chunks.append(cur)
            cur = cur[-overlap:] + "\n\n" + p
        else:
            cur = f"{cur}\n\n{p}" if cur else p
    if cur:
        chunks.append(cur)
    return chunks


class Retriever:
    def __init__(self, pool, embedder: Embedder | None = None) -> None:
        self.pool = pool
        self.embedder = embedder or default_embedder()
        if self.embedder.dim != settings.embedding_dim:
            raise ValueError(f"embedder {self.embedder.name} gives {self.embedder.dim} dims, "
                             f"documents.embedding has {settings.embedding_dim}")

    async def ingest(self, source: str, text: str, metadata: dict | None = None) -> int:
        chunks = chunk_text(text)
        vectors = await self.embedder.embed(chunks)
        async with self.pool.connection() as conn, conn.transaction():
            await conn.execute("DELETE FROM documents WHERE source=%s", (source,))
            for i, (chunk, vec) in enumerate(zip(chunks, vectors)):
                await conn.execute(
                    "INSERT INTO documents (source, chunk_index, content, metadata, embedding)"
                    " VALUES (%s,%s,%s,%s,%s::vector)",
                    (source, i, chunk, json.dumps({**(metadata or {}), "embedder": self.embedder.name}),
                     vector_literal(vec)))
        return len(chunks)

    async def search(self, query: str, k: int = 5) -> list[dict]:
        [vec] = await self.embedder.embed([query])
        async with self.pool.connection() as conn:
            rows = await (await conn.execute(
                "SELECT source, chunk_index, content, 1 - (embedding <=> %s::vector) AS score"
                " FROM documents WHERE coalesce(metadata->>'embedder', 'hash') = %s"
                " ORDER BY embedding <=> %s::vector LIMIT %s",
                (vector_literal(vec), self.embedder.name, vector_literal(vec), k))).fetchall()
        return [dict(r) for r in rows]


class SearchKnowledge(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: str = Field(description="What to look up in the knowledge base")
    k: int = Field(default=5, ge=1, le=20)


def register_rag_tools(registry: ToolRegistry, embedder: Embedder | None = None) -> None:
    @registry.tool(risk="read", untrusted_output=True)
    async def search_knowledge(args: SearchKnowledge, ctx: ToolContext):
        """Search the internal knowledge base (brand guide, past scripts, product docs).
        Returns the most relevant passages with their source."""
        hits = await Retriever(ctx.pool, embedder).search(args.query, args.k)
        return [{"source": h["source"], "score": round(float(h["score"]), 3), "content": h["content"]}
                for h in hits]
