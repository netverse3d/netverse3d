# ADR-0069: Username duy nhất là ID người chơi, room dùng id tài khoản

- Trạng thái: accepted
- Ngày: 2026-12-07
- Mục 4 được bổ sung bởi [ADR-0073](./ADR-0073-player-onboarding-names.md) ngày 2026-12-07: form đăng ký trên web chỉ còn email và mật khẩu; màn nhập môn hỏi tên hiển thị và username.
- Xem thêm: [ADR-0048](./ADR-0048-avatar-recipe-identity.md), [ADR-0024](./ADR-0024-identity-origin-and-shop-tenants.md), [ADR-0067](./ADR-0067-go-game-core-and-wasm.md), [REQ-070](../requirements/registry.yaml), [REQ-003](../requirements/registry.yaml)

## Bối cảnh

ADR-0048 mục 5 cho hồ sơ công khai hiện "ID người chơi" nhưng không nói ID đó là gì. Identity chỉ có email (duy nhất, riêng tư) và tên hiển thị (không duy nhất). Giao thức realtime khai `playerId` là chuỗi; room giả dùng vé tạm, còn nghĩa của `playerId` ở room thật chưa chốt (#67). Hồ sơ người chơi (#42) cần nối nhân vật trong tiệm với đúng tài khoản. Chủ dự án chốt ngày 2026-12-07 (#738).

## Các phương án

1. Mã ngắn do hệ thống sinh làm ID người chơi. Duy nhất và ổn định nhưng người chơi không tự chọn, khó nhớ.
2. Id tài khoản (UUID) làm ID người chơi. Không cần thêm dữ liệu nhưng dài, khó đọc và khó gõ khi tìm.
3. Username do người chơi chọn làm ID người chơi, room vẫn dùng id tài khoản. Giống cách các game thường làm; cần thêm trường và bước chọn tên.

## Quyết định

Chọn phương án 3.

1. ID người chơi trong ADR-0048 mục 5 là username, duy nhất trên toàn hệ thống.
2. Username dài 3–20 ký tự, gồm a-z, 0-9, dấu chấm và gạch dưới, bắt đầu bằng chữ. Không phân biệt hoa thường; lưu và hiện chữ thường.
3. Có danh sách tên cấm là cấu hình, ví dụ `admin`, `netverse`, `support`.
4. Người chơi tự chọn username, bắt buộc trước khi vào game. Tài khoản đã có được hỏi ở lần đăng nhập tới. Luồng đăng ký của REQ-001 không đổi; bước tạo nhân vật vẫn bỏ qua được theo ADR-0048 mục 4.
5. Đổi username được, mỗi lần cách nhau số ngày là cấu hình, khởi tạo 30. Tên cũ được giữ trong cùng khoảng đó, tài khoản khác không lấy được.
6. `playerId` trong giao thức realtime là id tài khoản identity, không đổi khi username đổi. Hồ sơ và danh sách người trong tiệm hiện username. Đây là phần nghĩa của `playerId` mà #67 cần ghi vào hợp đồng realtime.
7. Hồ sơ công khai tra theo id tài khoản hoặc username và trả về cả hai.

## Hệ quả

- Identity cần thêm username, kiểm định dạng, tên cấm, giữ tên cũ và giới hạn đổi; client cần bước chọn username trước khi vào game.
- Khách chưa đăng nhập không có username và không có hồ sơ công khai.
- Tìm người theo username và kết bạn vẫn ngoài Avatar M1 theo ADR-0048 mục 8.
