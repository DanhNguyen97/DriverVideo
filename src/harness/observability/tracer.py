"""Layer 03 — log & trace.

Every model call, tool call, guardrail hit and permission decision becomes a row
in trace_events (span tree per run) and a structlog line.
"""
from __future__ import annotations

import json
import time
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from typing import Any

import structlog

log = structlog.get_logger("harness")


@dataclass
class Span:
    run_id: str | None
    kind: str
    name: str
    parent_span_id: str | None = None
    span_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    status: str = "ok"
    data: dict[str, Any] = field(default_factory=dict)
    usage: dict[str, int] = field(default_factory=dict)

    def record_usage(self, usage: Any) -> None:
        if usage is None:
            return
        self.usage = {
            "input_tokens": getattr(usage, "input_tokens", 0) or 0,
            "output_tokens": getattr(usage, "output_tokens", 0) or 0,
            "cache_read_tokens": getattr(usage, "cache_read_input_tokens", 0) or 0,
            "cache_write_tokens": getattr(usage, "cache_creation_input_tokens", 0) or 0,
        }


class Tracer:
    def __init__(self, pool=None) -> None:
        self.pool = pool
        self.events: list[Span] = []  # kept in memory too (handy for tests / CLI)

    @asynccontextmanager
    async def span(self, run_id: str | None, kind: str, name: str,
                   parent: Span | None = None, **data: Any):
        span = Span(run_id, kind, name, parent.span_id if parent else None, data=dict(data))
        start = time.perf_counter()
        try:
            yield span
        except Exception as exc:
            span.status = "error"
            span.data["error"] = repr(exc)
            raise
        finally:
            latency = int((time.perf_counter() - start) * 1000)
            await self._write(span, latency)

    async def event(self, run_id: str | None, kind: str, name: str,
                    status: str = "ok", parent: Span | None = None, **data: Any) -> None:
        span = Span(run_id, kind, name, parent.span_id if parent else None, status=status, data=data)
        await self._write(span, 0)

    async def _write(self, span: Span, latency_ms: int) -> None:
        self.events.append(span)
        log.info("trace", kind=span.kind, name=span.name, status=span.status,
                 run_id=span.run_id, latency_ms=latency_ms, **span.usage)
        if self.pool is None:
            return
        async with self.pool.connection() as conn:
            await conn.execute(
                "INSERT INTO trace_events (run_id, span_id, parent_span_id, kind, name, status, data,"
                " input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, latency_ms)"
                " VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                (span.run_id, span.span_id, span.parent_span_id, span.kind, span.name, span.status,
                 json.dumps(span.data, default=str),
                 span.usage.get("input_tokens"), span.usage.get("output_tokens"),
                 span.usage.get("cache_read_tokens"), span.usage.get("cache_write_tokens"),
                 latency_ms))
