"""Wires the 10 layers together for the CLI and workers."""
from __future__ import annotations

from dataclasses import dataclass

from . import agents  # noqa: F401  (registers agents + workflows)
from .agents.social import publish_post_by_id, register_social_tools
from .agents.video import preview_job, register_video_tools, render_job
from .db import get_pool
from .model.client import ModelClient, ModelProtocol
from .observability.tracer import Tracer
from .orchestrator.agent import AgentRunner
from .orchestrator.queue import JobQueue
from .orchestrator.workflow import Orchestrator
from .permissions.policy import DbApprovalGate, PolicyEngine
from .prompts.registry import PromptRegistry
from .rag.retriever import register_rag_tools
from .tools.registry import ToolRegistry


@dataclass
class Harness:
    pool: object
    registry: ToolRegistry
    runner: AgentRunner
    queue: JobQueue
    orchestrator: Orchestrator

    def handlers(self) -> dict:
        async def publish_scheduled(p: dict) -> None:
            await publish_post_by_id(self.pool, p["post_id"])
        async def render_video(p: dict) -> None:
            await render_job(self.pool, p["project_id"])
        async def preview_video(p: dict) -> None:
            await preview_job(self.pool, p["project_id"])
        return {**self.orchestrator.handlers, "publish_post": publish_scheduled, "render_video": render_video,
                "preview_video": preview_video}


def build_registry() -> ToolRegistry:
    reg = ToolRegistry()
    register_rag_tools(reg)
    register_social_tools(reg)
    register_video_tools(reg)
    return reg


async def build(model: ModelProtocol | None = None) -> Harness:
    pool = await get_pool()
    registry = build_registry()
    runner = AgentRunner(
        model=model or ModelClient(),
        registry=registry,
        prompts=PromptRegistry(pool),
        policy=await PolicyEngine.from_db(pool),
        approvals=DbApprovalGate(pool),
        tracer=Tracer(pool),
        pool=pool,
    )
    queue = JobQueue(pool)
    return Harness(pool, registry, runner, queue, Orchestrator(pool, queue, runner))
