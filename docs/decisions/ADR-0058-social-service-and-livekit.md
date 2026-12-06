# ADR-0058: Service social cho giao lưu, voice qua LiveKit tự host

- Trạng thái: accepted
- Ngày: 2026-12-06
- Xem thêm: [ADR-0011](./ADR-0011-station-screens.md), [ADR-0020](./ADR-0020-monorepo-layout-and-index.md), [ADR-0056](./ADR-0056-land-lease-and-shop-building.md)

## Bối cảnh

REQ-020 trước đây chỉ có chat văn bản trong tiệm và kết bạn; REQ-063 chỉ có voice trong tiệm. Netverse hướng tới một cộng đồng: người chơi cần đọc lại cuộc trò chuyện, nói chuyện với bạn ở bất cứ đâu trong thành phố và xem bạn chơi. Các issue #591–#594 không sẵn sàng vì chưa biết tin đi qua đâu, có lưu không, voice truyền qua đâu.

## Các lựa chọn và hệ quả

- Chat đi qua room của game server, không lưu: nhẹ, ít dữ liệu cá nhân, nhưng không đọc lại được và không có kênh ngoài tiệm.
- Service social riêng có cơ sở dữ liệu: lưu được lịch sử, có kênh chung, nhóm, nhắn riêng và báo cáo, nhưng thêm một service phải vận hành và giữ dữ liệu cá nhân.
- Voice ngang hàng giữa trình duyệt: không cần máy chủ media nhưng chỉ ổn với ba, bốn người.
- Voice qua máy chủ SFU tự host (LiveKit, Apache-2.0): chịu được kênh đông người và stream màn hình, phải vận hành thêm máy chủ và TURN.
- Voice qua dịch vụ ngoài: không phải vận hành nhưng tốn phí và không tự host.

## Quyết định

Ngày 2026-12-06, chủ dự án chọn:

1. Thêm `services/social` giữ quan hệ bạn bè, chặn, nhóm, lịch sử chat và báo cáo vi phạm. Identity vẫn giữ tài khoản và hồ sơ; social chỉ lưu định danh người dùng.
2. Chat có bốn loại kênh: kênh của tiệm, kênh chung toàn app, nhóm và nhắn riêng giữa bạn bè. Lịch sử lưu 90 ngày; tin của tài khoản đã xoá được ẩn danh hoá.
3. Tin tối đa 200 ký tự, tối đa một tin mỗi giây. Từ cấm lấy từ danh sách nhóm giữ trong repo và được che thành `***`. Báo cáo chuyển về `platform_admin` trên trang quản trị; xử lý bằng ẩn tin hoặc khoá chat có thời hạn.
4. Người chơi tìm người theo tên hiển thị để kết bạn.
5. Voice và stream màn hình đi qua LiveKit tự host trên cụm của dự án. Social cấp token vào phòng LiveKit theo quyền của người chơi; LiveKit không giữ dữ liệu tài khoản.
6. Voice có nhóm (tối đa 8 người, nghe được ở mọi nơi trong thành phố) và kênh chung của tiệm (tối đa 8 người nói cùng lúc). Mặc định bấm để nói; mỗi người tự tắt tiếng người khác phía mình; chủ tiệm khoá micro người trong kênh tiệm; không ghi âm.
7. REQ-055 (thư giữa người chơi) bỏ; nhắn riêng giữa bạn bè thuộc REQ-020.

## Hệ quả

- Catalog cần thêm thành phần `services/social` khi issue dựng service bắt đầu, theo bố cục repo của ADR-0020.
- Cụm cần thêm LiveKit và một máy chủ TURN; cách triển khai và giới hạn tài nguyên làm trong issue hạ tầng riêng.
- Lưu chat 90 ngày là dữ liệu cá nhân: chính sách xoá theo yêu cầu người dùng phải có trước khi mở cho người ngoài nhóm.

## Phạm vi và điều còn mở

- Stream màn hình theo ADR-0011, chốt ngày 2026-12-06 (#538).
- Cập nhật 2026-12-06 (#592): mỗi người tối đa 200 bạn, số này là cấu hình; mặc định bạn bè thấy mình ở tiệm nào, tắt được trong trang cài đặt (REQ-065).
- Quyền tạo nhóm ngoài bạn bè chưa chốt.
