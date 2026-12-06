# ADR-0002: Tiệm net là sản phẩm chính, AI làm sau

- Trạng thái: accepted
- Ngày: 2026-11-07
- Thứ tự giai đoạn đã được thay bằng [ADR-0013](./ADR-0013-vertical-slice-roadmap.md), chốt ngày 2026-11-10.
- Phần thứ tự AI và câu loại trừ đấu trường AI đã được thay bằng [ADR-0060](./ADR-0060-rl-bots-before-chatbot.md), chốt ngày 2026-12-06: bot học tăng cường làm trước chatbot, bot được đấu với người.

## Bối cảnh

Sơ đồ của mentor mô tả nền tảng tiệm net nhiều chủ kèm chatbot và TTS. Hai hội thoại mentor gửi sau nói về huấn luyện NPC bằng RL và đấu trường AI. Mentor xác nhận hướng dưới đây qua người dẫn dắt nhóm.

## Quyết định

- Sản phẩm chính: chủ tiệm thuê đất, xây và vận hành tiệm; người chơi chọn tiệm, vào máy, giao lưu.
- Sau đó: chatbot LLM và TTS tiếng Việt.
- Sau nữa: NPC RL, bắt đầu từ một NPC phục vụ trong quán.
- Đấu trường AI không nằm trong phạm vi.
- Trước mắt tập trung vào giao diện, identity, media, payment, notification.

## Hệ quả

- REQ của RL có độ ưu tiên `could` và nằm ở milestone muộn.
- Kiến trúc cần chừa chỗ cho NPC trong game server nhưng không xây trước.
