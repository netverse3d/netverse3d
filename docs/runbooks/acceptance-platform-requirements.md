# Nghiệm thu REQ-044, REQ-046, REQ-047, REQ-049 — nền tảng

## 1. Tóm tắt

Lần kiểm ngày 2026-12-05 ở `staging` tại `ac6f867`, theo đề nghị chuyển trạng thái bốn REQ có mọi issue con đã đóng. Trạng thái issue con không được dùng làm bằng chứng. Kết quả và quyết định của chủ dự án:

| REQ     | Kết luận kiểm                                                       | Quyết định ngày 2026-12-05             |
| ------- | ------------------------------------------------------------------- | -------------------------------------- |
| REQ-044 | Thiếu bộ kiểm chuẩn chạy trên service thật                          | Giữ accepted; mở issue bộ kiểm chuẩn   |
| REQ-046 | Đạt với mọi service đang có; chưa kiểm trên staging thật            | Chuyển implemented, ghi khoảng trống   |
| REQ-047 | Đạt ở Compose và Kubernetes local; phần staging, production chưa có | Giữ accepted tới khi có staging        |
| REQ-049 | Luồng vào staging đạt; luồng promote lên main chưa từng chạy        | Giữ accepted tới lần promote đầu (#34) |

## 2. Ma trận truy vết

`CI staging` là workflow `ci` chạy trên `staging` ngày 2026-12-05, gồm e2e với PostgreSQL và Kafka thật. `CI cổng` là workflow `infra` và `k8s` chạy `pnpm test:gateway` trên PR ngày 2026-11-29.

### REQ-044 — bố cục monorepo và chỉ mục

| Tiêu chí                                        | Vị trí thực thi                                              | Bằng chứng                                   | Trạng thái               | Khoảng trống                          |
| ----------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------- | ------------------------ | ------------------------------------- |
| Thư mục cấp cao và thành phần khai ở một nơi    | `docs/catalog.yaml`                                          | `pnpm catalog:check`: 19 thành phần hợp lệ   | IMPLEMENTED AND VERIFIED | —                                     |
| Trang chỉ mục sinh từ catalog, lệch thì bị chặn | `scripts/docs`                                               | `pnpm docs:check` thoát 0; chạy trong verify | IMPLEMENTED AND VERIFIED | —                                     |
| Hợp đồng đặt phiên bản theo thư mục             | `packages/contracts/{events,grpc,openapi,realtime,world}/v1` | `packages/contracts/check.test.mjs`          | IMPLEMENTED AND VERIFIED | —                                     |
| Bộ kiểm chuẩn chạy trên service thật            | `tests/conformance`                                          | README ghi "chỉ giữ chỗ, chưa có mã"         | NOT IMPLEMENTED          | Chưa có bộ kiểm cho 4 service đang có |

### REQ-046 — service gọi service bằng định danh riêng

| Tiêu chí                                                | Vị trí thực thi                                             | Bằng chứng                                                                                                                                                                          | Trạng thái                 | Khoảng trống                                                   |
| ------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------- |
| Token của service do identity cấp, ngắn hạn, mang quyền | `POST /v1/auth/service-token`, `/v1/admin/service-clients`  | `services/identity/test/service-clients.e2e-spec.ts`, ca "đổi mã và khoá lấy token ngắn hạn, không tenant, không vai trò, đúng audience và quyền"; CI staging: e2e identity 173/173 | IMPLEMENTED AND VERIFIED   | —                                                              |
| Không dùng token người dùng, không mượn quyền quản trị  | guard của `@netverse/nest-kit`                              | Ca "token của service bị từ chối ở route của người dùng"; notification `grpc.e2e-spec.ts`, ca "token của người dùng bị từ chối, kể cả quản trị của chính tiệm đó"                   | IMPLEMENTED AND VERIFIED   | —                                                              |
| Chỉ dùng ở route khai quyền đó                          | khai quyền theo route ở service nhận                        | Ca "service không có quyền gửi bị từ chối", "token cấp cho service khác không dùng được ở identity"                                                                                 | IMPLEMENTED AND VERIFIED   | —                                                              |
| Mệnh lệnh đi qua gRPC                                   | identity gọi notification theo `packages/contracts/grpc/v1` | notification `grpc.e2e-spec.ts` 12 ca trở lên; CI staging xanh                                                                                                                      | IMPLEMENTED AND VERIFIED   | —                                                              |
| Sự việc đi qua Kafka                                    | identity, media phát; notification nhận                     | Unit test hợp đồng sự kiện và consumer; `pnpm smoke:stack` (`tests/e2e/stack-smoke.mjs`) đi một vòng Kafka thật                                                                     | IMPLEMENTED BUT UNVERIFIED | `smoke:stack` không chạy trong CI, lần kiểm này không chạy lại |
| Áp cho mọi service gọi nhau                             | —                                                           | —                                                                                                                                                                                   | IMPLEMENTED BUT UNVERIFIED | Shop, payment chưa nối; chưa có staging thật                   |

### REQ-047 — một cổng vào

| Tiêu chí                                                  | Vị trí thực thi                                     | Bằng chứng                                                                                               | Trạng thái                 | Khoảng trống                        |
| --------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------- |
| HTTP qua `/api/<service>/v1`, chặn đường nội bộ, giới hạn | `infra/gateway/routes.yaml`                         | `pnpm gateway:check` khớp; CI cổng `pnpm test:gateway` xanh                                              | IMPLEMENTED AND VERIFIED   | —                                   |
| WebSocket qua `/ws`                                       | route `/ws/game` khai sẵn, đang tắt                 | route thử `/ws/_probe` ở Compose và cụm local                                                            | IMPLEMENTED BUT UNVERIFIED | Chờ game server (#67)               |
| `/docs` chỉ ở môi trường phát triển                       | route docs `environments: [compose-dev, k8s-local]` | Nghiệm thu ở [cổng vào](./acceptance-api-gateway.md) và [tài liệu API](./acceptance-gateway-api-docs.md) | IMPLEMENTED BUT UNVERIFIED | Chưa có staging, production để kiểm |

### REQ-049 — merge theo tiêu chí issue và pipeline

| Tiêu chí                                        | Vị trí thực thi                                      | Bằng chứng                                                                                      | Trạng thái                 | Khoảng trống                                                |
| ----------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------- |
| PR vào staging không cần approval, chỉ squash   | ruleset `staging`                                    | 0 approval, chỉ squash, check bắt buộc `verify`, `trace`, `secrets`; 8 PR merge ngày 2026-12-05 | IMPLEMENTED AND VERIFIED   | —                                                           |
| PR phải đóng issue có REQ hoặc ADR, đủ metadata | workflow `pr-trace`                                  | PR #581 bị `trace` chặn tới khi #580 đủ area và milestone, xanh sau khi sửa                     | IMPLEMENTED AND VERIFIED   | AC chưa đạt chỉ là cảnh báo; người merge xác nhận           |
| Promote staging lên main bằng merge commit      | ruleset `main`                                       | 0 approval, chỉ merge commit, cùng ba check                                                     | IMPLEMENTED BUT UNVERIFIED | Chưa có PR nào merge vào main; Release tháng 11 đều failure |
| Approval của phát hành production               | Environment `production-release`, người duyệt baodhg | Cấu hình Environment                                                                            | IMPLEMENTED BUT UNVERIFIED | Chưa chạy thật (#34)                                        |

## 3. Việc tiếp theo

- REQ-044: dựng bộ kiểm chuẩn ở `tests/conformance`, issue con của #599.
- REQ-047, REQ-049: nghiệm thu lại khi có staging thật và lần promote đầu, theo #34.
- REQ-046: khi shop và payment gọi service khác, dùng đúng token service và khai quyền theo route; thêm `smoke:stack` vào CI là việc riêng nếu cần.
