---
name: an-khang-tiktok
description: Làm video TikTok dọc 3D cho Trường lái An Khang (Tân Uyên) — nền 3D dựng bằng C++ (ô tô, xe tải, POV xe máy A1), chữ Remotion màu xanh An Khang, giọng HoaiMy hoặc giữ âm thanh gốc, logo + hotline thật. Dùng khi cần video mẹo sa hình, video tuyển sinh B/C1, hoặc làm lại video cũ của trường bằng 3D.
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
5. `reference/canh-moi.md` — khi yêu cầu có bài thi, sân, xe, luật hay hình **chưa có sẵn**: tra cứu web (nguồn luật,
   QCVN, kích thước) → ghi nguồn vào brand-facts → tự dựng cảnh 3D / vẽ hình mới → lưu lại vào formats.md.

## Cài đặt (lần đầu trong một phiên) — một lệnh
```bash
sh <thư mục skill>/scripts/setup.sh ~/ankhang-work "0888 212 488"
```
Lệnh này copy `engine/` + `remotion/` + `scripts/` vào thư mục làm việc, `npm install`, tạo hiệu ứng âm thanh,
tạo texture từ logo (biển "TẬP LÁI", bảng hiệu trường, hông xe tải), build 2 renderer C++, và tải thư viện
**cpp-3d-styles** (630 kiểu 3D, MIT) từ GitHub vào `~/ankhang-work/cpp-3d-styles` (chỉ cần khi muốn kiểu mới).

Render trọn một video (nền 3D → chữ + âm thanh → kiểm tra 8 khung):
```bash
sh ~/ankhang-work/scripts/render_video.sh ~/ankhang-work render_bhayc1 1470 plate2.mp4 BHayC1 "Hoc B hay C1 - An Khang 3D"
```

## Skill đi kèm (đã có trong tài khoản, dùng khi cần)
- `humanizer:humanizer` — bước 2: lời đọc và caption (bỏ giọng văn AI). Máy chưa có thì báo người dùng cài; thiếu vẫn làm
  được video, chỉ bỏ qua bước đó.
- `remotion-best-practices`, `remotion-motion-graphics` — khi viết/sửa lớp chữ Remotion.
- `edge-tts` — giọng Microsoft (HoaiMy, NamMinh); nhớ là phải chạy trên Mac của người dùng (xem lessons.md).
- `brandvoice` — khi cần làm lại / mở rộng giọng thương hiệu An Khang.
- `traffic-clip-scout`, `traffic-meme-maker` — tìm ý tưởng từ clip giao thông, làm meme.
- `tiktok-video` — video giải thích có phụ đề từng chữ (khi không cần nền 3D).

## Đổi kiểu 3D bằng thư viện cpp-3d-styles
```bash
cd ~/ankhang-work/cpp-3d-styles
python3 -I styles.py find "tilt-shift miniature road"     # tìm kiểu theo mô tả
python3 -I styles.py show 271                              # xem công thức
python3 -I styles.py extract 271 ~/ankhang-work/study271   # lấy mã nguồn để học kỹ thuật
```
Đã dùng: #271/#612 (tilt-shift mô hình) + #253 (xe sơn bóng). Lấy kỹ thuật (ánh sáng, chất liệu, ống kính) đưa vào
`engine/world.inc`, đừng thay khung `stage.hpp`/`theatre.hpp`. Phần "nhờ GPT duyệt phim" trong repo đó không áp dụng ở đây —
tự kiểm tra bằng contact sheet.

## Quy trình một video
1. **Chốt nội dung với người dùng**: loại video (mẹo sa hình / tuyển sinh / làm lại video cũ), thông tin đợt tuyển
   sinh, giữ giọng gốc hay dùng giọng HoaiMy. Chỉ hỏi những gì chưa có trong brand-facts.
2. **Kịch bản & âm thanh**
   - Giọng HoaiMy: viết lời theo giọng An Khang (mỗi cảnh 1 câu, đọc số bằng chữ: "hai mươi tháng mười hai").
     Đặt `lines.txt` + `scripts/tao-giong.sh` vào `~/Movies/<tên-video>/` trên Mac (device_bash, sau khi xin
     quyền thư mục Movies) rồi nhờ người dùng chạy `bash ~/Movies/<tên-video>/tao-giong.sh` trong Terminal.
     Lấy file về bằng device_stage_files, đo bằng `scripts/vo_lengths.sh`.
   - Trước khi tạo giọng: cho lời đọc (và caption) qua skill `humanizer:humanizer` để bỏ giọng văn AI, rồi đối chiếu
     lại `brand-therapy.md` (xưng "thầy – các bạn", câu ngắn, không hù dọa). Không để Humanizer đổi số liệu,
     hotline, nguồn luật ("Theo Thông tư …") hay các ý "cần trường xác nhận".
   - Giữ âm thanh gốc: tách audio + tìm mốc cắt cảnh như trong formats.md.
3. **Thời gian**: chia độ dài cảnh theo giọng (cảnh = giọng + ~0,5 s) hoặc theo mốc cắt gốc. Ghi cùng một bảng
   mốc vào file `.tsx` và file `.cpp`.
4. **Cảnh 3D (C++)**: cảnh hoặc luật chưa có sẵn thì làm theo `reference/canh-moi.md` trước (tra cứu rồi dựng). Copy `engine/film_bhayc1.cpp` làm mẫu, sửa `CUT[]`, `camScene()`, xe/props từng cảnh.
   Mỗi cảnh: chủ thể nằm trong vùng trống giữa khung (`off`), camera không xuyên cây/nhà, `blur` thấp (người dùng
   thích nét). Dựng thử 1 khung/cảnh → ghép contact sheet → xem → sửa. Chỉ khi ổn mới
   `sh render_plate.sh render_x <tổng khung> plate.mp4`, chép vào `remotion/public/plate/`.
5. **Lớp chữ (Remotion)**: copy `BHayC1.tsx` hoặc `MeoDePaGhepNgang.tsx`, đăng ký trong `src/Root.tsx`.
   Kiểm tra bằng `npx remotion still` 6–8 khung (logo, chữ không che chủ thể 3D, không ngắt dòng xấu).
6. **Render** (KHÔNG chạy song song với việc nặng khác):
   `npx remotion render src/index.ts <Id> "out/<Ten>.mp4" --browser-executable=<headless_shell> --codec=h264 --crf=19 --concurrency=2`
7. **Kiểm tra file cuối**: ffprobe độ dài, volumedetect, `scripts/contact_sheet.py` ở 6–8 thời điểm → xem.
8. **Giao**: SendUserFile, rồi device_commit_files bằng fileUuid vào `~/Movies/ankhang-vo/`. Báo ngắn gọn: video gì,
   thời lượng, điểm cần trường xác nhận, nhắc nhãn nội dung AI nếu dùng giọng AI.

## Luôn giữ
- Logo + hotline 0888 212 488 trong mọi video; màu xanh An Khang; font Be Vietnam Pro.
- Không tự bịa số liệu, mức phạt, ưu đãi. Điều gì chưa xác nhận → hỏi hoặc ghi rõ "cần trường xác nhận".
- Không dùng emoji trong video (vẽ icon bằng SVG). Không chép nguyên clip của người khác.
- Giấy phép: engine dựa trên petergpt/cpp-3d-styles (MIT, `engine/LICENSE-cpp-3d-styles`); font Be Vietnam Pro (OFL,
  `remotion/public/fonts/OFL-BeVietnamPro.txt`).
