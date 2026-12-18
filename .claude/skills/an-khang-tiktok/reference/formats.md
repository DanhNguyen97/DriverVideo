# Hai mẫu video có sẵn (Remotion project trong `remotion/`)

Cả hai: 1080×1920, 30 fps, nền 3D C++ (`public/plate/*.mp4`) + lớp chữ Remotion + âm thanh.

## 1. `MeoDePaGhepNgang` — video mẹo sa hình, giọng HoaiMy (≈48 s)
File: `src/depa/MeoDePaGhepNgang.tsx` (+ `ui.tsx`). Props (Studio/`--props`): soZalo, tenTruong, ngayKhaiGiang,
tienDongTruoc, qua1, qua2, apDung, nhacNen (bật nhạc nền), nenCpp (true = nền C++ plate.mp4, false = nền Three.js).
- Cảnh: Mở đầu → Bài 3 đề-pa → Bài 8 ghép ngang → Cảnh chuyển → Ưu đãi → Kêu gọi. Độ dài cảnh `seg[]`, chuyển cảnh `T=20`.
- Giọng: `public/vo/1..8.mp3`, vị trí câu trong cảnh ở `V{}`. Đổi kịch bản → đo độ dài (`scripts/vo_lengths.sh`)
  → chỉnh `seg[]`/`V{}` → sửa `SEG[]` trong `engine/film_depa.cpp` cho khớp → dựng lại plate.
- Bố cục: chữ nhãn trên (y≈330), khoảng trống 600 px cho cảnh 3D (y≈420–1020), các thẻ lỗi/bước ở dưới.
- Nhạc nền `public/sfx/music.wav` (tạo bằng `node scripts/sfx.js`) volume 0.1, lặp.

## 2. `BHayC1` — video quảng bá theo kịch bản có sẵn, GIỮ NGUYÊN âm thanh gốc (49 s)
File: `src/bhayc1/BHayC1.tsx`. Props: hotline, khaiGiang, traTruoc, uuDai.
- Dùng khi trường đưa một video cũ (2D) và muốn "làm lại bản 3D": tách âm thanh gốc
  (`ffmpeg -i goc.mp4 -vn -c:a aac public/vo2-goc.m4a`), tìm mốc cắt cảnh
  (`ffmpeg -i goc.mp4 -vf "select='gt(scene,0.25)',showinfo" -an -f null - 2>&1 | grep -o "pts_time:[0-9.]*"`),
  đặt `CUT[]` (khung) giống nhau ở `BHayC1.tsx` và `engine/film_bhayc1.cpp`.
- Chép đúng chữ của video gốc theo từng cảnh (lấy 1 khung/giây để đọc). Không tự thêm số liệu.
- Bố cục: header logo + "TRƯỜNG LÁI AN KHANG" (góc trên trái), tiêu đề khung xanh (y≈330), vùng 3D giữa
  (camera `off=110` đặt chủ thể ở y≈850), thẻ/nút ở dưới (y≈1070–1650).
- Thành phần: Title (khung xanh viền trắng), Pill (xanh chanh viền đậm), Sub, Row (thẻ có dấu tick), Gift (ô quà có
  hình vẽ — không dùng emoji), GearH (cần số chữ H), Badge2027, Bubble (thầy người que + lời thoại).

## 3. `A1Pov` — POV thi sa hình xe máy A1, giọng HoaiMy (≈53 s)
File: `src/a1pov/A1Pov.tsx` + `engine/film_a1pov.cpp` (renderer `render_a1pov`). Props: hotline, giaKham.
- Mốc cảnh tính từ độ dài giọng: sửa `VO_LEN[]` trong `.tsx`, rồi ghi cùng mốc vào `engine/cuts3.txt` (8 số, khung).
  Renderer đọc `cuts3.txt` lúc chạy, không cần build lại.
- Cảnh 0–3 là MỘT chặng chạy POV liền mạch (`route()`): xuất phát (xi-nhan trái nhấp nháy) → vòng số 8 rẽ phải trước →
  đường thẳng 18 m → bật xi-nhan phải. Ống kính POV góc rộng (`lens .98`), mắt người lái 1,56 m, xe nghiêng khi vào cua.
- Cảnh 4: góc ngoài, người lái áo xanh chao xe rồi chống chân (chớp đỏ + "−5"). Cảnh 5: toà nhà trường (khám sức khỏe).
  Cảnh 6: kêu gọi Zalo. Có dòng "Theo Thông tư …" trên màn hình cho mọi câu về luật.
- Thành phần mới: ErrorTag (nhãn lỗi đỏ), Blinker (mũi tên xi-nhan nhấp nháy), Minus5, Source (ghi nguồn).
  Dùng gạch nối không ngắt dòng `xi\u2011nhan` để chữ không bị tách.

## Cảnh 3D có sẵn trong thế giới (world.inc)
Đường chính hai làn (x=0), dốc đề-pa có vạch dừng + biển (x=40), bãi ghép ngang có ô vàng + cọc (x=−40),
toà nhà trường có bảng hiệu logo + hotline (x=−17, z=−40), nhà dân, cây, núi xa, xe tập lái vàng biển "TẬP LÁI",
xe gia đình màu tùy chọn, xe tải C1 in logo, xe chạy ngược chiều, cọc cam, sân thi A1 (x=80, z=−15: hình số 8, đường thẳng, vạch cản, chòi, cờ), xe máy POV
(tay lái, gương, đồng hồ, đèn xi-nhan) và xe máy + người lái góc ngoài (`props.inc`, `film_a1pov.cpp`).
Camera hay dùng: bám sau xe, ngang hông xe, toàn cảnh dốc, nhìn thẳng từ trên bãi đỗ, bay vòng trên cao,
quay vòng quanh xe đậu, nâng dần lên bảng hiệu. Chuyển cảnh = camera bay liền mạch (FLY≈30 khung, cung nâng lên).
