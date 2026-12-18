"""Layer 05 — tools.

A Tool carries what the upper layers need to decide about it:
  risk          read | write | external  -> default permission (layer 06)
  untrusted_output                       -> result is wrapped as untrusted (layer 07)
"""
from __future__ import annotations

import inspect
import json
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Literal

from pydantic import BaseModel, ValidationError

Risk = Literal["read", "write", "external"]


class ToolError(Exception):
    """Raised by a tool to return an is_error tool_result to the model."""


@dataclass
class ToolContext:
    run_id: str | None
    agent: str
    pool: Any = None
    extras: dict[str, Any] = field(default_factory=dict)


@dataclass
class Tool:
    name: str
    description: str
    input_schema: dict[str, Any]
    handler: Callable[[dict[str, Any], ToolContext], Awaitable[Any]]
    risk: Risk = "read"
    untrusted_output: bool = False
    input_model: type[BaseModel] | None = None

    def to_api(self) -> dict[str, Any]:
        return {"name": self.name, "description": self.description, "input_schema": self.input_schema}

    async def run(self, raw_input: dict[str, Any], ctx: ToolContext) -> str:
        args: Any = raw_input
        if self.input_model is not None:
            try:
                args = self.input_model.model_validate(raw_input)
            except ValidationError as exc:
                raise ToolError(f"invalid input: {exc.errors(include_url=False)}") from exc
        result = await self.handler(args, ctx)
        if isinstance(result, str):
            return result
        return json.dumps(result, ensure_ascii=False, default=str)


class ToolRegistry:
    def __init__(self) -> None:
        self._tools: dict[str, Tool] = {}

    def add(self, tool: Tool) -> Tool:
        if tool.name in self._tools:
            raise ValueError(f"duplicate tool {tool.name}")
        self._tools[tool.name] = tool
        return tool

    def tool(self, *, risk: Risk = "read", untrusted_output: bool = False, name: str | None = None):
        """Decorator: `async def fn(args: InputModel, ctx: ToolContext)`; docstring = description."""

        def wrap(fn):
            params = list(inspect.signature(fn).parameters.values())
            model = params[0].annotation
            if isinstance(model, str):
                model = fn.__globals__[model]
            if not (isinstance(model, type) and issubclass(model, BaseModel)):
                raise TypeError(f"{fn.__name__}: first param must be a pydantic model")
            schema = model.model_json_schema()
            schema.pop("title", None)
            self.add(Tool(
                name=name or fn.__name__,
                description=inspect.cleandoc(fn.__doc__ or fn.__name__),
                input_schema=schema,
                handler=fn,
                risk=risk,
                untrusted_output=untrusted_output,
                input_model=model,
            ))
            return fn

        return wrap

    def get(self, name: str) -> Tool:
        return self._tools[name]

    def __contains__(self, name: str) -> bool:
        return name in self._tools

    def select(self, names: list[str] | None) -> list[Tool]:
        """Tools for one agent; `None` = all. Glob suffix `mcp__x__*` supported."""
        if names is None:
            return list(self._tools.values())
        out = []
        for n in names:
            if n.endswith("*"):
                out += [t for k, t in self._tools.items() if k.startswith(n[:-1])]
            else:
                out.append(self._tools[n])
        return out


# global default registry; agents register into it on import
registry = ToolRegistry()
