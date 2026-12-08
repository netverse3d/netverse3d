# ADR-0052: Thời hạn, bảo toàn phiên và bù quyền license máy

- Trạng thái: accepted
- Ngày: 2026-12-05
- Xem thêm: [ADR-0021](./ADR-0021-two-real-money-flows.md), [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md), [ADR-0051](./ADR-0051-auth-verification-outage-recovery.md)

## Bối cảnh

ADR-0021 quy định chủ tiệm mua quyền bật máy qua PayOS, nhưng chưa mô tả hạn riêng của từng khoản mua, cách bảo vệ khách khi một phần quyền hết hạn và bù quyền không sử dụng được do lỗi hệ thống. Quyền license thuộc tiệm và tách biệt với Xèng của người chơi.

Một hạn chung dễ quản lý nhưng cần quy đổi các quyền còn lại; từng khoản mua có hạn riêng dễ đối chiếu nhưng cần xử lý nhiều mốc hết hạn. Bảo toàn phiên tránh ngắt khách, đồng thời cần ngăn cấp phiên mới vượt quyền còn hiệu lực.

## Quyết định

1. Mỗi khoản mua có số quyền và thời hạn riêng. Thời hạn bắt đầu khi thanh toán đã được xác minh, số tiền khớp đơn và quyền được cấp thành công. Xử lý lặp an toàn; quyền và sự kiện được ghi theo ADR-0021. Không lấy thời điểm tạo đơn hay quét QR làm mốc có hiệu lực.
2. Tổng quyền còn hiệu lực của tiệm là tổng số quyền thuộc các khoản đang có hiệu lực. Tiệm chỉ bật máy trong giới hạn quyền còn hiệu lực và không cấp phiên mới vượt giới hạn này. Khi một phần hoặc toàn bộ quyền hết hạn, máy trống không còn quyền chuyển sang không hoạt động; ngoại lệ bảo toàn chỉ áp dụng cho các phiên đang chơi hoặc giữ chỗ theo quyết định bên dưới. Không coi lệnh đã gửi là máy đã chuyển trạng thái.
3. Quyền còn hiệu lực được phân bổ ưu tiên phiên bắt đầu sớm nhất, tính cả phiên đang giữ chỗ. Phiên được phân bổ tiếp tục theo flow thuê bình thường. Các phiên còn lại được bảo toàn theo giới hạn số dư đã dành tại mốc hết hạn; khoản nạp sau mốc vẫn thuộc ví tiệm nhưng không kéo dài phiên theo quyền bảo toàn. Không tạo nợ hoặc làm mất số dư của khách.
4. Máy đang khóa và còn quyền giữ có thể mở lại cùng máy trong thời gian giữ nếu authority xác minh phiên, quyền thuê/giữ, quyền license còn hiệu lực hoặc quyền bảo toàn hợp lệ, máy, số dư, giá và các điều kiện chơi hợp lệ. Không tự mở khi quyền đã thu hồi, máy thuộc khách khác, giá cần xác nhận, số dư không đủ hoặc kết quả chưa xác định. Thời gian khóa không tính phí; REQ-060 và ADR-0051 tiếp tục áp dụng.
5. Khi quyền còn hiệu lực được giải phóng, ưu tiên tự động phân bổ cho phiên được bảo toàn bắt đầu sớm nhất trước khi xét phiên mới. Không tự mở máy hoặc thu tiền chỉ vì được phân bổ. Khi license mới được xác nhận có hiệu lực, áp dụng giới hạn mới; chỉ phiên được authority phân bổ quyền hợp lệ mới trở lại flow thuê bình thường, các phiên còn lại tiếp tục được bảo toàn theo điều kiện tương ứng.
6. Chủ tiệm, nhân viên có quyền quản lý license và khách đang ngồi được thông báo về tình trạng liên quan và hệ quả đối với họ. Mốc cảnh báo, kênh gửi và quyền chi tiết chốt ở [ADR-0063](./ADR-0063-reminder-worker.md) ngày 2026-12-06.
7. Phần quyền không sử dụng được do lỗi hệ thống được đối soát và bù tương ứng số quyền và thời gian bị ảnh hưởng sau khi xác minh. Quyền bù áp dụng sau hạn của khoản bị ảnh hưởng; nếu đối soát hoàn tất sau hạn, thời gian bù bắt đầu khi quyền bù được cấp thành công. Khi thiếu bằng chứng hoặc kết quả chưa rõ, tiếp tục đối soát; không tự kết luận hoặc cấp trùng.

## Quan hệ với ADR-0021 và các quyết định về phiên

ADR này thay phần mô tả mua thêm thì cộng máy và kéo dài một hạn trong ADR-0021 bằng các khoản có hạn riêng; bổ sung quy tắc bảo toàn phiên khi quyền hết hạn và bù quyền. ADR-0021 vẫn điều chỉnh hai dòng tiền, quyền gắn tiệm, không chuyển hoặc hoàn license, điều kiện thanh toán và xử lý ghi nhận. ADR-0049 và ADR-0051 tiếp tục điều chỉnh số dư, tính phí, quyền giữ và phục hồi phiên.

## Hệ quả và điều còn mở

- Cập nhật 2026-12-06 (#549): giá chính thức 1.000đ cho một máy trong 30 ngày, là cấu hình; không tự gia hạn, không ân hạn riêng, không tính theo ngày còn lại, không giảm số máy giữa chu kỳ (ADR-0021).
- Cách tính và làm tròn bù, xử lý nhiều sự cố chồng lấn và đối soát hoàn tất tại mốc hết hạn cần được quyết định hoặc review riêng.
- Cần contract cho nguồn mốc, snapshot số dư, phân định phiên cùng thời điểm, cạnh tranh nạp/hết hạn/cấp quyền, outbox, timeout và kết quả chưa xác định; không giả định transaction xuyên service. #551 theo dõi contract, #549 theo dõi feature.
- Cần kiểm tương thích với quyền của khách đang chơi hoặc giữ chỗ, chống cấp quyền và quyền bù trùng, và bằng chứng thanh toán sandbox. Tài liệu này không chứng minh implementation hay hành vi PayOS sandbox.

Liên quan: REQ-010, REQ-011, REQ-029, REQ-045, REQ-060.
