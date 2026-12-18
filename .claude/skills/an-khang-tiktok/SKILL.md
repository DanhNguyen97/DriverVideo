---
name: an-khang-tiktok
description: Làm video TikTok dọc 3D cho Trường lái An Khang (Tân Uyên) — nền 3D dựng bằng C++, chữ Remotion màu xanh An Khang, giọng HoaiMy hoặc giữ âm thanh gốc, logo + hotline thật. Dùng khi cần video mẹo sa hình, video tuyển sinh B/C1, làm lại video cũ của trường bằng 3D, hoặc viết kịch bản, hook, caption, lịch đăng cho kênh của trường (kết hợp bộ social-media-skills của project).
---

# An Khang TikTok 3D

Skill này đóng gói toàn bộ quy trình đã làm cho Trường lái An Khang: thương hiệu, engine 3D C++,
project Remotion mẫu (2 video), script tạo giọng và các lỗi đã gặp. Trả lời người dùng bằng **tiếng Việt**.

## Đọc trước
1. `reference/brand-facts.md` — thông tin ĐÃ xác nhận (tên, hotline 0888 212 488, logo, màu, font) và những gì
   PHẢI hỏi lại (ngày khai giảng, tiền đóng trước, quà, hạn ưu đãi, mức phạt, câu về luật).
2. `reference/brand-therapy.md` — giọng thương hiệu: xưng "thầy – các bạn", nói như người quen, câu ngắn,
   không hù dọa, không hứa bao đậu, có ít nhất một thông tin hữu ích trước lời kêu gọi. Dòng "(cần trường xác nhận)" chưa phải luật.
3. `reference/formats.md` — hai mẫu video, bố cục, nơi chỉnh thời gian.
4. `reference/lessons.md` — mạng bị chặn, thiếu bộ nhớ, camera, độ nét, cách giao file. Đọc kỹ.
5. `reference/social-skills.md` — dùng skill social nào ở bước nào (tiktok-script, hook-writer, caption-writer…),
   và luật An Khang thắng luật chung của chúng. `reference/video-craft.md` — khuôn video mẹo sa hình (harness cũng nạp file này).
6. `reference/brand-profile.md` + `reference/voice.md` — hồ sơ thương hiệu và giọng theo mẫu của social-media-skills.
   Mọi skill social đọc hai file này trước khi viết; chỉ cho chúng đường dẫn này thay vì chạy `brand-profile` lại.
7. Skill `remotion-best-practices` (đã cài trong `.claude/skills/`, bản chính thức Remotion 4.0.550) — đọc trước khi
   sửa `remotion/` của skill này hoặc `harness/assets/ankhang3d/remotion/AnKhang3D.tsx`.

## Cài đặt (lần đầu trong một phiên)
Copy hai thư mục `engine/` và `remotion/` của skill vào thư mục làm việc, rồi:
```bash
cd remotion && npm install && node scripts/sfx.js          # thư viện + hiệu ứng âm thanh
cd ../engine && pip install --break-system-packages pillow fonttools brotli && python3 make_textures.py && sh build.sh
```
`make_textures.py [hotline]` tạo biển "TẬP LÁI", bảng hiệu trường, hông xe tải từ logo trong `remotion/public/`.

## Quy trình một video
1. **Chốt nội dung với người dùng**: loại video (mẹo sa hình / tuyển sinh / làm lại video cũ), thông tin đợt tuyển
   sinh, giữ giọng gốc hay dùng giọng HoaiMy. Chỉ hỏi những gì chưa có trong brand-facts.
2. **Kịch bản & âm thanh**
   - Viết kịch bản bằng `tiktok-script` + `hook-writer` (đọc `reference/social-skills.md`): chấm nhiều hook, chọn một;
     ra bảng sản xuất theo nhịp (góc 3D · chữ · lời đọc · âm thanh). Chạy `humanizer` cho lời đọc nếu nghe như văn máy.
   - Giọng HoaiMy: viết lời theo giọng An Khang (mỗi cảnh 1 câu, đọc số bằng chữ: "hai mươi tháng mười hai").
     Đặt `lines.txt` + `scripts/tao-giong.sh` vào `~/Movies/<tên-video>/` trên Mac (device_bash, sau khi xin
     quyền thư mục Movies) rồi nhờ người dùng chạy `bash ~/Movies/<tên-video>/tao-giong.sh` trong Terminal.
     Lấy file về bằng device_stage_files, đo bằng `scripts/vo_lengths.sh`.
   - Giữ âm thanh gốc: tách audio + tìm mốc cắt cảnh như trong formats.md.
3. **Thời gian**: chia độ dài cảnh theo giọng (cảnh = giọng + ~0,5 s) hoặc theo mốc cắt gốc. Ghi cùng một bảng
   mốc vào file `.tsx` và file `.cpp`.
4. **Cảnh 3D (C++)**: copy `engine/film_bhayc1.cpp` làm mẫu, sửa `CUT[]`, `camScene()`, xe/props từng cảnh.
   Mỗi cảnh: chủ thể nằm trong vùng trống giữa khung (`off`), camera không xuyên cây/nhà, `blur` thấp (người dùng
   thích nét). Dựng thử 1 khung/cảnh → ghép contact sheet → xem → sửa. Chỉ khi ổn mới
   `sh render_plate.sh render_x <tổng khung> plate.mp4`, chép vào `remotion/public/plate/`.
5. **Lớp chữ (Remotion)**: copy `BHayC1.tsx` hoặc `MeoDePaGhepNgang.tsx`, đăng ký trong `src/Root.tsx`.
   Kiểm tra bằng `npx remotion still` 6–8 khung (logo, chữ không che chủ thể 3D, không ngắt dòng xấu).
   Khi viết hay sửa code Remotion (hiệu ứng, Sequence, Audio, phông, `calculateMetadata`, render still), đọc skill
   `remotion-best-practices` của project (bản chính thức của Remotion); `remotion-motion-graphics` cho chuyển động đẹp hơn.
   Luật An Khang (không emoji, màu, phông Be Vietnam Pro, hotline) vẫn thắng gợi ý chung.
6. **Render** (KHÔNG chạy song song với việc nặng khác):
   `npx remotion render src/index.ts <Id> "out/<Ten>.mp4" --browser-executable=<headless_shell> --codec=h264 --crf=19 --concurrency=2`
7. **Kiểm tra file cuối**: ffprobe độ dài, volumedetect, `scripts/contact_sheet.py` ở 6–8 thời điểm → xem.
8. **Caption & đăng**: `caption-writer` + `hashtag-strategy` (từ khoá, câu hỏi mời bình luận, hotline),
   `tiktok-video-publishing` cho cài đặt bài đăng. Không dùng WoopSocial; người dùng tự đăng hoặc duyệt qua harness.
9. **Giao**: SendUserFile, rồi device_commit_files bằng fileUuid vào `~/Movies/ankhang-vo/`. Báo ngắn gọn: video gì,
   thời lượng, điểm cần trường xác nhận, nhắc nhãn nội dung AI nếu dùng giọng AI.

## Luôn giữ
- Logo + hotline 0888 212 488 trong mọi video; màu xanh An Khang; font Be Vietnam Pro.
- Không tự bịa số liệu, mức phạt, ưu đãi. Điều gì chưa xác nhận → hỏi hoặc ghi rõ "cần trường xác nhận".
- Không dùng emoji trong video (vẽ icon bằng SVG). Không chép nguyên clip của người khác.
- Giấy phép: engine dựa trên petergpt/cpp-3d-styles (MIT, `engine/LICENSE-cpp-3d-styles`); font Be Vietnam Pro (OFL,
  `remotion/public/fonts/OFL-BeVietnamPro.txt`).
