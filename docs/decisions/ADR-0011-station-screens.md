# ADR-0011: Màn hình máy là lớp 2D, chia sẻ video khi khách đồng ý, màn hình chung đồng bộ bằng trạng thái

- Trạng thái: accepted
- Ngày: 2026-11-08, chốt 2026-12-06, bổ sung ảnh xem trước và màn hình chung 2026-12-06
- Xem thêm: [ADR-0058](./ADR-0058-social-service-and-livekit.md), [ADR-0023](./ADR-0023-media-service-origin-and-object-storage.md)

## Bối cảnh

Mentor gợi ý trên máy có thể dùng trình duyệt hoặc app thật như trên desktop, và có màn hình chung cho cả quán.

Bản demo mở một khung trình duyệt 2D dạng `iframe` có `sandbox` khi người chơi ngồi vào máy. Link YouTube và TikTok được đổi sang bản nhúng; link khác đưa thẳng vào khung. Người khác thấy ảnh xem trước của màn hình đó.

Nhiều trang từ chối hiện trong `iframe`, nên khung nhúng không phải trình duyệt thật. Chạy Chrome trên server rồi gửi hình về dạng video, như [neko](https://github.com/m1k1o/neko) hoặc [Hyperbeam](https://hyperbeam.com), mở được mọi trang nhưng tốn khoảng 1–2 vCPU và 1–2 GB RAM mỗi phiên (ước tính, chưa đo).

Trình duyệt không cho trang đọc hình của `iframe` khác origin, nên chỉ nội dung do Netverse tự vẽ mới phát thành video được. Bản đề xuất ngày 08/11 chỉ có ảnh xem trước; #538 bổ sung hướng xem video có đồng ý, bảng quản lý của chủ tiệm và bản ghi.

## Các lựa chọn và hệ quả

- Chỉ ảnh xem trước: rẻ, ít rủi ro riêng tư, nhưng chủ tiệm không quản lý được máy và người chơi không xem nhau chơi được.
- Video qua LiveKit (ADR-0058) cho nội dung Netverse vẽ, có đồng ý từng phiên: xem trực tiếp được game trong máy; trang nhúng và video ngoài không thu được, phải hiện trạng thái trung tính.
- Thêm chia sẻ tab bằng quyền trình duyệt: thu được cả trang nhúng, nhưng phải xin quyền mỗi phiên, iPhone Safari không hỗ trợ và dễ lộ nội dung riêng.
- Không ghi hình, ghi khi có sự cố, hoặc ghi liên tục: tăng dần dung lượng và lượng dữ liệu hình của khách phải giữ.

## Quyết định

Ngày 2026-12-06, chủ dự án chốt (#538):

**Máy cá nhân**

1. Ngồi vào máy thì mở lớp màn hình 2D (`Desktop`) gồm game của Netverse, trình duyệt nhúng theo danh sách cho phép và video nhúng. Màn hình 3D của máy hiện ảnh xem trước theo mức chia sẻ của khách: khách đã chia sẻ thì người xung quanh thấy ảnh nội dung do Netverse vẽ; chưa chia sẻ hoặc chọn không bao giờ thì chỉ thấy trạng thái trung tính kèm tên ứng dụng đang mở. Ảnh cập nhật mỗi 10 giây; số giây là cấu hình.
2. Người chơi khác chỉ xem video màn hình máy khi khách chủ động chia sẻ. Mặc định hỏi một lần mỗi phiên khi ngồi vào máy; trang cài đặt (REQ-065) có ba mức: hỏi mỗi phiên, luôn cho bạn bè xem, không bao giờ. Không xin quyền chia sẻ màn hình của trình duyệt.
3. Chỉ phát nội dung do Netverse vẽ, qua LiveKit theo ADR-0058. Trang nhúng, video ngoài, hoặc khi khách chưa chia sẻ hay đã tắt, người xem thấy trạng thái trung tính; người chia sẻ được giải thích vì sao nội dung không thu được.

**Trình duyệt nhúng và video nhúng**

4. Danh sách trang cho phép là một tệp cấu hình toàn hệ thống trong `apps/web-3d`, đổi qua PR, chủ dự án duyệt. Bản đầu gồm YouTube, Wikipedia và trang tài liệu của Netverse. Không đưa origin của chính ứng dụng vào danh sách. Chuyển sang trang quản trị khi có issue riêng.
5. Khung nhúng dùng `sandbox="allow-scripts allow-same-origin"`: không popup, không gửi form, không điều hướng trang cha. Sau 10 giây chưa tải xong thì báo không mở được; số giây là cấu hình. Ô Video dùng chung khung này, chỉ khác danh sách cho phép.
6. Không làm proxy để gỡ chặn nhúng của trang khác. Chrome chạy trên server để sau; nếu cần thì giới hạn một phiên mỗi tiệm.

**Quản lý máy của tiệm**

7. Chủ tiệm có bảng quản lý máy đang bật theo chính sách tiệm. Nhân viên cần quyền xem màn hình riêng, không mặc nhiên được xem vì có quyền quản lý máy. Người chơi được thông báo trước khi thuê và có chỉ báo khi màn hình đang được xem.
8. Bảng quản lý phát trực tiếp tối đa 4 khung; các máy khác hiện ảnh chụp cập nhật mỗi 10 giây, có nhãn "không trực tiếp". Bấm vào một máy thì máy đó chuyển sang trực tiếp. Thiết bị hoặc đường truyền không đủ thì khung trực tiếp rớt về ảnh và ghi rõ.

**Bản ghi**

9. Chỉ ghi khi có sự cố: người có quyền ghi của tiệm (quyền riêng, khác quyền xem) bật ghi một máy, ví dụ khi có tranh chấp hoặc gian lận. Khách thấy chỉ báo đang ghi.
10. Bản ghi lưu trên SeaweedFS (ADR-0023) 7 ngày rồi tự xoá. Chỉ người có quyền ghi của tiệm và `platform_admin` được xem và xoá. Khách yêu cầu xoá đoạn ghi phiên của mình thì xoá trong 7 ngày. Chỉ máy đang ghi mới tốn dung lượng.

**Màn hình chung của tiệm**

11. Màn hình chung (`ShopScreen`) đồng bộ trạng thái như mã video và thời điểm, hoặc trạng thái trận đấu; mỗi máy tự hiển thị. Không gửi video từ server. Chủ tiệm chọn một trong ba loại nội dung (REQ-034):
    - Video xem chung: video trong danh sách cho phép của ô Video ở mục 5.
    - Trận đấu đang diễn ra: một trận game trên máy (REQ-033) đang chơi ở máy của tiệm, kể cả trận người đấu bot. Màn hình hiện bàn cờ dựng từ trạng thái trận, không phải video màn hình máy, nên không cần khách chia sẻ.
    - Bảng xếp hạng: top 10 người chơi theo số trận thắng tại máy của tiệm trong tuần, tuần bắt đầu thứ Hai; trận với bot không tính. Kết quả trận do room server (`services/game`) ghi, không nhận từ trình duyệt của máy.

## Hệ quả

- Ảnh xem trước và màn hình chung gần như không tốn server; video và bản ghi tốn băng thông LiveKit và dung lượng lưu trữ theo số máy đang phát hoặc ghi.
- Trình duyệt trên máy không mở được mọi trang.
- Giao thức realtime cần tin nhắn cho ảnh xem trước, trạng thái chia sẻ và trạng thái màn hình chung.
- Quyền xem màn hình và quyền ghi là hai quyền mới trong tenant của tiệm (ADR-0024).

## Phạm vi và điều còn mở

- Thông báo trước khi thuê viết thế nào và đặt ở đâu do issue giao diện đề xuất, chủ dự án duyệt bằng mắt.
- Bản ghi là dữ liệu cá nhân: chính sách xoá theo yêu cầu phải chạy được trước khi mở cho người ngoài nhóm.

Liên quan: REQ-032, REQ-034, REQ-063, REQ-065.
