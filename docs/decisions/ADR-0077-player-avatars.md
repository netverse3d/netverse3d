# ADR-0077: Ảnh đại diện người chơi lưu trong kho Netverse

- Trạng thái: accepted
- Ngày: 2026-12-09
- Issue: #42
- Cập nhật 2026-12-10 (#42): điểm 10 thêm trường hợp liên kết Google, GitHub sau khi đăng ký; thêm điểm 13 về ảnh đang dùng bị xoá.
- Thay một phần: [ADR-0048](./ADR-0048-avatar-recipe-identity.md) ở mục 5, phần ảnh đại diện
- Xem thêm: [ADR-0023](./ADR-0023-media-service-origin-and-object-storage.md), [ADR-0025](./ADR-0025-media-access-by-tenant-model.md), [ADR-0075](./ADR-0075-player-profile-layout.md), [REQ-076](../requirements/registry.yaml)

## Bối cảnh

Hồ sơ công khai (#42) cần một ảnh đại diện cho mọi tài khoản. Dải danh tính, danh sách người trong tiệm và chat sau này đều cần ảnh nhỏ nhận ra người chơi, trong khi dựng nhân vật 3D cho từng dòng thì quá tốn.

Identity đang lưu `avatarUrl` là một đường dẫn tuỳ ý, tối đa 1024 ký tự, người chơi tự đặt hoặc chép nguyên từ Google, GitHub lúc đăng ký. Hồ sơ công khai trả nguyên đường dẫn đó cho người xem. Như vậy trình duyệt của người xem phải tải ảnh từ máy chủ bất kỳ, máy chủ đó biết được ai đang xem hồ sơ nào, và nội dung ảnh có thể đổi mà Netverse không hay.

Dịch vụ media đã có tải lên bằng URL ký sẵn, quyền theo chủ sở hữu và asset hệ thống (ADR-0023, ADR-0025), nhưng chưa xử lý lại ảnh, chưa có cách nạp sẵn asset hệ thống và mỗi ảnh phải xin một đường dẫn tải riêng.

## Các phương án

1. Giữ đường dẫn tuỳ ý, chỉ thêm bộ vẽ sẵn. Ít việc nhưng giữ nguyên lỗ hổng ở trên.
2. Chỉ nhận đường dẫn thuộc tên miền ảnh của Google, GitHub và bộ vẽ sẵn. Bớt rủi ro nhưng người xem vẫn tải ảnh từ máy chủ ngoài và không có ảnh tự tải.
3. Mọi ảnh đại diện là một bản ghi trong media, do Netverse xử lý lại và phục vụ. Nhiều việc nhất, nhưng mọi nguồn đi qua cùng một kiểm soát.

## Quyết định

Chọn phương án 3.

### Nguồn và thứ tự

1. Mọi tài khoản luôn có ảnh đại diện. Có ba nguồn, xếp theo thứ tự thắng: ảnh người chơi tự chọn trong bộ vẽ sẵn hoặc tự tải lên, ảnh của Google hoặc GitHub, ảnh vẽ sẵn gán tự động.
2. Tài khoản chưa từng chọn ảnh và không có ảnh nhà cung cấp được gán một ảnh vẽ sẵn theo id tài khoản. Phép gán tính lúc đọc, cùng id luôn ra cùng ảnh, nên không cần chuyển dữ liệu khi thêm tài khoản cũ.
3. Khách không có tài khoản nên không có ảnh đại diện; giao diện dùng chân dung chụp từ nhân vật trong cảnh.

### Lưu và phục vụ

4. Identity chỉ lưu nguồn ảnh và mã media, không lưu đường dẫn. API không nhận đường dẫn ảnh do người chơi gửi lên. Hồ sơ công khai trả mã media, không trả đường dẫn.
5. Ảnh đại diện là media công khai không gắn tenant, chủ sở hữu là chính tài khoản, nên mọi người đã đăng nhập xem được theo ADR-0025 mục 8. Đặt ảnh bằng mã media của người khác bị từ chối.
6. Media cấp đường dẫn tải cho nhiều ảnh trong một lần gọi, theo cỡ cần dùng, để một danh sách nhiều người không phải gọi từng ảnh.

### Ảnh tải lên

7. Nhận PNG, JPEG hoặc WebP, tối đa 2 MB và 4096 px mỗi chiều; không nhận ảnh động. Media kiểm byte đầu tệp chứ không chỉ tin loại tệp khai báo.
8. Media cắt vuông giữa ảnh, xoá siêu dữ liệu, xuất hai bản WebP 256 px cho chân dung và 64 px cho danh sách, chat, rồi xoá bản gốc.
9. Không có hàng chờ duyệt cho ảnh đại diện. Cờ duyệt nội dung người dùng của media giữ mặc định tắt; bật cờ là một quyết định riêng.

### Ảnh của Google và GitHub

10. Sau khi tài khoản đăng ký bằng Google hoặc GitHub, hoặc liên kết Google, GitHub khi chưa có ảnh nhà cung cấp, Identity tải ảnh của nhà cung cấp một lần ở nền, chỉ từ tên miền ảnh của nhà cung cấp, có giới hạn thời gian và dung lượng, rồi đưa qua cùng bước xử lý như ảnh tải lên. Tải hỏng thì tài khoản dùng ảnh vẽ sẵn gán tự động. Người xem không bao giờ gọi tới máy chủ của nhà cung cấp.

### Bộ vẽ sẵn

11. Bộ vẽ sẵn render từ nhân vật 3D của Netverse bằng chính runtime của game: công cụ trong `packages/game-assets/tools` dựng nhân vật bằng three.js như trong game, mặt vẽ lúc chạy, bộ đèn studio nhân vật và khung chân dung dùng chung với hồ sơ (ADR-0075). Blender không dùng được ở đây vì mặt nhân vật chỉ có khi chạy. Mỗi ảnh một phối màu tóc, áo, phụ kiện, biểu cảm và nền; đợt đầu có 24 ảnh. Sửa ảnh là sửa danh sách phối rồi sinh lại, không sửa tay tệp ảnh.
12. Công cụ xuất kèm danh sách có mã cố định và mã kiểm tệp của từng ảnh. Media nạp bộ ảnh thành asset hệ thống từ danh sách đó bằng một bước seed: chạy lại không đổi gì, tệp đổi thì cập nhật, thiếu tệp thì báo lỗi. Seed chạy như một job sau migration trong compose và k8s; không ai tải ảnh vẽ sẵn lên bằng tay.

### Ảnh bị xoá

13. Media phát sự kiện `media.deleted` khi xoá hẳn một media. Identity nghe sự kiện này: mã media bị xoá đang là ảnh tự chọn thì tài khoản quay về nguồn kế tiếp theo điểm 1; đang là ảnh nhà cung cấp thì bỏ nguồn đó. Media không gọi Identity, nên chiều phụ thuộc giữ nguyên. Sự kiện tới muộn thì trong lúc chờ, giao diện dùng ảnh vẽ sẵn khi không lấy được đường dẫn.

## Hệ quả

- Identity bỏ nhận `avatarUrl` tuỳ ý theo expand-contract: thêm nguồn ảnh và mã media, chuyển bên đọc, rồi gỡ cột cũ.
- Media thêm bước xử lý ảnh và phụ thuộc vào thư viện xử lý ảnh có mã gốc; image Docker của media phải dựng được thư viện đó.
- Identity gọi media khi người chơi đặt ảnh để kiểm chủ sở hữu, và khi nhập ảnh nhà cung cấp. Identity nghe `media.deleted` qua bộ nghe sự kiện dùng chung, nên cần cấu hình Kafka như các service nghe sự kiện khác.
- Màn tạo và chỉnh nhân vật (#41, #101) có thể sinh thêm ảnh vẽ sẵn từ công thức của người chơi; đó là quyết định riêng.

Liên quan: REQ-076, REQ-003, ADR-0048, ADR-0075.
