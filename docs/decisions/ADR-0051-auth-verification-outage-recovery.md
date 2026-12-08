# ADR-0051: Phục hồi máy sau sự cố xác minh quyền

- Trạng thái: accepted
- Ngày: 2026-12-04
- Xem thêm: [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md), [ADR-0050](./ADR-0050-single-account-session-game-control.md)

## Bối cảnh

REQ-060 và ADR-0049 quy định khóa máy và tạm dừng phí khi không xác minh được phiên; ADR-0050 quy định không tin token hoặc cache cũ như bằng chứng quyền hiện hành. Chủ dự án chọn thêm cách phục hồi và chính sách giữ máy khi sự cố thuộc hệ thống. Các lựa chọn này cần được phân biệt với trường hợp thu hồi quyền đã được xác nhận.

Có thể yêu cầu người chơi xác nhận mỗi lần phục hồi, hoặc tự mở lại khi đủ điều kiện. Tự mở giảm gián đoạn nhưng cần xác minh quyền, phiên, máy và trạng thái tài chính trước khi thực hiện. Với thời gian giữ, có thể dùng chính sách thông thường của tiệm hoặc chính sách sự cố riêng của nền tảng; chính sách riêng cần cấu hình và bằng chứng sự cố rõ ràng.

## Quyết định

1. Nếu máy bị khóa vì hệ thống không xác minh được quyền, thời gian máy khóa không tính phí. Khi quyền được xác minh lại, cùng phiên đăng nhập và phiên thuê vẫn hợp lệ, đúng máy và đủ điều kiện chơi, hệ thống tự mở lại và thông báo. Chỉ tính phí tiếp sau khi máy mở thành công; tiếp tục cộng vào cùng phiên chưa kết thúc.
2. Không tự mở khi phiên đăng nhập đã bị thay, thu hồi hoặc quản trị khóa; máy không còn thuộc phiên; quyền giữ đã hết; giá mới bắt buộc xác nhận còn chờ; số dư không đủ; hoặc kết quả quyền, máy, mở lại còn chưa xác định. Hiển thị trạng thái hoặc yêu cầu hành động phù hợp và đối soát khi chưa xác định.
3. Đối với lượt khóa mới do hệ thống không xác minh được quyền, áp dụng chính sách giữ riêng của nền tảng trong giới hạn tổng. Nếu một lượt giữ đã bắt đầu trước khi sự cố phát sinh, giữ nguyên thời hạn đã thông báo; chính sách sự cố chỉ áp dụng khi bắt đầu lượt khóa mới. Mọi lượt và gia hạn không vượt giới hạn tổng. Giá trị chốt ở [ADR-0065](./ADR-0065-rental-hold-evidence-and-warnings.md) ngày 2026-12-07.
4. Timeout hoặc thiếu bằng chứng không tự chứng minh quyền giữ đã hết. Khi authority xác minh quyền giữ đã hết, phiên cũ kết thúc và được chốt theo ADR-0049; thuê lại là phiên mới. Không lấy lại máy đã cấp cho người khác.
5. Nếu game hỗ trợ thì giữ phiên game khi mở lại; nếu không khôi phục được trạng thái game thì thông báo rõ. Không coi lệnh đã gửi là máy đã mở; thao tác lặp phải an toàn theo contract.
6. Các nhánh đã xác nhận thu hồi quyền do đăng nhập nơi khác hoặc quản trị khóa tài khoản tiếp tục thực hiện theo REQ-060 và ADR-0049, không gộp vào trạng thái hệ thống chưa xác minh được quyền.

## Quan hệ với ADR-0049 và ADR-0050

ADR này bổ sung ADR-0049 về lựa chọn tự mở lại và chính sách sự cố riêng trong giới hạn tổng; không thay quy tắc tạm dừng phí khi máy khóa, bảo toàn số dư, giới hạn một máy hay chốt khi hết quyền giữ. ADR-0050 tiếp tục quy định quyền phiên tài khoản và tiếp quản tab; không tự khôi phục phiên đăng nhập đã bị thay thế.

## Hệ quả và điều còn mở

- Cần contract về mốc sự cố, chứng cứ quyền, đồng bộ trạng thái giữa room/shop/payment, retry và thông báo; #551 theo dõi thiết kế và kiểm các ca cạnh tranh.
- Giá trị thời gian giữ, giới hạn chính thức và cách cấu hình cần được đề xuất, review và kiểm thực tế. Bộ số 5 phút, 0–15 phút, tổng 30 phút và cảnh báo 10/5/1 phút chỉ là định hướng thử nghiệm, không phải chính sách production.
- Chưa có bằng chứng runtime hoặc PayOS sandbox từ tài liệu này; #546 tiếp tục theo dõi các ca provider.

Liên quan: REQ-011, REQ-060, REQ-061.
