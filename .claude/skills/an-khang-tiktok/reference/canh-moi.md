# Yêu cầu mới: tự tra cứu rồi tự dựng cảnh, hình

Đọc file này khi yêu cầu có một thứ chưa có sẵn: bài thi, sân, xe, động tác, biển báo, địa điểm hay quy định mà
`formats.md` (mục "Cảnh 3D có sẵn") chưa liệt kê. Ví dụ: bài thi B mới, xe số tự động, vòng xuyến, đường gồ ghề,
đường sắt, phòng thi lý thuyết, cabin mô phỏng. Video POV A1 được làm đúng theo quy trình này.

## 1. Tra cứu (search) trước khi dựng
Mục đích là đưa cảnh đúng luật và đúng kích thước. Không tra cứu xong thì không viết câu nào về luật và không đặt
kích thước nào cho hình.

**Công cụ**
- Claude Code: `WebSearch` (nếu đang bị hoãn thì nạp bằng ToolSearch `select:WebSearch`) để tìm, rồi đọc nguyên trang
  bằng WebFetch hoặc agent `web-fetch`, đưa kèm câu hỏi cụ thể. claude.ai: dùng công cụ tìm kiếm web có sẵn.
- Đề tài rộng (cả một bộ luật mới, nhiều bài thi) thì dùng skill `deep-research` hoặc
  `social-media-skills:content-research-and-sourcing`.

**Nguồn, ưu tiên từ trên xuống**
1. Văn bản gốc: vbpl.vn, chinhphu.vn / congbao.chinhphu.vn, bocongan.gov.vn, csgt.vn.
2. thuvienphapluat.vn (đọc phần văn bản, đối chiếu lại số hiệu với nguồn 1).
3. Báo chính thống (dùng để biết có gì mới, không dùng làm nguồn duy nhất).

**Cần lấy được**
- Số hiệu văn bản, ngày hiệu lực, điều/khoản. Phân biệt rõ **đang hiệu lực**, **đã ban hành nhưng chưa có hiệu lực**
  và **dự thảo**.
- Trình tự bài thi (bước nào, bật/tắt xi-nhan ở đâu), lỗi và mức trừ điểm, khi nào bị đình chỉ, điểm đạt.
- Kích thước để dựng hình (QCVN về sân sát hạch: bán kính, chiều dài, bề rộng làn, vị trí vạch) và hình dáng vật thể
  (ảnh, video sân thật). Chỉ xem để mô tả lại bằng lời rồi tự dựng, không chép ảnh hay clip của người khác.

**Câu tìm mẫu**
- `quy trình sát hạch <hạng> Thông tư <số>/<năm> các bước`
- `<lỗi> trừ mấy điểm sát hạch <hạng>`
- `QCVN sân sát hạch lái xe kích thước hình số 8 <hạng>`
- `thông tư mới sát hạch lái xe <năm> hiệu lực`

**Quy tắc**
- Một con số chỉ được dùng khi có ít nhất 2 nguồn khớp nhau, hoặc khi đã đọc được trong văn bản gốc.
- Không tìm ra (ví dụ mức trừ điểm cho một lỗi mới) thì ghi "chưa thấy quy định" và không nêu con số. Cũng không suy
  ra từ một lỗi khác.
- Ghi kết quả vào `brand-facts.md`, mục "Luật … đã kiểm chứng": nội dung, số hiệu, ngày hiệu lực, link, ngày tra.
  Điều chưa chắc thì ghi vào mục "CHƯA xác nhận".
- Giá, ưu đãi, dịch vụ của trường không tìm trên mạng: phải hỏi người dùng (xem `brand-facts.md`).
- Trên video, mọi câu về luật đều có dòng nguồn (`Source`: "Theo Thông tư …").

## 2. Dựng cảnh 3D mới
Nên copy từ `engine/film_a1pov.cpp`, vì file này đọc mốc cảnh từ file txt nên đổi giọng đọc không cần build lại.

1. **Chỗ đặt**: thế giới tính theo mét, nhân `MM` (=1000) khi vẽ. Các khu đã có: đường chính x=0, dốc đề-pa x=40,
   bãi ghép ngang x=−40, trường (x=−17, z=−40), sân A1 (x=80, z=−15). Khu mới thì đặt ở chỗ trống (ví dụ x=120,
   hoặc z=+60) để không đè lên khu cũ.
2. **Hình học**: dựng bằng các hàm có sẵn: `patch()` (mặt phẳng chia lưới, dùng cho sân và vạch sơn), `ringArc()`
   (vạch cong), `s.box`, `s.grid`, `s.pipe`, `s.egg`, `s.lathe`, `pole()`, `cone()`. Vật liệu thì dùng các giá trị
   trong `enum Material` (`stage.hpp`). Đặt kích thước đúng như số đã tra ở bước 1, rồi ghi số đó và nguồn vào comment
   đầu file.
   - Chỉ cảnh này dùng thì viết trong `film_<ten>.cpp`. Nhiều video sẽ dùng (xe, biển, sân) thì viết vào `props.inc`.
   - Mặt phẳng lớn phải chia lưới nhỏ (xem `lessons.md`). Không sửa khung `stage.hpp` / `theatre.hpp`.
3. **Kiểu 3D mới** (ánh sáng, chất liệu, ống kính): tìm trong thư viện cpp-3d-styles mà `setup.sh` đã tải:
   `python3 -I styles.py find "<mô tả>"` → `show <số>` → `extract <số> <thư mục>`. Chỉ lấy kỹ thuật đưa vào code.
4. **Camera**: viết `camScene()` cho từng cảnh. Chủ thể phải nằm trong vùng trống giữa khung, camera không được đi
   xuyên qua cây hay nhà, `blur` để thấp. POV thì dùng `lens` khoảng 1 và mắt cao 1,5–1,6 m.
5. **Build + thử**: thêm một dòng `g++ $F film_<ten>.cpp -o render_<ten>` vào `engine/build.sh`. Mỗi cảnh dựng thử
   1 khung:
   ```bash
   ./render_<ten> 540 960 <khung> 1 | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 540x960 -i - -frames:v 1 thu_<khung>.png
   ```
   Máy không có ffmpeg (ví dụ Mac chưa cài) thì ghi ra PPM:
   `(printf "P6\n540 960\n255\n"; ./render_<ten> 540 960 <khung> 1) > thu.ppm`, rồi mở hoặc đổi sang PNG
   (`sips -s format png thu.ppm --out thu.png`).
   Ghép các ảnh thử lại thành một tấm, xem rồi sửa. Khi ổn thì chạy `sh render_plate.sh render_<ten> <tổng khung> plate.mp4`.

## 3. Hình ảnh, icon, biểu tượng
- Icon và hình minh hoạ trong video thì vẽ bằng SVG trong Remotion (như `Gift`, `Blinker`, `Minus5`). Không dùng emoji.
- Biển báo, vạch, hình sân thì vẽ đúng theo QCVN 41 / văn bản đã tra, không vẽ theo trí nhớ.
- Ảnh cần dựng nhanh (cover, thumbnail): lấy một khung từ plate 3D hoặc dùng `npx remotion still`. Công cụ tạo ảnh AI
  (skill `social-media-skills:nano-banana`, `cellcog:image-generation-cellcog`) chỉ dùng cho ý tưởng và nền phụ. Không
  dùng để làm logo, giấy tờ, chứng chỉ hay ảnh "học viên thật".

## 4. Sau khi xong: lưu lại để lần sau dùng tiếp
- `formats.md`: thêm mẫu video mới (file, cảnh, bố cục). Cập nhật cả mục "Cảnh 3D có sẵn" (khu mới ở đâu, có gì).
- `brand-facts.md`: các luật vừa kiểm chứng, kèm nguồn.
- `lessons.md`: lỗi mới gặp khi dựng.
