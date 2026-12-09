# ADR-0048: Identity sở hữu công thức nhân vật và hợp đồng hồ sơ M1

- Trạng thái: accepted
- Ngày: 2026-12-04
- Thay một phần bởi [ADR-0077](./ADR-0077-player-avatars.md) ở mục 5: ảnh đại diện là media do Netverse xử lý lại và phục vụ, không phải đường dẫn tuỳ ý
- Xem thêm: [ADR-0024](./ADR-0024-identity-origin-and-shop-tenants.md), [ADR-0045](./ADR-0045-browser-session-cookie.md), [REQ-003](../requirements/registry.yaml), [REQ-036](../requirements/registry.yaml)

## Bối cảnh

M1 cần tài khoản lưu công thức nhân vật ở server để sử dụng lại và để người chơi đã đăng nhập xem hồ sơ công khai của nhau. Guest dùng nhân vật mặc định; tài khoản có thể bỏ qua bước tạo nhân vật.

Identity hiện có hồ sơ tài khoản với tên hiển thị và URL ảnh, nhưng chưa có hợp đồng công thức nhân vật. DTO hồ sơ tài khoản hiện có những thông tin riêng như email và membership, nên không phù hợp làm nguyên mẫu phản hồi công khai. Service world tại thời điểm quyết định chưa có implementation lưu công thức được chứng minh.

ADR-0024 quy định mỗi tiệm là một tenant, và người chơi đã đăng nhập không cần là thành viên của tiệm để vào tiệm đó. Dữ liệu nhân vật của người chơi gắn với tài khoản, không mặc định thuộc tenant của tiệm.

## Các phương án

1. Identity sở hữu công thức trong module hồ sơ nhân vật tách biệt. Dùng service hiện có và gắn sở hữu với tài khoản; đổi lại Identity nhận thêm dữ liệu game và cần hợp đồng rõ ràng.
2. World hoặc một service game sở hữu công thức. Giữ domain game riêng khỏi Identity nhưng cần có service, vận hành, contract và cơ chế xác thực phù hợp.
3. Lưu công thức chỉ ở máy người dùng trong M1. Giảm công việc server nhưng không đáp ứng lưu theo tài khoản và hồ sơ hiển thị cho người khác.

## Quyết định

1. Identity lưu công thức nhân vật server-side trong module hồ sơ nhân vật tách biệt. Không tạo microservice mới chỉ để lưu công thức M1.
2. Công thức gắn với tài khoản; quyền sửa chỉ thuộc chủ tài khoản được xác thực. Contract cụ thể phải kiểm mẫu, ô, màu và version hợp lệ ở server.
3. M1 có tóc, áo, quần, giày và một ô phụ kiện; mỗi ô có năm mẫu và lựa chọn không dùng. Tối đa một phụ kiện được đeo. Khi không dùng áo, quần hoặc giày tùy chỉnh, nhân vật vẫn có lớp trang phục cơ bản kín đáo. Màu lấy từ bảng cố định; tài khoản có thể thay đổi tự do.
4. Guest dùng nhân vật mặc định. Tài khoản có thể bỏ qua tạo nhân vật và dùng mặc định, sau đó mở lại màn tạo hoặc sửa từ bảng tài khoản. Bỏ qua không tự xóa hoặc ghi đè công thức đã lưu.
5. Hồ sơ công khai chỉ dành cho người đã đăng nhập; các trường được phép là tên hiển thị, ID người chơi và nhân vật 3D hoặc ảnh đại diện. Người chơi mở hồ sơ từ nhân vật hoặc danh sách người trong tiệm. M1 cho phép dùng room giả để nghiệm thu hai lối mở; điều này không thay test quyền Identity hoặc chứng minh realtime production.
6. Với tài khoản bị khóa, hồ sơ chỉ thông báo tài khoản bị khóa; ID không tồn tại trả thông báo khác. Không đưa thêm dữ liệu tài khoản vào thông báo khóa.
7. Danh mục và công thức phải có cách xử lý phiên bản, dữ liệu không hợp lệ và asset không còn khả dụng; contract chi tiết được đặc tả và kiểm trong issue thi hành. Không dùng nguyên DTO `/me` hiện tại làm phản hồi hồ sơ công khai.
8. Mở khóa món theo REQ-057, tìm người theo ID và kết bạn không thuộc Avatar M1. Trạng thái kết bạn chỉ xuất hiện khi tính năng đó có.

## Hệ quả

- Cần phân định rõ ownership, contract API, validation, lưu trữ và tương thích phiên bản giữa Identity, client và asset catalog; không áp đặt sẵn schema hoặc endpoint trong ADR này.
- Cần test persistence, quyền truy cập, lỗi lưu và hai nhân vật có màu khác nhau không ảnh hưởng nhau; dữ liệu room giả không thay thế test Identity thật.
- Danh mục năm mẫu mỗi nhóm, bảng màu và lớp trang phục cơ bản cần được nhóm kiểm asset, đề xuất hình thức và nghiệm thu theo issue thực hiện.
- Các issue #100, #101, #41 và #42 được refine sau khi REQ-003 và quyết định này được chấp nhận; phạm vi sửa và dependency cụ thể được ghi trong từng issue.
