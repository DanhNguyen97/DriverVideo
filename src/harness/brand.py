"""Brand pack: a brand's facts, voice and hard rules, shared by the video and posting agents.

A brand pack is a skill folder with reference/brand-facts.md and reference/brand-therapy.md, and
optionally reference/voice.md (voice guide in the social-media-skills format) and reference/video-craft.md
(the short-video recipe) — e.g. .claude/skills/an-khang-tiktok. Its text goes into the system prompt of agents with
`brand_pack=True`; it is stable, so the cached prefix stays the same between runs.
The rules that must hold are also checked in code (BrandGuard), not only asked for.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

from .config import settings
from .guardrails.checks import GuardResult

# facts, brand book, voice guide, video recipe; files missing from a pack are skipped
PACK_FILES = ("reference/brand-facts.md", "reference/brand-therapy.md", "reference/voice.md",
              "reference/video-craft.md")

# Hard guardrail 1 of the An Khang brand: never promise a pass or a shortcut.
DEFAULT_BANNED = ["bao đậu", "cam kết đậu", "100% đậu", "đảm bảo đậu", "chắc chắn đậu", "đi cửa sau", "không cần thi"]

_EMOJI = re.compile("[\U0001F000-\U0001FAFF☀-➿⬀-⯿️]")


def digits(text: str) -> str:
    return re.sub(r"\D", "", text)


def rules_text() -> str:
    lines = [
        f"## Brand rules (checked in code)",
        f"- Brand name on screen and in posts: {settings.brand}.",
    ]
    if settings.brand_hotline:
        lines.append(f"- Every video's last scene and every post must show the hotline {settings.brand_hotline}.")
    if settings.brand_no_emoji:
        lines.append("- No emoji anywhere in the video (no `emoji` element, no emoji in `items`). "
                     "Scene 1 opens with a short `title` (or `big`) instead.")
    lines += [
        "- Never promise a pass or a shortcut (" + ", ".join(f'"{t}"' for t in DEFAULT_BANNED[:4]) + ", …).",
        "- Dated offers (opening day, deposit, gifts, deadlines), fines and legal claims: use them only "
        "when the brief gives them. Otherwise leave them out; never invent them.",
        "- At least one genuinely useful tip before the call to action.",
    ]
    return "\n".join(lines)


@lru_cache(maxsize=4)
def _read_pack(path: str) -> str:
    root = Path(path)
    parts = []
    for rel in PACK_FILES:
        f = root / rel
        if f.exists():
            parts.append(f"### {rel}\n{f.read_text(encoding='utf-8').strip()}")
    if not parts:
        raise FileNotFoundError(f"brand pack {root} has none of {PACK_FILES}")
    return "\n\n".join(parts)


def brand_section() -> str:
    """The text appended to brand-aware system prompts ('' when no pack is configured)."""
    if not settings.brand_pack_dir:
        return ""
    return ("# Brand pack\nThe operator's brand book. Follow it; lines marked as needing "
            "confirmation are not facts yet.\n\n" + _read_pack(settings.brand_pack_dir) + "\n\n" + rules_text())


@dataclass
class BrandGuard:
    """Fails on banned promises, emoji (when forbidden) and a missing hotline."""
    hotline: str = ""
    banned: list[str] = field(default_factory=lambda: list(DEFAULT_BANNED))
    no_emoji: bool = False
    require_hotline: bool = True
    name: str = "brand"

    @classmethod
    def from_settings(cls, **kw) -> "BrandGuard":
        return cls(hotline=settings.brand_hotline, no_emoji=settings.brand_no_emoji, **kw)

    def check(self, text: str, ctx: dict[str, Any]) -> GuardResult:
        problems = []
        low = text.lower()
        problems += [f"{self.name}: banned promise '{t}'" for t in self.banned if t in low]
        if self.no_emoji and ctx.get("video") and (m := _EMOJI.search(text)):
            problems.append(f"{self.name}: no emoji in the video, found '{m.group(0)}'")
        if self.require_hotline and self.hotline and digits(self.hotline) not in digits(text):
            problems.append(f"{self.name}: missing hotline {self.hotline}")
        return GuardResult(not problems, text, problems)
