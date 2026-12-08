# ADR-0012: Game trên máy do nhóm làm, bot học tăng cường chơi cùng người

- Trạng thái: accepted
- Ngày: 2026-11-08, chốt 2026-12-06 theo [ADR-0060](./ADR-0060-rl-bots-before-chatbot.md)

## Bối cảnh

[ADR-0002](./ADR-0002-product-scope.md) để học tăng cường ở giai đoạn sau và loại đấu trường AI khỏi phạm vi. Mentor gợi ý thêm: dựng game web cho bot học tăng cường, tích hợp vào Netverse để đưa bot đã huấn luyện ra chơi.

Sổ yêu cầu cũng chưa trả lời người chơi ngồi vào máy để làm gì. Game do nhóm làm, có bot chơi cùng, trả lời câu này và giúp tiệm mới không vắng.

## Quyết định

- Nhóm tự thiết kế game web. Cùng thể loại với game có sẵn thì được, không sao chép tên, nhân vật, hình ảnh.
- Luật mỗi game viết một lần dưới dạng bước tất định: trạng thái, hành động và seed cho ra trạng thái mới. Giao diện chỉ hiển thị. Huấn luyện và chấm điểm dùng đúng bộ luật đó.
- Game đầu tiên làm ở M2 và được thiết kế sẵn để huấn luyện được.
- Mô phỏng headless, huấn luyện, kiểm định và chạy bot nằm ở `workers/ai`. Không thêm service.
- Mô hình xuất ra định dạng chạy được ngoài môi trường huấn luyện, ví dụ ONNX. Trận xếp hạng chạy bot trên server.
- Bot luôn hiện rõ là bot. Điểm doanh thu từ bot khách theo giới hạn ở [ADR-0010](./ADR-0010-one-way-virtual-currency.md).
- Nếu được chốt, quyết định này thay phần học tăng cường và đấu trường trong ADR-0002. Nền tảng cho người dùng tự nộp mã bot vẫn ngoài phạm vi.

## Hệ quả

- Kéo học tăng cường lên M6, trước chatbot.
- Mentor có thể huấn luyện song song từ M2.
- Cập nhật 2026-12-06: thể loại game đầu tiên theo REQ-033, bộ công cụ huấn luyện theo [ADR-0057](./ADR-0057-training-toolkit.md). Cập nhật 2026-12-07: ngôn ngữ viết luật theo [ADR-0067](./ADR-0067-go-game-core-and-wasm.md).

Liên quan: REQ-033, REQ-035, REQ-038.
