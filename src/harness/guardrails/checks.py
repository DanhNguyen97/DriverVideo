"""Layer 08 — guardrails.

Deterministic checks on input, output and tool input, plus a run budget.
A guard either passes, passes with a rewritten text (e.g. PII redacted) or fails.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Protocol

from ..config import settings


@dataclass
class GuardResult:
    ok: bool
    text: str
    violations: list[str] = field(default_factory=list)


class Guardrail(Protocol):
    name: str

    def check(self, text: str, ctx: dict[str, Any]) -> GuardResult: ...


class MaxLength:
    name = "max_length"

    def __init__(self, limit: int) -> None:
        self.limit = limit

    def check(self, text, ctx):
        if len(text) > self.limit:
            return GuardResult(False, text, [f"{self.name}: {len(text)} > {self.limit}"])
        return GuardResult(True, text)


class PiiRedactor:
    """Redacts emails, VN phone numbers and card-like numbers (passes, but reports)."""
    name = "pii"
    _RX = {
        "email": re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"),
        "card": re.compile(r"\b(?:\d[ -]?){13,19}\b"),
        "phone_vn": re.compile(r"(?<!\d)(?:\+?84|0)(?:3|5|7|8|9)\d(?:[ .-]?\d){7}(?!\d)"),
    }

    def __init__(self, allow: list[str] | None = None) -> None:
        # numbers that are public on purpose (the brand hotline) are never redacted
        allow = allow if allow is not None else [settings.brand_hotline]
        self.allow = {re.sub(r"\D", "", a) for a in allow if a}

    def check(self, text, ctx):
        found = []
        for kind, rx in self._RX.items():
            n = 0

            def repl(m: re.Match, kind=kind) -> str:
                nonlocal n
                if re.sub(r"\D", "", m.group(0)) in self.allow:
                    return m.group(0)
                n += 1
                return f"[{kind} redacted]"
            text = rx.sub(repl, text)
            if n:
                found.append(f"{self.name}: {n} {kind}")
        return GuardResult(True, text, found)


class BlockList:
    name = "blocklist"

    def __init__(self, terms: list[str]) -> None:
        self.rx = re.compile("|".join(re.escape(t) for t in terms), re.I) if terms else None

    def check(self, text, ctx):
        if self.rx and (m := self.rx.search(text)):
            return GuardResult(False, text, [f"{self.name}: '{m.group(0)}'"])
        return GuardResult(True, text)


PLATFORM_LIMITS = {"x": 280, "threads": 500, "tiktok": 2200, "instagram": 2200,
                   "facebook": 63206, "youtube": 5000, "linkedin": 3000}


class PlatformLimits:
    name = "platform_limits"

    def check(self, text, ctx):
        platform = ctx.get("platform")
        limit = PLATFORM_LIMITS.get(platform or "")
        if limit and len(text) > limit:
            return GuardResult(False, text, [f"{self.name}: {platform} allows {limit}, got {len(text)}"])
        hashtags = len(re.findall(r"#\w+", text))
        if platform == "instagram" and hashtags > 30:
            return GuardResult(False, text, [f"{self.name}: instagram allows 30 hashtags, got {hashtags}"])
        return GuardResult(True, text)


class GuardrailPipeline:
    def __init__(self, guards: list[Guardrail]) -> None:
        self.guards = guards

    def run(self, text: str, ctx: dict[str, Any] | None = None) -> GuardResult:
        ctx = ctx or {}
        violations: list[str] = []
        ok = True
        for g in self.guards:
            r = g.check(text, ctx)
            text = r.text
            violations += r.violations
            ok = ok and r.ok
        return GuardResult(ok, text, violations)


class BudgetExceeded(Exception):
    pass


@dataclass
class Budget:
    max_turns: int
    max_total_tokens: int
    turns: int = 0
    tokens: int = 0

    def charge(self, usage: Any) -> None:
        self.turns += 1
        self.tokens += sum(getattr(usage, k, 0) or 0 for k in (
            "input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"))
        if self.turns >= self.max_turns:
            raise BudgetExceeded(f"max_turns {self.max_turns} reached")
        if self.tokens >= self.max_total_tokens:
            raise BudgetExceeded(f"token budget {self.max_total_tokens} reached ({self.tokens})")


def default_input_guards() -> GuardrailPipeline:
    return GuardrailPipeline([MaxLength(100_000), PiiRedactor()])


def default_output_guards() -> GuardrailPipeline:
    return GuardrailPipeline([PiiRedactor()])
