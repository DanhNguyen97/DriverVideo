"""Video agent: brief -> research -> script -> render -> publish."""
from __future__ import annotations

import asyncio
import datetime
import json
import re
import sys
import unicodedata
from pathlib import Path
from typing import Any, Protocol

from pydantic import BaseModel, ConfigDict, Field

from ..brand import BrandGuard
from ..config import settings
from ..orchestrator.agent import AgentSpec
from ..orchestrator.workflow import Step, StepContext, Workflow, register_agent, register_workflow
from ..tools.registry import ToolContext, ToolError, ToolRegistry


class Scene(BaseModel):
    model_config = ConfigDict(extra="forbid")
    narration: str = Field(description="Voice-over text for this scene")
    visual: str = Field(description="What is on screen: footage, b-roll, text overlay")
    duration_s: float = Field(ge=0.5, le=60)
    shot: str | None = Field(
        default=None,
        description="An Khang 3D style only: the 3D place/camera of this scene, one of intro, road, depa, "
                    "parking, slope, truck, hero, school. Leave empty to choose from the scene's words.")
    action: str | None = Field(
        default=None,
        description="An Khang 3D only, depa/parking shots: what the training car does — depa: climb, hold, "
                    "rollback (the mistake), go, full; parking: reverse, line (the mistake), park. "
                    "Leave empty to choose from the scene's words.")
    items: list[dict[str, Any]] | None = Field(
        default=None,
        description="On-screen elements for the Remotion renderer, e.g. "
                    '{"type": "card", "emoji": "💡", "text": "...", "at": "<a word spoken in this scene>"}. '
                    "Types: title, heading, card, chip, stamp, big, bar, step, emoji, note.")


class VideoScript(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str
    hook: str = Field(description="First 2 seconds; must stop the scroll")
    scenes: list[Scene] = Field(min_length=1)
    caption: str
    hashtags: list[str] = Field(default_factory=list)
    aspect_ratio: str = Field(default="9:16")


class SaveScript(BaseModel):
    model_config = ConfigDict(extra="forbid")
    brief: str
    script: VideoScript


class Renderer(Protocol):
    async def render(self, project_id: str, script: dict) -> str: ...


class StoryboardRenderer:
    """Placeholder renderer: writes the storyboard JSON. Replace with Remotion/ffmpeg."""

    def __init__(self, out_dir: str = "output") -> None:
        self.out_dir = Path(out_dir)

    async def render(self, project_id: str, script: dict) -> str:
        d = self.out_dir / project_id
        d.mkdir(parents=True, exist_ok=True)
        path = d / "storyboard.json"
        path.write_text(json.dumps(script, ensure_ascii=False, indent=2))
        return str(path)


def _slug(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.replace("đ", "d").replace("Đ", "D"))
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:40] or "video"


def to_video_json(script: dict, *, voice: str | None = None, mood: str | None = None,
                  brand: str | None = None) -> dict:
    """VideoScript -> video.json of the tiktok-video engine. Scenes without `items` get a fallback layout."""
    scenes = []
    for i, sc in enumerate(script["scenes"]):
        items = sc.get("items")
        if not items:
            items = ([{"type": "title", "text": script["title"]}] if i == 0
                     else [{"type": "card", "text": sc["visual"]}])
        scenes.append({"say": sc["narration"], "items": items})
    return {
        "voice": voice or settings.video_voice,
        "rate": "+18%",
        "brand": brand or settings.brand,
        "music": {"mood": mood or settings.video_music_mood},
        "scenes": scenes,
    }


class RemotionRenderer:
    """Renders a real MP4 with the tiktok-video engine (Remotion + edge-tts).

    Needs Node + the skill folder, i.e. the harness Docker image. Writes
    <video_projects_dir>/<date>_<slug>_<id>/ with video.json, audio and out/<slug>.mp4.
    Note: edge-tts sends the narration text to Microsoft's speech service.
    """

    TTS_RETRIES = 3

    def __init__(self, skill_dir: str | None = None, projects_dir: str | None = None) -> None:
        self.make_py = Path(skill_dir or settings.tiktok_skill_dir) / "scripts" / "make.py"
        self.projects = Path(projects_dir or settings.video_projects_dir)

    async def render(self, project_id: str, script: dict) -> str:
        if not self.make_py.exists():
            raise RuntimeError(f"{self.make_py} not found: mount the tiktok-video skill (TIKTOK_VIDEO_SKILL)")
        slug = f"{_slug(script['title'])}_{project_id[:8]}"
        proj = self.projects / f"{datetime.date.today():%Y-%m-%d}_{slug}"
        proj.mkdir(parents=True, exist_ok=True)
        (proj / "video.json").write_text(json.dumps(to_video_json(script), ensure_ascii=False, indent=1),
                                         encoding="utf-8")
        for attempt in range(1, self.TTS_RETRIES + 1):
            proc = await asyncio.create_subprocess_exec(
                sys.executable, str(self.make_py), "render", str(proj),
                stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
            out, _ = await proc.communicate()
            log = out.decode(errors="replace")
            (proj / "render.log").write_text(log, encoding="utf-8")
            # edge-tts drops connections now and then; make.py keeps the scenes already voiced
            if proc.returncode == 0 or "ConnectionClosedBeforeAudio" not in log:
                break
            await asyncio.sleep(10 * attempt)
        if proc.returncode != 0:
            raise RuntimeError(f"render failed ({proc.returncode}); see {proj / 'render.log'}:\n{log[-1500:]}")
        return str(proj / "out" / f"{slug}.mp4")


RENDERER: Renderer = RemotionRenderer() if settings.renderer == "remotion" else StoryboardRenderer()


def check_brand(script: VideoScript) -> None:
    """Brand rules on the whole script; the hotline must be in the last scene or the caption."""
    guard = BrandGuard.from_settings(require_hotline=False)
    everything = json.dumps(script.model_dump(), ensure_ascii=False)
    problems = guard.check(everything, {"video": True}).violations
    last = script.scenes[-1]
    end = " ".join([last.narration, json.dumps(last.items or [], ensure_ascii=False), script.caption])
    problems += BrandGuard.from_settings(banned=[]).check(end, {}).violations
    if problems:
        raise ToolError("rejected: " + "; ".join(problems))


def module_style() -> str:
    """Video style set by the brand module: ankhang -> ankhang3d, none/other -> tiktok (Chữ động)."""
    return "ankhang3d" if settings.brand_module.strip().lower() == "ankhang" else "tiktok"


async def save_script(pool, brief: str, script: VideoScript, workflow_run_id: str | None = None) -> dict:
    total = sum(sc.duration_s for sc in script.scenes)
    if total > 180:
        raise ToolError(f"total duration {total:.0f}s exceeds 180s; tighten the script")
    check_brand(script)
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "INSERT INTO video_projects (brief, script, status, workflow_run_id, assets)"
            " VALUES (%s,%s,'scripted',%s,%s) RETURNING id",
            (brief, script.model_dump_json(), workflow_run_id,
             json.dumps({"style": module_style()})))).fetchone()
    return {"project_id": str(row["id"]), "duration_s": total}


def renderer_for(style: str | None):
    """storyboard (HARNESS_RENDERER=storyboard, tests) first; otherwise the project's style, which
    save_script took from the brand module: ankhang3d -> AnKhang3DRenderer, else remotion (Chữ động)."""
    if settings.renderer == "remotion" and (style or module_style()) == "ankhang3d":
        from .ankhang3d import AnKhang3DRenderer
        global _AK3D
        _AK3D = _AK3D or AnKhang3DRenderer()
        return _AK3D
    return RENDERER


_AK3D = None


async def render_project(pool, project_id: str) -> dict:
    async with pool.connection() as conn:
        proj = await (await conn.execute(
            "SELECT id, script, assets FROM video_projects WHERE id=%s", (project_id,))).fetchone()
        if proj is None:
            raise RuntimeError(f"video project {project_id} not found")
    renderer = renderer_for((proj["assets"] or {}).get("style"))

    async def progress(stage: str) -> None:
        async with pool.connection() as c:
            await c.execute("UPDATE video_projects SET assets = assets || jsonb_build_object('stage', %s::text)"
                            " WHERE id=%s", (stage, proj["id"]))

    if hasattr(renderer, "setup"):  # An Khang 3D reports its stages
        path = await renderer.render(str(proj["id"]), proj["script"], progress)
    else:
        path = await renderer.render(str(proj["id"]), proj["script"])
    async with pool.connection() as conn:
        await conn.execute("UPDATE video_projects SET output_path=%s, status='rendered' WHERE id=%s",
                           (path, proj["id"]))
    return {"project_id": str(proj["id"]), "video_path": path, "caption": proj["script"]["caption"],
            "hashtags": proj["script"].get("hashtags", [])}


async def render_job(pool, project_id: str) -> None:
    """Queue handler `render_video`: render and record success or failure on the project."""
    async with pool.connection() as conn:
        await conn.execute("UPDATE video_projects SET status='rendering' WHERE id=%s", (project_id,))
    try:
        await render_project(pool, project_id)
    except Exception as exc:
        async with pool.connection() as conn:
            await conn.execute(
                "UPDATE video_projects SET status='failed', assets = assets || jsonb_build_object('error', %s::text)"
                " WHERE id=%s", (str(exc)[-2000:], project_id))
        raise


def can_preview(style: str | None) -> bool:
    return hasattr(renderer_for(style), "preview")


async def preview_job(pool, project_id: str) -> None:
    """Queue handler `preview_video`: one still per scene, saved in assets.preview; status 'preview'."""
    async with pool.connection() as conn:
        proj = await (await conn.execute(
            "UPDATE video_projects SET status='previewing', assets = assets - 'error' - 'preview'"
            " WHERE id=%s RETURNING id, script, assets", (project_id,))).fetchone()
    if proj is None:
        raise RuntimeError(f"video project {project_id} not found")
    renderer = renderer_for((proj["assets"] or {}).get("style"))

    async def progress(stage: str) -> None:
        async with pool.connection() as c:
            await c.execute("UPDATE video_projects SET assets = assets || jsonb_build_object('stage', %s::text)"
                            " WHERE id=%s", (stage, proj["id"]))
    try:
        if not hasattr(renderer, "preview"):
            raise RuntimeError("kiểu video này chưa có bước xem trước")
        scenes = await renderer.preview(str(proj["id"]), proj["script"], progress)
    except Exception as exc:
        async with pool.connection() as conn:
            await conn.execute(
                "UPDATE video_projects SET status='failed', assets = assets || jsonb_build_object('error', %s::text)"
                " WHERE id=%s", ("Xem trước lỗi: " + str(exc)[-1900:], project_id))
        raise
    async with pool.connection() as conn:
        await conn.execute("UPDATE video_projects SET status='preview', assets = assets || jsonb_build_object("
                           "'preview', %s::jsonb) WHERE id=%s",
                           (json.dumps(scenes, ensure_ascii=False), proj["id"]))


def register_video_tools(registry: ToolRegistry) -> None:
    @registry.tool(risk="write")
    async def save_video_script(args: SaveScript, ctx: ToolContext):
        """Save the final short-video script (scenes, timing, caption). Returns project_id."""
        return await save_script(ctx.pool, args.brief, args.script, ctx.extras.get("workflow_run_id"))


async def render_step(ctx: StepContext) -> dict:
    async with ctx.pool.connection() as conn:
        proj = await (await conn.execute(
            "SELECT id FROM video_projects WHERE workflow_run_id=%s"
            " ORDER BY created_at DESC LIMIT 1", (ctx.workflow_run_id,))).fetchone()
    if proj is None:
        raise RuntimeError("scriptwriter did not save a script")
    return await render_project(ctx.pool, str(proj["id"]))


researcher = register_agent(AgentSpec(name="researcher", prompt="researcher",
                                      tools=["search_knowledge"], effort="medium", brand_pack=True))
scriptwriter = register_agent(AgentSpec(name="scriptwriter", prompt="scriptwriter",
                                        tools=["search_knowledge", "save_video_script"], brand_pack=True))

video_pipeline = register_workflow(Workflow("video_pipeline", [
    Step("research", agent="researcher",
         input_template="Video brief:\n{input[brief]}\n\nTarget audience: {input[audience]}\n"
                        "Research the facts, angles and brand notes needed for this video."),
    Step("script", depends_on=["research"], agent="scriptwriter",
         input_template="Brief:\n{input[brief]}\n\nResearch notes:\n{steps[research]}\n\n"
                        "Write the script and save it with save_video_script."),
    Step("render", depends_on=["script"], fn=render_step),
    Step("publish", depends_on=["render"], agent="social_poster",
         input_template="A new video is ready: {steps[render]}\n"
                        "Draft one native post per platform in {input[platforms]} with the video attached, "
                        "then publish them."),
]))
