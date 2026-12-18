# Mẹo đề-pa & ghép ngang: phân tích video gốc và dàn ý triển khai

Video gốc: `Meo de-pa ghep ngang.mp4` (47,9 s, 1080×1920, 30 fps, có tiếng). Đây là bản dựng từ mẫu
`MeoDePaGhepNgang` trong skill an-khang-tiktok (`remotion/src/depa/MeoDePaGhepNgang.tsx`), nên logo và số Zalo
trong bản này vẫn là chữ giữ chỗ ("LOGO", "09xx xxx xxx").

`script.json` là **bản 2** (mục 6, theo skill tiktok-script + hook-writer), dán thẳng vào tab "Từ kịch bản" được.
`script-v1.json` là bản 1 (mục 3).

## 1. Video gốc hay ở đâu

| Giây | Cảnh | Góc 3D | Chữ trên màn hình | Vì sao giữ chân người xem |
|---|---|---|---|---|
| 0–5 | Mở đầu | Xe tập lái chạy về phía camera | "2 BÀI HAY RỚT NHẤT SA HÌNH HẠNG B" · "ĐỀ-PA & GHÉP NGANG" (đỏ) · "Thầy chỉ mẹo qua bài không mất điểm" | Nêu **nỗi sợ** (rớt) + **lời hứa** (mẹo) trong 2 giây đầu, chữ to 3 tầng màu |
| 5–19 | Bài 3 đề-pa | Xe leo dốc, dừng ở vạch | 4 lỗi hiện lần lượt: 3 thẻ TRƯỢT đỏ, 1 thẻ −5 ĐIỂM vàng, rồi 3 bước xanh đánh số | **Lỗi trước, cách làm sau**: người xem thấy mình trong lỗi rồi mới nhận mẹo |
| 19–34 | Bài 8 ghép ngang | Nhìn thẳng từ trên bãi | 4 lỗi (−5/LẦN, −5 ĐIỂM, TRƯỢT) rồi 3 bước | Lặp lại đúng khuôn của bài 3, người xem đã quen cách đọc |
| 34–38 | Cảnh chuyển | Camera bay lên toàn cảnh | "MỐC CĂN MỖI XE MỖI KHÁC" · "Phải tập trên XE CHIP trước ngày thi!" | Câu **nối từ mẹo sang lý do phải đi học**, không nhảy thẳng vào quảng cáo |
| 38–43 | Ưu đãi | Bay qua sân | "KHÓA KHAI GIẢNG 20/12" · "ĐÓNG TRƯỚC 2 TRIỆU" · 2 ô quà · điều kiện | Con số cụ thể, quà nhìn thấy được, có hạn |
| 43–48 | Kêu gọi | Bay về trường | "Muốn thầy kèm 2 bài này?" · "NHẮN ZALO …" · "Lưu video để tập theo nha!" | Câu hỏi gắn với nội dung vừa xem; nút **lưu** giúp video được đẩy |

Kỹ thuật làm nên nhịp:
- **Một ý, một hình:** chữ nói gì thì 3D cho thấy đúng chỗ đó (dốc khi nói đề-pa, bãi khi nói ghép ngang).
- **Chữ hiện theo giọng:** mỗi thẻ lỗi/bước bật ra đúng lúc giọng đọc nhắc tới, cách nhau ~0,7 s, kèm tiếng "pop".
- **Camera không cắt:** chuyển cảnh là camera bay liền mạch (không phát hiện được điểm cắt cứng nào), kèm "whoosh".
- **Ba màu có nghĩa:** đỏ = trượt/khẩn, vàng = trừ điểm, xanh dương = cách làm; trắng = tiêu đề.
- **Khung 6 cảnh cố định:** Hook → Bài A (lỗi → mẹo) → Bài B (lỗi → mẹo) → Cầu nối → Ưu đãi → Kêu gọi.

## 2. Kịch bản sơ sài thiếu gì

Kịch bản đã nhập trên web (một dòng):

> Thầy giáo hướng dẫn bí quyết vượt bài Dừng xe ngang dốc (đề-pa) & ghép xe ngang không mất điểm trên xe thiết bị
> — Đóng trước 2 triệu vào khóa 20/12 để nhận ngay 1h tập xe chip + khám sức khỏe miễn phí (áp dụng riêng B/C1 đến 28/12

| Thiếu | Hệ quả | Cách bù trong dàn ý |
|---|---|---|
| Hook nói về nỗi sợ | Câu đầu là "thầy giáo hướng dẫn…", người xem chưa thấy liên quan tới mình | Mở bằng "2 bài hay rớt nhất" |
| Nội dung "bí quyết" | Hứa bí quyết nhưng không nói bí quyết nào | Mỗi bài: 3–4 lỗi + 3 bước làm |
| Chữ trên màn hình | Chỉ có tiêu đề, lặp lại lời đọc | Tiêu đề ngắn + thẻ lỗi/bước có nhãn TRƯỢT/−5 |
| Cầu nối sang ưu đãi | Từ mẹo nhảy thẳng sang "đóng trước 2 triệu" | "Mốc căn mỗi xe mỗi khác → phải tập xe chip" |
| Lời kêu gọi gắn nội dung | Chỉ có câu hotline chung | "Muốn thầy kèm 2 bài này?" + "Lưu video" |
| Số đọc thành chữ | Giọng AI đọc "20/12", "1h" dễ sai | Viết "hai mươi tháng mười hai", "một giờ" |

## 3. Dàn ý bản 1 (8 cảnh, khoảng 50 giây) — `script-v1.json`

| # | Góc 3D | Lời thầy đọc | Chữ trên màn hình |
|---|---|---|---|
| 1 | `road` | Hai bài sa hình hạng B các bạn hay rớt nhất: đề-pa và ghép ngang. Thầy chỉ mẹo qua bài không mất điểm. | 2 BÀI HAY RỚT NHẤT SA HÌNH HẠNG B · ĐỀ-PA & GHÉP NGANG · Thầy chỉ mẹo qua bài không mất điểm |
| 2 | `depa` | Bài ba, dừng và khởi hành ngang dốc. Dừng quá vạch, tụt dốc quá năm mươi phân, hay quá ba mươi giây chưa qua vạch là trượt. Dừng cách vạch quá năm mươi phân thì bị trừ năm điểm. | BÀI 3: ĐỀ-PA · Dừng quá vạch (TRƯỢT) · Tụt dốc quá 50 cm (TRƯỢT) · Quá 30 giây chưa qua vạch (TRƯỢT) · Dừng cách vạch quá 50 cm (−5 ĐIỂM) |
| 3 | `depa` | Mẹo của thầy: dừng sát vạch, kéo phanh tay. Nhả côn tới điểm bám, giữ ga đều. Rồi hạ phanh tay, lên dốc nhẹ nhàng. | MẸO ĐỀ-PA · ✓ Dừng sát vạch, kéo phanh tay · ✓ Nhả côn tới điểm bám, giữ ga đều · ✓ Hạ phanh tay, lên dốc nhẹ nhàng |
| 4 | `parking` | Bài tám, ghép xe ngang vào nơi đỗ. Bánh xe đè vạch bị trừ năm điểm mỗi lần, quá hai phút cũng bị trừ. Còn thân xe nằm ngoài ô là trượt. | BÀI 8: GHÉP NGANG · Bánh xe đè vạch (−5 / LẦN) · Quá 2 phút (−5 ĐIỂM) · Kết thúc còn thân xe ngoài ô (TRƯỢT) |
| 5 | `parking` | Chỉnh gương chúc xuống cho thấy vạch. Lùi thật chậm, nhìn đủ hai gương. Sắp đè vạch thì dừng, tiến lên nắn lại. | MẸO GHÉP NGANG · ✓ Chỉnh gương chúc xuống thấy vạch · ✓ Lùi thật chậm, nhìn đủ 2 gương · ✓ Sắp đè vạch: dừng, tiến lên nắn lại |
| 6 | `intro` | Mà mốc căn mỗi xe mỗi khác, nên các bạn phải tập trên xe chip trước ngày thi. | MỐC CĂN MỖI XE MỖI KHÁC · Phải tập trên XE CHIP trước ngày thi |
| 7 | `school` | Khóa khai giảng hai mươi tháng mười hai. Đóng trước hai triệu, tặng ngay một giờ tập xe chip và khám sức khỏe miễn phí. Áp dụng riêng hạng B và C1, đến hết hai mươi tám tháng mười hai. | KHÓA KHAI GIẢNG 20/12 · ĐÓNG TRƯỚC 2 TRIỆU · ✓ Tặng 1 giờ tập xe chip · ✓ Khám sức khỏe miễn phí · Áp dụng riêng hạng B, C1 · đến hết 28/12 |
| 8 | `school` | Muốn thầy kèm hai bài này, nhắn Zalo cho thầy theo số này nhé. Nhớ lưu video lại để tập theo. | Muốn thầy kèm 2 bài này? · NHẮN ZALO 0888 212 488 · Lưu video để tập theo nha! |

Caption: "2 bài sa hình hạng B hay rớt nhất: đề-pa và ghép ngang. Lưu lại để tập theo nha!" + dòng ưu đãi + hotline.

## 4. Cần trường xác nhận trước khi đăng

- **Mức trừ điểm và điều kiện trượt** ở cảnh 2 và 4 (50 cm, 30 giây, 2 phút, −5 điểm): lấy từ video gốc, chưa đối chiếu
  văn bản đang hiệu lực (TT 108/2026 từ 1/7/2026). brand-facts ghi rõ mọi mức phạt/trừ điểm phải kiểm lại.
- Ưu đãi (khai giảng 20/12, đóng trước 2 triệu, 1 giờ xe chip + khám sức khỏe, B/C1, đến 28/12) khớp đợt 12/2026 trong
  brand-facts.
- Dùng giọng AI → bật nhãn "nội dung AI" khi đăng TikTok.

## 5. Renderer An Khang 3D chưa làm được những gì so với video gốc

| Video gốc có | Hiện tại | Ghi chú |
|---|---|---|
| Hook 3 tầng chữ to, nghiêng, nhiều màu | 1 ô tiêu đề xanh + pill + dòng phụ | Gần đúng, kém nổi bật |
| Thẻ bước đánh số ①②③ nền xanh dương | Dòng tick xanh lá | Đủ ý, khác màu |
| 2 ô quà có hình vẽ | Dòng tick | |
| Đồng hồ đếm 30 s, thước "≤ 50 cm", sơ đồ lùi ghép ngang | Không có | Phần minh hoạ hay nhất của bản gốc |
| Thầy người que | Không có | |
| Tiếng pop/whoosh/hit/còi | Chỉ có nhạc nền | |
| Xe làm đúng động tác (dừng 6 s ở vạch, lùi vào ô) | Xe chạy theo quỹ đạo có sẵn của góc quay | |

## 6. Bản 2 — soát theo social-media-skills (tiktok-script, hook-writer)

### Bản 1 chưa đạt ở đâu

| Tiêu chí của skill | Bản 1 | Sửa ở bản 2 |
|---|---|---|
| Hook ~1 giây, đủ 3 kênh (lời + chữ + hình) | Lời mở dài 20 từ; hình là xe chạy trên đường, chưa liên quan | 12 từ, mở thẳng trên dốc đề-pa, chữ "ĐỀ-PA HAY BỊ TỤT DỐC? / SAI THỨ TỰ NÀY" |
| Hook phải đúng sự thật | "2 bài hay rớt nhất" là nhận định chưa có số liệu | Hook là một lỗi cụ thể mà video sửa ngay (thứ tự côn – phanh tay) |
| Vòng mở (open loop), giữ lời giải tới sau | Lời giải đưa ngay | Cảnh 1 nêu "sai thứ tự", cảnh 3 mới đưa "đúng thứ tự" |
| Gợi lại giữa video | Không có | Cảnh 4 "Còn ghép ngang:" mở ý thứ hai |
| Video lặp liền mạch / lý do xem lại | Kết ở bảng hiệu, không nối về đầu | Cảnh cuối quay lại dốc đề-pa và nhắc lại đúng câu hook ("nhả côn tới điểm bám rồi mới hạ phanh tay") |
| TikTok, không phải quảng cáo | Ưu đãi đọc như thông báo, 2 cảnh | Một cảnh, giọng nói chuyện ("đóng trước hai triệu được tặng…") nối từ "phải tập xe chip" |
| Không có khoảng chết | Thẻ "−5 điểm" của đề-pa không được đọc, hiện lệch nhịp | Bỏ; mọi thẻ hiện đúng chữ giọng đọc |
| Từ khoá TikTok (nói + chữ + caption) | Có một phần | "đề-pa", "ghép ngang", "sa hình hạng B" ở cả lời, chữ và caption |
| Bình luận | Không có lời mời | Caption hỏi "Bạn sợ bài nào hơn, đề-pa hay ghép ngang?" |

### Chấm hook (hook-writer: Gap · Cụ thể · Đúng · Vừa 3 giây · Giọng · Kéo, mỗi mục 0–2; "Đúng" và "Kéo" là điều kiện bắt buộc)

| Hook | Cơ chế | Điểm | Ghi chú |
|---|---|---|---|
| **Đề-pa mà hạ phanh tay trước khi nhả côn là tụt dốc liền.** | Lỗi sai | **11/12** | Chọn: lỗi cụ thể ai cũng sợ, video trả lời ở cảnh 3 |
| Đề-pa dừng ở vạch rồi, làm sao lên dốc mà không tụt? | Câu hỏi | 9 | Hay nhưng kém cụ thể hơn |
| 2 bài hay rớt nhất sa hình hạng B: đề-pa và ghép ngang. | Gọi tên nỗi sợ | 8 | "Hay rớt nhất" chưa có nguồn, trượt điều kiện "Đúng" một phần |
| Bạn nào sắp thi sa hình hạng B, lưu video này lại. | Gọi đúng người | 7 | Không mở khoảng trống |
| Tụt dốc quá 50 phân là trượt luôn. | Hậu quả | 8 | Dựa vào mức phạt chưa xác nhận |

### Bảng sản xuất (khoảng 45–55 giây, tuỳ độ dài giọng đọc)

| # | Góc 3D | Chữ trên màn hình | Lời đọc | Âm thanh |
|---|---|---|---|---|
| 1 | Dốc đề-pa | ĐỀ-PA HAY BỊ TỤT DỐC? · SAI THỨ TỰ NÀY | Đề-pa mà hạ phanh tay trước khi nhả côn là tụt dốc liền. | hit ở khung đầu |
| 2 | Dốc đề-pa | BÀI 3: ĐỀ-PA · Dừng quá vạch / Tụt dốc quá 50 cm / Quá 30 giây chưa qua vạch (TRƯỢT) | Bài ba, đề-pa. Dừng quá vạch, tụt dốc quá năm mươi phân, hay quá ba mươi giây chưa qua vạch là trượt. | pop mỗi thẻ |
| 3 | Dốc đề-pa (camera đi tiếp) | ĐÚNG THỨ TỰ · ① Dừng sát vạch, kéo phanh tay ② Nhả côn tới điểm bám, giữ ga đều ③ Rồi mới hạ phanh tay, lên dốc | Đúng thứ tự là: dừng sát vạch, kéo phanh tay. Nhả côn tới điểm bám, giữ ga đều. Rồi mới hạ phanh tay, lên dốc. | pop mỗi bước |
| 4 | Bãi ghép, nhìn từ trên | BÀI 8: GHÉP NGANG · Bánh xe đè vạch (−5/LẦN) · Quá 2 phút (−5 ĐIỂM) · Thân xe ngoài ô (TRƯỢT) | Còn ghép ngang: bánh xe đè vạch trừ năm điểm mỗi lần, quá hai phút cũng trừ, thân xe nằm ngoài ô là trượt. | whoosh vào cảnh, pop |
| 5 | Bãi ghép | MẸO GHÉP NGANG · ① Chỉnh gương chúc xuống thấy vạch ② Lùi thật chậm, nhìn đủ 2 gương ③ Sắp đè vạch: dừng, tiến lên nắn lại | Mẹo của thầy: chỉnh gương chúc xuống cho thấy vạch. Lùi thật chậm, nhìn đủ hai gương. Sắp đè vạch thì dừng, tiến lên nắn lại. | pop mỗi bước |
| 6 | Bay lên toàn cảnh | MỐC CĂN MỖI XE MỖI KHÁC · Tập trên đúng XE CHIP trước ngày thi | Mà mốc căn mỗi xe mỗi khác, nên phải tập trên đúng xe chip trước ngày thi. | whoosh |
| 7 | Bảng hiệu trường | KHAI GIẢNG 20/12 · ĐÓNG TRƯỚC 2 TRIỆU · quà: 1 giờ tập xe chip, khám sức khỏe · Riêng hạng B, C1 · đến hết 28/12 | Lớp khai giảng hai mươi tháng mười hai, đóng trước hai triệu được tặng một giờ tập xe chip và khám sức khỏe. Riêng B và C1, tới hai mươi tám tháng mười hai. | hit |
| 8 | Về lại dốc đề-pa (khớp khung 1 để lặp) | Muốn thầy kèm 2 bài này? · NHẮN ZALO 0888 212 488 · Nhớ: CÔN TỚI ĐIỂM BÁM → RỒI MỚI HẠ PHANH TAY | Cần thầy kèm thì nhắn Zalo số này. Lưu lại tập theo, và nhớ: nhả côn tới điểm bám rồi mới hạ phanh tay. | còi nhẹ |

- **Âm thanh:** giọng đọc gốc (HoaiMy) + nhạc nền nhỏ của trường; không dùng nhạc trend có bản quyền cho tài khoản trường.
- **Caption:** câu hook + từ khoá + câu hỏi mời bình luận + ưu đãi + hotline. Hashtag ngách: #depa #ghepngang #sahinhhangb
  #thibanglaixe #hoclaixeoto #truonglaiankhang #tanuyen.
- **Gợi ý thêm (theo skill: TikTok chuộng nội dung "thật"):** nếu có thể, ghép 1–2 giây thầy/cô quay bằng điện thoại ở sân
  thật trước cảnh 7 hoặc thay cảnh 8; bản 3D toàn phần vẫn đăng được nhưng dễ bị coi là quảng cáo.
- Vẫn giữ mục 4: mức trừ điểm cần trường xác nhận; bật nhãn nội dung AI khi đăng.
