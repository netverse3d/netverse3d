# ADR-0056: Thuê đất theo kỳ trên lô cố định, xây tiệm tốn điểm theo món

- Trạng thái: accepted
- Ngày: 2026-12-05
- Xem thêm: [ADR-0021](./ADR-0021-two-real-money-flows.md), [ADR-0033](./ADR-0033-credit-rate-play-block-and-starter-points.md), [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md)

## Bối cảnh

REQ-009, REQ-013, REQ-014 và REQ-030 (M4) mới ghi mục tiêu, chưa ghi hình dạng nghiệp vụ. ADR-0021 chốt điểm doanh thu chỉ dùng để thuê đất, nâng cấp và bài trí tiệm; license máy thay cho mua máy bằng điểm. ADR-0033 chốt điểm khởi đầu đủ thuê lô nhỏ nhất. Theo catalog, `services/shop` lo thuê đất và điểm doanh thu, `services/world` lo bản đồ và bố cục tiệm bản nháp và bản phát hành. Ở M4 chưa có game server (M5).

## Các lựa chọn và hệ quả

- Hợp đồng thuê theo kỳ, gia hạn bằng điểm: điểm có chỗ tiêu đều đặn. Cần quy tắc hết hạn và nhắc gia hạn. Thuê một lần dùng mãi: đơn giản, nhưng đất bỏ hoang không tự thu hồi và điểm ít chỗ dùng.
- Hết hạn mà không gia hạn: đóng cửa rồi ân hạn mới thu đất thì không mất tiệm vì quên, nhưng phải giữ lô trong thời gian ân hạn. Thu đất ngay thì đơn giản nhưng dễ mất tiệm.
- Lô cố định vài cỡ: khớp bộ mô hình thành phố dựng sẵn, giá theo cỡ. Lô một cỡ: đơn giản nhất, nhưng nâng cấp tiệm không đổi được diện tích.
- Mỗi món đặt tốn điểm: cho điểm thêm chỗ dùng. Miễn phí trong sức chứa của lô: đơn giản, điểm chỉ dùng thuê đất và nâng cấp.
- Số người online ở M4: lấy từ phiên thuê thì đếm thiếu người không ngồi máy và M5 phải đổi nghĩa; chờ room thật thì M4 không có cột này.

## Quyết định

Ngày 2026-12-05, chủ dự án chọn:

1. Lô đất do hệ thống vẽ sẵn trên bản đồ thành phố, có vài cỡ. Giá thuê theo cỡ và có thể theo khu. Định nghĩa lô thuộc `services/world`.
2. Hợp đồng thuê theo kỳ, trả và gia hạn bằng điểm doanh thu qua sổ cái của REQ-029. Hợp đồng do `services/shop` quản lý.
3. Hết kỳ mà không gia hạn thì tiệm đóng cửa: không nhận khách mới, bố cục giữ nguyên. Gia hạn trong thời gian ân hạn thì tiệm mở lại. Hết ân hạn thì thu đất; bố cục được cất vào kho của chủ tiệm để đặt lại ở lô khác.
4. Chủ tiệm sửa bố cục bản nháp trong chế độ xây; khách chỉ thấy bản đã phát hành. Bàn ghế và trang trí mỗi món tốn điểm doanh thu. Theo ADR-0021, đặt máy không tốn điểm và tiệm chỉ bật máy trong giới hạn license.
5. Ở M4, danh sách tiệm hiện số máy trống do `services/shop` tính từ máy được bật theo license và phiên thuê đang mở. Số người trong tiệm cần room thật nên hiện từ M5; M4 không có cột này.

## Phạm vi và điều còn mở

Các con số chưa chốt. Cần chốt trước khi issue liên quan sẵn sàng:

- Số cỡ lô, kích thước và sức chứa từng cỡ; số lô mỗi khu.
- Độ dài kỳ thuê, giá mỗi kỳ theo cỡ và khu, số ngày ân hạn, gia hạn được trước hạn bao lâu.
- Giá từng món bài trí; món bán lại có hoàn điểm không.
- Số lô tối đa một chủ tiệm thuê cùng lúc.
- Điểm khởi đầu (#358) và tỷ lệ cấp điểm doanh thu (#86), theo ADR-0033.
