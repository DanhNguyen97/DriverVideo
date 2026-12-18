from harness.agents.video import VideoScript, _slug, to_video_json


SCRIPT = VideoScript.model_validate({
    "title": "3 mẹo lái xe mùa mưa", "hook": "Sai rồi!", "caption": "c",
    "scenes": [
        {"narration": "Trời mưa mà bật đèn khẩn cấp? Sai rồi!", "visual": "nút đèn", "duration_s": 4},
        {"narration": "Mẹo một: bật đèn chiếu gần.", "visual": "công tắc đèn", "duration_s": 4,
         "items": [{"type": "heading", "text": "Mẹo 1"}, {"type": "card", "text": "Đèn chiếu gần", "at": "gần"}]},
    ],
}).model_dump()


def test_video_json_uses_items_and_falls_back():
    vj = to_video_json(SCRIPT, voice="vi-VN-HoaiMyNeural", mood="chill", brand="DriverVideo")
    assert vj["voice"] == "vi-VN-HoaiMyNeural" and vj["music"] == {"mood": "chill"}
    assert vj["scenes"][0]["items"] == [{"type": "title", "text": "3 mẹo lái xe mùa mưa"}]
    assert vj["scenes"][1]["items"][1]["at"] == "gần"
    assert vj["scenes"][1]["say"].startswith("Mẹo một")


def test_slug_strips_vietnamese_marks():
    assert _slug("3 mẹo lái xe mùa mưa — Đêm") == "3_meo_lai_xe_mua_mua_dem"
