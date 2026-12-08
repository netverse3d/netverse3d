# packages

Mã và dữ liệu dùng chung, không tự triển khai.

Trang này được sinh từ `docs/catalog.yaml`. Muốn đổi thì sửa ở đó rồi chạy `pnpm docs:generate`.

| Thành phần | Loại | Stack | Vai trò | Milestone |
| --- | --- | --- | --- | --- |
| [`contracts`](./contracts/README.md) | package | OpenAPI, JSON Schema | Hợp đồng HTTP, sự kiện Kafka và giao thức realtime | M0 |
| [`game-shared`](./game-shared/README.md) | package | TypeScript | Room client, giao thức phòng và lớp nạp bản WASM của game-sim cho trình duyệt | M2 |
| [`game-sim`](./game-sim/README.md) | package | Go, WebAssembly | Mô phỏng, di chuyển, va chạm, giữ chỗ và luật game viết một lần cho server, trình duyệt và huấn luyện | M5 |
| [`ui`](./ui/README.md) | package | CSS, JavaScript | Thành phần giao diện dùng chung | M1 |
| [`config`](./config/README.md) | package | TypeScript | Cấu hình dùng chung cho lint, TypeScript | M1 |
| [`game-assets`](./game-assets/README.md) | package | Blender, glTF | Tệp Blender gốc, mô hình xuất ra và bộ kiểm của nhân vật, đồ vật | M1 |
| [`nest-kit`](./nest-kit/README.md) | package | NestJS | Bộ khung dùng chung của các service NestJS, gồm response, lỗi, phân trang, xác thực, log | M1 |
