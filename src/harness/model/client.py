"""Layer 01 — model API.

Thin wrapper over the Anthropic Messages API. The harness owns the tool loop
(layer 10), so this only sends one request and returns one message.
"""
from __future__ import annotations

import copy
from dataclasses import dataclass, field
from typing import Any, Protocol

import anthropic

from ..config import settings

FALLBACK_BETA = "server-side-fallback-2026-07-01"


class ModelProtocol(Protocol):
    async def create(self, **request: Any) -> Any: ...


class ModelClient:
    """Sends a prepared request (see caching.RequestBuilder) to Claude."""

    def __init__(
        self,
        client: anthropic.AsyncAnthropic | None = None,
        model: str | None = None,
        effort: str | None = None,
        enable_fallbacks: bool | None = None,
    ) -> None:
        # Zero-arg client resolves ANTHROPIC_API_KEY or an `ant auth login` profile.
        self._client = client or anthropic.AsyncAnthropic()
        self.model = model or settings.model
        self.effort = effort or settings.effort
        self.enable_fallbacks = settings.enable_fallbacks if enable_fallbacks is None else enable_fallbacks

    async def create(self, **request: Any) -> Any:
        request.setdefault("model", self.model)
        request.setdefault("max_tokens", settings.max_tokens)
        # Opus 5.5: thinking is always on (adaptive); depth is controlled by effort only.
        request.setdefault("output_config", {"effort": self.effort})
        if self.enable_fallbacks:
            # On a policy refusal the API re-runs the request on a fallback model.
            return await self._client.beta.messages.create(
                betas=[FALLBACK_BETA], fallbacks="default", **request
            )
        return await self._client.messages.create(**request)


# ---------------------------------------------------------------- test double
@dataclass
class _Block:
    type: str
    text: str = ""
    id: str = ""
    name: str = ""
    input: dict = field(default_factory=dict)

    def model_dump(self, **_: Any) -> dict:
        if self.type == "text":
            return {"type": "text", "text": self.text}
        return {"type": "tool_use", "id": self.id, "name": self.name, "input": self.input}


@dataclass
class _Usage:
    input_tokens: int = 10
    output_tokens: int = 5
    cache_read_input_tokens: int = 0
    cache_creation_input_tokens: int = 0


@dataclass
class FakeMessage:
    content: list[_Block]
    stop_reason: str
    usage: _Usage = field(default_factory=_Usage)
    model: str = "fake"
    stop_details: Any = None


def text_msg(text: str) -> FakeMessage:
    return FakeMessage([_Block("text", text=text)], "end_turn")


def tool_msg(name: str, input: dict, tool_id: str = "tu_1", text: str = "") -> FakeMessage:
    blocks = [_Block("text", text=text)] if text else []
    blocks.append(_Block("tool_use", id=tool_id, name=name, input=input))
    return FakeMessage(blocks, "tool_use")


class FakeModel:
    """Scripted model for tests: returns queued messages, records requests."""

    def __init__(self, script: list) -> None:
        self.script = list(script)  # FakeMessage, or callable(request) -> FakeMessage
        self.requests: list[dict] = []

    async def create(self, **request: Any) -> FakeMessage:
        self.requests.append(copy.deepcopy(request))  # snapshot: history keeps growing
        item = self.script.pop(0)
        return item(request) if callable(item) else item
