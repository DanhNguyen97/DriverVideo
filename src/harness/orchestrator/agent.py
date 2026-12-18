"""Layer 10 — the agent loop (manual tool loop, resumable).

Composes every lower layer:
  01 model · 02 prompt · 03 trace · 05 tools · 06 permissions
  07 injection · 08 guardrails · 09 caching
State (messages, taint, usage) is persisted in runs.state after every step, so a
run paused for approval can be resumed by any worker.
"""
from __future__ import annotations

import json
import uuid
from dataclasses import dataclass, field
from typing import Any

from ..caching.request_builder import RequestBuilder, cache_stats, lint_static_prompt
from ..brand import brand_section
from ..config import settings
from ..guardrails.checks import Budget, BudgetExceeded, GuardrailPipeline, default_input_guards, default_output_guards
from ..model.client import ModelProtocol
from ..observability.tracer import Tracer
from ..permissions.policy import ApprovalGate, Decision, PolicyEngine
from ..prompts.registry import SECURITY_PREAMBLE, PromptRegistry
from ..security.injection import scan, wrap_untrusted
from ..tools.registry import ToolContext, ToolError, ToolRegistry


@dataclass
class AgentSpec:
    name: str
    prompt: str                       # prompt name in the registry
    tools: list[str] | None = None    # None = every registered tool
    model: str | None = None
    effort: str | None = None
    prompt_vars: dict[str, str] = field(default_factory=dict)
    max_turns: int | None = None
    output_guards: GuardrailPipeline | None = None
    brand_pack: bool = False          # append the brand pack (brand.py) to the system prompt


@dataclass
class RunResult:
    run_id: str
    status: str                       # succeeded | failed | refused | awaiting_approval
    output: str | None = None
    error: str | None = None
    state: dict[str, Any] = field(default_factory=dict)


def _dump(block: Any) -> dict:
    """SDK content block -> request param, passed back unchanged (thinking included)."""
    if isinstance(block, dict):
        return block
    return block.model_dump(mode="json", exclude_none=True)


class AgentRunner:
    def __init__(self, *, model: ModelProtocol, registry: ToolRegistry, prompts: PromptRegistry,
                 policy: PolicyEngine, approvals: ApprovalGate, tracer: Tracer | None = None,
                 pool=None, builder: RequestBuilder | None = None,
                 input_guards: GuardrailPipeline | None = None) -> None:
        self.model, self.registry, self.prompts = model, registry, prompts
        self.policy, self.approvals = policy, approvals
        self.tracer = tracer or Tracer(pool)
        self.pool = pool
        self.builder = builder or RequestBuilder()
        self.input_guards = input_guards or default_input_guards()

    # ------------------------------------------------------------------ public
    async def start(self, spec: AgentSpec, user_input: str, *, untrusted_input: bool = False,
                    volatile: str | None = None, workflow_run_id: str | None = None,
                    parent_run_id: str | None = None) -> RunResult:
        guarded = self.input_guards.run(user_input)
        if not guarded.ok:
            return RunResult(str(uuid.uuid4()), "failed", error="; ".join(guarded.violations))
        text, tainted = guarded.text, False
        if untrusted_input:
            report = scan(text)
            tainted = True
            text = wrap_untrusted(text, "user_input")
        state = {
            "messages": [self.builder.first_user_turn(text, volatile)],
            "tainted": tainted, "turns": 0, "tokens": 0, "pending_results": {},
            "workflow_run_id": workflow_run_id,
        }
        run_id = await self._create_run(spec.name, user_input, state, workflow_run_id, parent_run_id)
        if guarded.violations:
            await self.tracer.event(run_id, "guardrail", "input", violations=guarded.violations)
        if untrusted_input and report.suspicious:
            await self.tracer.event(run_id, "injection", "user_input", status="flagged",
                                    matches=report.matches)
        return await self._loop(spec, run_id, state)

    async def resume(self, spec: AgentSpec, run_id: str) -> RunResult:
        async with self.pool.connection() as conn:
            row = await (await conn.execute("SELECT state, status FROM runs WHERE id=%s",
                                            (run_id,))).fetchone()
        if row is None or row["status"] != "awaiting_approval":
            raise ValueError(f"run {run_id} is not awaiting approval")
        await self._save(run_id, row["state"], "running")
        return await self._loop(spec, run_id, row["state"])

    # ------------------------------------------------------------------- loop
    async def _loop(self, spec: AgentSpec, run_id: str, state: dict) -> RunResult:
        tools = self.registry.select(spec.tools)
        allowed = {t.name for t in tools}
        prompt = await self.prompts.get(spec.prompt)
        system = prompt.render(**{"brand": settings.brand, **spec.prompt_vars})
        if spec.brand_pack and (pack := brand_section()):
            system += "\n\n" + pack
        system += "\n\n" + SECURITY_PREAMBLE
        if warn := lint_static_prompt(system):
            await self.tracer.event(run_id, "cache", "volatile_system_prompt", status="warn", found=warn)
        budget = Budget(spec.max_turns or settings.max_turns, settings.max_total_tokens,
                        turns=state["turns"], tokens=state["tokens"])
        msgs: list[dict] = state["messages"]

        try:
            while True:
                last = msgs[-1]
                tool_uses = [b for b in last["content"] if isinstance(b, dict) and b.get("type") == "tool_use"] \
                    if last["role"] == "assistant" and isinstance(last["content"], list) else []
                if tool_uses:
                    results = await self._run_tools(spec, run_id, state, tool_uses, allowed)
                    if results is None:
                        await self._save(run_id, state, "awaiting_approval")
                        return RunResult(run_id, "awaiting_approval", state=state)
                    msgs.append({"role": "user", "content": results})
                    state["pending_results"] = {}
                    await self._save(run_id, state, "running")
                    continue

                req = self.builder.build(system=system, tools=tools, messages=msgs)
                if spec.model:
                    req["model"] = spec.model
                if spec.effort:
                    req["output_config"] = {"effort": spec.effort}
                async with self.tracer.span(run_id, "model", spec.model or settings.model) as sp:
                    resp = await self.model.create(**req)
                    sp.record_usage(resp.usage)
                    sp.data.update(stop_reason=resp.stop_reason, cache=cache_stats(resp.usage))
                msgs.append({"role": "assistant", "content": [_dump(b) for b in resp.content]})
                budget.charge(resp.usage)
                state["turns"], state["tokens"] = budget.turns, budget.tokens

                stop = resp.stop_reason
                if stop in ("tool_use", "pause_turn"):
                    await self._save(run_id, state, "running")
                    continue
                if stop == "refusal":
                    details = getattr(resp, "stop_details", None)
                    err = f"refused: {getattr(details, 'category', None)}"
                    await self._save(run_id, state, "refused", error=err)
                    return RunResult(run_id, "refused", error=err, state=state)
                if stop == "max_tokens":
                    raise RuntimeError("hit max_tokens; raise HARNESS_MAX_TOKENS or stream")

                text = "".join(b.get("text", "") for b in msgs[-1]["content"] if b.get("type") == "text")
                guards = spec.output_guards or default_output_guards()
                out = guards.run(text, {"agent": spec.name})
                if out.violations:
                    await self.tracer.event(run_id, "guardrail", "output",
                                            status="ok" if out.ok else "blocked", violations=out.violations)
                if not out.ok:
                    err = "output blocked: " + "; ".join(out.violations)
                    await self._save(run_id, state, "failed", error=err)
                    return RunResult(run_id, "failed", error=err, state=state)
                await self._save(run_id, state, "succeeded", output=out.text)
                return RunResult(run_id, "succeeded", output=out.text, state=state)
        except BudgetExceeded as exc:
            await self._save(run_id, state, "failed", error=str(exc))
            return RunResult(run_id, "failed", error=str(exc), state=state)
        except Exception as exc:
            await self._save(run_id, state, "failed", error=repr(exc))
            raise

    async def _run_tools(self, spec, run_id, state, tool_uses, allowed) -> list[dict] | None:
        """Returns tool_result blocks, or None if any call awaits approval."""
        done: dict[str, dict] = state.setdefault("pending_results", {})
        paused = False
        for tu in tool_uses:
            tid, name, args = tu["id"], tu["name"], tu.get("input") or {}
            if tid in done:
                continue
            if name not in allowed:
                done[tid] = self._result(tid, f"unknown tool {name}", error=True)
                continue
            tool = self.registry.get(name)
            decision, reason = self.policy.decide(spec.name, tool, state["tainted"])
            await self.tracer.event(run_id, "permission", name, status=decision.value, reason=reason)
            if decision is Decision.DENY:
                done[tid] = self._result(tid, f"permission denied ({reason})", error=True)
                continue
            if decision is Decision.ASK:
                status = await self.approvals.request(run_id, tid, name, args, reason)
                if status == "pending":
                    paused = True
                    continue
                if status == "denied":
                    done[tid] = self._result(tid, "a human reviewer denied this action", error=True)
                    continue
            ctx = ToolContext(run_id, spec.name, self.pool,
                              {"workflow_run_id": state.get("workflow_run_id")})
            async with self.tracer.span(run_id, "tool", name, input=args) as sp:
                try:
                    out, is_err = await tool.run(args, ctx), False
                except ToolError as exc:
                    out, is_err, sp.status = str(exc), True, "tool_error"
                except Exception as exc:  # a crashing tool must not kill the run
                    out, is_err, sp.status = f"tool crashed: {exc!r}", True, "error"
            if tool.untrusted_output and not is_err:
                report = scan(out)
                if report.suspicious or tool.risk == "external":
                    state["tainted"] = True
                if report.suspicious:
                    await self.tracer.event(run_id, "injection", name, status="flagged",
                                            matches=report.matches)
                out = wrap_untrusted(out, name)
            done[tid] = self._result(tid, out, error=is_err)
        if paused:
            return None
        return [done[tu["id"]] for tu in tool_uses]  # all results in ONE user message, in order

    @staticmethod
    def _result(tool_use_id: str, content: str, error: bool = False) -> dict:
        block = {"type": "tool_result", "tool_use_id": tool_use_id, "content": content}
        if error:
            block["is_error"] = True
        return block

    # ------------------------------------------------------------ persistence
    async def _create_run(self, agent, user_input, state, workflow_run_id, parent_run_id) -> str:
        if self.pool is None:
            return str(uuid.uuid4())
        async with self.pool.connection() as conn:
            row = await (await conn.execute(
                "INSERT INTO runs (agent, input, state, workflow_run_id, parent_run_id)"
                " VALUES (%s,%s,%s,%s,%s) RETURNING id",
                (agent, json.dumps({"text": user_input}, ensure_ascii=False),
                 json.dumps(state, ensure_ascii=False), workflow_run_id, parent_run_id))).fetchone()
        return str(row["id"])

    async def _save(self, run_id, state, status, output=None, error=None) -> None:
        if self.pool is None:
            return
        final = status in ("succeeded", "failed", "refused")
        async with self.pool.connection() as conn:
            await conn.execute(
                "UPDATE runs SET state=%s, status=%s, output=COALESCE(%s, output), error=%s,"
                " finished_at=CASE WHEN %s THEN now() ELSE NULL END WHERE id=%s",
                (json.dumps(state, ensure_ascii=False, default=str), status,
                 json.dumps({"text": output}, ensure_ascii=False) if output is not None else None,
                 error, final, run_id))
