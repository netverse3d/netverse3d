# ADR-0072: Nạp gói ngôn ngữ và thoại NPC theo nhu cầu

- Trạng thái: accepted
- Ngày: 2026-12-07
- Xem thêm: [ADR-0017](./ADR-0017-web-client-layers.md), [ADR-0026](./ADR-0026-public-shop-media-and-tenant-creation.md), [ADR-0060](./ADR-0060-rl-bots-before-chatbot.md), [ADR-0070](./ADR-0070-player-hud-zones.md), [ADR-0071](./ADR-0071-player-settings-catalog.md)

## Bối cảnh

Web 3D xuất tĩnh và ứng dụng đọc kho chữ tiếng Việt từ `apps/web-3d/src/ui/text/vi.ts`. Khung Cài đặt của HUD do #743 và #769 tích hợp. Bản đầu cần Tiếng Việt và English trên Web 3D, PWA và cho thoại NPC cố định. Người chơi phải đổi được cả trong khi đang ngồi máy. Chi phí tải ban đầu cần phụ thuộc vào ngôn ngữ dùng lúc đó, kể cả khi danh mục có thêm nhiều ngôn ngữ.

## Quyết định

Phạm vi được chủ dự án duyệt trong [#775](https://github.com/netverse3d/netverse3d/issues/775).

### Dữ liệu và đường tải

1. Web 3D có một danh mục locale dùng chung, mỗi mục gồm mã ngôn ngữ, tên tự gọi và tham chiếu gói theo phiên bản. Tiếng Việt là mặc định khi chưa có lựa chọn hợp lệ. Gói văn bản chứa chuỗi của ứng dụng và lời phụ đề. Số, ngày giờ và số nhiều định dạng theo locale đang áp, không đổi giá trị nghiệp vụ, mã dữ liệu hoặc văn bản người chơi tạo.
2. Khi mở game, client yêu cầu gói chữ của locale đã chọn. Các gói khác chỉ tải khi người chơi cần. Khi mở mà chưa lấy được gói đã chọn, lớp khởi động hiện thử lại với chữ tối thiểu đóng cùng bản phát hành. Giá trị đã lưu chỉ đổi sau khi người chơi chọn một gói hợp lệ và gói đó tải thành công.
3. Chỉ mục thoại giữ ID câu, ID người nói và khoá phụ đề ổn định. Mỗi locale thoại ánh xạ ID câu tới mã tài sản, phiên bản clip và mốc trong câu nếu có. Yêu cầu clip của locale đang dùng phát sinh từ tương tác cần câu đó. Nội dung có sẵn chỉ được dùng lại khi trùng locale và phiên bản. Tài sản do Media quản lý dùng phân phối và quy tắc truy cập của REQ-006 và ADR-0026. Chỉ mục dùng mã tham chiếu tài sản thay cho URL ký sẵn. #775 giao issue lời chào mẫu chốt nguồn, định dạng, đường phân phối và bằng chứng kiểm trên thiết bị đích.
4. Mỗi bản phát hành liên kết đúng phiên bản chỉ mục, gói và clip. Cache có thể dùng lại dữ liệu của phiên bản đã tải khi trình duyệt còn giữ. Khi lùi bản ứng dụng, phải phục vụ lại tài sản của bản tương ứng.

### Đổi ngôn ngữ trong HUD

1. Đăng ký Ngôn ngữ giao diện ở nhóm Giao diện, Giọng thoại và Phụ đề ở nhóm Âm thanh theo ADR-0071. Lưu trên thiết bị. Giọng có lựa chọn Theo giao diện và lựa chọn bản thu cụ thể. Phụ đề bật mặc định, đi theo ngôn ngữ giao diện và có công tắc riêng.
2. Trong lúc tải ngôn ngữ giao diện, hiển thị chờ trong dòng cài đặt và giữ chữ đang dùng. Khi nhận đủ gói và yêu cầu vẫn là mới nhất, áp toàn bộ UI và thuộc tính `lang` cùng lúc rồi lưu lựa chọn. Giữ cảnh WebGL, kết nối phòng, máy đang ngồi, đồng hồ và focus trong Cài đặt. Tải lỗi giữ gói và lựa chọn cũ, hiện Thử lại. Phản hồi cũ đến sau yêu cầu mới bị bỏ qua. Khôi phục mặc định đi qua cùng đường áp và lưu.
3. Câu thoại đang chạy giữ clip, mốc và phụ đề của câu đó. Câu kế tiếp lấy giọng và gói phụ đề đang có hiệu lực lúc bắt đầu. Trình phát bắt đầu từ thao tác tương tác với NPC. Nếu clip lỗi hoặc trình duyệt từ chối phát, câu giữ phụ đề khi đang bật và người chơi tiếp tục tương tác. Nếu người chơi bỏ câu, huỷ chờ và ngăn clip đến muộn tự phát.
4. PWA dùng cùng lựa chọn giao diện với Web 3D trong phạm vi lưu trữ của trình duyệt. Trang báo mất mạng có câu ngắn và nút thử lại theo lựa chọn lưu hợp lệ. Nếu giá trị thiếu hoặc hỏng, trang có lời nhắc tối thiểu Việt–Anh và nút thử lại, đọc được mà không cần tải gói từ mạng.

### Thêm ngôn ngữ

Thêm locale vào danh mục và cung cấp gói chữ cùng bộ khoá, tham số, quy tắc số nhiều, bản dịch phụ đề và clip của những câu được phát hành. Các mục chọn sinh từ danh mục cài đặt. Kiểm tự động từ chối gói thiếu khoá, tham số không khớp, thông điệp số nhiều dùng nhánh không hợp lệ hoặc thiếu nhánh mặc định, và clip của câu phát hành bị thiếu trong một ngôn ngữ thoại được công bố. Bản dịch giả dùng cùng trình tạo gói để thử chuỗi dài ở 390px. Lời chào mẫu của mốc đầu cần đủ hai bản thu và hai bản phụ đề.

## Kiểm chứng

| Kịch bản                                           | Kết quả mong đợi                                                                                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Vào game trên cache sạch bằng một locale           | Network có gói chữ tương ứng và chưa có yêu cầu clip trước thao tác với NPC.                                                            |
| Đổi từ Việt sang Anh lúc trong phòng, gói tải chậm | Dòng cài đặt báo đang tải, giao diện Việt giữ nguyên đến khi gói Anh sẵn sàng. Cùng phòng, cùng cảnh, cùng phiên và focus.              |
| Tải gói thất bại hoặc bấm đổi liên tiếp            | Giữ giao diện và lựa chọn đã áp khi lỗi. Chỉ phản hồi của yêu cầu mới nhất được dùng.                                                   |
| Đổi sang giọng Anh khi NPC đang nói tiếng Việt     | Câu hiện tại nói hết bằng tiếng Việt. Lần tương tác tiếp phát bản Anh và vẫn hiện phụ đề Việt khi giao diện là tiếng Việt.              |
| Không tải được clip hoặc đã bỏ câu                 | Nếu clip lỗi, phụ đề đang bật vẫn đọc được. Clip hoàn tất sau khi người chơi bỏ câu không tự phát.                                      |
| Mở PWA lúc mất mạng                                | Đọc được lựa chọn thì hiện trang thử lại theo locale đã lưu. Giá trị lưu hỏng vẫn có lời nhắc và thao tác thử lại.                      |
| Thêm locale kiểm thử                               | Cùng đường đăng ký và nạp gói phục vụ locale mới. Từ chối gói thiếu khoá, sai tham số hoặc có thông điệp số nhiều thiếu nhánh mặc định. |

## Phạm vi liên quan

Thoại cố định của REQ-074 dùng câu có sẵn. TTS thời gian thực và NPC phục vụ học tăng cường đi theo REQ-023, REQ-024 và ADR-0060. Voice chat giữa người chơi theo REQ-063. Phạm vi lần đầu là chữ và thoại do Web 3D/PWA sở hữu, cùng lời chào mẫu. Email, push và nội dung do người chơi tạo thuộc các luồng riêng.

Liên quan: REQ-004, REQ-006, REQ-072, REQ-074.
