# Thêm một thành phần 3D

Trang này đi từ một issue “Thành phần mới” đến một món xem được trong thư viện. Đọc [nguồn và bộ màu](./game-assets.md), [ADR-0018](../../decisions/ADR-0018-script-generated-asset-sources.md), [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md) và [bảng tiêu chí mỹ thuật](../product/art-criteria.md) trước khi dựng.

## 1. Chốt hợp đồng trước khi dựng

Tạo issue bằng mẫu **Thành phần mới**. Ghi REQ/ADR, mục thư viện, tên bộ GLB, tên ô và biến thể, kích thước tối đa tính bằng mét, mức trần tam giác và bộ ghép có nhân vật hoặc món cũ để soi tỷ lệ. Với ô trên lưới, ghi cả `grid`; với món chắn đường, ghi `collision_main`. Chọn bộ đã có nếu cùng vật liệu và cùng chức năng. Tách nhánh từ `staging` theo số issue.

Trong `packages/game-assets/assets.config.json`, tìm phần tử `kits` có `file` là bộ sẽ sửa. Mỗi ô trong `slots` có `variants`, `maxTriangles`, `size` theo thứ tự **rộng × cao × sâu**, và `anchors` nếu cần. Món tên `<ô>_<biến thể>` phải khớp khai báo; không nâng trần tam giác chỉ để làm qua kiểm tra. Nếu thêm bộ mới, khai `file`, `source`, `generator` khi sinh bằng script, `slots` và các thuộc tính vật liệu theo bộ mẫu gần nhất. Mọi thứ xuất hiện trong thế giới phải có đăng ký này.

## 2. Dựng nguồn và xuất

Tệp có `generator` thì sửa script trong `packages/game-assets/pipeline/`, không sửa tay `.blend`; tệp không có `generator` thì sửa `.blend` trong Blender. Trước khi thay tệp nguồn, chạy `git lfs lock packages/game-assets/source/<tệp>.blend`; nếu người khác giữ lock, trao đổi với họ. Dùng Blender 5.2 theo [hướng dẫn tài sản](./game-assets.md). Không nhập mô hình, texture hay ảnh tham chiếu của bên khác vào repo.

Đặt gốc ở chân món (trừ khi issue chỉ rõ khác), giữ kích thước trong `size`, dùng hàng màu và vật liệu của bộ đang có, tạo điểm neo như khai báo. Với món sinh bằng script, thêm hàm dựng và gọi nó từ `make_*_kit.py`, rồi chạy ở gốc repo:

```sh
pnpm assets:generate <tên-tệp-nguồn-không-có-.blend>
pnpm assets:export
pnpm assets:check
```

Ví dụ `parts-furniture.blend` dùng `pnpm assets:generate parts-furniture`. `assets:export` có thể cập nhật nhiều tệp xuất và `export-stamp.json`; chỉ giữ tệp xuất thuộc nguồn đã sửa, không sửa GLB hay stamp bằng tay. Sinh lại không có `--preview` trước khi commit. Nếu xuất báo thiếu biến thể, kiểm tra tên đối tượng, `variants` và điểm neo; nếu báo vượt trần hoặc khung, sửa hình học rồi sinh lại; nếu báo mặt chồng nhau, tách các mặt trùng trước khi xuất.

## 3. Đăng ký để người khác tìm và soi

Mỗi bộ GLB thuộc đúng một mục trong `packages/game-assets/library/shared/sections.json` tại `kits`; **chỉ thêm ở đây khi tạo bộ mới**. Trong `library/shared/text.json`, đặt tên tiếng Việt cho bộ (`kitNames`), ô (`slotNames`) và biến thể (`variantNames`) phù hợp. Nếu thêm ô trong bộ cũ, kiểm cả tên ô; nếu chỉ thêm biến thể, kiểm tên biến thể. Chạy `pnpm --filter @netverse/game-assets test` để kiểm chỉ mục thư viện, gồm `tools/library-index.test.mjs`.

Thêm món vào một bộ ghép trong `library/lab.html`, đặt cạnh nhân vật hoặc món cũ; cần thấy đủ chân, chiều cao và mối nối. Chạy `pnpm assets:library`, mở `http://localhost:4173/library/catalog.html?section=<mục>` để tìm tên bộ và ô, rồi mở `lab.html?part=<tên_món>&spin=0` và bộ ghép để soi khung ô, hộp va chạm, AO và số tam giác. Tải lại trang sau khi xuất. Nếu danh mục chưa thấy món, kiểm `sections.json`, `text.json`, `assets.config.json` và khởi động lại máy chủ thư viện khi vừa đổi danh sách tệp phục vụ.

## 4. Bảng kiểm trước khi đưa duyệt

- [ ] **Q1–Q2:** Có ảnh khối xám chốt dáng trước vật liệu; đưa từng lớp khối, vật liệu, đồ, ánh sáng để duyệt theo thứ tự.
- [ ] **Q3:** Chụp món cạnh nhân vật hoặc món cũ và dưới bộ ánh sáng phố đêm. `library/lighting.html` cho chọn thành phần và bộ ánh sáng `studio`, `shop-neon`, `street-night`; giữ cùng góc khi so. Nếu chia sẻ URL, tham số `asset` là `<file.glb>:<tên_món>`, chẳng hạn `lighting.html?asset=furniture-parts.glb%3Abollard_b&preset=street-night`; chỉ ghi `bollard_b` sẽ chọn nhầm nhân vật mặc định.
- [ ] **H1–H5:** So ba lớp sâu của mặt tiền nếu là công trình; kiểm tầng nhô, chi tiết che mối nối, dáng đọc từ xa và cạnh gần người chơi được vát. Với món nhỏ, ghi rõ tiêu chí nào không áp dụng và vì sao.
- [ ] **V1–V4:** So ba cỡ chi tiết, độ biến thiên của phần lặp, dấu hao mòn có lý do và độ nhám đúng chất liệu. Đối chiếu ảnh tham chiếu về tỷ lệ và chất liệu, không chép hình.
- [ ] Đúng mục thư viện, tên tiếng Việt, khung kích thước, mức trần tam giác, vật liệu chung, điểm neo và bộ ghép không xuyên nhau.
- [ ] `pnpm assets:check` và `pnpm verify` đạt; commit script nếu có, `.blend`, `.glb`, `export-stamp.json`, config, lab và tài liệu liên quan. PR vào `staging`, nêu REQ/ADR, ảnh và `Closes #<issue>`; nhả LFS lock sau khi push.

## Lượt thử: cột chắn xe vuông

Issue #244 dùng `bollard_b` làm món thử nhỏ. Bộ `furniture-parts.glb` đã ở mục Phố, nên không sửa `sections.json`. Thêm builder trong `hero_furniture.py`, gọi ở `make_furniture_kit.py`, thêm `b` vào ô `bollard` với trần 650 tam giác và `collision_main`, đặt tên Việt trong `text.json`, ghép cạnh `bollard_a` và nhân vật trong bộ “Tiện ích phố lớn”. Món xuất ra có 352 tam giác và hiện đúng tên trong danh mục. Các lỗi gặp trong lượt thử: lab trên `staging` dừng vì tham chiếu `towerMeter` không tồn tại; URL ánh sáng chỉ ghi `asset=bollard_b` rơi về nhân vật mặc định; ảnh chụp ngay khi trang vừa mở chưa có mô hình. Đã sửa lỗi lab và ghi đúng định dạng URL ở trên.

![Hai cột chắn cạnh nhân vật](./assets/issue-244/bollards-scale.png)

![Cột mới dưới ánh sáng phố đêm](./assets/issue-244/bollard-street-night.png)
