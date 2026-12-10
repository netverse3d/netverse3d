# ADR-0076: Thao tác với người chơi khác dùng chung một bộ hành động

- Trạng thái: accepted
- Ngày: 2026-12-10
- Issue: #42
- Bổ sung: [ADR-0070](./ADR-0070-player-hud-zones.md) ở điểm 5, gợi ý hành động khi mục tiêu là người
- Xem thêm: [ADR-0075](./ADR-0075-player-profile-layout.md), [ADR-0077](./ADR-0077-player-avatars.md), [REQ-075](../requirements/registry.yaml)

## Bối cảnh

Hồ sơ công khai (#42) mở được từ nhân vật trong cảnh hoặc từ danh sách người trong tiệm. Danh sách chỉ có ảnh nhỏ và tên, không cho biết ai đang làm gì, ai ở gần, và tiệm đông thì khó tìm một người. Đi tới cạnh một người chơi khác cũng chưa có gì xảy ra, trong khi game xã hội thường hiện một menu thao tác khi đứng cạnh người khác.

ADR-0070 cho vùng `context-action` hiện hành động của vật gần nhất, mỗi vật một hành động. Với người, thao tác có nhiều lựa chọn: xem hồ sơ, nhắn tin (#623), kết bạn (#592), và sau này mời chơi, tặng quà. Nếu danh sách và cảnh mỗi nơi tự liệt kê thao tác thì hai nơi sẽ lệch nhau khi chat và bạn bè thêm mục mới.

## Quyết định

### Bộ hành động chung

1. Thao tác với một người là một danh sách hành động tính từ người đó và người xem, đặt ở một chỗ trong `apps/web-3d/src/ui`, có test. Danh sách người trong tiệm và menu khi đến gần cùng đọc danh sách này.
2. Đợt đầu có: Xem hồ sơ; Nhắn tin, Kết bạn ở dạng tắt kèm nhãn sắp có cho tới khi #623, #592 xong. Issue nào thêm thao tác mới thì thêm vào danh sách này, không thêm thẳng vào màn hình.
3. Khách không có hồ sơ nên đứng cạnh khách không có menu. Người xem chưa đăng nhập vẫn thấy menu; mục Xem hồ sơ mời đăng nhập vì hồ sơ công khai chỉ dành cho người đã đăng nhập (REQ-003).

### Khi đến gần

4. Người có tài khoản đứng cách người chơi trong vòng 1,5 m, đo tâm tới tâm trên mặt sàn, là một điểm tương tác của cơ chế gợi ý hành động ở ADR-0070. Điểm gần nhất thắng như mọi vật; người và ghế máy cạnh nhau thì vật nào gần hơn thắng.
5. Vùng `context-action` hiện phím dùng và nhãn kèm tên người đó. Bấm phím mở menu của bộ hành động chung ngay trên vùng này. Đi ra khỏi tầm thì menu đóng.

### Danh sách người trong tiệm

6. Mỗi dòng cho biết người đó đang ngồi máy nào hay đang đứng, và cách người xem bao xa, làm tròn tới mét; dưới 1 m ghi là ngay cạnh. Danh sách xếp theo khoảng cách tăng dần, bằng nhau thì theo tên.
7. Ô tìm lọc theo tên hiển thị hoặc username, không phân biệt hoa thường và dấu. Bộ chọn nhóm có ba nhóm: tất cả, có tài khoản, khách.
8. Bấm dòng thì dòng mở rộng ra hàng nút của bộ hành động chung ngay bên dưới, thêm Tìm trong tiệm; không dùng menu nổi vì trên màn hẹp nó che các dòng khác. Mỗi lúc chỉ một dòng mở. Dòng của khách chỉ có Tìm trong tiệm.
9. Tìm trong tiệm đóng hộp danh sách, đánh dấu người đó trong cảnh bằng vòng sáng dưới chân và cột sáng trên đầu, và hiện mũi tên ở mép màn chỉ hướng khi người đó ngoài khung hình. Dấu tự bỏ khi người xem tới trong tầm ở điểm 4, khi người đó rời tiệm, hoặc khi người xem bấm bỏ tìm.
10. Vị trí và ghế lấy từ snapshot room đang vẽ nhân vật, không gọi thêm máy chủ, nên danh sách không lộ gì ngoài những gì cảnh đã cho thấy.

## Hệ quả

- Vùng `context-action` có thêm dạng menu; khung HUD và component trong `packages/ui` phải hỗ trợ trước khi màn hình dùng.
- Issue chat (#623) và bạn bè (#592) bật mục của mình trong bộ hành động chung thay vì thêm nút riêng.
- Smoke với `NEXT_PUBLIC_ROOM=fake` có thêm ca đi tới gần người giả, mở menu, và tìm một người từ danh sách.
- Thay đổi tầm 1,5 m là thay đổi ADR này.

Liên quan: REQ-075, REQ-003, REQ-071.
