# ADR-0061: Hai hạng máy, giá giờ do chủ tiệm chọn trong khung của hạng

- Trạng thái: accepted
- Ngày: 2026-12-06
- Xem thêm: [ADR-0033](./ADR-0033-credit-rate-play-block-and-starter-points.md), [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md), [ADR-0052](./ADR-0052-license-entitlements-expiry-and-recovery.md), [ADR-0056](./ADR-0056-land-lease-and-shop-building.md), [ADR-0059](./ADR-0059-economy-numbers-v0.md)

## Bối cảnh

`shopPlan` trong `runtime/shop-look.mjs` dùng chung một bộ mẫu đồ cho mọi máy của tiệm, trong khi tiệm thật thường có dãy máy thường và dãy máy tốt hơn (#170). REQ-011 nói người chơi trả theo giá giờ đã xác nhận nhưng sổ chưa ghi giá giờ nằm trong khoảng nào và máy khác nhau có giá khác nhau không.

## Các lựa chọn và hệ quả

- Chỉ khác hình thức: dễ làm, nhưng chủ tiệm không có lý do đầu tư máy đẹp và người chơi không có lựa chọn.
- Hạng máy có giá riêng, hệ thống đặt một giá cố định mỗi hạng: dễ đối chiếu nhưng mọi tiệm giống nhau.
- Hạng máy có giá riêng, chủ tiệm chọn giá trong khung của hạng: tiệm cạnh tranh được bằng giá mà không phá mặt bằng chung.
- Chủ tiệm đặt giá tự do: linh hoạt nhất nhưng dễ đặt giá vô lý.

## Quyết định

Ngày 2026-12-06, chủ dự án chốt (#170):

1. Có hai hạng máy: Thường và Tốt. Máy chưa gán hạng là máy Thường.
2. Chủ tiệm gán hạng cho từng máy trong chế độ xây dựng (REQ-013) và chọn giá giờ cho từng hạng của tiệm trong khung của hạng đó.
3. Khung giá v0, đơn vị Xèng mỗi giờ, là cấu hình:

| Hạng   | Khung giá giờ |
| ------ | ------------- |
| Thường | 5–10          |
| Tốt    | 10–20         |

4. Người chơi thấy hạng và giá giờ trước khi ngồi và xác nhận giá theo ADR-0049.
5. `platform_admin` cấu hình từng hạng trên trang quản trị: bộ mẫu đồ (ghế, màn hình, thùng máy), tính năng và ứng dụng mở trên máy, các game chơi được, và khung giá. Máy Tốt có thiết kế đẹp hơn, nhiều tính năng hơn và có thể nhiều game hơn theo cấu hình đó.
6. Khi `platform_admin` đổi khung giá mà giá một tiệm đang đặt nằm ngoài khung mới, giá cho khách mới tự về sàn hoặc trần gần nhất của khung, chủ tiệm nhận thông báo và chọn lại được; máy vẫn nhận khách. Phiên đang chạy giữ giá đã xác nhận theo ADR-0049.
7. License máy như nhau cho mọi hạng: 1.000đ mỗi máy mỗi 30 ngày theo ADR-0052.
8. Shop giữ bản ghi máy gồm hạng, trạng thái bật và license. Bố cục của world chỉ giữ vị trí và mã máy, phát sự kiện khi đặt hoặc gỡ máy để shop cập nhật. Cảnh tiệm lấy hạng của máy từ shop. Chốt ngày 2026-12-06 khi soát chồng lấn giữa #659 và #170.
9. Trước khi có chế độ xây dựng (M4; sửa ngày 2026-12-07, trước đó ghi nhầm M3), mọi máy là Thường và giá giờ lấy từ cấu hình của tiệm, mặc định bằng sàn khung Thường. Phiên thuê ghi hạng và giá đã xác nhận ngay từ M3.

## Hệ quả

- Giá giờ trong một tiệm phụ thuộc hạng máy, nên phiên thuê phải ghi hạng và giá đã xác nhận.
- Lớp màn hình máy đọc cấu hình hạng để biết ô ứng dụng và game nào mở.
- REQ-041 góc console được gộp vào chế độ xây dựng: sofa, bàn trà, console, tay cầm, TV là món chủ tiệm đặt theo REQ-013.

Liên quan: REQ-011, REQ-013, REQ-032, REQ-040, REQ-067.
