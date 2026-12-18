"""Layer 09 — prompt caching.

Cache = prefix match over tools -> system -> messages. So:
  * tools are sorted and their schemas serialised with sorted keys (stable bytes)
  * one explicit breakpoint on the static system prompt (covers tools + system)
  * top-level automatic caching for the growing conversation tail
  * per-request data (date, ids) goes into the first user turn, never system
  * history is append-only: never edit or delete earlier messages
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any

from ..tools.registry import Tool

_VOLATILE = [
    ("iso_datetime", re.compile(r"\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}")),
    ("uuid", re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.I)),
    ("unix_ts", re.compile(r"\b1[6-9]\d{8}\b")),
]


def lint_static_prompt(text: str) -> list[str]:
    """Warn about content that changes per request and would break the cache."""
    return [name for name, rx in _VOLATILE if rx.search(text)]


def _stable(obj: Any) -> Any:
    return json.loads(json.dumps(obj, sort_keys=True, ensure_ascii=False))


@dataclass
class RequestBuilder:
    ttl: str | None = None  # None = 5 min default; "1h" for bursty traffic

    def _cc(self) -> dict:
        return {"type": "ephemeral", **({"ttl": self.ttl} if self.ttl else {})}

    def build(self, *, system: str, tools: list[Tool], messages: list[dict]) -> dict[str, Any]:
        req: dict[str, Any] = {
            "system": [{"type": "text", "text": system, "cache_control": self._cc()}],
            "messages": messages,
            "cache_control": self._cc(),  # automatic breakpoint on the conversation tail
        }
        if tools:
            req["tools"] = [_stable(t.to_api()) for t in sorted(tools, key=lambda t: t.name)]
        return req

    @staticmethod
    def first_user_turn(user_input: str, volatile: str | None = None) -> dict:
        content = []
        if volatile:
            content.append({"type": "text", "text": f"<context>\n{volatile}\n</context>"})
        content.append({"type": "text", "text": user_input})
        return {"role": "user", "content": content}


def cache_stats(usage: Any) -> dict[str, float]:
    read = getattr(usage, "cache_read_input_tokens", 0) or 0
    write = getattr(usage, "cache_creation_input_tokens", 0) or 0
    fresh = getattr(usage, "input_tokens", 0) or 0
    total = read + write + fresh
    return {"read": read, "write": write, "uncached": fresh,
            "hit_ratio": round(read / total, 3) if total else 0.0}
