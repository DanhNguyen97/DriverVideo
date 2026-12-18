"""Basic web page: make a video from a script or a brief, or upload a finished video.

Heavy work (render, agents) goes to the job queue; `harness worker` does it.
Run: uvicorn harness.web.app:app --host 0.0.0.0 --port 8000  (docker compose service `web`).
No login: bind it to localhost only (docker-compose maps 127.0.0.1:8000).
"""
from __future__ import annotations

import datetime
import json
import math
import os
import re
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ConfigDict, BaseModel, Field, ValidationError

from .. import agents  # noqa: F401  (registers agents + workflows)
from ..approvals import decide
from ..brand import digits
from ..config import settings
from ..db import close_pool, get_pool
from ..orchestrator.queue import JobQueue
from ..tools.registry import ToolError

STATIC = Path(__file__).parent / "static"
VIDEO_EXT = {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
MAX_UPLOAD = 1024 * 1024 * 1024  # 1 GB
Platform = Literal["facebook", "instagram", "tiktok", "youtube", "x", "threads", "linkedin"]


def has_model_credentials() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))


@asynccontextmanager
async def lifespan(_app):
    await get_pool()
    yield
    await close_pool()


app = FastAPI(title="Harness video", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=STATIC), name="static")


def _brand_logo() -> Path | None:
    if not settings.brand_pack_dir:
        return None
    found = sorted((Path(settings.brand_pack_dir) / "remotion" / "public").glob("logo*.png"))
    return found[0] if found else None


# ------------------------------------------------------------------ helpers
MAX_SCENE_WORDS = 16  # ~4 s of voice; a longer line is split into several scenes (one shot each)


def _wc(s: str) -> int:
    return len(s.split())


def split_line(line: str, max_words: int = MAX_SCENE_WORDS) -> list[str]:
    """One long line -> several scenes: at sentence ends and dashes first, then at & + , and
    before a long "(…", then into even word chunks. Fragments under 4 words join a neighbour."""
    line = line.strip()
    if _wc(line) <= max_words:
        return [line]
    out: list[str] = []
    for part in re.split(r"(?<=[.!?…;])\s+|\s+[—–-]\s+", line):
        if _wc(part) <= max_words:
            out.append(part)
            continue
        for piece in re.split(r"\s+[&+]\s+|,\s+|\s+(?=\((?:[^)\s]+\s+){3,})", part):
            w = piece.split()
            size = math.ceil(len(w) / max(1, math.ceil(len(w) / max_words)))
            out += [" ".join(w[k:k + size]) for k in range(0, len(w), size)]
    merged: list[str] = []
    for piece in (p.strip(" ,;") for p in out):
        if not piece:
            continue
        if piece.startswith("(") and ")" not in piece:
            piece = piece[1:].strip()
        if merged and (_wc(piece) < 4 or _wc(merged[-1]) < 4) and _wc(merged[-1]) + _wc(piece) <= max_words + 4:
            merged[-1] = f"{merged[-1]} {piece}"
        else:
            merged.append(piece)
    return [m[0].upper() + m[1:] for m in merged]


def short_title(text: str, limit: int = 70) -> str:
    """Cut at a word boundary, never inside a word."""
    text = text.strip()
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(" ,;:(-–—&+") + "…"


def script_from_text(text: str, title: str = "", caption: str = "", add_cta: bool = True):
    """Plain text (one scene per non-empty line; long lines split by split_line) or VideoScript JSON."""
    from ..agents.video import VideoScript
    text = text.strip()
    if text.startswith("{"):
        data = json.loads(text)
        return VideoScript.model_validate(data.get("script", data))
    lines = [piece for ln in text.splitlines() if ln.strip() for piece in split_line(ln)]
    if not lines:
        raise ValueError("kịch bản trống")
    scenes = [{"narration": ln, "visual": ln[:120],
               "duration_s": min(60.0, max(2.0, round(len(ln.split()) / 4 + 0.6, 1)))} for ln in lines]
    hotline = settings.brand_hotline
    if add_cta and hotline and digits(hotline) not in digits(lines[-1]):
        scenes.append({"narration": "Cần tư vấn, các bạn gọi hoặc nhắn Zalo theo số này nhé.",
                       "visual": f"Hotline {hotline}", "duration_s": 4.0,
                       "items": [{"type": "heading", "text": "Đăng ký học"},
                                 {"type": "big", "text": hotline, "size": 110}]})
    title = title.strip() or short_title(lines[0])
    caption = caption.strip() or title
    if add_cta and hotline and digits(hotline) not in digits(caption):
        caption += f"\nHotline/Zalo: {hotline}"
    return VideoScript.model_validate({"title": title, "hook": lines[0][:200], "scenes": scenes,
                                       "caption": caption})


def _safe_name(name: str) -> str:
    from ..agents.video import _slug
    stem, ext = os.path.splitext(name)
    return _slug(stem), ext.lower()


def _projects_root() -> Path:
    return Path(settings.video_projects_dir).resolve()


# ------------------------------------------------------------------ pages
@app.get("/")
async def index():
    # no-cache: the page changes with the harness; a stale copy would call endpoints that moved
    return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache"})


@app.get("/api/status")
async def status():
    return {"brand": settings.brand, "hotline": settings.brand_hotline, "renderer": settings.renderer,
            "model_ready": has_model_credentials(), "brand_pack": bool(settings.brand_pack_dir),
            "has_logo": _brand_logo() is not None}


@app.get("/api/brand/logo")
async def brand_logo():
    logo = _brand_logo()
    if logo is None:
        raise HTTPException(404, "no logo")
    return FileResponse(logo, headers={"Cache-Control": "max-age=3600"})


# ------------------------------------------------------------------ create
class ScriptIn(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    title: str = ""
    caption: str = ""
    add_cta: bool = True
    shots: list[str | None] = Field(default_factory=list, max_length=60)  # An Khang 3D: per line, "" = auto


def _apply_shots(script, shots: list[str | None]):
    from ..agents.ankhang3d import SHOTS
    for sc, shot in zip(script.scenes, shots):
        if shot:
            if shot not in SHOTS:
                raise HTTPException(400, f"Góc quay không hợp lệ: {shot}")
            sc.shot = shot
    return script


@app.get("/api/shots")
async def list_shots():
    from ..agents.ankhang3d import ACTIONS, SHOTS
    from ..agents.video import module_style
    return {"shots": [{"id": k, "label": v} for k, v in SHOTS.items()], "style": module_style(),
            "module": settings.brand_module,
            "actions": {shot: [{"id": k, "label": v} for k, v in acts.items()] for shot, acts in ACTIONS.items()}}


class PlanIn(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    add_cta: bool = True


@app.post("/api/videos/plan")
async def plan(body: PlanIn):
    """The 3D shot the renderer would pick for each scene (for the page's dropdowns)."""
    from ..agents.ankhang3d import plan_shots
    try:
        script = script_from_text(body.text, add_cta=body.add_cta)
    except (ValueError, ValidationError) as e:
        raise HTTPException(400, f"Kịch bản không hợp lệ: {e}")
    hot = digits(settings.brand_hotline) if settings.brand_hotline else ""
    scenes = [{"text": sc.narration, "sec": sc.duration_s,
               "cta": bool(hot) and hot in digits(json.dumps(sc.items or [], ensure_ascii=False))} for sc in script.scenes]
    return {"shots": plan_shots(script.model_dump()), "scenes": scenes}


async def _save_from_text(body: ScriptIn):
    from ..agents.video import save_script
    try:
        script = script_from_text(body.text, body.title, body.caption, body.add_cta)
    except (ValueError, ValidationError) as e:
        raise HTTPException(400, f"Kịch bản không hợp lệ: {e}")
    script = _apply_shots(script, body.shots)
    pool = await get_pool()
    try:
        saved = await save_script(pool, body.title or script.title, script)
    except ToolError as e:
        raise HTTPException(400, str(e))
    return pool, saved, script


@app.post("/api/videos/script")
async def create_from_script(body: ScriptIn):
    """Save the script (checked like the agent tool) and queue the render. No model needed."""
    pool, saved, script = await _save_from_text(body)
    await JobQueue(pool).enqueue("render_video", {"project_id": saved["project_id"]}, max_attempts=1)
    return {**saved, "scenes": len(script.scenes)}


@app.post("/api/videos/preview")
async def create_preview(body: ScriptIn):
    """Save the script and queue one still per scene for review; the video is made after approval."""
    from ..agents.video import can_preview, module_style
    if not can_preview(module_style()):
        raise HTTPException(400, "Kiểu video hiện tại chưa có bước xem trước cảnh; bấm Tạo video.")
    pool, saved, script = await _save_from_text(body)
    async with pool.connection() as conn:
        await conn.execute("UPDATE video_projects SET status='previewing' WHERE id=%s", (saved["project_id"],))
    await JobQueue(pool).enqueue("preview_video", {"project_id": saved["project_id"]}, max_attempts=1)
    return {**saved, "scenes": len(script.scenes)}


class ItemIn(BaseModel):
    """One on-screen element; fields the dialog does not edit (size, emoji, n, …) come back unchanged."""
    model_config = ConfigDict(extra="allow")
    type: str = Field(pattern=r"^[a-z_]{2,16}$")
    text: str = Field("", max_length=160)
    tag: str = Field("", max_length=24)
    at: str = Field("", max_length=24)


class SceneEdit(BaseModel):
    narration: str = Field(min_length=1, max_length=600)
    shot: str | None = None
    action: str | None = None  # the car's action (depa / parking); null = auto
    items: list[ItemIn] = Field(default_factory=list, max_length=8)
    drop: bool = False
    src: int | None = Field(None, ge=0)  # index of the saved scene this came from; null = a new scene


class PreviewEdit(BaseModel):
    shots: list[str | None] = Field(default_factory=list, max_length=60)   # only change shots ("" / null = keep)
    scenes: list[SceneEdit] | None = Field(None, max_length=40)            # or: the scenes, edited, in order


def _scene_duration(narration: str) -> float:
    return min(60.0, max(2.0, round(len(narration.split()) / 4 + 0.6, 1)))


def _apply_edits(script, scenes: list[SceneEdit]):
    """The review dialog sends the scenes back in their new order: narration, on-screen items and shot;
    drop=True removes one. With `src` on the saved scenes, entries without `src` are new scenes; without any
    `src` the list must match the saved scenes one to one. An item's `at` cue stays only while that word is spoken."""
    from ..agents.ankhang3d import ACTIONS, SHOTS
    from ..agents.video import Scene
    n = len(script.scenes)
    if any(ed.src is not None for ed in scenes):
        srcs = [ed.src for ed in scenes if ed.src is not None]
        if any(i >= n for i in srcs) or len(set(srcs)) != len(srcs):
            raise HTTPException(400, "Danh sách cảnh không khớp kịch bản đã lưu, mở lại hộp duyệt rồi sửa lại")
        olds = [script.scenes[ed.src] if ed.src is not None else None for ed in scenes]
    elif len(scenes) != n:
        raise HTTPException(400, f"Cần đủ {n} cảnh, nhận {len(scenes)}")
    else:
        olds = list(script.scenes)
    hook_is_first = script.hook.strip() == script.scenes[0].narration.strip()
    out = []
    for old, ed in zip(olds, scenes):
        if old is None:
            old = Scene(narration=ed.narration, visual=ed.narration[:120], duration_s=_scene_duration(ed.narration))
        if ed.drop:
            continue
        if ed.shot and ed.shot not in SHOTS:
            raise HTTPException(400, f"Góc quay không hợp lệ: {ed.shot}")
        if ed.action and not (ed.shot in ACTIONS and ed.action in ACTIONS[ed.shot]):
            raise HTTPException(400, f"Hành động xe '{ed.action}' không dùng được với góc quay {ed.shot or 'tự chọn'}")
        narration = " ".join(ed.narration.split())
        words = narration.lower().split()
        words = [w.strip(".,!?:;…\"'()") for w in words]
        items = []
        for it in ed.items:
            if not it.text.strip() and it.type != "emoji":
                continue  # an emptied field removes the element
            d = {**(it.model_extra or {}), "type": it.type, "text": it.text.strip()}
            if it.tag.strip():
                d["tag"] = it.tag.strip()
            if it.at.strip() and it.at.strip().lower() in words:
                d["at"] = it.at.strip()
            items.append(d)
        changed = narration != old.narration
        out.append(old.model_copy(update={
            "narration": narration, "items": items or None, "shot": ed.shot or None, "action": ed.action or None,
            "duration_s": _scene_duration(narration) if changed else old.duration_s,
            "visual": old.visual if not changed else narration[:120]}))
    if not out:
        raise HTTPException(400, "Phải giữ lại ít nhất một cảnh")
    script.scenes = out
    if hook_is_first:
        script.hook = out[0].narration[:200]
    return script


@app.post("/api/videos/{project_id}/preview")
async def redo_preview(project_id: uuid.UUID, body: PreviewEdit):
    """Edit the scenes (narration, on-screen text, shot, drop) or only their shots, check the brand rules
    again and make the stills again."""
    from ..agents.ankhang3d import SHOTS
    from ..agents.video import VideoScript, check_brand
    pool = await get_pool()
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "SELECT script, status FROM video_projects WHERE id=%s", (project_id,))).fetchone()
        if row is None or row["script"] is None:
            raise HTTPException(404, "Không có video này")
        if row["status"] not in ("preview", "failed", "rendered", "scripted"):
            raise HTTPException(409, "Video đang dựng, chờ xong rồi thử lại")
        script = VideoScript.model_validate(row["script"])
        if body.scenes is not None:
            script = _apply_edits(script, body.scenes)
        for i, shot in enumerate(body.shots[:len(script.scenes)]):
            if shot:
                if shot not in SHOTS:
                    raise HTTPException(400, f"Góc quay không hợp lệ: {shot}")
                script.scenes[i].shot = shot
        try:
            script = VideoScript.model_validate(script.model_dump())
            check_brand(script)
        except (ValidationError, ToolError) as e:
            raise HTTPException(400, str(e).replace("rejected: ", "Không đạt luật thương hiệu: "))
        if sum(sc.duration_s for sc in script.scenes) > 180:
            raise HTTPException(400, "Tổng thời lượng quá 180 giây; rút gọn lời đọc")
        await conn.execute("UPDATE video_projects SET script=%s, status='previewing', assets = assets - 'error'"
                           " - 'preview' WHERE id=%s", (script.model_dump_json(), project_id))
    await JobQueue(pool).enqueue("preview_video", {"project_id": str(project_id)}, max_attempts=1)
    return {"project_id": str(project_id), "scenes": len(script.scenes)}


@app.get("/api/videos/{project_id}/script")
async def project_script(project_id: uuid.UUID):
    """The saved script, for the review dialog's edit fields."""
    pool = await get_pool()
    async with pool.connection() as conn:
        row = await (await conn.execute("SELECT script FROM video_projects WHERE id=%s", (project_id,))).fetchone()
    if row is None or row["script"] is None:
        raise HTTPException(404, "Không có kịch bản")
    return row["script"]


@app.get("/api/videos/{project_id}/preview/{n}")
async def preview_image(project_id: uuid.UUID, n: int):
    pool = await get_pool()
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "SELECT assets FROM video_projects WHERE id=%s", (project_id,))).fetchone()
    scenes = ((row or {}).get("assets") or {}).get("preview") or []
    if not 1 <= n <= len(scenes):
        raise HTTPException(404, "Không có ảnh cảnh này")
    path = Path(scenes[n - 1]["image"])
    if not path.is_file():
        raise HTTPException(404, "Ảnh đã bị xoá")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


class BriefIn(BaseModel):
    brief: str = Field(min_length=5, max_length=5000)
    audience: str = "người học lái xe"
    platforms: list[Platform] = Field(default_factory=lambda: ["tiktok"])


@app.post("/api/videos/brief")
async def create_from_brief(body: BriefIn):
    """Run the full video_pipeline (research -> script -> render -> posts). Needs Claude credentials."""
    if not has_model_credentials():
        raise HTTPException(400, "Chưa có ANTHROPIC_API_KEY trong harness/.env nên agent chưa chạy được. "
                                 "Dùng tab 'Từ kịch bản' trong lúc chờ.")
    from ..app import build
    h = await build()
    wf_id = await h.orchestrator.start("video_pipeline", body.model_dump())
    return {"workflow_run_id": wf_id}


@app.post("/api/videos/upload")
async def upload_video(file: UploadFile = File(...), note: str = Form(""),
                       make_posts: bool = Form(False), platforms: str = Form("tiktok")):
    """Store a finished video as a project; optionally ask social_poster to draft posts for it."""
    stem, ext = _safe_name(file.filename or "video.mp4")
    if ext not in VIDEO_EXT:
        raise HTTPException(400, f"Chỉ nhận video {', '.join(sorted(VIDEO_EXT))}")
    folder = _projects_root() / "uploads"
    folder.mkdir(parents=True, exist_ok=True)
    dest = folder / f"{datetime.date.today():%Y-%m-%d}_{stem}_{uuid.uuid4().hex[:8]}{ext}"
    size = 0
    with dest.open("wb") as out:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_UPLOAD:
                out.close()
                dest.unlink(missing_ok=True)
                raise HTTPException(413, "Video lớn hơn 1 GB")
            out.write(chunk)
    pool = await get_pool()
    assets = {"source": "upload", "filename": file.filename, "bytes": size}
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "INSERT INTO video_projects (brief, assets, output_path, status) VALUES (%s,%s,%s,'uploaded')"
            " RETURNING id", (note or file.filename or "video", json.dumps(assets, ensure_ascii=False),
                              str(dest)))).fetchone()
    result = {"project_id": str(row["id"]), "bytes": size, "posts": None}
    if make_posts:
        wanted = [p.strip() for p in platforms.split(",") if p.strip()]
        if not has_model_credentials():
            result["posts"] = "Chưa có ANTHROPIC_API_KEY nên chưa soạn bài đăng; video đã được lưu."
        else:
            await JobQueue(pool).enqueue("agent_run", {"agent": "social_poster", "input": (
                f"A finished video was uploaded by the operator: {dest}\nOperator note: {note or '(none)'}\n"
                f"Draft one native post per platform in {wanted} with media_path set to that file. "
                "Do not publish or schedule.")})
            result["posts"] = "Đã giao agent soạn bài đăng."
    return result


@app.post("/api/videos/{project_id}/render")
async def rerender(project_id: uuid.UUID):
    """Queue the render again (e.g. after a failed one)."""
    pool = await get_pool()
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "UPDATE video_projects SET status='scripted', assets = assets - 'error'"
            " WHERE id=%s AND script IS NOT NULL AND status IN ('failed','rendered','preview') RETURNING id",
            (project_id,))).fetchone()
    if row is None:
        raise HTTPException(409, "Video này không dựng lại được (đang dựng, hoặc là video tải lên)")
    await JobQueue(pool).enqueue("render_video", {"project_id": str(project_id)}, max_attempts=1)
    return {"project_id": str(project_id)}


# ------------------------------------------------------------------ read
@app.get("/api/videos")
async def list_videos():
    pool = await get_pool()
    async with pool.connection() as conn:
        projects = await (await conn.execute(
            "SELECT id, brief, script->>'title' AS title, script->'scenes' AS scenes, status, output_path, assets,"
            " workflow_run_id,"
            " created_at FROM video_projects ORDER BY created_at DESC LIMIT 50")).fetchall()
        runs = await (await conn.execute(
            "SELECT id, input->>'brief' AS brief, status, steps, created_at FROM workflow_runs"
            " ORDER BY created_at DESC LIMIT 20")).fetchall()
        posts = await (await conn.execute(
            "SELECT id, platform, status, content, media_path, created_at FROM social_posts"
            " ORDER BY created_at DESC LIMIT 30")).fetchall()
    return {
        "projects": [{**p, "id": str(p["id"]), "workflow_run_id": str(p["workflow_run_id"] or ""),
                      "has_file": bool(p["output_path"] and p["output_path"].endswith(tuple(VIDEO_EXT))),
                      "has_cover": bool(p["output_path"]) and Path(p["output_path"]).with_name(
                          Path(p["output_path"]).stem + "_cover.jpg").is_file(),
                      "error": (p["assets"] or {}).get("error"),
                      "stage": (p["assets"] or {}).get("stage"),
                      "style": (p["assets"] or {}).get("style") or "tiktok",
                      "preview": _preview_list(p)} for p in projects],
        "runs": [{**r, "id": str(r["id"]),
                  "steps": {k: v.get("status") for k, v in (r["steps"] or {}).items()}} for r in runs],
        "posts": [{**p, "id": str(p["id"])} for p in posts],
    }


def _preview_list(p: dict) -> list[dict]:
    """The stills of a preview with each scene's narration (for the review grid)."""
    texts = [sc.get("narration", "") for sc in (p.get("scenes") or [])]
    return [{"n": i + 1, "shot": sc.get("shot"), "action": sc.get("action") or "", "sec": sc.get("sec"),
             "text": texts[i] if i < len(texts) else ""}
            for i, sc in enumerate((p["assets"] or {}).get("preview") or [])]


async def _project_file(project_id: uuid.UUID) -> Path:
    pool = await get_pool()
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "SELECT output_path FROM video_projects WHERE id=%s", (project_id,))).fetchone()
    if not row or not row["output_path"]:
        raise HTTPException(404, "chưa có file")
    path = Path(row["output_path"]).resolve()
    if not path.is_relative_to(_projects_root()) or not path.is_file() or path.suffix.lower() not in VIDEO_EXT:
        raise HTTPException(404, "không tìm thấy file")
    return path


@app.get("/api/videos/{project_id}/file")
async def video_file(project_id: uuid.UUID):
    path = await _project_file(project_id)
    return FileResponse(path, filename=path.name)


@app.get("/api/videos/{project_id}/cover")
async def video_cover(project_id: uuid.UUID):
    """The thumbnail make.py writes next to the video (<slug>_cover.jpg); 404 for uploads."""
    path = await _project_file(project_id)
    cover = path.with_name(path.stem + "_cover.jpg")
    if not cover.is_file():
        raise HTTPException(404, "không có ảnh bìa")
    return FileResponse(cover)


# ------------------------------------------------------------------ approvals
@app.get("/api/approvals")
async def list_approvals():
    pool = await get_pool()
    async with pool.connection() as conn:
        rows = await (await conn.execute(
            "SELECT id, tool, input, reason, created_at FROM approvals WHERE status='pending'"
            " ORDER BY created_at")).fetchall()
    return [{**r, "id": str(r["id"])} for r in rows]


@app.post("/api/approvals/{approval_id}/{action}")
async def decide_approval(approval_id: uuid.UUID, action: Literal["approve", "deny"]):
    try:
        run_id = await decide(await get_pool(), str(approval_id),
                              "approved" if action == "approve" else "denied", "web")
    except LookupError as e:
        raise HTTPException(404, str(e))
    return {"resumed_run": run_id}
