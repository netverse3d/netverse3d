# ADR-0075: Bố cục hồ sơ người chơi theo ý định và ánh sáng studio cho nhân vật

- Trạng thái: accepted
- Ngày: 2026-12-09
- Issue: #42
- Xem thêm: [ADR-0041](./ADR-0041-registered-interface-components.md), [ADR-0070](./ADR-0070-player-hud-zones.md)

## Bối cảnh

Bản đầu của hồ sơ công khai (#42) là một thẻ nhỏ: chân dung, tên, username, ngày tham gia và hai nút sắp có. Khi duyệt bằng mắt, người chơi thấy hồ sơ quá đơn giản so với một game. Chân dung chụp dưới ánh sáng tiệm nên tối và ám màu, nhìn không rõ nhân vật.

Các phần hồ sơ người chơi mong đợi thuộc nhiều issue: thống kê chơi (#807), bạn bè (#592), nhắn tin (#623). Nếu mỗi issue tự thêm khối vào thẻ, hồ sơ sẽ thành một cột dài không có thứ tự.

Màn tạo và chỉnh nhân vật (#41, #101) cũng cần nhìn nhân vật rõ như hồ sơ.

## Quyết định

1. Hồ sơ mở trong hộp thoại cỡ `xl`. Trên cùng là dải danh tính cố định: ảnh đại diện, tên, username, ngày tham gia và các nút thao tác. Dải này giữ nguyên khi đổi mục, để người xem luôn biết đang xem hồ sơ của ai.
2. Dưới dải danh tính là thanh mục (`Tabs`). Mỗi mục trả lời một ý định của người xem:

   | Mục       | Câu hỏi của người xem       | Nội dung                                          | Issue      |
   | --------- | --------------------------- | ------------------------------------------------- | ---------- |
   | Tổng quan | Người này là ai?            | Sân khấu nhân vật góc 3/4 và các ô tóm tắt        | #42        |
   | Nhân vật  | Nhân vật trông thế nào?     | Sân khấu lớn, đổi góc trước, 3/4, nghiêng và sau  | #42        |
   | Hoạt động | Người này chơi thế nào?     | Thống kê chơi                                     | #807       |
   | Xã hội    | Tôi và người này liên quan? | Trạng thái kết bạn, nhắn tin                      | #592, #623 |

3. Chỉ hiện mục có dữ liệu thật. Issue mang dữ liệu thêm mục của mình vào thanh mục, theo thứ tự ở bảng trên. Không hiện mục rỗng hay mục khoá chờ tính năng.
4. Nút thao tác chưa có tính năng thì hiện ở trạng thái tắt kèm một dòng nói rõ sắp có. Issue mang tính năng bật nút đó.
5. Nhân vật được chụp trong một cảnh studio riêng, không dùng ánh sáng của tiệm. Cảnh studio dùng preset `character-studio` của bộ ánh sáng chung. Nhân vật đứng ở gốc toạ độ, mặt hướng `+z`. Máy quay đặt ngang tầm mắt người đứng xem. Góc mặc định là 3/4, lệch khoảng 25° sang phải.
6. Mọi chỗ cần nhìn rõ nhân vật dùng cùng preset và cùng quy ước góc máy: hồ sơ, màn tạo nhân vật, màn chỉnh nhân vật. Đổi ánh sáng nhân vật là đổi preset, không chỉnh riêng từng màn.
7. Sân khấu nhân vật là component `CharacterStage` đã đăng ký trong `packages/ui`. Dải danh tính dùng `PlayerCard`.

## Hệ quả

- #807, #592 và #623 thêm mục vào hồ sơ thay vì tự đặt khối mới.
- #41 và #101 dựng phòng chỉnh nhân vật với preset `character-studio`, không tạo bộ đèn riêng.
- Mở hồ sơ chụp bốn góc nhân vật một lần. Ảnh nằm trong bộ nhớ của hộp thoại, không lưu lên máy chủ.
- Khi #101 có công thức nhân vật, sân khấu vẫn dùng ảnh chụp từ cảnh. Thay ảnh bằng cảnh 3D xoay được là quyết định riêng.

Liên quan: REQ-003, ADR-0070.
