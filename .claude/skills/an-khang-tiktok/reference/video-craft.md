# Cách làm video TikTok cho An Khang (cho người và agent viết kịch bản)

Rút từ video mẫu `MeoDePaGhepNgang` và skill `tiktok-script` + `hook-writer` (social-media-skills). Harness nạp file
này vào system prompt của agent viết kịch bản. Giọng nói ở `voice.md`, sự thật ở `brand-facts.md`.

## Luật (thắng mọi gợi ý chung)

1. Không emoji trong video. Thay bằng chữ hoặc bỏ.
2. Hotline 0888 212 488 ở cảnh cuối (hoặc caption) và trong mọi bài đăng.
3. Không bịa số liệu ("90% học viên rớt…" là bịa). Mức phạt, lỗi trừ điểm, luật, ưu đãi, ngày khai giảng: chỉ dùng
   khi brief hoặc ghi chú nghiên cứu có; nếu dùng thì người duyệt phải đối chiếu trước khi đăng.
4. Không hứa đậu, không khan hiếm giả, không hù dọa.
5. Số trong lời đọc viết bằng chữ ("hai mươi tháng mười hai", "năm mươi phân", "một giờ"); chữ trên màn hình để số.
6. Mỗi video có ít nhất một mẹo làm được ngay, trước lời kêu gọi.

## Khuôn video mẹo (30–55 giây)

1. **Hook 1–3 giây trên cả 3 kênh:** lời đọc nêu một lỗi hoặc nỗi sợ cụ thể (≤ 14 từ, không chào, không giới thiệu
   trường) + chữ to trên màn hình + mở ngay ở góc quay của bài đó. Hook phải đúng: video trả lời được nó.
2. **Lỗi trước:** 3–4 lỗi, mỗi lỗi một thẻ có nhãn (TRƯỢT, −5 ĐIỂM…), hiện đúng lúc giọng đọc nói tới.
3. **Mẹo sau:** 3 bước đánh số theo đúng thứ tự làm. Hook nêu vấn đề, cảnh này mới trả lời.
4. **Gợi lại giữa video** khi sang ý thứ hai ("Còn ghép ngang:").
5. **Cầu nối** sang lý do phải tập thật (mốc căn mỗi xe mỗi khác → tập trên xe chip), không nhảy thẳng vào quảng cáo.
6. **Ưu đãi một cảnh** (chỉ khi brief có), giọng trò chuyện.
7. **Kêu gọi + lặp:** "nhắn Zalo cho thầy theo số này", "lưu lại tập theo", nhắc lại mẹo chính bằng đúng ý của hook;
   cảnh cuối dùng lại góc quay của cảnh đầu để video lặp liền mạch.
8. **Caption:** câu hook + từ khoá người ta hay tìm (đề-pa, ghép ngang, sa hình hạng B, thi bằng lái…) + một câu hỏi mời
   bình luận + ưu đãi (nếu có) + hotline. 5–7 hashtag ngách, có `#truonglaiankhang`.

Mỗi cảnh một câu đến ba câu ngắn (≤ 16 từ một câu), một ý, một góc quay.

## Ghi vào VideoScript của harness

- `items` theo cảnh: `heading` (tiêu đề ngắn, IN HOA được) · `card` có `tag` ("TRƯỢT", "−5 ĐIỂM", "−5 / LẦN") cho lỗi ·
  `step` cho bước làm · `pill` cho một câu nhấn · `chip` cho dòng phụ · `big` chứa hotline ở cảnh cuối (thành ô "NHẮN ZALO").
- `at`: MỘT chữ (một âm tiết) mà lời đọc của cảnh đó thật sự nói, đúng thứ tự, để thẻ hiện khi giọng đọc tới.
- `*chữ*` trong text được tô xanh chanh: dùng cho 1 từ khoá mỗi cảnh.
- Kiểu An Khang 3D: đặt `shot` cho từng cảnh — `depa` (dốc đề-pa), `parking` (ghép ngang, nhìn từ trên), `road`
  (xe chạy), `truck` (xe tải C1), `slope` (bay quanh dốc), `hero` (xe trước trường), `intro` (toàn cảnh),
  `school` (bảng hiệu + hotline).
- `action` (cảnh `depa` / `parking`, không bắt buộc): xe làm gì trong cảnh — đề-pa `climb` (leo tới vạch), `hold`
  (đứng ở vạch), `rollback` (tụt dốc, minh họa lỗi), `go` (qua dốc), `full`; ghép ngang `reverse` (lùi vào ô),
  `line` (đè vạch, lỗi), `park` (đã vào ô). Cảnh nói về lỗi nào thì cho xe làm đúng lỗi đó.

Ví dụ đầy đủ: `harness/content/2026-12-17-meo-depa-ghep-ngang/script.json`.
