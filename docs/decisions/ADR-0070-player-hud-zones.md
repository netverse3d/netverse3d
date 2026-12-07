# ADR-0070: HUD người chơi dựng trên khung vùng của packages/ui

- Trạng thái: accepted
- Ngày: 2026-12-07
- Xem thêm: [ADR-0040](./ADR-0040-saigon-soft-future-ui.md), [ADR-0041](./ADR-0041-registered-interface-components.md), [ADR-0017](./ADR-0017-web-client-layers.md)

## Bối cảnh

HUD hiện có trong `apps/web-3d/src/ui/hud.tsx` là HUD phát triển: FPS, số lời gọi vẽ, số tam giác, chọn tiệm, chọn chất lượng. Việc ẩn bảng này khỏi người chơi thuộc #743. Game chưa có HUD cho người chơi. Các mảnh 2D trong game nằm rời nhau: thanh tài khoản và chuông ngoài `#stage`, gợi ý ngồi máy riêng cho ghế máy, đồng hồ giờ thuê nằm trong màn hình máy, thông báo nhanh cố định ở giữa trên và che HUD ở màn 390px (#642).

Các issue đang chờ làm đều cần chỗ trên màn hình mà chưa ai giữ: tương tác sofa, TV, quầy (#645), bảng biểu cảm (#102), chat (#591, #623), bạn bè (#592), tạo nhân vật (#41), hồ sơ (#42), trạng thái license (#571). Mỗi issue ghi "thêm vào `packages/ui` nếu thiếu component", nên nếu làm song song sẽ ra nhiều cách đặt nút và nhiều lớp nổi tranh nhau phím E và Esc.

Game thế giới mở thường chia HUD thành vài vùng cố định, mỗi vùng trả lời một câu hỏi của người chơi: tôi đang ở đâu và có gì, bấm gì thì có chuyện gì, mở hệ thống nào, thứ tôi đang dùng còn ổn không.

## Quyết định

1. `packages/ui` có một component khung HUD đã đăng ký theo ADR-0041. Khung chia màn thành các vùng có tên. Mỗi vùng có vị trí cho màn rộng và màn 390px, có khoảng an toàn tránh tai thỏ và thanh nhà của iPhone, có lớp z bằng token. Vùng đợt đầu:

   | Vùng             | Câu hỏi trả lời                    | Nội dung                                                                |
   | ---------------- | ---------------------------------- | ----------------------------------------------------------------------- |
   | `status`         | Tôi đang ở đâu, có bao nhiêu Xèng? | Giờ, tiệm đang đứng, số Xèng, lối tắt hộp thư và tài khoản              |
   | `context-action` | Bấm gì thì có chuyện gì?           | Phím và nhãn của hành động mà vật gần nhất khai                         |
   | `launcher`       | Mở hệ thống nào?                   | Nút mở nhân vật, bạn bè, chat, hộp thư, cài đặt                         |
   | `state-bar`      | Việc đang làm còn ổn không?        | Thanh của trạng thái hiện tại, ví dụ giờ thuê còn lại và kết thúc phiên |
   | `notices`        | Có chuyện gì cần chú ý?            | `ToastStack`                                                            |

2. Mỗi vùng chỉ một nguồn trạng thái ghi vào. Màn hình tính năng không tự đặt vị trí trên `#stage`; muốn hiện trong HUD thì khai nội dung cho một vùng.
3. Trạng thái người chơi quyết định vùng nào hiện: đi bộ, ngồi máy, tương tác với đồ vật. Bảng trạng thái sang vùng nằm ở một chỗ trong `apps/web-3d/src/ui`, có test.
4. Phím: phím dùng (E) thuộc vùng `context-action`. Esc đóng lớp nổi trên cùng trước, khi không còn lớp nổi thì giao cho `state-bar`. Giữ nguyên `isClaimedKey` khi đang gõ.
5. Gợi ý hành động dùng một cơ chế cho mọi vật: vật khai hành động tại điểm tương tác như #645, vùng `context-action` hiện hành động của vật gần nhất. Gợi ý ngồi máy hiện có chuyển sang cơ chế này.
6. Mỗi vùng có ba trạng thái hiển thị: `expanded`, `compact`, `hidden`. Nút đổi trạng thái nằm ngay trên vùng. Dạng gọn của từng vùng: `status` chỉ còn Xèng và giờ; `launcher` gom vào một nút mở danh sách; `state-bar` chỉ còn phần thiết yếu của trạng thái, ví dụ giờ thuê còn lại; `notices` chỉ một dòng.
7. Không ẩn được: `context-action` khi còn vật để tương tác; `state-bar` khi đang thuê máy. `notices` không ẩn hẳn, thông báo lỗi vẫn hiện.
8. Có chế độ ẩn toàn bộ HUD để chụp ảnh hoặc trình diễn. Chế độ này ẩn mọi vùng, trừ vùng ở điểm 7 khi điều kiện của vùng đó còn đúng. Phím bật chế độ chốt ở issue thi hành.
9. Trạng thái hiển thị của từng vùng lưu trên thiết bị, không lưu theo tài khoản, và là một cài đặt của nhóm Giao diện. Màn 390px mặc định `launcher` ở dạng gọn.
10. Bản đồ nhỏ và theo dõi nhiệm vụ không thuộc đợt đầu; khi cần thì thêm vùng mới vào khung, không đặt rời.

## Hệ quả

- Các issue tính năng gắn vào vùng có sẵn thay vì tự chọn chỗ; #642 được giải bằng vùng `notices`.
- Phải làm khung HUD trong `packages/ui` trước khi các màn trong game chuyển sang; các issue #645, #102, #591, #623, #592, #41, #42, #571 phụ thuộc việc này.
- Gợi ý ngồi máy, thanh tài khoản và đồng hồ giờ thuê phải chuyển chỗ, smoke với `NEXT_PUBLIC_ROOM=fake` cần cập nhật theo.
- Thêm một vùng là thay đổi của khung và bảng trạng thái, đi qua `packages/ui` như mọi component.
- Thanh mở ứng dụng là lối vào bảng Cài đặt của #743; #743 chờ vùng `launcher`.

Liên quan: REQ-071, REQ-052, REQ-066.
