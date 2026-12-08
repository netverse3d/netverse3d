# ADR-0053: Đối soát, điều chỉnh và audit quyền bù license

- Trạng thái: accepted
- Ngày: 2026-12-05
- Xem thêm: [ADR-0021](./ADR-0021-two-real-money-flows.md), [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md), [ADR-0052](./ADR-0052-license-entitlements-expiry-and-recovery.md)

## Bối cảnh

ADR-0052 quy định đối soát và bù phần quyền license không khả dụng do lỗi hệ thống. Sau đó chủ dự án chọn thêm cách xử lý cấp bù muộn, quyền xem/đối soát, audit và điều chỉnh khi bù thừa. Các lựa chọn được ghi tại #549/#570 và được chính thức hóa để làm cơ sở thiết kế trước implementation.

## Các lựa chọn và hệ quả

- Bắt đầu bù từ hạn gốc hay khi quyền được cấp nếu cấp muộn: bắt đầu sau khi cấp tránh mất thời gian nhưng cần xác minh mốc và retry an toàn.
- Cho cấp bù khi thiếu audit hay tạm dừng: tạm dừng bảo đảm điều kiện dấu vết cho thay đổi thành công nhưng có thể làm chủ tiệm chờ.
- Giữ nguyên, thu hồi hồi tố hay điều chỉnh phần bù chưa sử dụng: điều chỉnh phần chưa dùng và không tự tạo nợ bảo vệ phần đã sử dụng nhưng cần đối soát phần chênh.

## Quyết định

1. Nếu đối soát hoàn tất trước hạn license gốc nhưng quyền bù được cấp thành công sau hạn, thời gian bù bắt đầu khi quyền bù được cấp thành công. Quyền bù đã cấp trước hạn chỉ bắt đầu khi hạn gốc kết thúc. Trường hợp đối soát hoàn tất sau hạn tiếp tục theo ADR-0052. Kết quả cấp chưa xác định phải được tra cứu/đối soát; không coi lệnh đã gửi là cấp thành công.
2. Thời gian bù đã sử dụng được tính theo thời gian quyền bù đã có hiệu lực, kể cả khi tiệm chưa bật thêm máy. Nếu quyền không khả dụng do lỗi hệ thống, cần đối soát theo chứng cứ; không tự kết luận nguyên nhân hoặc khoảng thời gian bù khi thiếu bằng chứng.
3. Nếu xác minh đã cấp bù nhiều hơn mức đúng, giữ phần đã sử dụng và điều chỉnh phần chưa sử dụng theo kết quả đúng. Nếu đã sử dụng vượt mức đúng, không tự tạo nợ hoặc thu tiền hồi tố; ghi phần chênh để đối soát. Việc điều chỉnh không tự ngắt phiên hoặc xóa quyền bảo toàn trái ADR-0052.
4. Việc tạo hồ sơ, bổ sung hoặc chỉnh chứng cứ, kết luận, từ chối, cấp hoặc điều chỉnh quyền bù phải có dấu vết truy xuất liên kết người hoặc service thực hiện, đối tượng, thời điểm và kết quả. Cấp và điều chỉnh quyền bù phải có dấu vết bắt buộc. Nếu không ghi được dấu vết bắt buộc thì không hoàn tất việc cấp hoặc điều chỉnh quyền bù và thông báo đang xử lý. Nếu kết quả commit chưa xác định, truy vấn authority hoặc đối soát trước khi retry cùng định danh; không tự suy rollback hoặc cấp lần thứ hai. Thiết kế và kiểm dấu vết cho thao tác bị từ chối/rollback riêng; không hứa lưu mọi lỗi khi hệ thống audit không khả dụng.
5. Chủ tiệm và nhân viên được cấp quyền xem lịch sử license được xem lịch sử của tiệm mình và gửi yêu cầu đối soát, không tự sửa số quyền hoặc thời gian bù. Nhân sự nền tảng có quyền đối soát riêng được xác nhận, từ chối hoặc điều chỉnh sau khi xem bằng chứng; thao tác có lý do và dấu vết. Việc truy cập và điều chỉnh của nhân sự nền tảng được ghi lại. Không mặc định yêu cầu hai người duyệt.
6. Không ghi đè lịch sử: điều chỉnh tạo bản ghi mới liên kết quyết định cũ. Kiểm quyền ở backend. Không ghi secret, token, QR hoặc payload thanh toán nhạy cảm vào log và bằng chứng.
7. Bổ sung 2026-12-06: thời gian bù của mỗi quyền bị ảnh hưởng làm tròn lên theo giờ, không có ngưỡng tối thiểu. Ví dụ một quyền không dùng được 1 giờ 10 phút do lỗi hệ thống đã xác minh thì được bù 2 giờ cho đúng quyền đó.
8. Bổ sung 2026-12-06: các khoảng không dùng được trên cùng một quyền, kể cả từ nhiều sự cố chồng nhau, được gộp thành hợp các khoảng rồi mới làm tròn; phần giao không được bù hai lần.
9. Bổ sung 2026-12-06: hồ sơ đối soát và dấu vết cấp bù lưu theo thời hạn cấu hình, mặc định 5 năm; quá hạn thì xoá bằng việc định kỳ.
10. Bổ sung 2026-12-06: hồ sơ đối soát do nhân sự nền tảng mở khi có sự cố đã biết, hoặc từ yêu cầu của chủ tiệm và nhân viên có quyền xem lịch sử license theo mục 5. Bản đầu không tự phát hiện sự cố.

## Phạm vi và điều còn mở

- Bổ sung ADR-0052 và giữ nguyên lịch sử. Không tự đặt giá, chu kỳ hoặc giới hạn bù; giữ chính sách hoàn tiền hiện hành.
- Tính và làm tròn, sự cố chồng lấn, thời gian lưu và nguồn mở hồ sơ chốt ở mục 7–10. Chưa quyết nguồn thời gian, trường hợp đúng mốc hạn, quy trình xử lý phần chênh hoặc thay đổi quyền đã cấp, quyền kỹ thuật chi tiết, tính toàn vẹn audit và xử lý mất audit store.
- Xác định nơi ghi giao dịch, audit bắt buộc và quyền bù trong transaction phù hợp; không mặc định atomic xuyên service. Cần kiểm crash, timeout sau commit, retry, sự kiện lặp, phân quyền và truy cập khác tiệm.
- Quyết định này không chứng minh đã có implementation, kết quả test runtime hay PayOS sandbox.

Liên quan: REQ-045, REQ-060.
