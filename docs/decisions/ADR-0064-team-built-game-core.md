# ADR-0064: Nhóm tự viết core realtime bằng TypeScript trên Node, dùng chung mô phỏng với client

- Trạng thái: superseded
- Bị thay bởi [ADR-0067](./ADR-0067-go-game-core-and-wasm.md) ngày 2026-12-07: core, mô phỏng và luật game viết bằng Go, trình duyệt chạy bản WASM.
- Ngày: 2026-12-06
- Thay: [ADR-0004](./ADR-0004-game-core-boundary.md)
- Thay một phần: [ADR-0013](./ADR-0013-vertical-slice-roadmap.md) ở dòng M5 chờ core và hai hệ quả về việc không viết game server, nghiệm thu REQ-017 và REQ-018 khi có core của mentor
- Xem thêm: [ADR-0011](./ADR-0011-station-screens.md), [ADR-0012](./ADR-0012-games-for-rl-bots.md), [ADR-0034](./ADR-0034-api-gateway.md), [ADR-0035](./ADR-0035-kubernetes-platform.md), [ADR-0054](./ADR-0054-game-rules-in-typescript.md)

## Bối cảnh

ADR-0004 để mentor làm core realtime ở repo riêng và cấm nhóm tự viết game server khi chờ. Tới ngày 2026-12-06 vẫn chưa có ngày giao, ngôn ngữ hay giấy phép, nên M5 và #67 bị treo, kéo theo kết quả trận (ADR-0011 mục 11) và bot đấu với người (#675).

Hiện có: giao thức nháp `packages/contracts/realtime/v1`, `room-client` và room giả ở client, mô phỏng nhịp cố định 30 tick/giây, di chuyển, va chạm, giữ chỗ và luật Đấu lõi bằng TypeScript trong `packages/game-shared`. ADR-0054 chốt luật game viết một lần bằng TypeScript. Hạ tầng là k3d trên một máy chủ dùng chung (ADR-0037), có PostgreSQL và Kafka, chưa có Redis (ADR-0035 mục 8). Nhóm bốn người quen TypeScript và NestJS.

Nhóm đã nghiên cứu so sánh Go, Node (`ws`, uWebSockets.js, Bun), Colyseus, Nakama, Rust và Elixir. Tóm tắt:

- Hai benchmark độc lập năm 2026 có công bố phương pháp xếp hạng trên một core: uWebSockets > Rust > Bun ≈ Go > Node `ws` > Elixir. Go hơn Node `ws` khoảng 1,5 lần nhưng không hơn uWebSockets hay Bun. Chưa có benchmark nào đo đúng phòng 100 người ở 30 tick/giây.
- Ước tính băng thông: snapshot JSON đầy đủ của 100 người ở 30 Hz tốn khoảng 144 Mbit/s mỗi phòng; lượng tử hoá, chỉ gửi phần đổi và lọc theo vùng hạ còn khoảng 6–10 Mbit/s. Trên một máy chủ, băng thông chặn số phòng trước CPU, với mọi ngôn ngữ.
- Client dự đoán và server đối chiếu cần cùng logic mô phỏng. Bản Go viết lại không trùng từng bit với bản TypeScript (hàm lượng giác, FMA), và rủi ro lớn hơn là hai bản lệch logic theo thời gian.
- Node chạy mọi phòng trên một luồng JS nên một phòng nặng làm trễ phòng khác; chia phòng ra nhiều worker khắc phục được. GC của Go dừng dưới 1 ms nhưng ăn CPU khi đánh dấu.
- Colyseus cần Redis để chạy nhiều tiến trình và thay giao thức cùng client; Nakama bản mở không có cụm; Rust là ngôn ngữ mới với cả nhóm; Elixir có thông lượng thấp nhất trong các bảng đo.

## Các lựa chọn và hệ quả

- Chờ core của mentor: không tốn công, nhưng M5 không có ngày.
- Tự viết bằng TypeScript trên Node, room server tự viết: dùng thẳng mô phỏng và luật của `game-shared`, giữ giao thức và client; phải chia phòng ra nhiều worker và tự làm phần phòng, nối lại.
- Tự viết bằng Go: hiệu năng mỗi core cao hơn Node `ws`, cô lập phòng tốt; phải viết lại mô phỏng và giữ hai bản khớp nhau bằng bộ vector hai ngôn ngữ, trái ý ADR-0054.
- Colyseus hoặc Nakama: có sẵn phòng, nối lại; thêm Redis hoặc CockroachDB, đổi giao thức và client.

## Quyết định

Ngày 2026-12-06, chủ dự án chọn:

1. Nhóm tự viết core realtime trong `services/game`, không chờ mentor. Core của mentor nếu tới sau được xem như nguồn tham khảo, nhận qua quy trình nhận thành phần.
2. Core viết bằng TypeScript trên Node, room server tự viết, không dùng Colyseus hay framework phòng có giao thức riêng. Lớp socket (uWebSockets.js hoặc `ws`) đặt sau một interface để đổi được. Cấu hình, log và healthz theo `packages/nest-kit`.
3. Server dùng chung mô phỏng, di chuyển, va chạm, giữ chỗ và luật game từ `packages/game-shared` với client. Không viết lại logic này ở server.
4. Client gửi ý định di chuyển theo nhịp; server tính vị trí có thẩm quyền; client dự đoán rồi đối chiếu theo snapshot của server.
5. Giao thức là `packages/contracts/realtime`, tiến hoá tương thích theo ADR-0013; `room-client` và room giả giữ nguyên vai trò.
6. Mỗi pod chạy nhiều worker, mỗi phòng thuộc một worker; một phòng chỉ có một bên ghi trạng thái, giữ chỗ có ràng buộc duy nhất ở cơ sở dữ liệu làm lớp chặn cuối. Không cần Redis.
7. Phòng thủ khi đột biến người dùng là phần của core: giới hạn số lượt vào phòng, client nối lại với thời gian chờ tăng dần có ngẫu nhiên, token nối lại phiên, rút người chơi từ từ khi deploy, client chậm chỉ nhận snapshot mới nhất.
8. Đổi định dạng snapshot (lượng tử hoá, chỉ gửi phần đổi, lọc theo vùng) làm qua REQ hoặc ADR riêng.
9. Xét lại ngôn ngữ chỉ khi đo tải phòng 100 người ở 30 tick/giây trên pod k3d cho thấy Node không đạt ngưỡng tick đã chốt.
10. Bổ sung 2026-12-07: một phòng giữ ít nhất 100 người chơi thật; tiệm đông hơn mở thêm bản sao song song của tiệm (REQ-019).
11. Bổ sung 2026-12-07: đo tải đạt khi thời lượng tick p99 dưới 25 ms, tức 75% ngân sách 33 ms, trên pod `services/game` giới hạn 1 vCPU và 1 GB, giữ được ít nhất 2 phòng 100 người mỗi pod.
12. Bổ sung 2026-12-07: giới hạn lượt vào phòng và thời gian giữ token nối lại là cấu hình, giá trị khởi tạo 20 lượt mỗi giây mỗi worker và 60 giây; chỉnh theo kết quả đo tải.

## Phạm vi và điều còn mở

- Ngưỡng tick, tài nguyên pod và số phòng mỗi pod chốt ở mục 11; kịch bản đo tải ở #688. Mức băng thông ra tối đa cho game chốt sau khi có số đo.
- REQ-017 và REQ-018 được nghiệm thu trên core của nhóm ở M5.
