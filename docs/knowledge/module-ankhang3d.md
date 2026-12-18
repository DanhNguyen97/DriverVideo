# Module An Khang 3D (kiểu video "An Khang 3D", style `ankhang3d`)

Module dựng video TikTok dọc 1080×1920 cho Trường lái An Khang: mỗi video có nền 3D riêng
(3D plate per video), góc quay (shot / camera) chọn theo từng cảnh của kịch bản, rồi phủ lớp chữ
của trường (logo, ô tiêu đề xanh, dòng tick, dòng lỗi TRƯỢT, pill, ô Zalo + hotline) cùng giọng đọc
HoaiMy và nhạc nền. Thêm ngày 2026-12-17.

## Các file

| File | Vai trò |
|---|---|
| `harness/src/harness/agents/ankhang3d.py` | Renderer `AnKhang3DRenderer`: setup, giọng đọc, plan_shots, dựng nền, ghép chữ |
| `harness/assets/ankhang3d/film_shots.cpp` | Engine C++ dựng nền theo danh sách góc quay (shots.txt) |
| `harness/assets/ankhang3d/remotion/AnKhang3D.tsx` | Composition Remotion `AnKhang3D`: lớp chữ, giọng, nhạc trên nền 3D |
| `harness/assets/ankhang3d/remotion/Root3D.tsx`, `index.ts` | Đăng ký composition (calculateMetadata lấy `total` từ props) |
| `harness/src/harness/agents/video.py` | `module_style()`, `renderer_for(style)`, `render_project` (ghi `assets.stage`), `save_script` (style theo module), `SceneSpec.shot` |
| `harness/src/harness/web/app.py` | `GET /api/shots`, `POST /api/videos/plan`, `POST /api/videos/script` nhận `shots` (style lấy theo module) |
| `harness/src/harness/web/static/index.html` | Dòng "Kiểu video" (theo module), menu góc quay từng cảnh, hiện bước đang dựng |
| `.claude/skills/an-khang-tiktok/engine/` | Brand pack: `world.inc` (thế giới 3D), `stage.hpp`, `theatre.hpp`, `make_textures.py` |
| `.claude/skills/an-khang-tiktok/remotion/` | Brand pack: package.json, fonts Be Vietnam Pro, logo-ankhang.png, scripts/sfx.js |

## Góc quay (shot)

`intro` toàn cảnh trường và đường (orbit cao) · `road` xe tập lái chạy trên đường (bên hông xe) ·
`depa` dốc đề-pa (xe leo dốc, dừng ở vạch) · `parking` bãi ghép ngang nhìn từ trên (top-down) ·
`slope` bay vòng quanh dốc · `truck` xe tải C1 · `hero` xe đậu trước trường (orbit) ·
`school` bảng hiệu trường có hotline.

Tự chọn (`plan_shots`) theo regex trên chữ của cảnh: đề-pa/tụt dốc/tụt xe/quá vạch/nhả côn → depa;
ghép ngang/đỗ xe/lùi/chuồng → parking; C1/xe tải/vận tải → truck; đăng ký/hotline/zalo/khai giảng →
school; mưa/đường/chạy/tốc độ/làn → road; không khớp → intro (cảnh 1) hoặc luân phiên hero/slope/road/intro.
`scene.shot` do người dùng chọn luôn được giữ. Không tự chọn quá 2 cảnh liền cùng góc (`_ALT`:
depa→slope, parking→hero, road→intro, truck→road, school→hero…), để camera không đứng yên.

Kịch bản dạng chữ (`script_from_text` trong web/app.py): mỗi dòng một cảnh, nhưng dòng trên 16 từ được
`split_line` tách ở dấu chấm/gạch ngang, rồi ở & + , và trước "(…" dài, mảnh dưới 4 từ gộp vào cảnh bên cạnh;
nhờ vậy mỗi ý có góc quay riêng. Tiêu đề cắt theo từ (`short_title`). `POST /api/videos/plan` trả cả `scenes`
để phần xem trước trên web khớp cách tách. (Sửa 2026-12-17: trước đó một dòng ~50 từ thành 1 cảnh 14 s, một góc
quay, tiêu đề bị cắt giữa chữ.)

## Quy trình dựng (AnKhang3DRenderer.render)

1. `setup`: copy engine của brand pack vào `/data/ankhang3d/engine`, thêm `film_shots.cpp`,
   `make_textures.py "<hotline>"` (sign.pgm, billboard.ppm, truck.ppm), build
   `g++ -std=c++20 -O3 -march=native -ffast-math film_shots.cpp -o render_shots`; dấu `.stamp`
   (sha của cpp + world.inc + logo + hotline) để chỉ build lại khi đổi. Project Remotion ở
   `/data/ankhang3d/remotion` (`npm ci`, `node scripts/sfx.js`), composition copy vào `src/ankhang3d/`.
2. Giọng: edge-tts `vi-VN-HoaiMyNeural`, rate +12%, một file `vo/N.mp3` mỗi cảnh; lưu lại theo nội dung
   (`N.txt`); thử lại 4 lần khi lỗi `ConnectionClosedBeforeAudio`. edge-tts gửi chữ sang Microsoft.
3. Độ dài cảnh (khung, 30 fps) = max(75, ceil(giọng×30) + 6 + 18). Ghi `shots.txt` dạng `<shot> <frames>`.
4. Nền: `render_shots 1080 1920 <first> <count> shots.txt` xuất RGB thô ra stdout → ffmpeg libx264
   CRF 17; chia tối đa 8 phần song song (~0.3 GB RAM mỗi phần), ffmpeg concat → `plate.mp4`.
   `render_shots 0 0 0 0 shots.txt` chỉ in tổng số khung.
5. Chữ: `props.json` {total, plate, school, hotline, music, scenes[{from, dur, voice, items}]};
   `npx remotion render src/ankhang3d/index.ts AnKhang3D out/<slug>.mp4 --props=...` và
   `remotion still` ra `<slug>_cover.jpg` (khung 45).

Thư mục sản phẩm: `~/Videos/tiktok-video/<ngày>_<slug>_<id8>_3d/` (`vo/`, `shots.txt`, `plate.mp4`,
`props.json`, `render.log`, `out/`). Trạng thái: `video_projects.assets.style`, `assets.stage`
("Chuẩn bị engine 3D", "Tạo giọng đọc", "Dựng nền 3D (N khung)", "Ghép chữ và giọng", "Xong"), `assets.error`.

## Engine C++ (film_shots.cpp)

Dùng `world.inc` của an-khang-tiktok (đơn vị mm, MM=1000, +Y lên, xe chạy −Z; đường chính x=0,
dốc đề-pa BX=40 với hB(u), bãi ghép ngang CX=−40, nhà, cây, đồi) và props từ film_bhayc1.cpp
(wheel, truck có livery, cone, school SCX=−17 SCZ=−40 có billboard). Enum `S_INTRO … S_SCHOOL`
(tiền tố S_ để không trùng `ROAD` của world.inc). `lfOf(type,f)`: số khung từ đầu chuỗi cảnh liền nhau
cùng loại, để xe/camera đi tiếp; `camShot(type,lf)` trả Pose{p,t,off=110,tilt,blur}; `camera2` bay
FLY2=30 khung giữa hai góc khác nhau, cung bay y += sin(πk)·min(10, d·0.25). Actors: roadCar,
truckPose, slopeCar (leo 10–65, đi tiếp 95–145), carC (ghép ngang), HERO, traffic ngược chiều.
`renderFrame2` giữ nguyên ánh sáng/sương/tilt-shift/vignette của An Khang.
Tốc độ đo được: ~0.5 s/khung/tiến trình ở 1080×1920; 736 khung ≈ 1 phút trên 10 CPU.

## Lớp chữ (AnKhang3D.tsx)

Bố cục giống video mẫu: header logo + "TRƯỜNG LÁI AN KHANG" (top 120), ô tiêu đề ở y≈330,
vùng 3D ở giữa, thẻ từ y≈1150 (1060 khi >3 thẻ). Item types: `title`, `row` (tick xanh),
`penalty` (tag TRƯỢT đỏ / −5 ĐIỂM vàng), `pill` (lime), `sub` (trắng), `cta` (ô đỏ "NHẮN ZALO" + hotline).
`*chữ*` tô lime. Vào bằng spring, ra nhanh 9 khung trước khi cắt. Màu: green #1B7A3A, deep #0F4D25,
lime #A3E635, hot #E11D2E. Nhạc `sfx/music.wav` volume 0.08.

`overlay_items` đổi items kiểu tiktok sang kiểu An Khang: heading/title→title; card/step/row
(+tag)→row/penalty; big/stamp/pill→cta nếu chứa hotline, không thì pill; chip/note→sub; bỏ emoji/flag/bar.
Cảnh 1 không có title → tiêu đề video. Dòng chữ thường: vế đầu (trước dấu phẩy/chấm) lên tiêu đề,
các vế sau thành dòng tick, hiện khi giọng đọc tới chữ đầu của vế (`at`, tìm theo thứ tự).

## Cấu hình và cách dùng

- `HARNESS_BRAND_MODULE=ankhang` bật module này cho cả trang web và pipeline AI; để trống hoặc module khác thì dựng
  "Chữ động" (remotion). `HARNESS_RENDERER=storyboard` thắng cả hai (test). Trang web không còn ô "Kiểu video"
  (bỏ ngày 2026-12-17); `GET /api/shots` trả `style` của module.
- Cần brand pack mount ở `/brand` (`BRAND_PACK=../.claude/skills/an-khang-tiktok`), g++, ffmpeg (đã thêm vào Dockerfile), node.
- Python deps thêm: edge-tts, mutagen, pillow, fonttools[woff].
- API: `POST /api/videos/script {text, shots:[null,"depa",…]}`; `POST /api/videos/plan {text}` → shots tự chọn;
  `GET /api/shots`; `POST /api/videos/{id}/render` để dựng lại (giọng đã có được dùng lại).
- Test: `tests/test_web.py` (plan_shots, overlay_items, shot không hợp lệ → 400, renderer theo module).

## Kiểm chứng (2026-12-17)

Video thử "Mẹo đề-pa không tụt dốc" (5 cảnh, shots depa, depa, slope, depa, school): 24,5 s,
1080×1920, 30 fps, có audio; lần đầu ~5,5 phút (gồm setup + edge-tts thử lại), dựng lại ~3 phút.
Lỗi đã sửa: 4 cảnh liền cùng góc làm camera đứng yên → giới hạn 2; câu dài bị cắt → tách tiêu đề + dòng tick.
Chưa thử: kịch bản 40–60 s, pipeline AI (chưa có API key).

## Xem trước cảnh trước khi dựng video (2026-12-17)

- Web: nút **Xem trước cảnh** (kiểu An Khang 3D) → `POST /api/videos/preview` (cùng thân như `/api/videos/script`),
  status `previewing` → job `preview_video` → `AnKhang3DRenderer.preview()` → status `preview`, `assets.preview`
  = [{image, shot, sec, voice_sec}] mỗi cảnh.
- `preview()`: tạo giọng (để có thời lượng; render sau dùng lại), chọn khung `at` = đầu cảnh + delay của chữ cuối + 24
  (không quá cuối cảnh), dựng nền 3D đúng 1 khung mỗi cảnh (`render_shots … <at> 1`), rồi một lần
  `npx remotion render AnKhang3DSheet --sequence`: khung k của Sheet là video ở khung `at[k]` trên ảnh nền cảnh k
  (dời thời gian bằng `<Sequence from={k - at[k]}>`; `Freeze` không dùng được vì các Sequence con không theo nó).
  8 cảnh mất dưới một phút.
- Duyệt: `GET /api/videos/{id}/preview/{n}` (ảnh), `POST /api/videos/{id}/preview {shots:[null,"parking",…]}` đổi góc
  rồi dựng lại ảnh, `POST /api/videos/{id}/render` (nhận status `preview`) để dựng video.
- Thư mục dự án tìm lại theo id (`project_dir`), nên ảnh xem trước, giọng và video nằm chung một thư mục.
- Sửa từng cảnh khi duyệt (2026-12-18): hộp duyệt lấy kịch bản qua `GET /api/videos/{id}/script`, mỗi cảnh có ô
  lời đọc, danh sách chữ (loại · nội dung · nhãn, thêm/xoá), góc quay, "Bỏ cảnh". Lưu = `POST /api/videos/{id}/preview
  {scenes:[{narration, shot, items, drop}]}` (đủ số cảnh, theo thứ tự): kiểm lại luật thương hiệu (từ cấm, hotline ở
  cảnh cuối hoặc caption), giữ các trường không sửa (size, emoji…), bỏ `at` nếu từ đó không còn trong lời đọc,
  tính lại `duration_s` khi lời đổi, cập nhật hook nếu hook trùng cảnh đầu; rồi dựng lại ảnh.
- Thêm / đổi chỗ cảnh khi duyệt (2026-12-18): mỗi cảnh trong hộp duyệt có "+ Cảnh mới sau cảnh này" và ↑ ↓. Gửi lên
  `scenes` theo thứ tự mới, mỗi cảnh cũ mang `src` (chỉ số trong kịch bản đã lưu), cảnh mới `src: null`; trùng hay
  sai `src` thì 400. Trang chính trả `Cache-Control: no-cache` để không giữ bản giao diện cũ.
- Hành động xe theo cảnh (2026-12-18): `shots.txt` là `<shot> <frames> [action]`. Đề-pa: climb · hold · rollback ·
  go · full; ghép ngang: reverse · line · park. `film_shots.cpp` tính vị trí xe theo từng cảnh, nối từ chỗ cảnh trước
  để lại (U0); trước đây xe chạy một lần cho cả chuỗi cảnh cùng góc nên lệch lời. `Scene.action` do người duyệt
  chọn; để trống thì `plan_actions`: theo lời (tụt → rollback; lên dốc/qua dốc → go; lùi/gương → reverse;
  đè vạch → line), rồi theo vị trí trong chuỗi (đề-pa: climb … hold … go, một cảnh lẻ = full; ghép ngang: reverse
  rồi park). Hộp duyệt có ô "Hành động xe" (chỉ hiện với đề-pa, ghép ngang).
