"""Layer 05 — MCP client adapter.

Connects to an MCP server over stdio and registers each of its tools as
`mcp__<server>__<tool>`. MCP output is always treated as untrusted (layer 07),
and the default risk is `external` so layer 06 asks before running it unless a
rule allows it.
"""
from __future__ import annotations

from contextlib import AsyncExitStack
from typing import Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

from .registry import Risk, Tool, ToolContext, ToolError, ToolRegistry


class McpServer:
    def __init__(self, name: str, command: str, args: list[str] | None = None,
                 env: dict[str, str] | None = None, risk: Risk = "external") -> None:
        self.name, self.risk = name, risk
        self.params = StdioServerParameters(command=command, args=args or [], env=env)
        self._stack = AsyncExitStack()
        self.session: ClientSession | None = None

    async def __aenter__(self) -> "McpServer":
        read, write = await self._stack.enter_async_context(stdio_client(self.params))
        self.session = await self._stack.enter_async_context(ClientSession(read, write))
        await self.session.initialize()
        return self

    async def __aexit__(self, *exc: Any) -> None:
        await self._stack.aclose()

    async def register(self, registry: ToolRegistry) -> list[str]:
        assert self.session, "use `async with McpServer(...)`"
        listed = await self.session.list_tools()
        names = []
        for t in listed.tools:
            full = f"mcp__{self.name}__{t.name}"
            registry.add(Tool(
                name=full,
                description=t.description or t.name,
                input_schema=t.inputSchema or {"type": "object", "properties": {}},
                handler=self._make_handler(t.name),
                risk=self.risk,
                untrusted_output=True,
            ))
            names.append(full)
        return names

    def _make_handler(self, tool_name: str):
        async def handler(args: dict, ctx: ToolContext) -> str:
            result = await self.session.call_tool(tool_name, args)
            text = "\n".join(getattr(c, "text", f"[{c.type} content]") for c in result.content)
            if result.isError:
                raise ToolError(text)
            return text
        return handler
