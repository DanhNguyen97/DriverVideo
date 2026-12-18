"""An Khang 3D renderer: a 3D plate made for each video + the school's text layer.

Per video:
  1. voice: one edge-tts file per scene (HoaiMy); scene length = voice + a short pause
  2. shots: one 3D place/camera per scene (`scene.shot`, or chosen from the scene's words)
  3. plate: the C++ engine (assets/ankhang3d/film_shots.cpp + the brand pack's world) renders
     the shot list on every CPU core, ffmpeg joins the parts
  4. text: Remotion composition AnKhang3D (assets/ankhang3d/remotion) over the plate, with the voices

Needs the brand pack mounted (an-khang-tiktok skill: engine/, remotion/), g++, ffmpeg, node.
Note: edge-tts sends the narration text to Microsoft's speech service.
"""
from __future__ import annotations

import asyncio
import datetime
import hashlib
import json
import math
import os
import re
import shutil
from pathlib import Path
from typing import Awaitable, Callable

from ..config import settings

FPS = 30
VO_OFFSET = 6           # voice starts this many frames into its scene
TAIL = 18               # pause after the voice before the cut
MIN_SCENE = 75
ASSETS = Path(__file__).resolve().parents[3] / "assets" / "ankhang3d"

SHOTS = {
    "intro": "Toàn cảnh trường và đường",
    "road": "Xe tập lái chạy trên đường",
    "depa": "Dốc đề-pa",
    "parking": "Bãi ghép ngang (nhìn từ trên)",
    "slope": "Bay vòng quanh dốc",
    "truck": "Xe tải C1",
    "hero": "Xe đậu trước trường",
    "school": "Bảng hiệu trường + hotline",
}
_RULES = [
    ("depa", r"đề[\s-]?pa|ngang dốc|tụt dốc|tụt xe|lên dốc|dừng.*dốc|quá vạch|nhả côn"),
    ("parking", r"ghép( xe)? (ngang|dọc)|đỗ xe|lùi|chuồng|nơi đỗ|vào ô"),
    ("truck", r"\bc1\b|xe tải|vận tải|hạng c\b"),
    ("school", r"đăng ký|hotline|zalo|liên hệ|khai giảng|nhắn|gọi|khóa|khoá|ưu đãi|miễn phí|học phí|đóng trước|giảm giá"),
    ("road", r"mưa|đường|chạy|tốc độ|làn|lái|xe số|đèn"),
]
# a related place for the third scene in a row of the same auto-chosen shot, so the camera moves on
_ALT = {"depa": "slope", "slope": "depa", "parking": "hero", "hero": "intro", "road": "intro",
        "truck": "road", "school": "hero", "intro": "road"}
Progress = Callable[[str], Awaitable[None]]


def plan_shots(script: dict) -> list[str]:
    """One shot per scene: the scene's own `shot`, else a match on its words, else a varied default."""
    out: list[str] = []
    fillers = ["hero", "slope", "road", "intro"]
    for i, sc in enumerate(script["scenes"]):
        chosen = sc.get("shot") if sc.get("shot") in SHOTS else None
        if not chosen:
            text = " ".join([sc.get("narration", ""), sc.get("visual", ""),
                             json.dumps(sc.get("items") or [], ensure_ascii=False)]).lower()
            chosen = next((s for s, rx in _RULES if re.search(rx, text)), None)
            if chosen is None:
                chosen = "intro" if i == 0 else next(f for f in fillers if not out or f != out[-1])
                fillers.append(fillers.pop(fillers.index(chosen)))
            elif len(out) >= 2 and out[-1] == out[-2] == chosen:
                chosen = _ALT[chosen]
        out.append(chosen)
    return out


# what the car does in a scene (film_shots.cpp), per place; "" / None = chosen by plan_actions
ACTIONS = {
    "depa": {"climb": "Leo tới vạch", "hold": "Đứng ở vạch", "rollback": "Tụt dốc (lỗi)", "go": "Qua dốc",
             "full": "Leo, dừng, qua dốc"},
    "parking": {"reverse": "Lùi vào ô", "line": "Đè vạch (lỗi)", "park": "Đã vào ô gọn"},
}
_ACT_RULES = {
    "depa": [("rollback", r"tụt"), ("go", r"lên dốc|qua dốc|vượt dốc|nhấn ga|chạy lên|xe đi")],
    # a tip about reversing ("lùi chậm…, sắp đè vạch thì dừng") shows the manoeuvre, not the mistake
    "parking": [("reverse", r"lùi|gương|đánh lái"), ("line", r"đè vạch|chạm vạch|lấn vạch|cán vạch|ra ngoài ô|ngoài ô")],
}


def plan_actions(script: dict, shots: list[str]) -> list[str]:
    """The car's action in each depa / parking scene ('' elsewhere): the scene's own `action`; else what its
    words describe (a mistake, the manoeuvre); else by place in the run of scenes at that course
    (depa: climb … hold … go, or all of it in a lone scene; parking: reverse, then parked)."""
    out: list[str] = []
    for i, (sc, shot) in enumerate(zip(script["scenes"], shots)):
        acts = ACTIONS.get(shot)
        if not acts:
            out.append("")
            continue
        chosen = sc.get("action") if sc.get("action") in acts else None
        if not chosen:
            text = sc.get("narration", "").lower()
            chosen = next((a for a, rx in _ACT_RULES[shot] if re.search(rx, text)), None)
        if not chosen:
            first = i == 0 or shots[i - 1] != shot
            last = i == len(shots) - 1 or shots[i + 1] != shot
            if shot == "depa":
                chosen = "full" if first and last else "climb" if first else "go" if last else "hold"
            else:
                chosen = "reverse" if first else "park"
        out.append(chosen)
    return out


def _digits(s: str) -> str:
    return re.sub(r"\D", "", s)


def _clauses(text: str) -> list[str]:
    """'Dừng xe sát vạch, kéo phanh tay.' -> ['Dừng xe sát vạch', 'Kéo phanh tay']"""
    parts = [p.strip(" .,;:!?…-–—()") for p in re.split(r"(?<=[,.;:!?…])\s+|\s+[—–&+]\s+", text.strip())]
    parts = [p for p in parts if p]
    return [p[0].upper() + p[1:] for p in parts]


_GIFT = re.compile(r"^(tặng|quà)\b|miễn phí", re.I)


def _gift(text: str, sub: object = None) -> dict:
    """'Tặng 1 giờ tập *xe chip*' -> title '1 giờ tập xe chip', sub 'nhận ngay';
    'Khám sức khỏe miễn phí' -> title 'Khám sức khỏe', sub 'miễn phí'."""
    plain = text.replace("*", "")
    title = re.sub(r"^(tặng( ngay)?|quà( tặng)?)\s*:?\s*", "", plain, flags=re.I)
    free = re.search(r"\s*miễn phí\s*$", title, re.I)
    if free:
        title = title[:free.start()]
    title = title.strip() or plain
    return {"text": title[0].upper() + title[1:], "sub": str(sub or ("miễn phí" if free else "nhận ngay")),
            "_text": text}


def overlay_items(script: dict, i: int, voice_frames: int) -> list[dict]:
    """Scene items of the tiktok-style schema -> the An Khang components, with entrance delays."""
    sc = script["scenes"][i]
    hot = _digits(settings.brand_hotline) if settings.brand_hotline else ""
    words = re.findall(r"\w+", sc.get("narration", "").lower())

    cursor = [0]  # cues are searched in order, so a repeated word matches its later use

    def delay_for(it: dict, k: int, n: int) -> int:
        at = str(it.get("at") or "").lower().strip()
        if at and at in words[cursor[0]:]:
            pos = words.index(at, cursor[0])
            cursor[0] = pos + 1
            return VO_OFFSET + int(pos / max(1, len(words)) * voice_frames)
        return 14 + int(k * max(12, voice_frames * 0.6 / max(1, n)))

    raw = [it for it in (sc.get("items") or []) if isinstance(it, dict)]
    mapped: list[dict] = []
    for it in raw:
        t, text = it.get("type", ""), str(it.get("text") or "").strip()
        if t in ("title", "heading"):
            kind = "title"
        elif t == "penalty" or (t in ("card", "step", "row") and it.get("tag")):
            kind = "penalty"
        elif t == "step":
            kind = "step"
        elif t == "gift":
            kind = "gift"
        elif t in ("card", "row", "check"):
            kind = "gift" if _GIFT.search(text) else "row"
        elif t in ("big", "stamp", "pill"):
            kind = "cta" if hot and hot in _digits(text) else "pill"
        elif t in ("chip", "note", "sub"):
            kind = "sub"
        elif t == "cta":
            kind = "cta"
        else:
            continue  # emoji, flag, bar…: no counterpart in this look
        if not text and kind != "cta":
            continue
        entry = {"type": kind, "text": "NHẮN ZALO" if kind == "cta" and (not text or hot in _digits(text)) else text}
        if kind == "penalty":
            entry["tag"] = str(it.get("tag") or "TRƯỢT")
        elif kind == "gift":
            entry.update(_gift(text, it.get("sub")))
        entry["_src"] = it
        mapped.append(entry)

    if not mapped and i > 0:
        # plain line: first clause on the title band, the next ones as tick rows when the voice says them
        parts = _clauses(sc.get("narration", ""))
        if len(parts) > 1 and len(" ".join(parts[1:])) > 8:
            mapped.append({"type": "title", "text": parts[0], "_src": {}})
            for part in parts[1:4]:
                first = re.findall(r"\w+", part.lower())[:1]
                mapped.append({"type": "row", "text": part, "_src": {"at": first[0] if first else ""}})
    if not any(m["type"] == "title" for m in mapped):
        title = script["title"] if i == 0 else sc.get("narration", "").strip().rstrip(".")
        if title and not (mapped and i > 0 and len(mapped) >= 3):
            mapped.insert(0, {"type": "title", "text": title, "_src": {}})
    steps = [m for m in mapped if m["type"] == "step"]
    for n, m in enumerate(steps, 1):
        m["n"] = n
    gifts = [m for m in mapped if m["type"] == "gift"]
    if len(gifts) == 1 and not gifts[0]["_src"].get("type") == "gift":
        # a lone "Tặng …" line reads better as a tick row; the gift boxes come in pairs
        g = gifts[0]
        g.update(type="row", text=g["_text"])
        g.pop("sub", None)
    for m in mapped:
        m.pop("_text", None)
        m["_head"] = m["type"] == "title"
    if i == 0 and {"title", "pill"} <= {m["type"] for m in mapped}:
        # hook: 2-3 stacked tilted stickers, white / red / blue (MeoDePaGhepNgang scene 1)
        tones = {"title": "white", "pill": "red", "sub": "blue"}
        for m in mapped:
            if m["type"] in tones:
                m["tone"] = tones[m["type"]]
                m["type"] = "sticker"
    rest = [m for m in mapped if not m["_head"]]
    for m in mapped:
        src, head = m.pop("_src"), m.pop("_head")
        m["delay"] = 6 if head and not src.get("at") else delay_for(src, rest.index(m) if m in rest else 0, len(rest))
    return mapped


async def _run(cmd: str, cwd: Path | None = None, log: Path | None = None) -> str:
    proc = await asyncio.create_subprocess_shell(cmd, cwd=cwd, stdout=asyncio.subprocess.PIPE,
                                                 stderr=asyncio.subprocess.STDOUT)
    out, _ = await proc.communicate()
    text = out.decode(errors="replace")
    if log:
        with log.open("a", encoding="utf-8") as f:
            f.write(f"$ {cmd}\n{text}\n")
    if proc.returncode != 0:
        raise RuntimeError(f"command failed ({proc.returncode}): {cmd}\n{text[-1500:]}")
    return text


def _sha(*paths: Path) -> str:
    h = hashlib.sha256()
    for p in paths:
        h.update(p.read_bytes())
    return h.hexdigest()[:16]


class AnKhang3DRenderer:
    def __init__(self, pack_dir: str | None = None, work_dir: str | None = None,
                 projects_dir: str | None = None) -> None:
        self.pack = Path(pack_dir or settings.brand_pack_dir or "/brand")
        self.work = Path(work_dir or os.environ.get("ANKHANG3D_WORK", "/data/ankhang3d"))
        self.projects = Path(projects_dir or settings.video_projects_dir)
        self._setup_lock = asyncio.Lock()

    # ------------------------------------------------------------ setup (once, cached)
    async def setup(self, log: Path) -> None:
        async with self._setup_lock:
            eng, rem = self.work / "engine", self.work / "remotion"
            if not (self.pack / "engine" / "world.inc").exists():
                raise RuntimeError(f"brand pack {self.pack} has no engine/world.inc (mount an-khang-tiktok at /brand)")
            # engine: copy the pack's world, add our shot-list film, textures with the hotline, build
            stamp = _sha(ASSETS / "film_shots.cpp", self.pack / "engine" / "world.inc",
                         self.pack / "remotion" / "public" / "logo-ankhang.png") + _digits(settings.brand_hotline)
            if not (eng / ".stamp").exists() or (eng / ".stamp").read_text() != stamp:
                shutil.rmtree(eng, ignore_errors=True)
                shutil.copytree(self.pack / "engine", eng)
                (rem / "public").mkdir(parents=True, exist_ok=True)
                shutil.copytree(self.pack / "remotion" / "public", rem / "public", dirs_exist_ok=True)
                shutil.copy(ASSETS / "film_shots.cpp", eng / "film_shots.cpp")
                await _run(f"python make_textures.py '{settings.brand_hotline or ''}'", eng, log)
                await _run("g++ -std=c++20 -O3 -march=native -ffast-math -fno-math-errno film_shots.cpp -o render_shots",
                           eng, log)
                (eng / ".stamp").write_text(stamp)
            # remotion: the pack's project + our composition
            if not (rem / "node_modules" / "remotion").exists():
                for f in ("package.json", "package-lock.json"):
                    shutil.copy(self.pack / "remotion" / f, rem / f)
                shutil.copytree(self.pack / "remotion" / "scripts", rem / "scripts", dirs_exist_ok=True)
                await _run("npm ci --no-audit --no-fund --loglevel=error && node scripts/sfx.js", rem, log)
            if not all((rem / "public" / "sfx" / f"{n}.wav").exists() for n in ("pop", "whoosh", "hit")):
                shutil.copytree(self.pack / "remotion" / "scripts", rem / "scripts", dirs_exist_ok=True)
                await _run("node scripts/sfx.js", rem, log)
            (rem / "src" / "ankhang3d").mkdir(parents=True, exist_ok=True)
            for f in (ASSETS / "remotion").iterdir():
                shutil.copy(f, rem / "src" / "ankhang3d" / f.name)

    # ------------------------------------------------------------ steps
    async def _voices(self, script: dict, vo: Path, log: Path) -> list[float]:
        import edge_tts
        from mutagen.mp3 import MP3
        vo.mkdir(parents=True, exist_ok=True)
        lengths = []
        for i, sc in enumerate(script["scenes"], 1):
            path = vo / f"{i}.mp3"
            stamp = vo / f"{i}.txt"
            text = sc["narration"].strip()
            if not (path.exists() and stamp.exists() and stamp.read_text(encoding="utf-8") == text + settings.video_voice):
                for attempt in range(1, 5):
                    try:
                        await edge_tts.Communicate(text, settings.video_voice, rate="+12%").save(str(path))
                        break
                    except Exception as exc:  # edge-tts drops connections now and then
                        with log.open("a") as f:
                            f.write(f"tts scene {i} attempt {attempt}: {exc!r}\n")
                        if attempt == 4:
                            raise RuntimeError(f"giọng đọc cảnh {i} lỗi: {exc}") from exc
                        await asyncio.sleep(6 * attempt)
                stamp.write_text(text + settings.video_voice, encoding="utf-8")
            lengths.append(MP3(path).info.length)
        return lengths

    async def _plate(self, shots_file: Path, total: int, out: Path, log: Path) -> None:
        eng = self.work / "engine"
        n = max(1, min(os.cpu_count() or 2, 8, total // 20))  # ~0.3 GB per part (render + x264)
        size = math.ceil(total / n)
        parts = []
        enc = "-c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -threads 1"
        jobs = []
        for k in range(n):
            first, count = k * size, min(size, total - k * size)
            if count <= 0:
                break
            part = out.with_name(f"part_{k:02d}.mp4")
            parts.append(part)
            jobs.append(_run(f"./render_shots 1080 1920 {first} {count} '{shots_file}' | ffmpeg -v error -y -f rawvideo "
                             f"-pix_fmt rgb24 -s 1080x1920 -framerate {FPS} -i - {enc} '{part}'", eng, log))
        await asyncio.gather(*jobs)
        lst = out.with_name("parts.txt")
        lst.write_text("".join(f"file '{p.name}'\n" for p in parts))
        await _run(f"ffmpeg -v error -y -f concat -safe 0 -i '{lst}' -c copy '{out}'", out.parent, log)
        for p in parts:
            p.unlink(missing_ok=True)
        lst.unlink(missing_ok=True)

    def project_dir(self, project_id: str, script: dict) -> tuple[Path, str]:
        """One folder per project (found again by id, so a preview's voices are reused by the render)."""
        from .video import _slug
        slug = f"{_slug(script['title'])}_{project_id[:8]}"
        found = sorted(self.projects.glob(f"*_{slug}_3d"))
        return (found[-1] if found else self.projects / f"{datetime.date.today():%Y-%m-%d}_{slug}_3d"), slug

    async def _prepare(self, project_id: str, script: dict, stage, log_name: str):
        proj, slug = self.project_dir(project_id, script)
        (proj / "out").mkdir(parents=True, exist_ok=True)
        log = proj / log_name
        log.write_text("", encoding="utf-8")
        await stage("Chuẩn bị engine 3D")
        await self.setup(log)
        await stage("Tạo giọng đọc")
        lengths = await self._voices(script, proj / "vo", log)
        shots = plan_shots(script)
        frames = [max(MIN_SCENE, math.ceil(sec * FPS) + VO_OFFSET + TAIL) for sec in lengths]
        actions = plan_actions(script, shots)
        (proj / "shots.txt").write_text("".join(f"{s} {n} {a}".rstrip() + "\n" for s, n, a in zip(shots, frames, actions)))
        scenes, at = [], 0
        for i, n in enumerate(frames):
            scenes.append({"from": at, "dur": n, "voice": f"jobs/{project_id}/vo/{i + 1}.mp3",
                           "items": overlay_items(script, i, math.ceil(lengths[i] * FPS))})
            at += n
        return proj, slug, log, lengths, shots, frames, scenes

    def _props(self, total: int, scenes: list[dict], **extra) -> dict:
        props = {"total": total, "school": settings.brand.upper(), "hotline": settings.brand_hotline,
                 "scenes": scenes, **extra}
        return {k: v for k, v in props.items() if v is not None}

    async def preview(self, project_id: str, script: dict, progress: Progress | None = None) -> list[dict]:
        """One still per scene (3D plate + text layer, every item shown) for review before the render.
        Voices are made here too: they set the timing, and the render reuses them."""
        async def stage(s: str) -> None:
            if progress:
                await progress(s)
        proj, _, log, lengths, shots, frames, scenes = await self._prepare(project_id, script, stage, "preview.log")
        actions = plan_actions(script, shots)
        # the moment to show: shortly after the last item came in, before the scene ends
        at = [sc["from"] + min(sc["dur"] - 1, max([it.get("delay", 0) for it in sc["items"]] + [0]) + 24)
              for sc in scenes]
        out = proj / "preview"
        shutil.rmtree(out, ignore_errors=True)
        out.mkdir()
        await stage(f"Dựng nền 3D ({len(at)} ảnh)")
        eng, rem = self.work / "engine", self.work / "remotion"
        job = rem / "public" / "jobs" / f"{project_id}-preview"
        shutil.rmtree(job, ignore_errors=True)
        job.mkdir(parents=True)
        sem = asyncio.Semaphore(max(1, min(os.cpu_count() or 2, 6)))

        async def plate(i: int, g: int) -> None:
            async with sem:
                await _run(f"./render_shots 1080 1920 {g} 1 '{proj / 'shots.txt'}' | ffmpeg -v error -y -f rawvideo "
                           f"-pix_fmt rgb24 -s 1080x1920 -i - -frames:v 1 '{job / f'{i + 1}.png'}'", eng, log)
        await asyncio.gather(*(plate(i, g) for i, g in enumerate(at)))
        await stage("Ghép chữ")
        props = self._props(sum(frames), [{k: v for k, v in sc.items() if k != "voice"} for sc in scenes],
                            plate="", at=at, stills=[f"jobs/{project_id}-preview/{i + 1}.png" for i in range(len(at))])
        (proj / "preview-props.json").write_text(json.dumps(props, ensure_ascii=False, indent=1), encoding="utf-8")
        seq = proj / "preview" / "seq"
        try:
            await _run(f"npx remotion render src/ankhang3d/index.ts AnKhang3DSheet '{seq}' --sequence "
                       f"--image-format=jpeg --jpeg-quality=85 --props='{proj / 'preview-props.json'}' "
                       "--concurrency=4 --log=error", rem, log)
        finally:
            shutil.rmtree(job, ignore_errors=True)
        files = sorted(seq.glob("*.jp*g"))
        if len(files) != len(at):
            raise RuntimeError(f"xem trước ra {len(files)} ảnh, cần {len(at)}")
        result = []
        for i, f in enumerate(files):
            dest = out / f"{i + 1}.jpg"
            f.rename(dest)
            result.append({"image": str(dest), "shot": shots[i], "action": actions[i], "sec": round(frames[i] / FPS, 1),
                           "voice_sec": round(lengths[i], 1)})
        shutil.rmtree(seq, ignore_errors=True)
        await stage("Chờ duyệt")
        return result

    async def render(self, project_id: str, script: dict, progress: Progress | None = None) -> str:
        async def stage(s: str) -> None:
            if progress:
                await progress(s)
        proj, slug, log, lengths, shots, frames, scenes = await self._prepare(project_id, script, stage, "render.log")
        total = sum(frames)

        await stage(f"Dựng nền 3D ({total} khung)")
        await self._plate(proj / "shots.txt", total, proj / "plate.mp4", log)

        await stage("Ghép chữ và giọng")
        rem = self.work / "remotion"
        job = rem / "public" / "jobs" / project_id
        shutil.rmtree(job, ignore_errors=True)
        (job / "vo").mkdir(parents=True)
        shutil.copy(proj / "plate.mp4", job / "plate.mp4")
        for i in range(len(frames)):
            shutil.copy(proj / "vo" / f"{i + 1}.mp3", job / "vo" / f"{i + 1}.mp3")
        props = self._props(
            total, scenes, plate=f"jobs/{project_id}/plate.mp4",
            music="sfx/music.wav" if (rem / "public" / "sfx" / "music.wav").exists() else None,
            # pop / whoosh / hit / horn from the brand pack's scripts/sfx.js
            sfx=all((rem / "public" / "sfx" / f"{n}.wav").exists() for n in ("pop", "whoosh", "hit", "horn")))
        (proj / "props.json").write_text(json.dumps(props, ensure_ascii=False, indent=1), encoding="utf-8")
        video = proj / "out" / f"{slug}.mp4"
        cover = proj / "out" / f"{slug}_cover.jpg"
        try:
            await _run(f"npx remotion render src/ankhang3d/index.ts AnKhang3D '{video}' --props='{proj / 'props.json'}' "
                       "--codec=h264 --crf=19 --concurrency=4 --log=error", rem, log)
            await _run(f"npx remotion still src/ankhang3d/index.ts AnKhang3D '{cover}' --props='{proj / 'props.json'}' "
                       f"--frame={min(total - 1, 45)} --image-format=jpeg --log=error", rem, log)
        finally:
            shutil.rmtree(job, ignore_errors=True)
        await stage("Xong")
        return str(video)
