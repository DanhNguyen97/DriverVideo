from harness.permissions.policy import Decision, PolicyEngine, Rule
from harness.tools.registry import Tool


async def _h(a, c):
    return ""


def t(name, risk):
    return Tool(name, "", {"type": "object"}, _h, risk=risk)


def test_defaults_by_risk():
    p = PolicyEngine()
    assert p.decide("a", t("search", "read"))[0] is Decision.ALLOW
    assert p.decide("a", t("draft", "write"))[0] is Decision.ALLOW
    assert p.decide("a", t("publish", "external"))[0] is Decision.ASK


def test_taint_escalates_writes_but_not_reads_or_denies():
    p = PolicyEngine([Rule("nuke", Decision.DENY)])
    assert p.decide("a", t("draft", "write"), tainted=True)[0] is Decision.ASK
    assert p.decide("a", t("search", "read"), tainted=True)[0] is Decision.ALLOW
    assert p.decide("a", t("nuke", "write"), tainted=True)[0] is Decision.DENY


def test_most_specific_rule_wins():
    p = PolicyEngine([Rule("mcp__fs__*", Decision.ASK), Rule("mcp__fs__read_*", Decision.ALLOW),
                      Rule("publish_post", Decision.DENY, agent="researcher")])
    assert p.decide("x", t("mcp__fs__read_file", "external"))[0] is Decision.ALLOW
    assert p.decide("x", t("mcp__fs__write_file", "external"))[0] is Decision.ASK
    assert p.decide("researcher", t("publish_post", "external"))[0] is Decision.DENY
    assert p.decide("social_poster", t("publish_post", "external"))[0] is Decision.ASK
