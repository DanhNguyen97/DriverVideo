from harness.caching.request_builder import RequestBuilder, cache_stats, lint_static_prompt
from harness.model.client import _Usage
from harness.tools.registry import Tool


async def _h(args, ctx):
    return "ok"


def _tool(name, schema):
    return Tool(name, "d", schema, _h)


def test_tool_order_and_schema_bytes_are_stable():
    a = _tool("b_tool", {"type": "object", "properties": {"z": {"type": "string"}, "a": {"type": "string"}}})
    b = _tool("a_tool", {"properties": {}, "type": "object"})
    r1 = RequestBuilder().build(system="S", tools=[a, b], messages=[])
    r2 = RequestBuilder().build(system="S", tools=[b, a], messages=[])
    assert [t["name"] for t in r1["tools"]] == ["a_tool", "b_tool"]
    assert repr(r1["tools"]) == repr(r2["tools"])


def test_breakpoints_system_plus_automatic_tail():
    r = RequestBuilder(ttl="1h").build(system="S", tools=[], messages=[])
    assert r["system"][0]["cache_control"] == {"type": "ephemeral", "ttl": "1h"}
    assert r["cache_control"] == {"type": "ephemeral", "ttl": "1h"}  # same TTL: ordering rule holds


def test_volatile_context_goes_to_user_turn_not_system():
    turn = RequestBuilder.first_user_turn("hi", volatile="today=2026-12-17 10:00")
    assert "2026-12-17" in turn["content"][0]["text"]
    assert lint_static_prompt("Now is 2026-12-17 10:00") == ["iso_datetime"]
    assert lint_static_prompt("You are a helpful agent.") == []


def test_cache_stats():
    s = cache_stats(_Usage(input_tokens=10, cache_read_input_tokens=90))
    assert s["hit_ratio"] == 0.9
