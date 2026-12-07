# ADR-0071: Cài đặt người chơi khai một lần trong sổ, bảng Cài đặt sinh từ sổ

- Trạng thái: accepted
- Ngày: 2026-12-07
- Xem thêm: [ADR-0041](./ADR-0041-registered-interface-components.md), [ADR-0017](./ADR-0017-web-client-layers.md), [ADR-0058](./ADR-0058-social-service-and-livekit.md)

## Bối cảnh

Mức chất lượng hiện chọn trên HUD phát triển (`apps/web-3d/src/ui/hud.tsx`) và không được nhớ; #743 chuyển nó vào bảng Cài đặt. REQ-065 đã chốt các nhóm micro và giọng, màn hình và chia sẻ, riêng tư, thông báo, đồ hoạ và âm thanh ở M5, trong đó riêng tư và chia sẻ lưu theo tài khoản ở service social. ADR-0070 thêm trạng thái mở, gọn, ẩn của từng vùng HUD, cần nhớ trên thiết bị. Chưa có chỗ chung để khai một cài đặt, nên mỗi tính năng sẽ tự chọn ô điều khiển, tự lưu và tự đặt mặc định.

## Quyết định

1. Mọi cài đặt người chơi khai trong một sổ duy nhất ở `apps/web-3d/src/settings`. Mỗi mục có: khoá, nhóm, kiểu giá trị, giá trị mặc định, nơi lưu (`device` hoặc `account`), cách áp (`immediate` hoặc `undoable`), khoá chuỗi nhãn và mô tả trong tệp ngôn ngữ.
2. Bảng Cài đặt sinh từ sổ. Màn hình tính năng không tự vẽ dòng cài đặt; tính năng đọc giá trị qua một bộ chọn của sổ.
3. Kiểu giá trị quyết định ô điều khiển, không chọn theo từng mục:

   | Kiểu                               | Component                                         |
   | ---------------------------------- | ------------------------------------------------- |
   | Bật/tắt                            | `Switch`                                          |
   | Chọn một trong hai tới bốn         | `SegmentedControl`                                |
   | Chọn một trong nhiều               | `Select`                                          |
   | Chọn có giải thích hệ quả từng lựa | `RadioGroup`                                      |
   | Dải liên tục                       | `Slider` kèm giá trị                              |
   | Số nguyên có bước                  | `NumberStepper`                                   |
   | Danh sách quản lý được             | `ListItem`                                        |
   | Quyền của trình duyệt              | `Badge` trạng thái kèm `Button` hướng dẫn bật lại |

4. `packages/ui` thêm một component dòng cài đặt đã đăng ký theo ADR-0041: nhãn, mô tả, chỗ đặt ô điều khiển; màn rộng xếp ngang, màn 390px xếp dọc.
5. Vỏ bảng: `Drawer` bên phải trên màn rộng, game vẫn chạy phía sau; màn 390px chiếm toàn màn, đi từ danh sách nhóm sang chi tiết nhóm, có nút quay lại. Bảng mở từ vùng `launcher` của ADR-0070.
6. Áp ngay khi đổi, không có nút Lưu. Mục `undoable` hiện thông báo kèm nút hoàn tác qua vùng `notices`. Mỗi nhóm có khôi phục mặc định.
7. Mục `device` lưu trên trình duyệt theo phiên bản của sổ. Giá trị đọc không được, sai kiểu hoặc ngoài giá trị cho phép thì dùng mặc định và không làm hỏng các mục khác. Mục `account` lưu ở service social theo REQ-065.
8. Đợt đầu có nhóm Đồ hoạ (mức chất lượng của #743) và Giao diện (trạng thái vùng HUD của ADR-0070). Nhóm khác thêm mục vào sổ khi tính năng của nó được làm.

## Hệ quả

- Thêm một cài đặt là thêm một mục vào sổ; bảng, lưu, mặc định và test kiểu đi theo.
- Mức chất lượng từ #743 được nhớ trên thiết bị thay vì mất khi tải lại; tự chọn mức theo máy của ADR-0017 chỉ dùng khi chưa có giá trị lưu.
- #630 dựng các nhóm của REQ-065 trên khung này thay vì dựng trang riêng.
- Đổi kiểu giá trị của một mục đã phát hành là đổi phiên bản sổ; giá trị cũ không hợp lệ rơi về mặc định.

Liên quan: REQ-072, REQ-065, REQ-052.
