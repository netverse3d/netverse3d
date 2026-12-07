# ADR-0066: Hợp đồng phiên thuê máy: shop quyết định, game báo bằng chứng qua gRPC, lease 30 giây

- Trạng thái: accepted
- Ngày: 2026-12-07
- Cập nhật 2026-12-07: ràng buộc giữ chỗ ở database game nay theo [ADR-0067](./ADR-0067-go-game-core-and-wasm.md) mục 9 (ADR-0064 đã bị thay); phần game của hợp đồng làm ở #718.
- Xem thêm: [ADR-0028](./ADR-0028-service-to-service-communication.md), [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md), [ADR-0050](./ADR-0050-single-account-session-game-control.md), [ADR-0051](./ADR-0051-auth-verification-outage-recovery.md), [ADR-0064](./ADR-0064-team-built-game-core.md), [ADR-0065](./ADR-0065-rental-hold-evidence-and-warnings.md)

## Bối cảnh

#551 đặc tả hợp đồng giữa identity, shop, payment, game và client cho phiên thuê máy. Bản v0 ở [Hợp đồng phiên thuê](../wiki/engineering/rental-session-contract.md) để bốn điểm kiến trúc cho chủ dự án chốt. Mười issue (#62, #63, #84, #85, #557, #558, #567–#570) chờ các điểm này.

## Các lựa chọn và hệ quả

- Nơi quyết định phiên thuê: `services/shop` giữ sẵn máy, hạng và giá, một database cho mọi tiệm nên ràng buộc một tài khoản một máy là một chỉ mục duy nhất; `services/game` bớt một chặng gọi nhưng phải nắm giá, license và số dư; service riêng thêm một thành phần mà #551 và #63 không muốn tạo.
- Độ dài lease: 20 giây dễ khóa nhầm khi lỡ một nhịp; 30 giây chịu được hai nhịp lỡ; 60 giây để tài khoản bị thu hồi chơi thêm tới một phút.
- Đường bằng chứng: gRPC trả lease ngay; Kafka cho bằng chứng kèm gRPC xin lease tạo hai đường phải đối chiếu thứ tự.
- Thu hồi phiên: sự kiện cộng tra cứu giới hạn độ trễ bằng lease; chỉ tra cứu mỗi nhịp làm tải identity tăng theo số máy; chỉ sự kiện thì độ trễ phụ thuộc Kafka, trái ADR-0050 mục 6.

## Quyết định

Ngày 2026-12-07, chủ dự án chọn:

1. `services/shop` là nơi quyết định phiên thuê, quyền giữ, đoạn tính phí, mốc hết số dư và phân bổ license cho phiên. Một tài khoản chỉ có một phiên đang thuê hoặc giữ trên toàn nền tảng, bảo đảm bằng chỉ mục duy nhất trong database shop. Game thi hành lệnh mở, khóa, nhả máy và phát bằng chứng; payment giữ sổ cái.
2. Độ dài lease là 3 nhịp bằng chứng, tức 30 giây, là cấu hình. Game khóa máy khi lease hết mà chưa được gia hạn.
3. Bằng chứng máy đi từ game sang shop bằng gRPC; shop trả lease trong phản hồi và phát sự kiện Kafka sau khi ghi.
4. Identity phát sự kiện `session.revoked` và cung cấp lệnh `GetSessionState`. Shop tra lệnh này khi trạng thái phiên đăng nhập đã cũ hơn độ dài lease; độ trễ khóa máy sau thu hồi tối đa bằng độ dài lease.

## Hệ quả

- Trang hợp đồng phiên thuê là bản v0 đã duyệt; mục 16 của trang ghi tệp nào trong `packages/contracts` do issue nào viết.
- Ràng buộc giữ chỗ ở database game theo ADR-0064 mục 6 vẫn là lớp chặn chỗ ngồi trong phòng; máy thuê chỉ cho ngồi khi có lệnh mở hợp lệ từ shop.
- Thu hồi phiên không tức thời: tài khoản bị thu hồi có thể còn chơi tối đa 30 giây. Muốn ngắn hơn phải đổi cấu hình lease và chịu thêm khóa nhầm.
- #63 ở M3 kiểm phía shop bằng game giả theo hợp đồng, trước khi `services/game` có ở M5.
