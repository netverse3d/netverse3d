# ADR-0067: Core realtime, mô phỏng và luật game viết một lần bằng Go, trình duyệt chạy bản WASM

- Trạng thái: accepted
- Ngày: 2026-12-07
- Thay: [ADR-0064](./ADR-0064-team-built-game-core.md), [ADR-0054](./ADR-0054-game-rules-in-typescript.md)
- Thay một phần: [ADR-0057](./ADR-0057-training-toolkit.md) ở mục 1, 6 và 8, những chỗ huấn luyện và suy luận dựa vào tiến trình Node
- Xem thêm: [ADR-0012](./ADR-0012-games-for-rl-bots.md), [ADR-0013](./ADR-0013-vertical-slice-roadmap.md), [ADR-0017](./ADR-0017-web-client-layers.md), [ADR-0035](./ADR-0035-kubernetes-platform.md)

## Bối cảnh

ADR-0064 (06/12) chọn viết core realtime bằng TypeScript trên Node, dùng chung mô phỏng của `packages/game-shared` với client, xét lại Go chỉ khi đo tải không đạt. ADR-0054 (05/12) chốt luật game viết bằng TypeScript, huấn luyện gọi luật qua tiến trình Node.

Ngày 07/12 chủ dự án xác định định hướng kỹ thuật của dự án là Go cho phần game, như kiến trúc gốc ghi Room Server bằng Go, và không để core hay luật nằm ở TypeScript. Lúc chốt:

- `services/game` chưa có mã; repo chưa có mã Go.
- Phần mô phỏng và luật cần chuyển khoảng 555 dòng TypeScript: nhịp mô phỏng, di chuyển, va chạm, giữ chỗ và luật Đấu lõi. Luật Đấu lõi chưa có nơi dùng ngoài `game-shared`.
- `apps/web-3d` gọi di chuyển và giữ chỗ của `game-shared` mỗi khung hình; M2 chơi Đấu lõi một mình với room giả, chưa có server.

Nghiên cứu so sánh ngày 06/12 nêu cái giá chính của Go: client dự đoán và server đối chiếu cần cùng một logic, còn hai bản viết bằng hai ngôn ngữ dễ lệch logic theo thời gian. Go cho phép trình biên dịch gộp `a*b+c` thành FMA trên arm64 nhưng không trên amd64, và hàm lượng giác không bảo đảm cùng kết quả giữa các nền tảng.

## Các lựa chọn và hệ quả

- Go cho phần realtime, luật vẫn TypeScript chạy trong tiến trình Node đi kèm: giữ một nguồn luật như ADR-0054, nhưng mỗi pod game có hai runtime và mô phỏng di chuyển vẫn có hai bản.
- Go toàn bộ, client giữ bản TypeScript phản chiếu đối chiếu bằng vector vàng: bundle nhẹ, dễ gỡ lỗi; mỗi lần đổi luật sửa hai nơi.
- Go toàn bộ, chỉ server tính: client không có logic, bỏ dự đoán di chuyển; M2 phải có server Go mới chơi được.
- Go toàn bộ, cùng gói Go dịch sang WASM cho trình duyệt: một nguồn cho server, trình duyệt và huấn luyện; thêm bước build WASM, cầu JS sang Go, tệp WASM vài trăm KB và khó gỡ lỗi hơn ở trình duyệt.

## Quyết định

Ngày 2026-12-07, chủ dự án chọn:

1. Nhóm tự viết core realtime trong `services/game` bằng Go, không chờ mentor. Core của mentor nếu tới sau chỉ là nguồn tham khảo, nhận qua quy trình nhận thành phần.
2. Mô phỏng nhịp cố định 30 tick/giây, di chuyển, va chạm, giữ chỗ và luật mọi game trên máy viết một lần bằng Go trong module `packages/game-sim`. `go.work` ở gốc repo nối các module Go. Không có bản viết lại của logic này ở TypeScript hay Python.
3. `packages/game-sim` là mã thuần: không IO, không đọc giờ hệ thống, ngẫu nhiên chỉ lấy từ seed; trạng thái và nước đi tuần tự hoá được thành JSON; cùng trạng thái và cùng đầu vào cho cùng trạng thái mới.
4. Cùng mã đó build ra ba nơi: room server trong `services/game`; bản WASM cho trình duyệt; một binary chạy headless cho huấn luyện.
5. Trình duyệt nạp bản WASM qua một lớp TypeScript mỏng trong `packages/game-shared`, dùng cho dự đoán di chuyển và cho room giả, gồm cả chơi Đấu lõi một mình ở M2. `packages/game-shared` giữ `room-client`, `room-protocol` và lớp nạp này; mô phỏng và luật TypeScript hiện có bị gỡ khi bản WASM thay được. Giao diện chỉ hiển thị trạng thái và gửi ý định hoặc nước đi, không tự tính luật.
6. Giữ kết quả giống nhau giữa các nền tảng: mọi phép `a*b+c` trong `game-sim` viết để trình biên dịch không gộp FMA và có lint kiểm; vị trí lượng tử hoá khi gửi qua mạng; luật theo lượt chỉ dùng số nguyên. Bộ vector vàng (seed và chuỗi đầu vào cho ra trạng thái kỳ vọng) chạy trên bản native amd64, arm64 và bản WASM trong CI; di chuyển so theo dung sai, luật so khớp tuyệt đối.
7. Huấn luyện ở `workers/ai` gọi binary Go qua JSON như cầu dự định ở #671, giữ ngưỡng 1.000 bước mỗi giây mỗi luồng của ADR-0057 mục 6. Không viết lại luật bằng Python.
8. Client gửi ý định di chuyển theo nhịp; server tính vị trí có thẩm quyền; client dự đoán rồi đối chiếu theo snapshot của server.
9. Room server tự viết, không dùng Colyseus, Nakama hay framework phòng có giao thức riêng, không cần Redis. Mỗi phòng chỉ có một goroutine ghi trạng thái; hộp thư nhận ý định có giới hạn; giữ chỗ có ràng buộc duy nhất ở cơ sở dữ liệu làm lớp chặn cuối. Lớp WebSocket đặt sau một interface, thư viện chọn bằng đo.
10. Giao thức là `packages/contracts/realtime`, tiến hoá tương thích theo ADR-0013. Kiểu thông điệp của Go sinh từ schema đó, không viết tay.
11. Phòng thủ khi đột biến người dùng là phần của core như ADR-0064 mục 7: giới hạn lượt vào phòng, client nối lại với thời gian chờ tăng dần có ngẫu nhiên, token nối lại phiên, rút người chơi từ từ khi deploy, client chậm chỉ nhận snapshot mới nhất.
12. Giữ nguyên các ngưỡng đã chốt ở ADR-0064: một phòng ít nhất 100 người chơi thật, tiệm đông hơn mở bản sao song song (REQ-019); đo tải đạt khi tick p99 dưới 25 ms trên pod `services/game` giới hạn 1 vCPU và 1 GB, giữ được ít nhất 2 phòng 100 người; giới hạn lượt vào phòng và thời gian giữ token nối lại là cấu hình, khởi tạo 20 lượt mỗi giây và 60 giây.
13. `services/game` theo cùng chuẩn vận hành với các service khác: cấu hình qua biến môi trường, log JSON, healthz, OpenTelemetry. Chuẩn này có bản cho Go cạnh `packages/nest-kit`.
14. `services/game` không chạy Node. Cách chạy suy luận ONNX khi bot đấu với người chốt ở #675.
15. Bổ sung 2026-12-07: suy luận ONNX khi bot đấu với người chạy trong tiến trình `services/game` bằng runtime ONNX viết bằng Go thuần, không cgo. Runtime phải chọn đúng nước đi như onnxruntime của Python trên bộ vector quan sát, mặt nạ và nước đi sinh từ các ván kiểm định của mô hình đang dùng; không đạt thì dùng onnxruntime_go với cgo trong cùng pod và ghi bổ sung vào ADR này. Không dựng service suy luận riêng.
16. Bổ sung 2026-12-07: giới hạn lượt vào phòng ở mục 12 tính theo pod bằng một token bucket, cả lượt vào mới lẫn lượt nối lại bằng token đều tính; không dùng kho chung giữa các pod. Phòng vẫn giữ trần người chơi của REQ-019.

## Phạm vi và điều còn mở

- Phiên bản Go tối thiểu, thư viện WebSocket, Go chuẩn hay TinyGo cho WASM, cỡ tệp WASM chấp nhận được chốt khi làm các issue tương ứng, dựa trên số đo.
- REQ-017 và REQ-018 nghiệm thu trên core Go của nhóm ở M5.
