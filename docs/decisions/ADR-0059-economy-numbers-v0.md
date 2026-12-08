# ADR-0059: Bảng số kinh tế v0 cho thuê đất, điểm doanh thu và bài trí

- Trạng thái: accepted
- Ngày: 2026-12-06
- Xem thêm: [ADR-0021](./ADR-0021-two-real-money-flows.md), [ADR-0033](./ADR-0033-credit-rate-play-block-and-starter-points.md), [ADR-0056](./ADR-0056-land-lease-and-shop-building.md)

## Bối cảnh

ADR-0056 chốt hình dạng thuê đất và xây tiệm nhưng để mở mọi con số. Các issue #58, #64, #65, #86, #103, #104 và #358 không sẵn sàng vì thiếu cỡ lô, giá thuê, kỳ, ân hạn, giá món, điểm khởi đầu và tỷ lệ cấp điểm. Chưa có dữ liệu người chơi thật để chỉnh, nên cần một bộ số khởi điểm đủ nhất quán để làm và thử.

## Các lựa chọn và hệ quả

- Chờ có dữ liệu chơi thật rồi mới chốt số: không đoán sai, nhưng các issue M4 bị chặn.
- Chốt một bảng v0, mọi giá trị là cấu hình: làm được ngay, đổi số không cần sửa mã, nhưng số đầu có thể lệch cân bằng và phải chỉnh sau khi thử.

## Quyết định

Ngày 2026-12-06, chủ dự án duyệt bảng v0 dưới đây. Mọi giá trị là cấu hình của service sở hữu, đổi được mà không sửa mã. Ngày giờ tính theo múi giờ `Asia/Ho_Chi_Minh`.

| Hạng mục                     | Giá trị v0                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| Cỡ lô S                      | 8 × 8 m, tối đa 6 máy                                                                      |
| Cỡ lô M                      | 12 × 12 m, tối đa 12 máy                                                                   |
| Cỡ lô L                      | 16 × 16 m, tối đa 20 máy                                                                   |
| Số lô mỗi khu                | 12 lô: 5 S, 5 M, 2 L                                                                       |
| Kỳ thuê                      | 7 ngày                                                                                     |
| Giá mỗi kỳ                   | S 300, M 700, L 1.500 điểm                                                                 |
| Ân hạn sau hết kỳ            | 3 ngày                                                                                     |
| Gia hạn                      | từ 7 ngày trước khi hết kỳ; trả trước tối đa 4 kỳ                                          |
| Số lô tối đa mỗi chủ         | 2                                                                                          |
| Điểm khởi đầu (#358)         | 300 điểm, đủ thuê một kỳ lô S                                                              |
| Cấp điểm doanh thu (#86)     | 1 điểm cho mỗi 1 Xèng khách trả, làm tròn xuống số nguyên; Xèng khuyến mãi không sinh điểm |
| Giá món bài trí              | 5–50 điểm; ghế 10, bàn 20, tranh 15                                                        |
| Gỡ món                       | hoàn 50% điểm đã trả                                                                       |
| Tiệm được tính là mới (#104) | 14 ngày đầu kể từ khi mở                                                                   |
| Điểm từ khách bot (#104)     | 50% × giá giờ của máy × số giờ bot ngồi, tối đa 100 điểm mỗi ngày mỗi tiệm                 |

Kèm theo:

1. M4 mở một khu đầu tiên quanh khu mẫu của #256. Vị trí và cỡ của 12 lô khai trong dữ liệu bản đồ khu mẫu; world đọc từ đó, không khai lô riêng.
2. Bot khách không tạo phiên thuê và không trả Xèng. Shop ghi lượt ngồi của bot (máy, thời gian thực); thời gian ngồi do bộ luật của bot quyết định. Điểm tính theo dòng "Điểm từ khách bot" ở bảng trên, chỉ cho tiệm còn được tính là mới.
3. Bố cục đặt món theo lưới 0,5 m. Khi đặt lại bố cục vào lô nhỏ hơn, món nằm ngoài lô được trả về kho.

## Phạm vi và điều còn mở

- Giá theo khu chưa dùng ở v0; mọi khu cùng giá cho tới khi có khu thứ hai.
- Bảng được xem lại sau đợt chơi thử đầu tiên; đổi số là đổi cấu hình kèm ghi chú vào ADR này hoặc ADR thay thế.
- Danh mục món ở M4 là các món đã có trong thư viện tài sản; giá từng món ngoài ba món trên do issue danh mục ghi trong khoảng 5–50 điểm.
