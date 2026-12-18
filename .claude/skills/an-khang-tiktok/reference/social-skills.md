# Dùng social-media-skills cho An Khang

106 skill của bộ social-media-skills (v1.0.1, MIT) đã cài sẵn ở `.claude/skills/<tên>/` của project. Skill này
không chép lại chúng: gọi bằng Skill tool theo tên dưới đây. Công cụ chúng nhắc tới (`tools/integrations/…`,
`tools/REGISTRY.md`) nằm ở `.claude/social-media-skills/tools/`.

Mọi skill social đều đọc `brand-profile.md` và `voice.md` trước khi viết. Với An Khang, hai file đó nằm ở
`reference/brand-profile.md` và `reference/voice.md` của skill này — chỉ cho skill social đường dẫn đó thay vì
để nó chạy `brand-profile` hỏi lại từ đầu.

## Dùng skill nào ở bước nào

| Bước trong quy trình An Khang | Skill social | Dùng để |
|---|---|---|
| Lên ý tưởng, lịch đăng | `content-pillars`, `idea-generation-and-ideation`, `content-calendar`, `batch-content-plan`, `seasonal-and-moment-marketing` | Trụ nội dung (mẹo sa hình · thi lý thuyết · giấy tờ · nghề lái B/C1 · đợt tuyển sinh), lịch theo đợt khai giảng, Tết |
| Phân tích video mẫu / video đang chạy tốt | `viral-reverse-engineering`, `competitor-analysis` | Tách hook, nhịp, cấu trúc; không chép clip người khác |
| Viết kịch bản | `tiktok-script` (chính), `short-form-video-script`, `educational-content-and-how-to`, `scripting-and-storyboarding` | Bảng sản xuất theo nhịp: góc 3D · chữ trên màn hình · lời đọc · âm thanh |
| Câu mở đầu | `hook-writer` | 5–10 hook theo cơ chế khác nhau, chấm 6 tiêu chí, chọn 1 |
| Làm lời đọc tự nhiên | `humanizer`, `writing-style-and-tone` | Bỏ giọng văn máy, giữ giọng "thầy – các bạn" |
| Caption, hashtag, từ khoá | `caption-writer`, `hashtag-strategy`, `social-seo` | Caption có từ khoá + câu hỏi mời bình luận + hotline |
| Kiểm tra trước khi đăng | `platform-specs-and-validation`, `tiktok-video-publishing` | Kích thước, độ dài, nhãn nội dung AI, cài đặt bài đăng |
| Sau khi đăng | `reply-and-comment-writer`, `community-management`, `engagement-routine`, `analytics-and-reporting` | Trả lời bình luận theo giọng thầy; đọc số liệu kênh |
| Sự cố | `crisis-and-moderation` | Bình luận tiêu cực, khiếu nại |
| Tăng trưởng kênh | `tiktok-growth`, `profile-optimization` | Hồ sơ kênh, nhịp đăng |

## Luật An Khang thắng luật chung của skill social

1. **Không emoji trong video.** Skill social hay gợi ý emoji/sticker: thay bằng hình vẽ SVG hoặc bỏ.
2. **Hotline 0888 212 488** trong cảnh cuối (hoặc caption) và trong mọi bài đăng.
3. **Không bịa số liệu.** Hook kiểu "90% học viên rớt…" bị loại nếu không có nguồn. Mức phạt, lỗi trừ điểm, luật:
   đánh dấu "cần trường xác nhận" cho tới khi đối chiếu văn bản còn hiệu lực.
4. **Không hứa đậu, không khan hiếm giả.** Ưu đãi, ngày khai giảng chỉ lấy từ `brand-facts.md` hoặc hỏi trường.
5. **Số trong lời đọc viết bằng chữ** (giọng HoaiMy đọc "20/12", "1h" dễ sai).
6. **Đăng bài:** skill social nói tới WoopSocial; project này không dùng WoopSocial. Đăng qua harness
   (`draft_post` → duyệt trên trang web) hoặc người dùng tự đăng. Không tự đăng thay người dùng.
7. **Nhãn nội dung AI** luôn bật khi dùng giọng AI hoặc nền 3D dựng máy.
8. **Nhạc:** giọng đọc + nhạc nền của skill (`sfx/music.wav`); không dùng nhạc trend có bản quyền cho tài khoản trường.

## Khuôn video mẹo sa hình

Ở `video-craft.md` (cùng thư mục): khuôn 8 nhịp, cách ghi `items` / `at` / `shot` cho harness. File đó cũng được harness
nạp vào system prompt của agent viết kịch bản, nên sửa khuôn ở đó là cả người lẫn agent đều dùng bản mới.

## Bộ hashtag đề xuất (cần trường duyệt rồi ghi vào brand-profile.md)

Cố định: `#truonglaiankhang #hoclaixe #tanuyen #binhduong`. Theo chủ đề: `#sahinhhangb #depa #ghepngang
#thibanglaixe #hoclaixeoto #banglaiC1`. Mỗi bài 5–7 tag, ngách hơn là phổ biến.
