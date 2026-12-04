# ADR-0045: Phiên trình duyệt dùng cookie do Identity quản lý

- Trạng thái: accepted
- Chính sách một phiên tài khoản và quyền điều khiển game được bổ sung bởi [ADR-0050](./ADR-0050-single-account-session-game-control.md).
- Ngày: 2026-11-29
- Xem thêm: [ADR-0017](./ADR-0017-web-client-layers.md), [ADR-0024](./ADR-0024-identity-origin-and-shop-tenants.md), [ADR-0030](./ADR-0030-notification-sending-rules.md), [ADR-0034](./ADR-0034-api-gateway.md)

## Bối cảnh

Web xuất tĩnh và gọi Identity qua gateway cùng origin. Client hiện giữ refresh token trong sessionStorage và access token trong bộ nhớ. JavaScript chạy cùng origin có thể đọc token trong sessionStorage khi có XSS. [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) khuyến nghị không lưu thông tin phiên trong Web Storage. Không thay hợp đồng đang dùng trước khi có đường chuyển đổi và nghiệm thu.

## Hướng đã được chọn

Ngày 2026-11-29, người dùng chọn cookie HttpOnly do Identity quản lý thay cho refresh token trong sessionStorage, một phiên được chia sẻ giữa các tab cùng origin và yêu cầu đăng nhập lại một lần khi chuyển đổi. Web vẫn là bản xuất tĩnh; gateway vẫn định tuyến và không nhận trách nhiệm xác thực. BFF là phương án đã cân nhắc nhưng không chọn ở giai đoạn này.

## Quyết định

- Identity phát cookie `__Host-nv-refresh`, host-only, `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, không khai Domain; access token chỉ ở bộ nhớ client. Các endpoint browser mới cấp, xoay và xoá cookie; không đưa refresh token vào JSON browser, URL hay log. Dev dùng HTTPS local; không bật cookie yếu trên staging hoặc production.
- Endpoint browser thay đổi trạng thái chỉ nhận Origin chính xác theo cấu hình, từ chối Origin thiếu hoặc sai và phản hồi `Cache-Control: no-store`. Login yêu cầu JSON và header ứng dụng; không bật CORS cho origin khác. Sau reload, browser gọi POST bootstrap cùng origin với các điều kiện đó; Identity xác minh cookie và trả CSRF token là HMAC của định danh phiên bằng khoá riêng cấu hình ở server. Refresh, logout và thao tác khác dùng cookie gửi token này trong header; server so sánh an toàn và kiểm phiên. Khoá CSRF phải đủ ngẫu nhiên, không có giá trị mẫu ở production; sau khi xoay khoá, tab bootstrap lại. SameSite là lớp bổ sung, không thay kiểm CSRF.
- Cookie `__Host-` có Path `/`, nên gateway phải loại header Cookie khi chuyển tới service khác Identity và không ghi cookie trong access log; kiểm cấu hình Compose lẫn Kubernetes. Không để service khác phụ thuộc cookie này.
- Các tab phối hợp refresh bằng Web Locks khi có, phát tín hiệu qua BroadcastChannel; server vẫn xác minh và thực thi rotation/replay, không coi thông báo giữa tab là xác thực. Với browser không có Web Locks, refresh cạnh tranh chỉ có một lần thành công; phản hồi thất bại không ghi đè cookie mới. Client chờ tín hiệu hoặc thử lại có giới hạn bằng cookie hiện tại trong thời gian ân hạn, không thử lại token cũ sau ân hạn. Nếu không thể biết kết quả của rotation do mất phản hồi, yêu cầu đăng nhập lại thay vì chấp nhận token đã vô hiệu. Phải chứng minh fallback bằng browser thật trước khi triển khai.
- Các tab dọn access token và giao diện khi nhận thông báo logout hoặc đổi tài khoản; thông báo chỉ là gợi ý, thao tác có quyền vẫn được server kiểm tra. Các service kiểm JWT offline vẫn có độ trễ thu hồi tối đa bằng thời hạn access token như tài liệu hiện tại; muốn thu hồi tức thời toàn hệ thống cần quyết định riêng.
- Đăng nhập browser gửi một định danh ngẫu nhiên 256 bit dùng chung các tab cùng origin, được khởi tạo nguyên tử trong IndexedDB. Identity chỉ lưu bản băm và khóa bản ghi điều phối trong transaction khi cấp phiên, thu hồi phiên browser trước theo thứ tự transaction. Nếu phản hồi cũ đến muộn ghi đè cookie mới, phiên cũ không còn hiệu lực và người dùng có thể phải đăng nhập lại. Định danh không chứa tài khoản, không dùng để phân tích, không ghi log; bản ghi điều phối hết hạn cùng phiên và được job dọn. Nếu không thể tạo hoặc đọc định danh, client báo lỗi và không đăng nhập browser; guest vẫn hoạt động. Phải kiểm race khởi tạo, storage bị chặn, hai login đồng thời và response đến sai thứ tự qua browser thật.
- Identity cấp bằng chứng có chữ ký, thời hạn hữu hạn và phạm vi duy nhất là thu hồi phiên đã chỉ định. Endpoint thu hồi bằng chứng hoạt động lặp lại an toàn và xác nhận khi phiên đã thu hồi; sau khi bằng chứng hết hạn, server chỉ xác nhận phiên đã ngừng hoạt động và không dùng nó để thu hồi phiên đang hoạt động. Bằng chứng không cho phép đăng nhập, lấy token hay đọc hồ sơ. Trình duyệt lưu yêu cầu thu hồi chưa xác nhận để thử lại sau mất mạng hoặc mất phản hồi; endpoint vẫn kiểm Origin và header ứng dụng. XSS có thể dùng bằng chứng để thu hồi phiên nên không ghi nó vào URL hay log. Trường hợp storage không dùng được và cạnh tranh phản hồi giữa các tab phải được xử lý, kiểm thử và nêu giới hạn trước khi nghiệm thu.
- Chuyển dần hợp đồng: công bố endpoint browser mới, giữ API token cũ cho consumer hiện tại, chuyển web và có rollback. Khi chuyển client, yêu cầu đăng nhập lại một lần, xoá refresh token cũ khỏi sessionStorage và không gửi nó sang cookie. Không định ngày dừng API cũ tại đây; việc dừng cần kiểm consumer và quyết định riêng.
- Cookie HttpOnly giảm khả năng script đọc refresh token; XSS vẫn có thể thực hiện hành động với quyền người dùng và đọc access token trong bộ nhớ. Giới hạn JWT ở service xác minh offline và rủi ro OTP theo ADR-0030 vẫn cần được xử lý riêng.

## Kiểm chứng

Test hợp đồng cũ/mới, browser thật qua HTTPS và gateway, CSRF âm/dương, rotation/replay đồng thời, logout, reset, đình chỉ, reload, lỗi mạng, social và chuyển tenant. Kiểm fallback không Web Locks và tính tương thích consumer trước khi kết luận triển khai hoàn tất.

Liên quan: REQ-001.
