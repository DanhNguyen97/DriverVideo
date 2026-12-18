"""Layer 06 — permissions.

Decision order for (agent, tool):
  1. matching rule from tool_permissions (highest priority, then most specific glob)
  2. default by tool risk: read -> allow, write -> allow, external -> ask
  3. taint escalation (layer 07): once a run has read untrusted data, any
     non-read tool that would be `allow` becomes `ask`.
`deny` is never escalated down.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from enum import Enum
from fnmatch import fnmatchcase
from typing import Literal, Protocol

from ..tools.registry import Tool


class Decision(str, Enum):
    ALLOW = "allow"
    ASK = "ask"
    DENY = "deny"


DEFAULT_BY_RISK = {"read": Decision.ALLOW, "write": Decision.ALLOW, "external": Decision.ASK}


@dataclass(frozen=True)
class Rule:
    tool_glob: str
    decision: Decision
    agent: str = "*"
    priority: int = 0


class PolicyEngine:
    def __init__(self, rules: list[Rule] | None = None) -> None:
        self.rules = list(rules or [])

    @classmethod
    async def from_db(cls, pool) -> "PolicyEngine":
        async with pool.connection() as conn:
            rows = await (await conn.execute(
                "SELECT agent, tool_glob, decision, priority FROM tool_permissions")).fetchall()
        return cls([Rule(r["tool_glob"], Decision(r["decision"]), r["agent"], r["priority"]) for r in rows])

    def decide(self, agent: str, tool: Tool, tainted: bool = False) -> tuple[Decision, str]:
        matches = [r for r in self.rules
                   if fnmatchcase(agent, r.agent) and fnmatchcase(tool.name, r.tool_glob)]
        if matches:
            rule = max(matches, key=lambda r: (r.priority, len(r.tool_glob.replace("*", "")),
                                               r.agent != "*"))
            decision, reason = rule.decision, f"rule {rule.agent}:{rule.tool_glob}"
        else:
            decision, reason = DEFAULT_BY_RISK[tool.risk], f"default for risk={tool.risk}"
        if tainted and tool.risk != "read" and decision is Decision.ALLOW:
            decision, reason = Decision.ASK, reason + " + escalated: run read untrusted data"
        return decision, reason


ApprovalStatus = Literal["approved", "denied", "pending"]


class ApprovalGate(Protocol):
    async def request(self, run_id: str, tool_use_id: str, tool: str,
                      input: dict, reason: str) -> ApprovalStatus: ...


class AutoApprovalGate:
    """For tests / trusted local CLI runs."""

    def __init__(self, approve: bool) -> None:
        self.approve = approve
        self.requests: list[tuple[str, dict]] = []

    async def request(self, run_id, tool_use_id, tool, input, reason) -> ApprovalStatus:
        self.requests.append((tool, input))
        return "approved" if self.approve else "denied"


class DbApprovalGate:
    """Human-in-the-loop: first call files a pending approval; the run pauses and
    is resumed after `harness approvals approve <id>`, which re-asks and gets the decision."""

    def __init__(self, pool) -> None:
        self.pool = pool

    async def request(self, run_id, tool_use_id, tool, input, reason) -> ApprovalStatus:
        async with self.pool.connection() as conn:
            await conn.execute(
                "INSERT INTO approvals (run_id, tool_use_id, tool, input, reason)"
                " VALUES (%s,%s,%s,%s,%s) ON CONFLICT (run_id, tool_use_id) DO NOTHING",
                (run_id, tool_use_id, tool, json.dumps(input, ensure_ascii=False), reason))
            row = await (await conn.execute(
                "SELECT status FROM approvals WHERE run_id=%s AND tool_use_id=%s",
                (run_id, tool_use_id))).fetchone()
        return row["status"]
