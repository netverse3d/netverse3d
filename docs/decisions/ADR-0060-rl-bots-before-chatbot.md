# ADR-0060: Bot học tăng cường làm trước chatbot, bot được đấu với người

- Trạng thái: accepted
- Ngày: 2026-12-06
- Xem thêm: [ADR-0002](./ADR-0002-product-scope.md), [ADR-0012](./ADR-0012-games-for-rl-bots.md), [ADR-0054](./ADR-0054-game-rules-in-typescript.md), [ADR-0057](./ADR-0057-training-toolkit.md)

## Bối cảnh

ADR-0002 (accepted) xếp chatbot LLM và TTS trước, NPC học tăng cường sau, và loại đấu trường AI khỏi phạm vi. Milestone lại xếp M6 bot học tăng cường trước M7 chatbot, dựa vào ADR-0012 còn proposed. REQ-035 ghi bot đấu với người, trái câu loại trừ của ADR-0002. Ba REQ-024, REQ-035, REQ-038 cùng nói về bot nhưng ranh giới chưa rõ.

Từ đó đến nay, luật game đầu tiên đã viết bằng TypeScript để huấn luyện gọi được (ADR-0054), bộ công cụ huấn luyện đã chốt là PettingZoo và PPO (ADR-0057). Ngày 10/11 chủ dự án đã quyết nhóm tự thiết kế phần game, không chờ mentor.

## Các lựa chọn và hệ quả

1. Đổi M6 và M7 cho khớp ADR-0002: chatbot làm trước, việc huấn luyện đã chuẩn bị phải chờ.
2. Chốt ADR-0012 và thay phần thứ tự của ADR-0002 bằng ADR này: giữ M6 trước M7, khớp việc đã làm; phạm vi đấu với người phải ghi rõ.
3. Chờ ý kiến mentor: không đổi gì, mâu thuẫn còn nguyên.

## Quyết định

Ngày 2026-12-06, chủ dự án chọn lựa chọn 2 (#537), không chờ mentor:

1. ADR-0012 chuyển accepted. M6 bot học tăng cường đứng trước M7 chatbot, TTS và NPC.
2. Bot học tăng cường được đấu với người trên game trong máy, luôn hiện rõ là bot. Nền tảng cho người dùng tự nộp mã bot vẫn ngoài phạm vi.
3. Ranh giới ba REQ:
   - REQ-038: bot khách dùng luật cố định, đi lại và ngồi máy cho tiệm vắng; không học tăng cường.
   - REQ-035: bot học tăng cường chơi game trong máy và đấu với người.
   - REQ-024: NPC phục vụ trong quán (giao đồ) huấn luyện bằng học tăng cường, làm ở M7.
4. Ý này thay phần thứ tự AI và câu "Đấu trường AI không nằm trong phạm vi" của ADR-0002. Phần còn lại của ADR-0002 giữ nguyên.

## Phạm vi và điều còn mở

- Không đổi trạng thái REQ-024 và REQ-035; cả hai vẫn draft cho tới khi có issue chốt phạm vi từng REQ.
- Cách xếp hạng trận người với bot chưa chốt.
