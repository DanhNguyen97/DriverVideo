import pytest
from harness.guardrails.checks import (Budget, BudgetExceeded, BlockList, GuardrailPipeline,
                                       MaxLength, PiiRedactor, PlatformLimits)
from harness.model.client import _Usage


def test_pii_is_redacted_not_blocked():
    r = PiiRedactor().check("Gọi 0912 345 678 hoặc mail a.b@x.vn", {})
    assert r.ok and "0912" not in r.text and "a.b@x.vn" not in r.text
    assert len(r.violations) == 2


def test_platform_limit_blocks_long_x_post():
    p = GuardrailPipeline([PlatformLimits()])
    assert not p.run("a" * 281, {"platform": "x"}).ok
    assert p.run("a" * 281, {"platform": "facebook"}).ok


def test_pipeline_collects_all_violations():
    p = GuardrailPipeline([MaxLength(5), BlockList(["scam"])])
    r = p.run("this is a scam", {})
    assert not r.ok and len(r.violations) == 2


def test_budget_stops_runaway_loops():
    b = Budget(max_turns=3, max_total_tokens=10_000)
    b.charge(_Usage()); b.charge(_Usage())
    with pytest.raises(BudgetExceeded):
        b.charge(_Usage())
