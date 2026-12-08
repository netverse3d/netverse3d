# game-sim

Module Go chứa mô phỏng nhịp cố định 30 tick/giây, di chuyển, va chạm, giữ chỗ và luật các game trên máy. Cùng một mã build ra room server trong `services/game`, bản WASM cho trình duyệt và binary headless cho huấn luyện ở `workers/ai`.

- Stack dự kiến: Go, WebAssembly, theo [ADR-0067](../../docs/decisions/ADR-0067-go-game-core-and-wasm.md)
- Milestone: M5
- Trạng thái: chỉ giữ chỗ, chưa có mã

Trước khi đưa mã vào đây, đọc [chuẩn thành phần](../../docs/wiki/engineering/component-standard.md).
