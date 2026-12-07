# ADR-0065: Thời gian giữ máy, giữ khi sự cố, nhịp bằng chứng và cảnh báo số dư của phiên thuê

- Trạng thái: accepted
- Ngày: 2026-12-07
- Xem thêm: [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md), [ADR-0051](./ADR-0051-auth-verification-outage-recovery.md), [ADR-0064](./ADR-0064-team-built-game-core.md)

## Bối cảnh

ADR-0049 mục 7 và 11 để thời hạn giữ máy, giới hạn giữ chính thức, nguồn thời gian và mức cảnh báo cho quyết định riêng. ADR-0051 mục 3 chọn chính sách giữ riêng của nền tảng khi hệ thống không xác minh được quyền nhưng chưa có giá trị. #551 dùng bộ số thử nghiệm (giữ 5 phút, tiệm chỉnh 0–15 phút, tổng 30 phút) và cảnh báo 10/5/1 phút làm định hướng, chưa phải chính sách production. #63 chưa làm được vì còn chờ các con số này.

## Các lựa chọn và hệ quả

- Giữ máy: 5 / 0–15 / 30 phút; 3 / 0–10 / 15 phút làm máy quay vòng nhanh nhưng khách đi nạp tiền dễ mất máy; 10 / 0–20 / 45 phút làm máy trống không thu tiền lâu hơn.
- Giữ khi sự cố: giữ đến giới hạn tổng; bằng thời gian giữ của tiệm thì tiệm đặt 0 phút làm khách mất máy ngay khi nền tảng lỗi; cố định 15 phút.
- Nhịp bằng chứng: 5 giây ghi gấp đôi; 10 giây; 30 giây làm tiệm mất tới 30 giây phí mỗi máy khi room dừng.
- Cảnh báo: 10/5/1 phút; 5/1 phút; chủ tiệm tự đặt thì thêm màn cấu hình.

## Quyết định

Ngày 2026-12-07, chủ dự án chọn:

1. Máy khóa được giữ theo chính sách tiệm: mặc định 5 phút, chủ tiệm chỉnh trong khoảng 0–15 phút. Cả ba giá trị là cấu hình nền tảng.
2. Mỗi lượt khóa liên tục, kể cả mọi lần gia hạn trong lượt, được giữ tổng tối đa 30 phút, là cấu hình nền tảng. Lượt khóa kết thúc khi máy mở lại thành công; lượt khóa sau có giới hạn riêng.
3. Lượt khóa mới do hệ thống không xác minh được quyền được giữ đến hết giới hạn tổng của lượt, tính từ lúc lượt khóa bắt đầu. Nếu lượt giữ theo chính sách tiệm đã bắt đầu trước sự cố, giữ nguyên thời hạn đã thông báo theo ADR-0051 mục 3.
4. Room server phát bằng chứng máy còn hoạt động mỗi 10 giây, là cấu hình. Khi room dừng mà không có mốc khóa, khoảng sau nhịp cuối được chấp nhận không bị thu, theo ADR-0049 mục 6.
5. Người chơi được cảnh báo khi thời gian còn lại của phiên còn 10, 5 và 1 phút, là cấu hình nền tảng. Thời gian còn lại tính từ số dư dành cho phiên và giá đã xác nhận, chỉ là ước tính theo ADR-0049 mục 5.

## Hệ quả

- #63 có đủ giá trị giữ máy và giữ khi sự cố để thiết kế và kiểm.
- Nhịp 10 giây cho mỗi máy đang thuê tạo khoảng 10 bản ghi mỗi giây cho 100 máy; thiết kế lưu bằng chứng phải chịu được mức này.
- Đổi cấu hình không thay thời hạn đã thông báo của lượt giữ đang chạy.
- Hợp đồng giữa các service (nơi quyết định phiên, cách truyền bằng chứng, độ dài lease) vẫn là bản nháp ở #551, chưa thuộc ADR này.
