# Mặt tiền dùng chung

Hệ mặt tiền của #478 dùng cho các module trong `tower-parts.glb`, thực hiện H1, H7, A7 và V4 của [tiêu chí mỹ thuật](../product/art-criteria.md). Bộ nhà ống trong `street-parts` thuộc #219; hai tháp điểm nhấn dựng lại ở #479.

## Dữ liệu và hình học

`pipeline/facade_layout.py` là phần dữ liệu thuần Python, không cần Blender. `facade_layout(width, height, columns, rows, style, seed, lit_ratio)` nhận kích thước theo mét, số nhịp ngang/dọc, kiểu `curtain`, `punched` hoặc `fins`, hạt giống và tỷ lệ cửa sáng. Các số đo phải hữu hạn và dương; số nhịp là số nguyên, tối đa 64 cột và 128 hàng để chứa mặt cong và tháp 81 tầng, tỷ lệ nằm trong `0..1`. Hạt giống dùng hàm băm 32 bit, không dùng trạng thái ngẫu nhiên toàn cục. Số ô sáng được làm tròn gần nhất theo tỷ lệ; cùng tham số luôn cho cùng vị trí và màu.

`pipeline/facade_grid.py` nhận cùng dữ liệu để dựng vào `HeroPart`. Mặt tiền trải theo trục X/Z trong Blender, hướng ra +Y. `origin` là tâm ngang ở chân mặt, `rotation` là ma trận xoay 3×3 và `frame_depth` là khoảng lùi kính, mặc định 0,12 m. Khung có mép vát, mặt tường nằm sau khung, kính nằm sau mặt tường. Lam dọc đứng giữa khe hai cột ô, chạy từ sau mặt tường ra trước khung một đoạn `fin_projection` (mặc định 0,035 m, dùng cho các module tháp vì mặt tiền chỉ cách mép module 5 cm). Module góc bo chia thành các mặt theo dây cung, giữ cùng số mặt và nhịp cửa ở hai LOD.

Mỗi ô có vị trí, thứ hạng sáng và tham số màu. Gần một phần ba ô sáng; một số lấy sắc ấm từ hàng `warm_lamp`, các ô khác lấy hàng `screen` của bộ màu. Không thêm hoặc thay màu trong công thức tiệm. Biến thể `a/b` chọn hai mẫu phân bố theo hạt giống khác nhau. Với mặt tiền mới, tỷ lệ cửa sáng nằm trong dữ liệu mặt tiền; `towerPlan.litRatio` vẫn chọn biến thể bố trí như trước, không phải công tắc phát sáng cho từng ô trong atlas.

## Vật liệu và LOD xa

Bản gần dựng khung và cửa lõm bằng hình học. Bản xa là mặt phẳng lấy cùng bố trí từ atlas được sinh trong bước dựng Blender. Ảnh `facade-index-atlas` không chứa màu cố định của một tiệm: R là tham số ngang của dải màu, G là vị trí hàng bảng màu, B đánh dấu kính và thứ hạng sáng. Vì vậy ba bộ màu dùng chung một atlas, cùng ô sáng và cùng nhịp khi đổi LOD.

`runtime/facade-look.mjs` nhận atlas qua `kitFacadeTexture` rồi tạo `MeshStandardMaterial`. Kính có độ nhám 0,16, metalness 0,18, nhận môi trường từ preset chung với `envMapIntensity` 1,4. Vùng khung/tường trong ảnh xa giữ độ nhám 0,62. Phát sáng cửa dùng `EMISSIVE_SCALE.window.default`, không dùng cường độ neon. Không thêm đèn hoặc môi trường riêng cho mặt tiền.

Cubemap phố hiện chỉ có sắc trời, chưa có hình các biển và đèn trong cảnh. Kính bổ sung một phản chiếu xấp xỉ theo góc nhìn, lấy màu từ `NIGHT_SKY.glow` và hàng màu cửa sổ của công thức, để mặt kính không chìm thành đen. Đây không phải SSR hoặc ảnh phản chiếu chính xác vật thể cạnh kính; không tạo đèn hay chiếu sáng vật khác. Khi có giải pháp phản chiếu môi trường đầy đủ, thay phần xấp xỉ trong cùng vật liệu này.

Vật liệu lấy atlas ở `NoColorSpace`, lọc nearest và không tạo mipmap, vì trộn các chỉ số sẽ chọn sai hàng bảng màu. Hàng màu được đưa về đúng tâm hàng trước khi đọc palette. Ảnh chỉ số phải giữ PNG không mất dữ liệu: bộ khai `dataTextures`, bước xuất dùng định dạng `AUTO` cho bộ đó và cổng kiểm từ chối ảnh chỉ số thành JPEG hoặc trỏ ra tệp ngoài. Các bộ không khai ảnh dữ liệu giữ cách xuất cũ.

## Cách nướng tạm khi #237 chưa chốt

#237 của Kha vẫn đang mở. Bộ tòa tầm trung dùng mặc định tối đa 32 ô 128×128 pixel, gộp trong ảnh 512×1024, tương đương 2 MiB RGBA, không có mip. Một mặt 4×8 m có mật độ 32×16 pixel/m; đây là mặt nạ bố trí cho LOD xa, không phải chuẩn mật độ lightmap công trình. Mặt che khuất vẫn dùng AO 2048 và cách nướng hiện có trong `hero_kit.py`.

Khi #237 chốt, thay kích thước ô/atlas và bước nướng qua giao diện bố trí này; sinh lại cả bản gần và xa, cập nhật stamp và kiểm lại hình. Không giữ một bộ quy định mật độ riêng cạnh chuẩn của Kha. Cách nướng tạm này được #478 cho phép khi #237 chưa xong.

## Xem và kiểm

Ba mẫu ví dụ trong lab khai ở `FACADE_EXAMPLES` của `facade_layout.py`, mỗi mẫu một hạt giống riêng. Để ba kiểu đọc ra khác nhau, kính liền lùi kính nông 0,06 m, cửa sổ lõm lùi 0,3 m, lam dọc nhô 0,3 m. `check_distinct_examples` báo lỗi khi hai mẫu dùng chung hạt giống hoặc chung bố cục ô sáng, nên ba tấm không thể trùng nhau như trước #813.

Trong lab chọn **Ba kiểu mặt tiền**, hoặc **Mặt tiền kính**, **Mặt tiền cửa sổ lõm**, **Mặt tiền lam dọc**. Mỗi bộ có nhân vật đứng cạnh. Thêm `lighting=street-night` để dùng bộ ánh sáng phố đêm; các bộ ghép dùng LOD theo khoảng cách đã khai. Ba toà tầm trung dùng hệ mặt tiền này và tiếp tục chịu [ngân sách hiệu năng](./performance-budget.md).

Chạy `python -m unittest discover -s packages/game-assets/pipeline -p facade_layout_test.py` để kiểm bố trí, hạt giống, tỷ lệ và các biên. Bộ test Node kiểm vật liệu và ảnh dữ liệu. Workflow `assets` tải GLB thật, kiểm PNG cùng atlas dùng cho cả hai LOD và chặn ngân sách tòa. PR vẫn cần ảnh lab ba góc, ảnh phố đêm và người dẫn dắt duyệt theo ADR-0044.

Hai tháp #479 cấu hình cùng `FacadeAtlas` thành 8 ô 256×256 trong ảnh 1024×512, vẫn 2 MiB RGBA. `facade_patch` lấy từng đoạn của một bố trí toàn thân để các đoạn cong, các bậc lùi và hai LOD giữ nhịp tầng/ô sáng. Khung thấp và thanh chia ô dùng hình học gần, còn xa dùng chỉ số cùng ảnh; xem [Tỷ lệ và mặt tiền hai tháp](./landmark-proportions.md).
