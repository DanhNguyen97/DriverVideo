# Bài học rút ra (đọc trước khi làm)

## Mạng & giọng đọc
- Máy cloud VÀ khu làm việc device_bash trên Mac đều chặn speech.platform.bing.com (edge-tts), ElevenLabs, Vbee,
  cellcog.ai, upload Canva. Đừng thử vòng. Cách chạy được: người dùng tự chạy `scripts/tao-giong.sh` trong Terminal
  Mac (thư mục ~/Movies/<tên>/ có lines.txt), rồi Claude lấy file qua device_stage_files.
- edge-tts đôi khi trả `ConnectionClosedBeforeAudio` giữa chừng → script đã có thử lại + nghỉ giữa câu.
- Piper TTS tiếng Việt (v0.0.2) mất thanh huyền/hỏi/ngã/nặng → không dùng.
- Nếu người dùng nói "giữ nguyên giọng đọc" → dùng âm thanh gốc, KHÔNG tạo giọng mới.

## Dựng hình
- Mỗi khung C++ 1080×1920 ≈1,3 s/1 nhân; render 2 nửa song song (`render_plate.sh`) ≈ 16 phút cho 1450 khung.
- Người dùng chê "xung quanh mờ quá": giữ `blur` tilt-shift 0.00015–0.00025, lens maxR 6–7. Cảnh bay trên cao vẫn dễ mờ
  vì sương — giảm `fog` nếu cần.
- Camera đi xuyên cây/nhà: thêm vùng cấm cây trong `inZone()` dọc đường camera; xem lại `houses()`.
- Xe bị cắt khung: tầm nhìn ngang hẹp (lens 2.31) → ở khoảng cách 12 m mới chứa trọn xe 4,5 m; đặt camera vuông góc.
- Tam giác có đỉnh sau camera bị bỏ → mọi mặt phẳng lớn phải chia lưới nhỏ (`patch()`), mặt đất lưới mịn quanh điểm nhìn.

## Remotion
- Chromium: `--browser-executable=/opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell`.
  Nền Three.js cần thêm `--gl=swangle`; nền C++ (OffthreadVideo) thì không.
- File dùng fragment `<>` ở cấp module phải `import React from "react"` (không phải `import type`).
- Ngắt dòng tiêu đề bằng `\n` + `whiteSpace: pre-line`, giữ maxWidth ~940; kiểm tra từ không bị rơi một mình.
- THIẾU BỘ NHỚ (8 GB): không chạy song song render C++ + remotion render + remotion still. Làm lần lượt.
  Tác vụ chạy nền bị dừng nếu phiên tạm nghỉ lâu → kiểm tra file đầu ra, chạy lại nếu thiếu.
- Luôn kiểm tra trên FILE CUỐI: độ dài (ffprobe), âm lượng (volumedetect), 6–8 khung (`scripts/contact_sheet.py`).

## Giao file
- Gửi bằng SendUserFile, rồi chép vào máy Mac (~/Movies/ankhang-vo/) bằng device_commit_files dùng **fileUuid**
  (đường dẫn stagedPath > 25 MB bị lỗi HTTP 400).
- Đặt tên file chỉ chữ/số/khoảng trắng/`-` (vd "Hoc B hay C1 - An Khang 3D.mp4").
- Nhắc bật nhãn "nội dung AI" trên TikTok khi dùng giọng AI.
