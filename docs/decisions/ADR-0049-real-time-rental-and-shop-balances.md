# ADR-0049: Thuê máy theo thời gian thực và số dư riêng tại tiệm

- Trạng thái: accepted
- Chính sách phục hồi sau sự cố xác minh quyền được bổ sung bởi [ADR-0051](./ADR-0051-auth-verification-outage-recovery.md).
- Ngày: 2026-12-04
- Xem thêm: [ADR-0010](./ADR-0010-one-way-virtual-currency.md), [ADR-0021](./ADR-0021-two-real-money-flows.md), [ADR-0033](./ADR-0033-credit-rate-play-block-and-starter-points.md)

## Bối cảnh

ADR-0010 và ADR-0033 quy định trả trước từng block; ADR-0033 quy định số dư Xèng nguyên. Chủ dự án chọn tính theo thời gian thực và giữ số dư riêng tại từng tiệm, cần thay thế một phần các quyết định cũ. Issue #539 theo dõi phần phục hồi và đối soát; #63 chưa thể triển khai theo hướng mới trước khi các quyết định liên quan được chấp nhận.

Hai phương án đã cân nhắc: giữ block và số nguyên giúp tính toán đơn giản; tính thời gian thực và hỗ trợ phần lẻ phản ánh thời gian sử dụng nhưng cần tính chính xác, kiểm tranh chấp và đối soát khi gián đoạn.

## Quyết định

1. Người đã đăng nhập sử dụng máy theo giá giờ đã xác nhận. Bắt đầu tính phí khi máy mở thành công, không tính trong thời gian máy bị khóa. Giá đã xác nhận được giữ đến mốc xác nhận tiếp theo; khi giá thay đổi trước khi xác nhận được ghi nhận, báo giá mới và yêu cầu xác nhận lại.
2. Chi phí chính xác được cộng qua các đoạn sử dụng hợp lệ trong cùng phiên. Chỉ khi phiên kết thúc hẳn mới làm tròn tổng đến 0,01 Xèng theo quy tắc gần nhất, đúng nửa lên. Số thu không vượt số dư được dành cho phiên và không tạo nợ.
3. Số dư hợp lệ của người chơi tại một tiệm được dành cho phiên máy của người đó tại tiệm; dành số dư không phải thu trước. Xèng nạp thành công cập nhật khả năng tiếp tục. Khi phiên kết thúc, thu phần hợp lệ và giải phóng phần còn lại; không dùng cùng số dư cho giao dịch khác trong lúc được dành.
4. Xèng đã nạp và Xèng khuyến mại được theo dõi riêng trong số dư tiệm; chúng cùng vòng đời. Khi chốt phí, trừ Xèng khuyến mại trước Xèng đã nạp. Số dư đến 0,01 Xèng, một Xèng bằng 1.000đ và tiền mỗi đơn nạp vẫn là bội 1.000đ.
5. Khi chi phí chính xác đạt số dư dành cho phiên, xác định mốc hết số dư. Nếu lỗi hoặc độ trễ hệ thống làm máy khóa muộn, không thu phí phần trễ do hệ thống; lưu thời điểm khóa thực tế để đối soát. Số dư và thời gian hiển thị là ước tính khi cần; không dùng con số đã làm tròn trên giao diện để xác định mốc khóa hay ghi sổ.
6. Khi room server dừng, ngừng tính phí từ thời điểm gián đoạn đáng tin cậy. Nếu không xác định chính xác, dùng mốc cuối có bằng chứng phiên còn hoạt động; không thu khoảng không có bằng chứng. Bằng chứng đến sau không làm phát sinh thu thêm hồi tố. Lưu chứng cứ và đưa trường hợp chưa rõ vào đối soát.
7. Máy bị khóa có thể được giữ theo chính sách tiệm trong giới hạn nền tảng; thời gian khóa không tính phí. Mỗi người chỉ thuê hoặc giữ một máy tại một thời điểm. Hết quyền giữ thì phiên cũ kết thúc và chốt phí; thuê lại là phiên mới. Số dư nạp được xác minh thành công vẫn được cộng một lần tại tiệm nếu quyền giữ đã hết, nhưng không lấy lại máy đã cấp cho người khác.
8. Khi người chơi mất mạng, tiếp tục tính phí khi máy còn mở, trừ khi room server gián đoạn hoặc sự kiện khác yêu cầu ngừng tính; không suy ra quyền đã bị thu hồi. Nếu kết nối đang hoạt động nhưng hệ thống không xác minh được phiên đăng nhập, khóa máy và tạm dừng tính phí từ lúc khóa đến khi xác thực lại.
9. Khi người chơi chủ động đăng xuất tại máy, yêu cầu xác nhận, sau đó chốt phí hợp lệ và rời máy. Khi đăng xuất từ thiết bị khác, khóa quyền, chốt phí đến lúc khóa và nhả máy sau đối soát. Khi quản trị khóa tài khoản, khóa quyền ngay, ngừng tính phí, giữ số dư và chứng cứ, chốt phần sử dụng hợp lệ rồi nhả máy.
10. Khi nạp được xác minh thành công, cộng đúng một lần và chỉ tự mở lại máy khi người chơi đã xác nhận trước, quyền giữ còn hiệu lực và máy còn thuộc phiên đó. Nếu không đủ điều kiện, giữ Xèng tại tiệm và thông báo; chưa xác định được kết quả thì hiển thị đang đối soát, không khẳng định thành công hay thất bại.
11. Bảo toàn các nguyên tắc sổ cái ghi kép và xử lý lặp an toàn của REQ-029. Giá, thời hạn, nguồn thời gian, hợp đồng sự kiện, mức cảnh báo, giới hạn giữ chính thức và quy trình đối soát chi tiết cần được quyết định hoặc thiết kế riêng trước khi task liên quan sẵn sàng triển khai. Thời hạn giữ, giới hạn giữ, nhịp bằng chứng và mức cảnh báo chốt ở [ADR-0065](./ADR-0065-rental-hold-evidence-and-warnings.md) ngày 2026-12-07.

## Đối chiếu trường hợp chưa xác định

| Tình huống                             | Hướng xử lý đã chọn                                                                                                  | Cần làm rõ hoặc kiểm chứng                                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Không xác định chính xác lúc room dừng | Không thu khoảng không có bằng chứng; lưu bằng chứng để đối soát; không thu thêm hồi tố khi có bằng chứng đến sau.   | Xác định nguồn thời gian, loại bằng chứng đáng tin cậy và quy trình đối soát.                                    |
| Chưa xác minh được thanh toán          | Hiển thị đang đối soát; không khẳng định thành công hoặc thất bại.                                                   | #546 kiểm trạng thái và bằng chứng PayOS sandbox sau #60; không suy diễn từ thời điểm webhook đến.               |
| Máy không còn đủ điều kiện giữ         | Khoản nạp được xác minh thành công vẫn cộng một lần vào ví tiệm; không tự mở lại hoặc lấy máy đã cấp cho người khác. | Kiểm cạnh tranh giữa hết giữ, thanh toán, chốt phiên và cấp máy; khách xác nhận thuê phiên mới nếu máy khả dụng. |

## Phạm vi thay thế

ADR này thay phần trả trước theo block trong ADR-0010 và phần số dư nguyên, giá theo block và thời lượng block tại mục 2–3 ADR-0033. Không thay tên Xèng, tỷ giá, bội số tiền nạp hay chính sách điểm khởi đầu còn hiệu lực của ADR-0033. ADR-0021 tiếp tục điều chỉnh license máy, độc lập với số dư người chơi.

## Hệ quả và việc còn mở

- REQ-011 và REQ-028 cần được cập nhật; REQ phục hồi riêng theo dõi các trường hợp gián đoạn và tiếp tục phiên. Không coi thay đổi tài liệu là bằng chứng nghiệp vụ đã hoạt động.
- Cần hợp đồng và test cho tính toán chính xác, nguồn thời gian, giữ/chốt số dư, thay giá đồng thời, đóng phiên, thanh toán lặp và trạng thái đến muộn. Không mặc định có transaction xuyên service hay tạo service mới.
- Giá trị giữ 5 phút, khoảng cấu hình 0–15 phút, tổng 30 phút và cảnh báo 10/5/1 phút chỉ là định hướng thử nghiệm, cần đánh giá trước khi áp dụng chính thức.
- Cần phân tích tác động của số dư tiệm đóng hẳn đối với các nhóm người chơi trước khi triển khai chính sách liên quan. Giá thuê hợp lệ, thời điểm tin cậy, quy trình đối soát và xử lý trường hợp chưa đủ bằng chứng còn cần quyết định.

Liên quan: REQ-010, REQ-011, REQ-028, REQ-029, REQ-045, REQ-060.
