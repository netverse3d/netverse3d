# Danh sách thành phần

Trang này được sinh từ `docs/catalog.yaml`.

## Thư mục cấp cao

| Thư mục | Vai trò | Số thành phần |
| --- | --- | --- |
| `apps/` | Giao diện chạy trên trình duyệt | 2 |
| `services/` | Tiến trình phục vụ API hoặc kết nối realtime, mỗi service một thư mục | 8 |
| `workers/` | Tiến trình xử lý việc nền | 3 |
| `packages/` | Mã và dữ liệu dùng chung, không tự triển khai | 7 |
| `infra/` | Hạ tầng chạy hệ thống, gồm Compose, Kubernetes, cổng vào và cấu hình quan sát | 0 |
| `tests/` | Kiểm chạy trên nhiều thành phần cùng lúc, gồm kiểm chuẩn, đầu cuối và tải | 0 |
| `scripts/` | Công cụ của repo để kiểm, sinh tài liệu và phát hành | 0 |
| `docs/` | Yêu cầu, quyết định, wiki và runbook | 0 |

## Thành phần

| Đường dẫn | Loại | Stack | Vai trò | Milestone |
| --- | --- | --- | --- | --- |
| `apps/web-3d` | app | Next.js, Three.js | Web 3D và PWA cho người chơi và chủ tiệm | M1 |
| `apps/admin` | app | Next.js | Quản trị hệ thống | M1 |
| `services/identity` | service | NestJS, Prisma, PostgreSQL | Đăng ký, đăng nhập, username, JWT, RBAC | M1 |
| `services/shop` | service | NestJS, Prisma | Người dùng, tiệm, máy, thuê đất, giờ máy, điểm doanh thu, cấu hình | M3 |
| `services/world` | service | NestJS, Prisma | Thế giới, bản đồ, bố cục, phòng net | M4 |
| `services/media` | service | NestJS, Prisma, PostgreSQL, object storage chuẩn S3 | Asset 3D, ảnh, âm thanh, metadata, object storage chuẩn S3, CDN | M2 |
| `services/payment` | service | NestJS, Prisma | Cổng PayOS, VietQR và VNPay, webhook, hoàn tiền và đối soát | M3 |
| `services/ai-chat` | service | Python | Chatbot LLM chạy local và TTS tiếng Việt | M7 |
| `services/notification` | service | NestJS, Prisma, PostgreSQL | Thông báo qua email, push và hộp thư trong ứng dụng | M3 |
| `services/game` | service | Go | Game Gateway và Authoritative Room Server | M5 |
| `workers/asset` | worker | Chưa chốt | Xử lý GLB, nén, chuyển đổi asset | M2 |
| `workers/ai` | worker | Python | Mô phỏng headless, huấn luyện và chạy bot học tăng cường; hàng đợi LLM, TTS | M6 |
| `workers/jobs` | worker | NestJS, Prisma, PostgreSQL, pg-boss | Gia hạn, dọn dữ liệu, thống kê định kỳ | M3 |
| `packages/contracts` | package | OpenAPI, JSON Schema | Hợp đồng HTTP, sự kiện Kafka và giao thức realtime | M0 |
| `packages/game-shared` | package | TypeScript | Room client, giao thức phòng và lớp nạp bản WASM của game-sim cho trình duyệt | M2 |
| `packages/game-sim` | package | Go, WebAssembly | Mô phỏng, di chuyển, va chạm, giữ chỗ và luật game viết một lần cho server, trình duyệt và huấn luyện | M5 |
| `packages/ui` | package | CSS, JavaScript | Thành phần giao diện dùng chung | M1 |
| `packages/config` | package | TypeScript | Cấu hình dùng chung cho lint, TypeScript | M1 |
| `packages/game-assets` | package | Blender, glTF | Tệp Blender gốc, mô hình xuất ra và bộ kiểm của nhân vật, đồ vật | M1 |
| `packages/nest-kit` | package | NestJS | Bộ khung dùng chung của các service NestJS, gồm response, lỗi, phân trang, xác thực, log | M1 |
