# blender-craft

Tệp ràng buộc của Netverse cho skill `blender-craft`. Agent nào dựng hoặc sửa tài sản 3D trong repo đọc tệp này trước. Quy trình đầy đủ cho người: [Tài sản 3D](../../docs/wiki/engineering/game-assets.md).

- Engine: three.js r170 trên trình duyệt, nạp GLB; mã chạy dùng chung ở `runtime/`
- Blender: 5.2 trở lên (`blenderVersion` trong `assets.config.json`); đặt `BLENDER_PATH` nếu Blender ở chỗ lạ
- Trục và hướng: Blender +Z lên; mặt hướng người chơi là +Y trong Blender, thành −Z trong glTF; ghế quay mặt −Y, `seat_anchor` cục bộ (0, −0.24, 0)
- Lưới: module phòng ô 2 m, chạm đúng mép ô (dung sai 0.005 ô); bộ phố ô 4 m; chi tiết nổi trên mặt cách ≥ 2 mm
- Tệp gốc: script trong `pipeline/` sinh `source/*.blend` (ADR-0018); món có `generator` thì không mở `.blend` sửa tay. Thư viện dựng hình của dự án là `pipeline/hero_kit.py` và `pipeline/hero_solid.py`; skill mang bản tách ra dùng chung, chưa thay hai tệp này
- Bảng màu: khoá `palette` trong `assets.config.json` — `Palette.from_json` của skill đọc thẳng tệp này; glTF lật V, tâm hàng `(row + 0.5) / số hàng`
- Tên: món `<ô>_<biến thể>`; điểm neo là Empty tên `<món>__<neo>`; hộp va chạm `collision_*`; tên ô không trùng giữa hai kit
- Ngân sách: trần tam giác từng món, từng bộ trong `assets.config.json` (`maxTriangles`); tăng ngân sách phải nêu lý do trong PR và đo FPS trên GPU thật
- Lệnh: `pnpm assets:generate <bộ> --preview` để phác nhanh, `pnpm assets:generate <bộ>` để sinh thật, `pnpm assets:export`, `pnpm assets:check`, `pnpm assets:library`, `pnpm assets:sketch` để phác qua socket
- Cổng: `pnpm assets:export` (từ chối ghi dấu khi còn lỗi), `pnpm assets:check`, `pnpm verify`; thêm `glb_audit` của skill trên tệp vừa xuất — bộ kiểm của repo chưa bắt mặt quấn ngược và vỏ lộn mặt
- Chỗ xem: `pnpm assets:library` rồi mở `library/lab.html?part=<tên>&view=<front|back|side|top|iso|low>&zoom=<số>&focus=<x,y,z>&lighting=<bộ đèn>`
- Bộ đèn: `studio`, `character-studio`, `shop-neon`, `shop-dim`, `shop-warm`, `shop-daylight`, `street-night`, `showcase-baked` — khai ở `runtime/lighting.mjs`, không trang nào tự đặt đèn
- Tiêu chí: `docs/wiki/product/art-criteria.md` (mã Q/H/V/B/A/M/X/T/C) thay bảng mặc định của skill
- Duyệt: PR mô hình thành phố chỉ merge sau khi người dẫn dắt duyệt bằng mắt, kèm ảnh lab góc chéo, trước, trên có nhân vật đứng cạnh, ảnh dưới `street-night`, bảng chấm theo mã và số tam giác (ADR-0044)
- Gu đã chốt: thiết bị trong tiệm theo dáng hiện đại; biển hiệu và đồ neon là mô hình nhiều lớp, không phải tấm phẳng dán chữ; ảnh đích chỉ định hướng. Tiệm theo chủ đề retro thể hiện qua màu và biển hiệu, hỏi trước khi dựng thiết bị kiểu cũ.
