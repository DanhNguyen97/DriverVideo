"""Layer 10 — workflows: a DAG of steps run through the job queue.

A step is either an agent run (spec name + input template) or a Python function.
Templates use str.format over {input[...]} and {steps[<step name>]}.
Completing a step enqueues every step whose dependencies are now all done.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

from .agent import AgentRunner, AgentSpec
from .queue import JobQueue


@dataclass
class StepContext:
    workflow_run_id: str
    input: dict[str, Any]
    outputs: dict[str, Any]
    pool: Any
    queue: JobQueue


@dataclass
class Step:
    name: str
    depends_on: list[str] = field(default_factory=list)
    agent: str | None = None
    input_template: str | None = None
    fn: Callable[[StepContext], Awaitable[Any]] | None = None

    def __post_init__(self) -> None:
        if (self.agent is None) == (self.fn is None):
            raise ValueError(f"step {self.name}: set exactly one of agent / fn")


@dataclass
class Workflow:
    name: str
    steps: list[Step]

    def __post_init__(self) -> None:
        names = {s.name for s in self.steps}
        for s in self.steps:
            if missing := set(s.depends_on) - names:
                raise ValueError(f"{self.name}.{s.name}: unknown deps {missing}")

    def step(self, name: str) -> Step:
        return next(s for s in self.steps if s.name == name)

    def ready(self, states: dict[str, dict]) -> list[Step]:
        done = {n for n, s in states.items() if s.get("status") == "done"}
        return [s for s in self.steps if s.name not in states and set(s.depends_on) <= done]


AGENTS: dict[str, AgentSpec] = {}
WORKFLOWS: dict[str, Workflow] = {}


def register_agent(spec: AgentSpec) -> AgentSpec:
    AGENTS[spec.name] = spec
    return spec


def register_workflow(wf: Workflow) -> Workflow:
    WORKFLOWS[wf.name] = wf
    return wf


def _fmt(v: Any) -> str:
    return v if isinstance(v, str) else json.dumps(v, ensure_ascii=False, default=str)


class Orchestrator:
    def __init__(self, pool, queue: JobQueue, runner: AgentRunner) -> None:
        self.pool, self.queue, self.runner = pool, queue, runner
        self.handlers: dict[str, Callable[[dict], Awaitable[Any]]] = {
            "step": self._handle_step,
            "resume_run": self._handle_resume,
            "agent_run": self._handle_agent_run,
        }

    async def start(self, workflow: str, input: dict) -> str:
        wf = WORKFLOWS[workflow]
        async with self.pool.connection() as conn:
            row = await (await conn.execute(
                "INSERT INTO workflow_runs (workflow, input) VALUES (%s,%s) RETURNING id",
                (wf.name, json.dumps(input, ensure_ascii=False)))).fetchone()
        wf_id = str(row["id"])
        await self._advance(wf_id)
        return wf_id

    async def handle(self, job: dict) -> None:
        await self.handlers[job["kind"]](job["payload"])

    # ---------------------------------------------------------------- handlers
    async def _handle_agent_run(self, p: dict) -> None:
        await self.runner.start(AGENTS[p["agent"]], p["input"], untrusted_input=p.get("untrusted", False))

    async def _handle_step(self, p: dict) -> None:
        wf_id, name = p["workflow_run_id"], p["step"]
        wf_row = await self._wf(wf_id)
        wf = WORKFLOWS[wf_row["workflow"]]
        step = wf.step(name)
        outputs = {k: v.get("output") for k, v in wf_row["steps"].items() if v.get("status") == "done"}
        await self._set_step(wf_id, name, {"status": "running"})
        if step.fn:
            out = await step.fn(StepContext(wf_id, wf_row["input"], outputs, self.pool, self.queue))
            await self._finish_step(wf_id, name, out)
            return
        text = step.input_template.format(
            input=wf_row["input"], steps={k: _fmt(v) for k, v in outputs.items()})
        res = await self.runner.start(AGENTS[step.agent], text, workflow_run_id=wf_id)
        await self._after_run(wf_id, name, res)

    async def _handle_resume(self, p: dict) -> None:
        async with self.pool.connection() as conn:
            run = await (await conn.execute("SELECT agent, workflow_run_id FROM runs WHERE id=%s",
                                            (p["run_id"],))).fetchone()
        res = await self.runner.resume(AGENTS[run["agent"]], p["run_id"])
        if run["workflow_run_id"]:
            wf_row = await self._wf(str(run["workflow_run_id"]))
            step = next((n for n, s in wf_row["steps"].items() if s.get("run_id") == p["run_id"]), None)
            if step:
                await self._after_run(str(run["workflow_run_id"]), step, res)

    async def _after_run(self, wf_id: str, step: str, res) -> None:
        if res.status == "succeeded":
            await self._finish_step(wf_id, step, res.output, run_id=res.run_id)
        elif res.status == "awaiting_approval":
            await self._set_step(wf_id, step, {"status": "awaiting_approval", "run_id": res.run_id})
        else:
            await self._set_step(wf_id, step, {"status": "failed", "run_id": res.run_id, "error": res.error})
            async with self.pool.connection() as conn:
                await conn.execute("UPDATE workflow_runs SET status='failed', finished_at=now() WHERE id=%s",
                                   (wf_id,))

    # ----------------------------------------------------------------- state
    async def _wf(self, wf_id: str) -> dict:
        async with self.pool.connection() as conn:
            return await (await conn.execute("SELECT * FROM workflow_runs WHERE id=%s", (wf_id,))).fetchone()

    async def _set_step(self, wf_id: str, step: str, value: dict) -> None:
        async with self.pool.connection() as conn:
            await conn.execute(
                "UPDATE workflow_runs SET steps = jsonb_set(steps, ARRAY[%s], %s::jsonb) WHERE id=%s",
                (step, json.dumps(value, ensure_ascii=False, default=str), wf_id))

    async def _finish_step(self, wf_id: str, step: str, output: Any, run_id: str | None = None) -> None:
        await self._set_step(wf_id, step, {"status": "done", "output": output, "run_id": run_id})
        await self._advance(wf_id)

    async def _advance(self, wf_id: str) -> None:
        """Enqueue ready steps under a row lock so parallel completions never double-enqueue."""
        async with self.pool.connection() as conn, conn.transaction():
            row = await (await conn.execute(
                "SELECT workflow, steps FROM workflow_runs WHERE id=%s FOR UPDATE", (wf_id,))).fetchone()
            wf = WORKFLOWS[row["workflow"]]
            states = row["steps"]
            if all(states.get(s.name, {}).get("status") == "done" for s in wf.steps):
                await conn.execute("UPDATE workflow_runs SET status='succeeded', finished_at=now()"
                                   " WHERE id=%s", (wf_id,))
                return
            for s in wf.ready(states):
                states[s.name] = {"status": "queued"}
                await conn.execute(
                    "INSERT INTO jobs (kind, payload) VALUES ('step', %s)",
                    (json.dumps({"workflow_run_id": wf_id, "step": s.name}),))
            await conn.execute("UPDATE workflow_runs SET steps=%s WHERE id=%s",
                               (json.dumps(states, ensure_ascii=False, default=str), wf_id))
