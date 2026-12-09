# ADR-0074: Google, GitHub và phương thức đăng nhập của tài khoản người chơi

- Trạng thái: accepted
- Ngày: 2026-12-08
- Issue: #797
- Xem thêm: [ADR-0045](./ADR-0045-browser-session-cookie.md), [ADR-0069](./ADR-0069-username-as-player-id.md), [ADR-0071](./ADR-0071-player-settings-catalog.md)

## Bối cảnh

Web 3D dùng phiên trình duyệt của Identity. Identity xác minh được thông tin đăng nhập từ Google và GitHub. Phiên đăng nhập, email khôi phục, danh tính từ nhà cung cấp và tên người chơi có các vòng đời riêng.

## Quyết định

1. Tài khoản giữ UUID do Identity cấp. Tên hiển thị và username theo quy tắc nhập môn của REQ-070. Danh tính Google dùng `sub` đã xác minh. Danh tính GitHub dùng ID số đã xác minh. Identity tra liên kết bằng cặp nhà cung cấp và định danh của họ.
2. Khi danh tính chưa liên kết trả email trùng tài khoản Netverse đã xác minh, chỉ gắn sau khi người chơi xác nhận bằng mật khẩu hiện tại hoặc mã một lần dành cho liên kết gửi đến email đã xác minh trên tài khoản Netverse. Giữ nguyên liên kết đã lưu. Thử thách ràng buộc với giao dịch OAuth và tài khoản cần xác nhận. Dùng mục đích mã riêng cho liên kết, đăng ký và đặt lại mật khẩu.
3. Người chơi OAuth mới thiếu email đáng tin cậy được vào game sau khi hoàn tất nhập môn. Email khôi phục có thể được bổ sung và xác minh từ Cài đặt → Tài khoản để đặt mật khẩu hoặc khôi phục qua email.
4. Cài đặt → Tài khoản và lối tắt trên HUD mở cùng nội dung. Người chơi có thể quản lý email, liên kết hoặc gỡ phương thức, đặt hoặc đổi mật khẩu và đăng xuất. Identity kiểm tra còn phương thức đăng nhập sử dụng được khi gỡ. Đổi hoặc đặt lại mật khẩu thu hồi phiên theo hợp đồng hiện hành.
5. Web 3D dùng phiên Identity theo ADR-0045 sau khi đăng nhập bằng mật khẩu, Google hoặc GitHub. Khi đăng nhập lại bằng nhà cung cấp đã gắn, dựa vào định danh của liên kết đã lưu. Khi làm mới phiên, Identity xác định thời hạn và quyền từ phiên đã cấp.

### Dấu nhận diện nhà cung cấp

Nút OAuth hiển thị dấu SVG cạnh tên nhà cung cấp, qua component `BrandMark` của `@netverse/ui`. Dấu chữ G bốn màu lấy theo [hướng dẫn nhận diện nút đăng nhập Google](https://developers.google.com/identity/branding-guidelines), đặt trên nền trắng và giữ nguyên màu. Dấu Invertocat lấy từ [bộ logo GitHub](https://brand.github.com/foundations/logo), hiển thị một màu cạnh tên GitHub. Hai dấu chỉ dùng để nhận diện nút đăng nhập.

Liên quan: REQ-001, REQ-070.
