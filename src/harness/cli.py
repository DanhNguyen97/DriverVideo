"""harness CLI."""
from __future__ import annotations

import asyncio
import json
from functools import wraps
from pathlib import Path

import typer

from . import db

app = typer.Typer(no_args_is_help=True, help="10-layer agent harness")
approvals = typer.Typer(help="Human approvals (layer 06)")
perms = typer.Typer(help="Permission rules (layer 06)")
video = typer.Typer(help="Video projects (manual / human-in-the-loop mode)")
social = typer.Typer(help="Social posts (manual / human-in-the-loop mode)")
app.add_typer(approvals, name="approvals")
app.add_typer(perms, name="perms")
app.add_typer(video, name="video")
app.add_typer(social, name="social")


def aio(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        async def main():
            try:
                return await fn(*a, **kw)
            finally:
                await db.close_pool()
        return asyncio.run(main())
    return wrapper


@app.command()
@aio
async def migrate():
    """Apply SQL migrations."""
    typer.echo(await db.migrate() or "up to date")


@app.command("sync-prompts")
@aio
async def sync_prompts():
    """Version prompts/*.md into Postgres."""
    from .prompts.registry import PromptRegistry
    typer.echo(await PromptRegistry(await db.get_pool()).sync_from_dir() or "no changes")


@app.command()
@aio
async def ingest(path: Path, source: str = typer.Option(None)):
    """Add a text/markdown file to the RAG knowledge base."""
    from .rag.retriever import Retriever
    n = await Retriever(await db.get_pool()).ingest(source or path.name, path.read_text())
    typer.echo(f"{n} chunks")


@app.command()
@aio
async def run(agent: str, text: str, untrusted: bool = False):
    """Run one agent now (in this process)."""
    from .app import build
    from .orchestrator.workflow import AGENTS
    h = await build()
    res = await h.runner.start(AGENTS[agent], text, untrusted_input=untrusted)
    typer.echo(f"[{res.status}] run={res.run_id}")
    typer.echo(res.output or res.error or "")


@app.command()
@aio
async def workflow(name: str, input_json: str):
    """Start a workflow, e.g. video_pipeline '{"brief": "...", "audience": "...", "platforms": ["tiktok"]}'."""
    from .app import build
    h = await build()
    typer.echo(await h.orchestrator.start(name, json.loads(input_json)))


@app.command()
@aio
async def worker(concurrency: int = 4):
    """Process jobs (workflow steps, resumes, scheduled posts)."""
    from .app import build
    from .orchestrator.worker import run_worker
    h = await build()
    await run_worker(h.queue, h.handlers(), concurrency=concurrency)


@approvals.command("list")
@aio
async def approvals_list():
    pool = await db.get_pool()
    async with pool.connection() as conn:
        rows = await (await conn.execute(
            "SELECT id, run_id, tool, input, reason, created_at FROM approvals"
            " WHERE status='pending' ORDER BY created_at")).fetchall()
    for r in rows:
        typer.echo(f"{r['id']}  {r['tool']}  {json.dumps(r['input'], ensure_ascii=False)[:200]}\n    {r['reason']}")


async def _decide(approval_id: str, status: str, by: str) -> None:
    from .approvals import decide
    try:
        run_id = await decide(await db.get_pool(), approval_id, status, by)
    except LookupError as e:
        raise typer.BadParameter(str(e))
    if run_id:
        typer.echo(f"run {run_id} queued for resume")


@approvals.command("approve")
@aio
async def approve(approval_id: str, by: str = "cli"):
    await _decide(approval_id, "approved", by)


@approvals.command("deny")
@aio
async def deny(approval_id: str, by: str = "cli"):
    await _decide(approval_id, "denied", by)


@perms.command("set")
@aio
async def perms_set(tool_glob: str, decision: str, agent: str = "*", priority: int = 0):
    """e.g. `harness perms set 'mcp__fs__read_*' allow` or `... publish_post deny --agent researcher`."""
    pool = await db.get_pool()
    async with pool.connection() as conn:
        await conn.execute("INSERT INTO tool_permissions (agent, tool_glob, decision, priority)"
                           " VALUES (%s,%s,%s,%s)", (agent, tool_glob, decision, priority))


@app.command()
@aio
async def search(query: str, k: int = 5):
    """Search the RAG knowledge base (same as the search_knowledge tool)."""
    from .rag.retriever import Retriever
    hits = await Retriever(await db.get_pool()).search(query, k)
    if not hits:
        typer.echo("knowledge base is empty — add files with `harness ingest`")
    for h in hits:
        typer.echo(f"[{float(h['score']):.3f}] {h['source']}#{h['chunk_index']}: {h['content'][:300]}")


@video.command("save-script")
@aio
async def video_save_script(path: Path, render: bool = typer.Option(True, help="Render storyboard after saving")):
    """Save a script file {"brief": "...", "script": {...VideoScript}} — validated like the agent tool."""
    from .agents.video import VideoScript, render_project, save_script
    data = json.loads(path.read_text())
    script = VideoScript.model_validate(data["script"])
    pool = await db.get_pool()
    saved = await save_script(pool, data["brief"], script)
    typer.echo(f"project {saved['project_id']}  ({saved['duration_s']:.0f}s, {len(script.scenes)} scenes)")
    if render:
        out = await render_project(pool, saved["project_id"])
        typer.echo(f"rendered -> {out['video_path']}")


@video.command("list")
@aio
async def video_list():
    pool = await db.get_pool()
    async with pool.connection() as conn:
        rows = await (await conn.execute(
            "SELECT id, status, script->>'title' AS title, output_path FROM video_projects"
            " ORDER BY created_at DESC LIMIT 20")).fetchall()
    for r in rows:
        typer.echo(f"{r['id']}  {r['status']:<9} {r['title']}  {r['output_path'] or ''}")


@social.command("draft")
@aio
async def social_draft(path: Path):
    """Create drafts from a JSON list of {"platform", "content", "media_path"} (platform guardrails apply)."""
    from .agents.social import DraftPost, create_draft
    from .tools.registry import ToolError
    pool = await db.get_pool()
    for item in json.loads(path.read_text()):
        post = DraftPost.model_validate(item)
        try:
            res = await create_draft(pool, post)
            notes = f"  notes: {res['notes']}" if res["notes"] else ""
            typer.echo(f"{post.platform:<10} draft {res['post_id']}{notes}")
        except ToolError as exc:
            typer.echo(f"{post.platform:<10} REJECTED {exc}")


@social.command("list")
@aio
async def social_list():
    pool = await db.get_pool()
    async with pool.connection() as conn:
        rows = await (await conn.execute(
            "SELECT id, platform, status, left(content, 60) AS preview FROM social_posts"
            " ORDER BY created_at DESC LIMIT 20")).fetchall()
    for r in rows:
        typer.echo(f"{r['id']}  {r['platform']:<10} {r['status']:<9} {r['preview']}")


@social.command("publish")
@aio
async def social_publish(post_id: str):
    """Publish a draft now (you running this IS the human approval). Dry run unless a Publisher is set."""
    from .agents.social import publish_post_by_id
    typer.echo(await publish_post_by_id(await db.get_pool(), post_id))


@app.command()
@aio
async def trace(run_id: str):
    """Show the trace of a run (layer 03)."""
    pool = await db.get_pool()
    async with pool.connection() as conn:
        rows = await (await conn.execute(
            "SELECT kind, name, status, latency_ms, input_tokens, output_tokens, cache_read_tokens, data"
            " FROM trace_events WHERE run_id=%s ORDER BY id", (run_id,))).fetchall()
    for r in rows:
        tok = f" in={r['input_tokens']} out={r['output_tokens']} cache={r['cache_read_tokens']}" \
            if r["input_tokens"] is not None else ""
        typer.echo(f"{r['kind']:<10} {r['name']:<28} {r['status']:<10} {r['latency_ms'] or 0}ms{tok}")


if __name__ == "__main__":
    app()
