# ADR-0055: Trang quản trị chạy cùng origin với web, dưới đường /admin

- Trạng thái: accepted
- Ngày: 2026-12-05
- Xem thêm: [ADR-0024](./ADR-0024-identity-origin-and-shop-tenants.md), [ADR-0034](./ADR-0034-api-gateway.md), [ADR-0041](./ADR-0041-registered-interface-components.md), [ADR-0045](./ADR-0045-browser-session-cookie.md)

## Bối cảnh

REQ-005 cần trang quản trị cho quản trị viên nền tảng. Theo ADR-0024, quản trị là vai trò `platform_admin` gắn trên tài khoản, không thuộc tenant. Theo ADR-0045, phiên trình duyệt dùng cookie host-only và Identity chỉ nhận đúng một Origin cấu hình ở `BROWSER_ORIGIN`. `apps/admin` mới là chỗ giữ chỗ, dự kiến dùng Next.js. Cổng hiện chuyển mọi đường `/` không khớp route khác tới bản xuất tĩnh của web.

## Các lựa chọn và hệ quả

- Cùng origin, dưới đường `/admin`: dùng lại phiên trình duyệt có sẵn, không đổi ADR-0045 hay Identity. Đăng nhập ở web là vào được admin nếu có vai trò. Admin và web chia nhau một origin nên XSS ở một bên ảnh hưởng bên kia.
- Origin riêng: cách ly tốt hơn, nhưng phải thay một phần ADR-0045 để Identity nhận nhiều Origin, mỗi origin một cookie, và sửa Identity trước khi có admin.
- Chỉ chạy trong mạng nội bộ: thêm một lớp chặn mạng, nhưng cần cấu hình triển khai riêng và vẫn phải giải bài phiên đăng nhập.

## Quyết định

Ngày 2026-12-05, chủ dự án chọn:

1. `apps/admin` là bản xuất tĩnh Next.js, phục vụ dưới đường `/admin` trên cùng origin với web. Route khai trong `infra/gateway/routes.yaml` theo ADR-0034, ưu tiên cao hơn route `/` của web.
2. Admin đăng nhập bằng phiên trình duyệt của Identity theo ADR-0045. Không có luồng đăng nhập hay cookie riêng cho admin.
3. Chỉ token có vai trò `platform_admin` dùng được admin. Người khác vào `/admin` thấy trang từ chối. API quản trị vẫn tự kiểm vai trò; giao diện ẩn hay hiện không thay việc kiểm ở service.
4. Admin ghép giao diện từ `@netverse/ui` theo ADR-0041, theo cùng tiêu chí giao diện như web.

## Phạm vi và điều còn mở

- Không đổi ADR-0045. Nếu sau này cần cách ly admin khỏi web, viết ADR mới thay quyết định này.
- Thống kê và cấu hình hệ thống của REQ-005 chưa có issue và chưa chốt nội dung.
