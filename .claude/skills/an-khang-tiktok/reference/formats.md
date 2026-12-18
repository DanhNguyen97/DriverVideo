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

## Cảnh 3D có sẵn trong thế giới (world.inc)
Đường chính hai làn (x=0), dốc đề-pa có vạch dừng + biển (x=40), bãi ghép ngang có ô vàng + cọc (x=−40),
toà nhà trường có bảng hiệu logo + hotline (x=−17, z=−40), nhà dân, cây, núi xa, xe tập lái vàng biển "TẬP LÁI",
xe gia đình màu tùy chọn, xe tải C1 in logo, xe chạy ngược chiều, cọc cam.
Camera hay dùng: bám sau xe, ngang hông xe, toàn cảnh dốc, nhìn thẳng từ trên bãi đỗ, bay vòng trên cao,
quay vòng quanh xe đậu, nâng dần lên bảng hiệu. Chuyển cảnh = camera bay liền mạch (FLY≈30 khung, cung nâng lên).
