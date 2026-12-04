# ADR-0050: Một phiên tài khoản và một tab điều khiển game

- Trạng thái: proposed
- Ngày: 2026-12-04
- Xem thêm: [ADR-0028](./ADR-0028-service-to-service-communication.md), [ADR-0045](./ADR-0045-browser-session-cookie.md), [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md)

## Bối cảnh

Chủ dự án chọn một tài khoản người dùng chỉ đăng nhập một nơi; đăng nhập thành công ở nơi mới thay thế các phiên tài khoản cũ. Các tab cùng trình duyệt vẫn chia sẻ đăng nhập theo ADR-0045, nhưng chỉ một tab được điều khiển game. Việc kiểm JWT offline hiện có giới hạn thu hồi theo ADR-0045; việc token còn hạn hoặc cache có dữ liệu không tự chứng minh phiên chưa bị thu hồi.

Hai phương án đã cân nhắc: giữ nhiều phiên để thuận tiện dùng nhiều thiết bị; hoặc một phiên tài khoản để hạn chế việc dùng đồng thời. Phương án sau cần xử lý đăng nhập cạnh tranh, thu hồi quyền ở các service, cache gián đoạn và phiên thuê đang hoạt động.

## Đề xuất quyết định

1. Mỗi tài khoản người dùng có tối đa một phiên đăng nhập hoạt động. Khi đăng nhập ở nơi khác được xác thực thành công và phiên mới được ghi nhận theo contract, các phiên tài khoản cũ bị thu hồi. Đăng nhập thất bại không tự thu hồi phiên đang hoạt động. Tài khoản service được quản lý theo REQ-046, không mặc định coi là phiên người dùng.
2. Các tab cùng browser profile chia sẻ phiên đăng nhập theo ADR-0045. Chỉ một tab có quyền điều khiển game; khi tab khác yêu cầu tiếp quản, cần người chơi xác nhận. Sau khi chuyển quyền thành công, từ chối lệnh đến muộn từ tab cũ; không mặc định đăng xuất cả browser.
3. Nếu đang thuê máy khi đổi tab trong cùng phiên đăng nhập, giữ nguyên phiên thuê, máy và các điều kiện đang có; không tự chốt hay tạo phiên thuê mới chỉ vì chuyển tab. Khi kết quả chuyển quyền chưa xác định, tra cứu hoặc đối soát; không cấp hai quyền điều khiển cùng lúc.
4. Khi phiên tài khoản bị thay thế ở nơi khác, khóa quyền của phiên cũ. Nếu đang thuê máy, chốt phần sử dụng hợp lệ đến lúc khóa và nhả máy sau đối soát theo REQ-060; không cấp quyền máy thứ hai khi chưa xác minh được quyền cũ đã giải phóng.
5. Identity là nguồn có thẩm quyền về trạng thái tài khoản và phiên. Cache và thông báo giữa các tab hoặc service chỉ là dữ liệu hỗ trợ; token chưa hết hạn không tự chứng minh phiên còn hiệu lực. Khi không còn kênh hoặc bằng chứng đáng tin để xác minh quyền hiện hành, khóa máy và tạm dừng tính phí để đối soát theo REQ-060.
6. Theo ADR-0028, mệnh lệnh cần kết quả dùng gRPC; sự kiện dùng outbox và Kafka. Định danh sự kiện, version, chống xử lý lặp và xử lý sự kiện đến muộn phải được thiết kế và kiểm; không mặc định gRPC, Kafka hay TTL cache bảo đảm thu hồi ngay hoặc exactly-once.
7. Khi phiên cũ có thể nhận thông báo, hiển thị hộp thoại rõ ràng cho biết tài khoản đã đăng nhập ở nơi khác, phiên này đã kết thúc và người chơi có thể đăng nhập lại. Nếu đang mất mạng, trình bày lý do khi client xác minh được sau kết nối lại; không khẳng định đã hiện hộp thoại nếu chưa có bằng chứng. Server thực thi việc từ chối quyền cũ, không phụ thuộc việc client hiển thị hoặc đóng hộp thoại. Khi đổi tab trong cùng phiên, thông báo ở tab cũ chỉ nói quyền điều khiển game đã chuyển, không nói tài khoản bị đăng xuất.
8. Bằng chứng thu hồi và credential không được đưa vào log hoặc sự kiện. Các thay đổi contract cần xét tính tương thích với consumer hiện tại, hai lần đăng nhập đồng thời, lỗi mạng, sự kiện đảo thứ tự và khôi phục sau lỗi.

## Quan hệ với ADR-0045

Giữ nguyên quyết định các tab cùng browser profile chia sẻ phiên đăng nhập. Nếu đề xuất này được chấp nhận, quy tắc một phiên tài khoản bổ sung chính sách sử dụng nhiều nơi; cơ chế thu hồi giữa các service và giới hạn của xác minh offline phải được thiết kế, đo và ghi rõ trước khi kết luận đã đáp ứng yêu cầu khóa quyền. Không tự xem BroadcastChannel hoặc cache cũ là nguồn có thẩm quyền.

## Hệ quả và điều còn cần làm rõ

- Cần một REQ riêng cho chính sách một phiên tài khoản và điều khiển game; đề xuất REQ-061 ở trạng thái draft. REQ-001 tiếp tục bao phủ đăng nhập cơ bản.
- Phải xác định điểm ghi có thẩm quyền, định danh session/version, ranh giới transaction, cách truy vấn khi timeout, chuyển quyền tab và tương thích protocol. Không mặc định tạo microservice mới hoặc đổi semantics của `tokenVersion` hiện có.
- Bằng chứng hiện tại chưa chứng minh game đã đẩy phiên cũ ra hoặc mọi consumer biết thu hồi ngay. Cần test Identity, browser thật, room, cache/consumer và sổ cái với các mốc và giới hạn thực tế.
- Không tự đặt TTL cache, thời gian chờ, độ trễ thu hồi hay coi event đã phát là bằng chứng consumer đã xử lý.

Liên quan: REQ-001, REQ-046, REQ-060, REQ-061.
