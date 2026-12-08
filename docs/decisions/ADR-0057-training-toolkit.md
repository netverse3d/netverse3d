# ADR-0057: Huấn luyện bot bằng PettingZoo và PPO của Stable-Baselines3

- Trạng thái: accepted
- Ngày: 2026-12-05
- Một phần được thay bởi [ADR-0067](./ADR-0067-go-game-core-and-wasm.md) ngày 2026-12-07: mục 1 và 6 gọi binary Go thay tiến trình Node, giữ ngưỡng 1.000 bước mỗi giây; mục 8 bỏ onnxruntime-node, cách chạy suy luận chốt ở ADR-0067 mục 15.
- Xem thêm: [ADR-0012](./ADR-0012-games-for-rl-bots.md), [ADR-0054](./ADR-0054-game-rules-in-typescript.md)

## Bối cảnh

REQ-035 cần bot học tăng cường chơi game trên máy, huấn luyện trên mô phỏng headless ở `workers/ai`. ADR-0054 chốt luật viết bằng TypeScript trong `packages/game-shared`; huấn luyện gọi luật qua một tiến trình Node chạy headless, trao đổi JSON. Game đầu tiên là đấu chiến thuật theo lượt, hai người, có nước đi hợp lệ thay đổi theo thế cờ ([luật v0](../wiki/product/first-game-rules.md)). ADR-0012 (proposed) muốn mô hình xuất được ra định dạng chạy ngoài môi trường huấn luyện, ví dụ ONNX. Thứ tự M6 và M7 vẫn chờ #537.

## Các lựa chọn và hệ quả

- PettingZoo và Stable-Baselines3: PettingZoo có API chuẩn cho game nhiều người theo lượt. PPO có mặt nạ nước đi ở `sb3-contrib`, cài nhẹ, chạy được trên một máy. Không có sẵn huấn luyện phân tán.
- RLlib: mạnh cho nhiều tác tử và chạy phân tán, nhưng nặng, khó cài và khó gỡ lỗi với nhóm nhỏ.
- Tự viết PPO: kiểm soát hết, nhưng tốn công và dễ sai.

## Quyết định

Ngày 2026-12-05, chủ dự án chọn:

1. Mỗi game có một môi trường PettingZoo theo lượt trong `workers/ai`. Môi trường bọc tiến trình Node của ADR-0054, không viết lại luật bằng Python.
2. Thuật toán ban đầu là PPO có mặt nạ nước đi (`MaskablePPO` của `sb3-contrib`). Nước đi không hợp lệ bị che bằng danh sách nước đi hợp lệ của luật.
3. Bot học bằng tự đấu với các bản cũ của chính nó; bot luật của M2 dùng làm đối thủ chuẩn để đo.
4. Mô hình đã huấn luyện xuất ra ONNX để chạy ngoài môi trường huấn luyện.
5. Bổ sung 2026-12-07: bot coi là huấn luyện xong và qua kiểm định để vào tiệm khi thắng bot luật của M2 ít nhất 70% trên 1.000 ván với seed không dùng lúc huấn luyện, và không đi nước sai ván nào.
6. Bổ sung 2026-12-07: cầu JSON tới tiến trình Node đạt ít nhất 1.000 bước mỗi giây mỗi luồng, đo trên máy dev của nhóm; một lượt huấn luyện đầy đủ chạy không quá 24 giờ.
7. Bổ sung 2026-12-07: mô hình qua kiểm định lưu ở object storage của hệ thống ([ADR-0023](./ADR-0023-media-service-origin-and-object-storage.md)) trong bucket riêng; checkpoint chỉ ở máy huấn luyện. platform_admin duyệt đưa mô hình mới vào dùng, thao tác có dấu vết.
8. Bổ sung 2026-12-07: suy luận ONNX khi đấu với người chạy trong `services/game` ([ADR-0064](./ADR-0064-team-built-game-core.md)) bằng onnxruntime-node, trong worker riêng để không làm trễ nhịp phòng.

## Phạm vi và điều còn mở

- Không đổi thứ tự M6 và M7; thứ tự này chốt ở ADR-0060 ngày 2026-12-06.
- Tốc độ, ngưỡng kiểm định, nơi lưu và nơi chạy suy luận chốt ở mục 5–8. Chi tiết giao thức JSON với tiến trình Node thiết kế ở #671.
- Thêm phụ thuộc Python vào repo phải khai nguồn gốc và giấy phép theo chuẩn thành phần.
