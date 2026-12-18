"""Web page API: script -> project + render job, upload, approvals. Uses the test database."""
import json

import pytest
from httpx import ASGITransport, AsyncClient

from harness.config import settings
from harness.web import app as web


def test_script_from_text_lines_and_cta(monkeypatch):
    monkeypatch.setattr(settings, "brand_hotline", "0888 212 488")
    s = web.script_from_text("Đề-pa mà tụt dốc?\n\nBước một: kéo phanh tay.\n")
    assert [sc.narration for sc in s.scenes][:2] == ["Đề-pa mà tụt dốc?", "Bước một: kéo phanh tay."]
    assert s.title == "Đề-pa mà tụt dốc?" and s.hook == s.title
    assert s.scenes[-1].items[-1] == {"type": "big", "text": "0888 212 488", "size": 110}
    assert "0888 212 488" in s.caption
    assert len(web.script_from_text("Một câu.", add_cta=False).scenes) == 1


def test_script_from_json():
    data = {"title": "T", "hook": "H", "caption": "C",
            "scenes": [{"narration": "N", "visual": "V", "duration_s": 3}]}
    assert web.script_from_text(json.dumps({"brief": "b", "script": data})).title == "T"


@pytest.fixture
async def client(pool, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "video_projects_dir", str(tmp_path))
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)
    async with AsyncClient(transport=ASGITransport(app=web.app), base_url="http://t") as c:
        yield c


async def test_script_creates_project_and_render_job(client, pool):
    r = await client.post("/api/videos/script", json={"text": "Câu một.\nCâu hai.", "title": "Thử"})
    assert r.status_code == 200, r.text
    pid = r.json()["project_id"]
    async with pool.connection() as conn:
        job = await (await conn.execute("SELECT kind, payload, max_attempts FROM jobs")).fetchone()
    assert job["kind"] == "render_video" and job["payload"] == {"project_id": pid} and job["max_attempts"] == 1
    listed = (await client.get("/api/videos")).json()["projects"]
    assert listed[0]["id"] == pid and listed[0]["status"] == "scripted" and listed[0]["title"] == "Thử"


async def test_brand_rules_reach_the_page(client, monkeypatch):
    r = await client.post("/api/videos/script", json={"text": "Học ở đây là bao đậu."})
    assert r.status_code == 400 and "bao đậu" in r.json()["detail"]


async def test_brief_needs_credentials(client):
    r = await client.post("/api/videos/brief", json={"brief": "mẹo ghép ngang"})
    assert r.status_code == 400 and "ANTHROPIC_API_KEY" in r.json()["detail"]


async def test_upload_saves_file_and_serves_it(client, tmp_path):
    r = await client.post("/api/videos/upload", data={"note": "video cũ", "make_posts": "true"},
                          files={"file": ("Bài Đề Pa.mp4", b"\x00\x00\x00\x18ftypmp42", "video/mp4")})
    assert r.status_code == 200, r.text
    body = r.json()
    assert "ANTHROPIC_API_KEY" in body["posts"]
    saved = list((tmp_path / "uploads").iterdir())
    assert len(saved) == 1 and saved[0].name.endswith(".mp4") and "bai_de_pa" in saved[0].name
    f = await client.get(f"/api/videos/{body['project_id']}/file")
    assert f.status_code == 200 and f.content.startswith(b"\x00\x00\x00\x18ftyp")
    bad = await client.post("/api/videos/upload", files={"file": ("x.exe", b"MZ", "application/octet-stream")})
    assert bad.status_code == 400


async def test_unknown_approval_is_404(client):
    r = await client.post("/api/approvals/00000000-0000-0000-0000-000000000000/approve")
    assert r.status_code == 404


async def test_failed_render_can_be_queued_again(client, pool):
    pid = (await client.post("/api/videos/script", json={"text": "Câu một."})).json()["project_id"]
    assert (await client.post(f"/api/videos/{pid}/render")).status_code == 409   # not failed yet
    async with pool.connection() as conn:
        await conn.execute("UPDATE video_projects SET status='failed', assets='{\"error\":\"x\"}' WHERE id=%s", (pid,))
    assert (await client.post(f"/api/videos/{pid}/render")).status_code == 200
    p = (await client.get("/api/videos")).json()["projects"][0]
    assert p["status"] == "scripted" and p["error"] is None


def test_plan_shots_by_keywords():
    from harness.agents.ankhang3d import plan_shots
    script = {"title": "t", "scenes": [
        {"narration": "Mẹo đề-pa không tụt dốc"},
        {"narration": "Ghép ngang vào nơi đỗ"},
        {"narration": "Học C1 để lái xe tải"},
        {"narration": "Thầy cô tận tâm"},
        {"narration": "Nhắn Zalo đăng ký ngay", "shot": None},
        {"narration": "Cảnh tự chọn", "shot": "slope"},
    ]}
    shots = plan_shots(script)
    assert shots[:3] == ["depa", "parking", "truck"]
    assert shots[3] in {"hero", "slope", "road", "intro"}
    assert shots[4] == "school" and shots[5] == "slope"


def test_overlay_items_maps_cta_and_title():
    from harness.agents.ankhang3d import overlay_items
    from harness.config import settings
    old = settings.brand_hotline
    settings.brand_hotline = "0888 212 488"
    try:
        script = {"title": "Mẹo đề-pa", "scenes": [
            {"narration": "Mẹo đề-pa không tụt dốc", "items": []},
            {"narration": "Cần tư vấn gọi số này", "items": [{"type": "heading", "text": "Đăng ký học"},
                                                            {"type": "big", "text": "0888 212 488"}]}]}
        first = overlay_items(script, 0, 60)
        assert first[0] == {"type": "title", "text": "Mẹo đề-pa", "delay": 6}
        last = overlay_items(script, 1, 60)
        assert [i["type"] for i in last] == ["title", "cta"]
    finally:
        settings.brand_hotline = old


async def test_script_with_bad_shot(client):
    r = await client.post("/api/videos/script", json={"text": "Mẹo đề-pa", "shots": ["bay"]})
    assert r.status_code == 400


def test_renderer_follows_brand_module(monkeypatch):
    from harness.agents import video
    from harness.agents.ankhang3d import AnKhang3DRenderer
    from harness.config import settings
    remotion = video.RemotionRenderer()
    monkeypatch.setattr(video, "RENDERER", remotion)
    monkeypatch.setattr(settings, "renderer", "remotion")
    monkeypatch.setattr(settings, "brand_module", "ankhang")
    assert video.module_style() == "ankhang3d"
    assert isinstance(video.renderer_for("ankhang3d"), AnKhang3DRenderer)
    assert video.renderer_for("tiktok") is remotion  # saved before the module changed: keeps its style
    monkeypatch.setattr(settings, "brand_module", "")
    assert video.module_style() == "tiktok"
    assert video.renderer_for("tiktok") is remotion
    monkeypatch.setattr(settings, "renderer", "storyboard")  # storyboard comes first, whatever the module
    monkeypatch.setattr(video, "RENDERER", video.StoryboardRenderer())
    monkeypatch.setattr(settings, "brand_module", "ankhang")
    assert isinstance(video.renderer_for("ankhang3d"), video.StoryboardRenderer)


async def test_shots_endpoint_reports_module_style(client, monkeypatch):
    from harness.config import settings
    monkeypatch.setattr(settings, "brand_module", "ankhang")
    r = await client.get("/api/shots")
    assert r.status_code == 200 and r.json()["style"] == "ankhang3d"


def test_long_line_is_split_into_scenes():
    from harness.agents.ankhang3d import plan_shots
    line = ("Thầy giáo hướng dẫn bí quyết vượt bài Dừng xe ngang dốc (đề-pa) & ghép xe ngang không mất điểm "
            "trên xe thiết bị — Đóng trước 2 triệu vào khóa 20/12 để nhận ngay 1h tập xe chip + khám sức khỏe "
            "miễn phí (áp dụng riêng B/C1 đến 28/12")
    script = web.script_from_text(line, add_cta=False)
    texts = [sc.narration for sc in script.scenes]
    assert len(texts) == 5 and all(len(t.split()) <= 20 for t in texts)
    assert script.title.endswith("(đề-pa)")  # whole words, not cut inside "đề-pa"
    assert plan_shots(script.model_dump())[:2] == ["depa", "parking"]


def test_short_lines_stay_one_scene_each():
    script = web.script_from_text("Dừng xe sát vạch, kéo phanh tay.\nNhả côn từ từ.", add_cta=False)
    assert [sc.narration for sc in script.scenes] == ["Dừng xe sát vạch, kéo phanh tay.", "Nhả côn từ từ."]


async def test_plan_returns_scenes(client):
    r = await client.post("/api/videos/plan", json={"text": "Mẹo đề-pa", "add_cta": False})
    assert r.status_code == 200 and r.json()["scenes"][0]["text"] == "Mẹo đề-pa"


class FakePreviewer:
    """Stands in for AnKhang3DRenderer: writes one image per scene."""
    def __init__(self, folder):
        self.folder = folder

    async def preview(self, project_id, script, progress=None):
        out = []
        for i, sc in enumerate(script["scenes"], 1):
            img = self.folder / f"{project_id[:8]}_{i}.jpg"
            img.write_bytes(b"\xff\xd8\xff\xe0jpeg")
            out.append({"image": str(img), "shot": sc.get("shot") or "depa", "sec": 3.0, "voice_sec": 2.4})
        return out

    async def render(self, project_id, script, progress=None):
        return "/x.mp4"


async def test_preview_needs_a_renderer_that_can_preview(client):
    r = await client.post("/api/videos/preview", json={"text": "Câu một.\nCâu hai."})
    assert r.status_code == 400 and "xem trước" in r.json()["detail"]


async def test_preview_flow_review_then_render(client, pool, tmp_path, monkeypatch):
    from harness.agents import video
    fake = FakePreviewer(tmp_path)
    monkeypatch.setattr(video, "renderer_for", lambda style=None: fake)
    r = await client.post("/api/videos/preview", json={"text": "Đề-pa mà tụt dốc?\nBước một: kéo phanh tay.",
                                                        "add_cta": False})
    assert r.status_code == 200, r.text
    pid = r.json()["project_id"]
    async with pool.connection() as conn:
        job = await (await conn.execute("SELECT kind FROM jobs")).fetchone()
    assert job["kind"] == "preview_video"
    listed = (await client.get("/api/videos")).json()["projects"][0]
    assert listed["status"] == "previewing" and listed["preview"] == []

    await video.preview_job(pool, pid)                       # what the worker does
    listed = (await client.get("/api/videos")).json()["projects"][0]
    assert listed["status"] == "preview"
    assert [(s["n"], s["text"]) for s in listed["preview"]] == [(1, "Đề-pa mà tụt dốc?"), (2, "Bước một: kéo phanh tay.")]
    img = await client.get(f"/api/videos/{pid}/preview/2")
    assert img.status_code == 200 and img.headers["content-type"] == "image/jpeg"
    assert (await client.get(f"/api/videos/{pid}/preview/3")).status_code == 404

    # change scene 2's shot: script updated, stills queued again
    r = await client.post(f"/api/videos/{pid}/preview", json={"shots": [None, "parking"]})
    assert r.status_code == 200, r.text
    async with pool.connection() as conn:
        row = await (await conn.execute("SELECT script, status FROM video_projects WHERE id=%s", (pid,))).fetchone()
    assert row["status"] == "previewing" and row["script"]["scenes"][1]["shot"] == "parking"
    assert (await client.post(f"/api/videos/{pid}/preview", json={"shots": ["bay"]})).status_code == 409  # busy
    await video.preview_job(pool, pid)

    # approve: the render is queued
    r = await client.post(f"/api/videos/{pid}/render")
    assert r.status_code == 200, r.text
    async with pool.connection() as conn:
        kinds = [j["kind"] for j in await (await conn.execute("SELECT kind FROM jobs ORDER BY id")).fetchall()]
    assert kinds[-1] == "render_video"


async def test_redo_preview_rejects_unknown_shot(client, pool, tmp_path, monkeypatch):
    from harness.agents import video
    monkeypatch.setattr(video, "renderer_for", lambda style=None: FakePreviewer(tmp_path))
    pid = (await client.post("/api/videos/preview", json={"text": "Câu một.", "add_cta": False})).json()["project_id"]
    await video.preview_job(pool, pid)
    r = await client.post(f"/api/videos/{pid}/preview", json={"shots": ["bay"]})
    assert r.status_code == 400


async def test_review_edits_each_scene(client, pool, tmp_path, monkeypatch):
    from harness.agents import video
    monkeypatch.setattr(video, "renderer_for", lambda style=None: FakePreviewer(tmp_path))
    monkeypatch.setattr(settings, "brand_hotline", "0888 212 488")
    pid = (await client.post("/api/videos/preview", json={"text": "Đề-pa mà tụt dốc?\nBước một: kéo phanh tay."})
           ).json()["project_id"]
    await video.preview_job(pool, pid)
    script = (await client.get(f"/api/videos/{pid}/script")).json()
    assert len(script["scenes"]) == 3                                  # + the hotline scene
    cta_items = script["scenes"][2]["items"]
    edits = [
        {"narration": "Đề-pa hay tụt dốc? Do sai thứ tự.", "shot": "depa",
         "items": [{"type": "heading", "text": "SAI THỨ TỰ"}, {"type": "card", "text": "Hạ phanh tay sớm", "tag": "TRƯỢT", "at": "kéo"}]},
        {"narration": "Bỏ cảnh này.", "drop": True},
        {"narration": script["scenes"][2]["narration"], "shot": "school", "items": cta_items},
    ]
    r = await client.post(f"/api/videos/{pid}/preview", json={"scenes": edits})
    assert r.status_code == 200, r.text and r.json()["scenes"] == 2
    saved = (await client.get(f"/api/videos/{pid}/script")).json()
    s1, s2 = saved["scenes"]
    assert s1["narration"] == "Đề-pa hay tụt dốc? Do sai thứ tự." and saved["hook"] == s1["narration"]
    assert s1["items"][1] == {"type": "card", "text": "Hạ phanh tay sớm", "tag": "TRƯỢT"}  # "kéo" no longer spoken
    assert s2["shot"] == "school" and s2["items"][-1]["size"] == 110                    # untouched fields kept


async def test_review_edits_are_checked_against_brand_rules(client, pool, tmp_path, monkeypatch):
    from harness.agents import video
    monkeypatch.setattr(video, "renderer_for", lambda style=None: FakePreviewer(tmp_path))
    pid = (await client.post("/api/videos/preview", json={"text": "Câu một.", "add_cta": False})).json()["project_id"]
    await video.preview_job(pool, pid)
    bad = await client.post(f"/api/videos/{pid}/preview", json={"scenes": [{"narration": "Học ở đây là bao đậu."}]})
    assert bad.status_code == 400 and "bao đậu" in bad.json()["detail"]
    assert (await client.post(f"/api/videos/{pid}/preview", json={"scenes": []})).status_code == 400
    assert (await client.post(f"/api/videos/{pid}/preview",
                              json={"scenes": [{"narration": "x", "drop": True}]})).status_code == 400


async def test_review_adds_and_reorders_scenes(client, pool, tmp_path, monkeypatch):
    from harness.agents import video
    monkeypatch.setattr(video, "renderer_for", lambda style=None: FakePreviewer(tmp_path))
    monkeypatch.setattr(settings, "brand_hotline", "0888 212 488")
    pid = (await client.post("/api/videos/preview", json={"text": "Câu một.\nCâu hai."})).json()["project_id"]
    await video.preview_job(pool, pid)
    old = (await client.get(f"/api/videos/{pid}/script")).json()["scenes"]
    edits = [
        {"src": 1, "narration": old[1]["narration"], "items": old[1].get("items") or []},
        {"src": None, "narration": "Cảnh mới: nhả côn tới điểm bám.", "shot": None,
         "items": [{"type": "heading", "text": "ĐIỂM BÁM"}, {"type": "chip", "text": ""}]},
        {"src": 0, "narration": old[0]["narration"], "items": []},
        {"src": 2, "narration": old[2]["narration"], "items": old[2]["items"]},
    ]
    r = await client.post(f"/api/videos/{pid}/preview", json={"scenes": edits})
    assert r.status_code == 200, r.text
    saved = (await client.get(f"/api/videos/{pid}/script")).json()["scenes"]
    assert [s["narration"] for s in saved] == ["Câu hai.", "Cảnh mới: nhả côn tới điểm bám.", "Câu một.",
                                               old[2]["narration"]]
    assert saved[1]["items"] == [{"type": "heading", "text": "ĐIỂM BÁM"}] and saved[1]["duration_s"] >= 2
    # the same saved scene twice, or an index that does not exist, is refused
    await video.preview_job(pool, pid)
    dup = [{"src": 0, "narration": "a"}, {"src": 0, "narration": "b"}]
    assert (await client.post(f"/api/videos/{pid}/preview", json={"scenes": dup})).status_code == 400
    assert (await client.post(f"/api/videos/{pid}/preview", json={"scenes": [{"src": 9, "narration": "a"}]})
            ).status_code == 400


def test_plan_actions_follow_words_then_position():
    from harness.agents.ankhang3d import plan_actions
    sc = lambda text, **kw: {"narration": text, **kw}
    script = {"scenes": [sc("Đề-pa mà hạ phanh tay trước là tụt dốc liền."),   # words: rollback
                         sc("Bài ba, đề-pa. Dừng quá vạch là trượt."),          # middle of the run: hold
                         sc("Rồi mới hạ phanh tay, lên dốc."),                 # words: go
                         sc("Bài tám, ghép ngang. Bánh xe đè vạch trừ điểm."),  # words: line
                         sc("Mẹo: lùi thật chậm, sắp đè vạch thì dừng."),      # words: reverse wins
                         sc("Xong bài."),                                      # after the first: park
                         sc("Mốc căn mỗi xe mỗi khác.", action="go"),          # not a depa scene: ignored
                         sc("Đề-pa một mình."),                                # lone depa scene: full
                         sc("Đề-pa", action="climb")]}                         # chosen by the operator
    shots = ["depa", "depa", "depa", "parking", "parking", "parking", "intro", "depa", "depa"]
    assert plan_actions(script, shots) == ["rollback", "hold", "go", "line", "reverse", "park", "", "climb", "climb"]
    assert plan_actions({"scenes": [sc("Đề-pa")]}, ["depa"]) == ["full"]


async def test_shots_endpoint_lists_car_actions(client):
    acts = (await client.get("/api/shots")).json()["actions"]
    assert {a["id"] for a in acts["depa"]} == {"climb", "hold", "rollback", "go", "full"}
    assert {a["id"] for a in acts["parking"]} == {"reverse", "line", "park"}


async def test_review_sets_and_checks_car_action(client, pool, tmp_path, monkeypatch):
    from harness.agents import video
    monkeypatch.setattr(video, "renderer_for", lambda style=None: FakePreviewer(tmp_path))
    pid = (await client.post("/api/videos/preview", json={"text": "Đề-pa mà tụt dốc?", "add_cta": False})).json()["project_id"]
    await video.preview_job(pool, pid)
    bad = {"scenes": [{"src": 0, "narration": "Đề-pa mà tụt dốc?", "shot": "depa", "action": "park"}]}
    assert (await client.post(f"/api/videos/{pid}/preview", json=bad)).status_code == 400
    ok = {"scenes": [{"src": 0, "narration": "Đề-pa mà tụt dốc?", "shot": "depa", "action": "hold"}]}
    assert (await client.post(f"/api/videos/{pid}/preview", json=ok)).status_code == 200
    assert (await client.get(f"/api/videos/{pid}/script")).json()["scenes"][0]["action"] == "hold"
