# Agent Harness (Python + PostgreSQL)

Harness 10 tầng để xây video agent, agent tự động đăng bài, v.v.
Spec: `../docs/superpowers/specs/2026-12-17-agent-harness-design.md` · Plan: `../docs/superpowers/plans/2026-12-17-agent-harness.md`

| # | Tầng | Code |
|---|---|---|
| 01 | model API | `src/harness/model/client.py` |
| 02 | system prompt | `src/harness/prompts/registry.py`, `prompts/*.md` |
| 03 | log · trace | `src/harness/observability/tracer.py` → bảng `trace_events` |
| 04 | RAG | `src/harness/rag/retriever.py` (pgvector) |
| 05 | MCP · tools | `src/harness/tools/registry.py`, `tools/mcp_adapter.py` |
| 06 | phân quyền | `src/harness/permissions/policy.py` → `tool_permissions`, `approvals` |
| 07 | prompt injection | `src/harness/security/injection.py` |
| 08 | guardrails | `src/harness/guardrails/checks.py` |
| 09 | prompt caching | `src/harness/caching/request_builder.py` |
| 10 | orchestrator | `src/harness/orchestrator/` (agent loop, queue, workflow, worker) |
| — | agent mẫu | `src/harness/agents/video.py`, `agents/social.py` |

## Chạy

```bash
cp .env.example .env          # điền ANTHROPIC_API_KEY (hoặc dùng `ant auth login` khi chạy ngoài docker)
docker compose up -d db
docker compose run --rm app harness migrate
docker compose run --rm app harness sync-prompts
docker compose run --rm app pytest -q            # 23 test, không cần API key
docker compose up -d app                          # worker
docker compose run --rm app harness workflow video_pipeline \
  '{"brief": "3 mẹo lái xe mùa mưa", "audience": "tài xế trẻ", "platforms": ["tiktok", "facebook"]}'
docker compose run --rm app harness approvals list
docker compose run --rm app harness approvals approve <id>
docker compose run --rm app harness trace <run_id>
```

## Mở rộng

- **Agent mới:** viết `prompts/<name>.md`, đăng ký tool bằng `@registry.tool(risk=...)`, gọi `register_agent(AgentSpec(...))`.
- **Workflow mới:** `register_workflow(Workflow(name, [Step(...), ...]))`.
- **MCP server:** `async with McpServer("fs", "npx", ["-y", "@modelcontextprotocol/server-filesystem", "/data"]) as s: await s.register(registry)`.
- **Đăng bài thật:** implement `Publisher.publish()` cho từng nền tảng và gán vào `PUBLISHERS`.
- **Render video (Remotion):** `HARNESS_RENDERER=remotion` + `TIKTOK_VIDEO_SKILL=<thư mục skill tiktok-video>` trong `.env`.
  Image Docker đã có Node + thư viện Chrome + font tiếng Việt/emoji. Mỗi video ra `~/Videos/tiktok-video/<ngày>_<slug>/out/`
  (bản master cho TikTok/Reels/Shorts, bản WhatsApp ≤ 15.5 MB, ảnh cover). Giọng: `HARNESS_VIDEO_VOICE` (mặc định `vi-VN-HoaiMyNeural`).
  Lưu ý: edge-tts gửi lời đọc tới dịch vụ giọng nói của Microsoft. `HARNESS_RENDERER=storyboard` chỉ ghi JSON (dùng cho test).
- **Embedding:** `HARNESS_EMBEDDER=bge-m3` (mặc định trong `.env`) dùng BAAI/bge-m3 chạy trên CPU trong
  Docker: đa ngôn ngữ, 1024 chiều, tải một lần ~4,3 GB vào volume `/data/hf`, nạp mô hình ~5–10 s mỗi tiến trình.
  `hash` chỉ khớp theo từ, dùng cho test. Mỗi đoạn lưu tên embedder trong `metadata.embedder` và tìm kiếm chỉ
  so với đoạn cùng embedder, nên đổi embedder thì phải nạp lại tài liệu. Embedder khác: implement `Embedder`
  (`dim`, `name`, `embed`); nếu đổi số chiều, thêm migration đổi `documents.embedding`.

## Brand pack (An Khang)

`src/harness/brand.py` loads one brand's book from a skill folder (`reference/brand-facts.md`,
`reference/brand-therapy.md`, and when present `reference/voice.md` (voice guide) and `reference/video-craft.md`
(hook → lỗi → mẹo → cầu nối → ưu đãi → Zalo, from the social-media-skills tiktok-script/hook-writer)) into the system prompt of agents with `brand_pack=True`
(researcher, scriptwriter, social_poster). The hard rules are also checked in code:

| Rule | Where it is enforced |
|---|---|
| Hotline `HARNESS_BRAND_HOTLINE` in the last scene or caption | `save_video_script` (rejects, the agent fixes) |
| Hotline in every post | `draft_post` (`POST_GUARDS`) |
| No "bao đậu" / "cam kết đậu" / "đi cửa sau"… | both |
| No emoji in the video (`HARNESS_BRAND_NO_EMOJI`) | `save_video_script` |
| The hotline is never redacted as a phone number | `PiiRedactor(allow=…)` |

Set in `.env`: `BRAND_PACK` (host folder, mounted at `/brand`), `HARNESS_BRAND_PACK_DIR=/brand`,
`HARNESS_BRAND`, `HARNESS_BRAND_HOTLINE`, `HARNESS_BRAND_NO_EMOJI`. Empty `HARNESS_BRAND_PACK_DIR`
turns it off. The pipeline still renders with the tiktok-video engine; the skill's 3D C++ engine
needs hand-tuned cameras per video and is used from Claude Code, not by the worker.

## Web page

`docker compose up -d app web`, then open http://localhost:8000 (bound to this machine only; no login).

| Tab | What happens | Needs |
|---|---|---|
| Từ kịch bản | One line = one scene; a line over 16 words is split into several scenes at . — & + , (`split_line`) (or VideoScript JSON). Saved with the same checks as `save_video_script` (brand rules included), then a `render_video` job | worker (`app`) running |
| Từ chủ đề (AI viết) | Starts `video_pipeline`: research → script → render → posts (posts wait for approval on the page) | `ANTHROPIC_API_KEY` |
| Tải video lên | Saves the file to `<projects>/uploads/` as a project; optionally asks `social_poster` to draft posts (never publishes) | key only for the posts |

The page also lists videos (play / download / "Dựng lại" after a failure), AI requests, posts and
pending approvals (Duyệt / Từ chối). Code: `src/harness/web/`. Renders retry up to 3 times when
edge-tts drops the connection.


## Chọn renderer theo module

Kiểu video không còn chọn trên trang web: module/brand quyết định, đặt bằng `HARNESS_BRAND_MODULE` trong `.env`.

```
Web "Từ kịch bản" ──► job render_video ──► Worker ──► render_job ──┐
Web "Từ chủ đề"/CLI ─► video_pipeline: research → script → render_step ┤
                                                                     ▼
                     render_project ─► renderer_for(assets.style)
                                         ├─ storyboard   (HARNESS_RENDERER=storyboard, test)
                                         │
                       chưa có module hoặc module khác:
                                         ├─ remotion     "Chữ động" (dùng cho module/brand khác sau này)
                       module ankhang:
                                         └─ ankhang3d ─► AnKhang3DRenderer
```

`save_script` ghi kiểu của module lúc lưu vào `video_projects.assets.style`; dựng lại một video cũ vẫn
theo kiểu đã lưu. Trang web chỉ hiện kiểu đang dùng, và menu góc quay chỉ có khi module là `ankhang`.
An Khang 3D cần `HARNESS_RENDERER=remotion` và brand pack ở `/brand`.

## Kiểu video An Khang 3D

Khi `HARNESS_BRAND_MODULE=ankhang`, mọi video (trang web và pipeline AI) dựng kiểu An Khang 3D,
mỗi video có nền 3D riêng:

1. Giọng HoaiMy cho từng cảnh (edge-tts); độ dài cảnh = giọng + một nhịp nghỉ.
2. Mỗi cảnh một góc quay 3D: `intro` (toàn cảnh trường), `road` (xe chạy), `depa` (dốc đề-pa),
   `parking` (ghép ngang nhìn từ trên), `slope` (bay quanh dốc), `truck` (xe tải C1),
   `hero` (xe đậu trước trường), `school` (bảng hiệu + hotline). Trang web cho chọn từng cảnh;
   để "Tự chọn" thì harness chọn theo chữ trong cảnh (`plan_shots`). Các cảnh liền nhau cùng góc
   thì camera và xe đi tiếp, không nhảy lại.
3. Engine C++ (`assets/ankhang3d/film_shots.cpp` + thế giới `engine/world.inc` của brand pack) dựng
   nền 1080×1920, chia ra tối đa 8 phần chạy song song (~0.3 GB RAM mỗi phần), ffmpeg nối lại.
4. Remotion composition `AnKhang3D` (`assets/ankhang3d/remotion/`) phủ logo, ô tiêu đề xanh,
   dòng tick, dòng lỗi TRƯỢT/−điểm, pill, ô Zalo + hotline, cùng giọng và nhạc nền.

Lần đầu worker tự copy engine + project Remotion vào volume `/data/ankhang3d`, tạo texture có hotline,
build bằng g++ và `npm ci`. Đo trên Docker 10 CPU với video 24,5 giây (5 cảnh): nền 3D ~1 phút,
ghép chữ ~1 phút, giọng đọc 0,5–3 phút (edge-tts hay ngắt kết nối, harness tự thử lại 4 lần;
giọng đã tạo được lưu lại cho lần dựng sau). Sản phẩm ở `~/Videos/tiktok-video/<ngày>_<slug>_3d/`
(`shots.txt`, `plate.mp4`, `props.json`, `render.log`, `out/`).

Trong kịch bản JSON,
mỗi cảnh có thể có `"shot": "depa"`; `items` dùng `heading` (ô tiêu đề), `card`/`step` (dòng tick,
thêm `"tag": "TRƯỢT"` thành dòng lỗi), `big`/`pill`, `chip`. Chữ giữa hai dấu `*` được tô xanh lime.
# DriverVideo
