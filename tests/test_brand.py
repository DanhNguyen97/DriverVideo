"""Brand pack: prompt section, code-checked rules, hotline kept out of PII redaction."""
import pytest

from harness import brand
from harness.agents import video
from harness.agents.video import VideoScript
from harness.config import settings
from harness.guardrails.checks import PiiRedactor
from harness.model.client import FakeModel, text_msg
from harness.orchestrator.agent import AgentRunner, AgentSpec
from harness.permissions.policy import AutoApprovalGate, PolicyEngine
from harness.prompts.registry import PromptRegistry
from harness.tools.registry import ToolError, ToolRegistry

HOTLINE = "0888 212 488"


@pytest.fixture
def an_khang(tmp_path, monkeypatch):
    (tmp_path / "reference").mkdir()
    (tmp_path / "reference" / "brand-facts.md").write_text("Tên: Trường lái An Khang. Màu #1B7A3A.")
    (tmp_path / "reference" / "brand-therapy.md").write_text("Xưng thầy – các bạn.")
    monkeypatch.setattr(settings, "brand_pack_dir", str(tmp_path))
    monkeypatch.setattr(settings, "brand_hotline", HOTLINE)
    monkeypatch.setattr(settings, "brand_no_emoji", True)
    monkeypatch.setattr(settings, "brand", "Trường lái An Khang")
    brand._read_pack.cache_clear()
    yield tmp_path
    brand._read_pack.cache_clear()


def script(last_say=f"Gọi thầy {HOTLINE} nhé.", items=None, caption="Mẹo đề-pa"):
    return VideoScript.model_validate({
        "title": "Mẹo đề-pa", "hook": "Tụt dốc?", "caption": caption,
        "scenes": [
            {"narration": "Sợ tụt dốc khi đề-pa?", "visual": "dốc", "duration_s": 3,
             "items": items or [{"type": "title", "text": "ĐỀ-PA"}]},
            {"narration": last_say, "visual": "logo", "duration_s": 3},
        ]})


async def test_brand_pack_goes_into_system_prompt(an_khang):
    model = FakeModel([text_msg("ok")])
    runner = AgentRunner(model=model, registry=ToolRegistry(), prompts=PromptRegistry(None),
                         policy=PolicyEngine(), approvals=AutoApprovalGate(True))
    await runner.start(AgentSpec(name="scriptwriter", prompt="scriptwriter", tools=[], brand_pack=True), "brief")
    system = model.requests[0]["system"][0]["text"]
    assert "Xưng thầy" in system and "#1B7A3A" in system and HOTLINE in system
    assert "No emoji" in system
    assert system.index("# Brand pack") < system.index("## Data handling")  # preamble stays last


async def test_agents_without_flag_get_no_pack(an_khang):
    model = FakeModel([text_msg("ok")])
    runner = AgentRunner(model=model, registry=ToolRegistry(), prompts=PromptRegistry(None),
                         policy=PolicyEngine(), approvals=AutoApprovalGate(True))
    await runner.start(AgentSpec(name="assistant", prompt="assistant", tools=[]), "hi")
    assert "Brand pack" not in model.requests[0]["system"][0]["text"]


def test_script_rules(an_khang):
    video.check_brand(script())                                    # ok
    with pytest.raises(ToolError, match="missing hotline"):
        video.check_brand(script(last_say="Đăng ký ngay nhé."))
    video.check_brand(script(last_say="Đăng ký ngay.", caption=f"Zalo {HOTLINE}"))  # caption counts
    with pytest.raises(ToolError, match="no emoji"):
        video.check_brand(script(items=[{"type": "emoji", "emoji": "🚗"}]))
    with pytest.raises(ToolError, match="bao đậu"):
        video.check_brand(script(last_say=f"Học là bao đậu, gọi {HOTLINE}."))


def test_post_guard_keeps_hotline_and_requires_it(an_khang):
    g = brand.BrandGuard.from_settings()
    assert g.check(f"Mẹo đề-pa. Zalo {HOTLINE}", {}).ok
    assert not g.check("Mẹo đề-pa", {}).ok
    redacted = PiiRedactor().check(f"Gọi {HOTLINE} hoặc 0912 345 678", {})
    assert HOTLINE in redacted.text and "0912" not in redacted.text and redacted.violations == ["pii: 1 phone_vn"]


def test_no_pack_means_no_hotline_rule():
    assert settings.brand_pack_dir == "" and brand.brand_section() == ""
    assert brand.BrandGuard.from_settings().check("bài đăng bất kỳ", {}).ok


def test_pack_includes_voice_and_video_craft_when_present(an_khang):
    (an_khang / "reference" / "voice.md").write_text("Câu ngắn, xưng thầy.")
    (an_khang / "reference" / "video-craft.md").write_text("Hook 1–3 giây, lỗi trước mẹo sau.")
    brand._read_pack.cache_clear()
    section = brand.brand_section()
    assert "### reference/voice.md" in section and "lỗi trước mẹo sau" in section
    assert section.index("brand-facts") < section.index("video-craft")  # stable order keeps the cache prefix


def test_pack_without_optional_files_still_loads(an_khang):
    assert "### reference/voice.md" not in brand.brand_section()
