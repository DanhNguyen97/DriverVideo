"""Auto-posting agent: draft -> guardrails -> approval -> schedule / publish.

Real platform clients implement `Publisher` and are put in PUBLISHERS.
"""
from __future__ import annotations

import json
import uuid
from datetime import datetime
from typing import Literal, Protocol

import structlog
from pydantic import BaseModel, ConfigDict, Field

from ..brand import BrandGuard
from ..guardrails.checks import BlockList, GuardrailPipeline, PiiRedactor, PlatformLimits
from ..orchestrator.agent import AgentSpec
from ..orchestrator.queue import JobQueue
from ..orchestrator.workflow import register_agent
from ..tools.registry import ToolContext, ToolError, ToolRegistry

log = structlog.get_logger("harness.social")
Platform = Literal["facebook", "instagram", "tiktok", "youtube", "x", "threads", "linkedin"]

POST_GUARDS = GuardrailPipeline([PiiRedactor(), BlockList([]), PlatformLimits(), BrandGuard.from_settings()])


class Publisher(Protocol):
    async def publish(self, platform: str, content: str, media_path: str | None) -> str: ...


class DryRunPublisher:
    async def publish(self, platform, content, media_path) -> str:
        log.info("dry_run.publish", platform=platform, chars=len(content), media=media_path)
        return f"dryrun-{uuid.uuid4().hex[:8]}"


PUBLISHERS: dict[str, Publisher] = {}  # platform -> client; missing = dry run


class DraftPost(BaseModel):
    model_config = ConfigDict(extra="forbid")
    platform: Platform
    content: str = Field(description="Final post text, native to the platform")
    media_path: str | None = Field(default=None, description="Video/image file to attach")


class PostRef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    post_id: str


class SchedulePost(BaseModel):
    model_config = ConfigDict(extra="forbid")
    post_id: str
    publish_at: datetime = Field(description="ISO-8601 time with timezone, e.g. 2026-12-18T19:00:00+07:00")


async def publish_post_by_id(pool, post_id: str) -> str:
    async with pool.connection() as conn:
        post = await (await conn.execute("SELECT * FROM social_posts WHERE id=%s", (post_id,))).fetchone()
        if post is None:
            raise ToolError(f"post {post_id} not found")
        if post["status"] == "published":
            return post["external_id"]
        publisher = PUBLISHERS.get(post["platform"], DryRunPublisher())
        external_id = await publisher.publish(post["platform"], post["content"], post["media_path"])
        await conn.execute("UPDATE social_posts SET status='published', external_id=%s WHERE id=%s",
                           (external_id, post_id))
    return external_id


async def create_draft(pool, post: DraftPost, run_id: str | None = None,
                       workflow_run_id: str | None = None) -> dict:
    res = POST_GUARDS.run(post.content, {"platform": post.platform})
    if not res.ok:
        raise ToolError("rejected: " + "; ".join(res.violations))
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "INSERT INTO social_posts (platform, content, media_path, run_id, workflow_run_id)"
            " VALUES (%s,%s,%s,%s,%s) RETURNING id",
            (post.platform, res.text, post.media_path, run_id, workflow_run_id))).fetchone()
    return {"post_id": str(row["id"]), "notes": res.violations}


def register_social_tools(registry: ToolRegistry) -> None:
    @registry.tool(risk="write")
    async def draft_post(args: DraftPost, ctx: ToolContext):
        """Save a post draft after platform checks (length, hashtags, PII). Returns post_id.
        Fix the text and call again if it is rejected."""
        return await create_draft(ctx.pool, args, ctx.run_id, ctx.extras.get("workflow_run_id"))

    @registry.tool(risk="external")
    async def schedule_post(args: SchedulePost, ctx: ToolContext):
        """Schedule a drafted post to be published automatically at `publish_at`."""
        async with ctx.pool.connection() as conn:
            await conn.execute("UPDATE social_posts SET status='scheduled', scheduled_at=%s WHERE id=%s",
                               (args.publish_at, args.post_id))
        job = await JobQueue(ctx.pool).enqueue("publish_post", {"post_id": args.post_id},
                                               run_after=args.publish_at)
        return {"scheduled": args.publish_at.isoformat(), "job_id": job}

    @registry.tool(risk="external")
    async def publish_post(args: PostRef, ctx: ToolContext):
        """Publish a drafted post now. Public and hard to undo."""
        return {"external_id": await publish_post_by_id(ctx.pool, args.post_id)}


social_poster = register_agent(AgentSpec(
    name="social_poster",
    prompt="social_poster",
    tools=["search_knowledge", "draft_post", "schedule_post", "publish_post"],
    brand_pack=True,
))
