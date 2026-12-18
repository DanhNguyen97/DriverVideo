# Engine 3D bằng C++ (An Khang)
Dựng hình nền 3D (plate) 1080×1920, 30 fps, xuất RGB thô ra stdout.
Khung dựng hình `stage.hpp` + `theatre.hpp` lấy từ petergpt/cpp-3d-styles (MIT, xem LICENSE-cpp-3d-styles),
kết hợp kiểu #271/#612 (tilt-shift, bóng tiếp xúc, nắng gắt) và #253 (thân xe liền khối, sơn phản chiếu trời).

- `film_depa.cpp` — video "Mẹo đề-pa & ghép ngang" (1435 khung). Đứng riêng, tự chứa toàn bộ thế giới.
- `world.inc` + `film_bhayc1.cpp` — video "Học B hay C1?" (1470 khung). `world.inc` là thế giới dùng chung
  (đường, dốc đề-pa, bãi ghép ngang, cây, nhà, núi, xe lofted, chất liệu); dùng nó cho mọi video mới.

Thêm video mới: copy `film_bhayc1.cpp`, sửa `CUT[]` (mốc cảnh theo khung), `camScene()` (camera từng cảnh), và
phần "cars" trong `renderFrame2()`. Đơn vị là mm (dùng `MM`), +Y hướng lên, xe chạy về −Z.
Tham số camera `Pose{vị trí, điểm nhìn, off, tilt, blur}`: `off` đẩy điểm nhìn lên/xuống khung (px trên 1920),
`blur` là độ mờ tilt-shift — người dùng thích NÉT, giữ 0.00015–0.00025.
