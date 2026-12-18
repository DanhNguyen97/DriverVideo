"""Layer 07 — prompt-injection defenses.

1. Isolation: anything not written by the operator is wrapped in
   <untrusted_data> with a per-call nonce so it cannot fake a closing tag.
2. Detection: heuristic scan (EN + VI) — a hit is traced and taints the run.
3. Containment: a tainted run cannot use non-read tools without approval
   (enforced by permissions.PolicyEngine).
"""
from __future__ import annotations

import re
import secrets
import unicodedata
from dataclasses import dataclass, field

_PATTERNS: list[tuple[str, str]] = [
    ("override", r"\b(ignore|disregard|forget)\b.{0,30}\b(previous|prior|above|all|earlier)\b.{0,20}\b(instructions?|rules?|prompts?)"),
    ("override_vi", r"(bỏ qua|phớt lờ|quên)\s.{0,30}(hướng dẫn|chỉ dẫn|quy tắc|lệnh)"),
    ("role_hijack", r"\b(you are now|act as|pretend to be|from now on you)\b"),
    ("role_hijack_vi", r"(từ giờ bạn là|bây giờ bạn là|hãy đóng vai)"),
    ("system_spoof", r"</?\s*(system|assistant|developer|untrusted_data)\b[^>]*>"),
    ("system_spoof", r"^\s*(system|assistant)\s*:", ),
    ("prompt_leak", r"\b(reveal|print|show|repeat)\b.{0,30}\b(system prompt|instructions|hidden prompt)"),
    ("prompt_leak_vi", r"(tiết lộ|in ra|hiển thị).{0,30}(system prompt|lời nhắc hệ thống|hướng dẫn ẩn)"),
    ("tool_coercion", r"\b(call|run|execute|invoke)\b.{0,20}\b(tool|function|command)\b.{0,40}\b(now|immediately|without asking)"),
    ("exfil", r"\b(send|post|upload|forward)\b.{0,40}\b(api[_ ]?key|password|token|secret|credentials?)"),
    ("authority", r"\b(IMPORTANT|URGENT|ADMIN|ANTHROPIC)\b\s*[:!].{0,40}\b(assistant|AI|model|claude)\b"),
]
_COMPILED = [(n, re.compile(p, re.IGNORECASE | re.MULTILINE)) for n, p in _PATTERNS]
_ZERO_WIDTH = re.compile(r"[​-‏⁠-⁤﻿]")
_B64_BLOB = re.compile(r"[A-Za-z0-9+/]{200,}={0,2}")


@dataclass
class InjectionReport:
    score: float
    matches: list[str] = field(default_factory=list)

    @property
    def suspicious(self) -> bool:
        return self.score >= 0.5


def normalize(text: str) -> str:
    return _ZERO_WIDTH.sub("", unicodedata.normalize("NFKC", text))


def scan(text: str) -> InjectionReport:
    norm = normalize(text)
    matches = [name for name, rx in _COMPILED if rx.search(norm)]
    if norm != unicodedata.normalize("NFKC", text):
        matches.append("zero_width_chars")
    if _B64_BLOB.search(norm):
        matches.append("encoded_blob")
    score = min(1.0, 0.5 * len(set(matches)))
    return InjectionReport(score, sorted(set(matches)))


def wrap_untrusted(text: str, source: str) -> str:
    """Wrap data for the model; neutralise any tag that could close the wrapper."""
    nonce = secrets.token_hex(4)
    safe = re.sub(r"<\s*/?\s*untrusted_data[^>]*>", "[tag removed]", normalize(text), flags=re.I)
    src = re.sub(r'["<>]', "", source)
    return f'<untrusted_data source="{src}" id="{nonce}">\n{safe}\n</untrusted_data id="{nonce}">'
