# ADR-0054: Luật game trên máy viết bằng TypeScript, huấn luyện gọi qua tiến trình Node

- Trạng thái: superseded
- Bị thay bởi [ADR-0067](./ADR-0067-go-game-core-and-wasm.md) ngày 2026-12-07: luật game viết bằng Go trong `packages/game-sim`, huấn luyện gọi binary Go.
- Ngày: 2026-12-05
- Xem thêm: [ADR-0012](./ADR-0012-games-for-rl-bots.md)

## Bối cảnh

REQ-033 yêu cầu luật game đầu tiên viết một lần dưới dạng bước tất định để giao diện, huấn luyện và chấm điểm bot dùng chung. ADR-0012 (proposed) để mở ngôn ngữ viết luật; mentor nhắc Python, Gymnasium và PPO cho huấn luyện. Ở M2, game chạy trên màn hình máy với room giả, chưa có server chạy trận. Huấn luyện bot ở `workers/ai` dự kiến dùng Python.

## Các lựa chọn và hệ quả

- TypeScript, Python gọi qua tiến trình Node: một nguồn luật, chạy ngay trong trình duyệt ở M2. Huấn luyện chậm hơn vì mỗi bước đi qua ranh giới tiến trình.
- Python, server chạy trận: huấn luyện nhanh, khớp Gymnasium. M2 phải có server chạy trận mới chơi được, trái với lát cắt chỉ có room giả.
- Viết cả hai, dùng chung bộ ca kiểm: nhanh ở cả hai phía, nhưng hai bản dễ lệch nhau và mỗi lần đổi luật phải sửa hai nơi.

## Quyết định

1. Luật mỗi game viết bằng TypeScript trong `packages/game-shared`, là hàm thuần không phụ thuộc DOM, Three.js hay mạng: tạo ván từ seed, liệt kê nước đi hợp lệ, áp một nước đi cho ra trạng thái mới, đọc kết quả.
2. Trạng thái và nước đi tuần tự hoá được thành JSON. Cùng trạng thái và cùng nước đi luôn cho cùng trạng thái mới.
3. Giao diện chỉ hiển thị trạng thái và gửi nước đi; không tự tính luật.
4. Huấn luyện ở `workers/ai` gọi bộ luật qua một tiến trình Node chạy headless, trao đổi JSON. Không viết lại luật bằng Python.
5. Bộ công cụ huấn luyện (Gymnasium, PettingZoo, PPO hay khác) chưa chốt và thuộc #94.

## Phạm vi và điều còn mở

- Chỉ chốt ngôn ngữ và ranh giới của luật. Thứ tự học tăng cường so với chatbot chốt ở ADR-0060 ngày 2026-12-06.
- Giao thức JSON giữa Python và tiến trình Node, cùng tốc độ huấn luyện chấp nhận được, thiết kế khi làm #94.
