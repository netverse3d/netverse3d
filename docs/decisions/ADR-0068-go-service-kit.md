# ADR-0068: Bộ khung go-kit cho service Go giữ cùng hành vi trên dây với nest-kit

- Trạng thái: accepted
- Ngày: 2026-12-07
- Xem thêm: [ADR-0067](./ADR-0067-go-game-core-and-wasm.md), [ADR-0020](./ADR-0020-monorepo-layout-and-index.md), [ADR-0028](./ADR-0028-service-to-service-communication.md)

## Bối cảnh

ADR-0067 mục 13 yêu cầu `services/game` theo cùng chuẩn vận hành với các service khác, có bản cho Go cạnh `packages/nest-kit`. Việc dựng bộ khung ở #717.

Soát `packages/nest-kit` ngày 07/12 cho thấy:

- nest-kit không tự đọc biến môi trường và không tự lắp chuỗi xử lý; mỗi service tự ánh xạ env và tự đăng ký theo thứ tự giới hạn tần suất, xác thực, vai trò, phong bì, audit, timeout, kiểm dữ liệu vào, bộ lọc lỗi. Thứ tự này lộ ra trên dây: 429 đến trước 401, request quá hạn vẫn có dòng audit FAILURE.
- OpenAPI sinh từ mã, tệp xuất phải trùng từng byte với `packages/contracts/openapi/v1/<service>.yaml`.
- Proto nạp lúc chạy từ `packages/contracts/grpc/v1`; migration là của Prisma trong từng service.
- Bộ kiểm chuẩn chạy bằng supertest trong tiến trình NestJS; `tests/conformance` mới giữ chỗ (#609). ADR-0020 đã ghi phải tách bộ kiểm ra HTTP thật trước khi áp cho service Go.
- Ba hành vi của nest-kit chưa bộ kiểm nào ghim: thông điệp 404 chứa cả query string trong khi `path` đã bỏ; mã 415 và các mã 4xx không có trong bảng bị gộp thành 400; khi timeout, handler vẫn chạy tiếp sau khi đã trả 504.

## Các lựa chọn và hệ quả

- OpenAPI và kiểm dữ liệu vào: huma v2 sinh OpenAPI 3.1 từ kiểu Go, giữ luồng sinh từ mã như các service NestJS; oapi-codegen viết spec trước rồi sinh mã, ngược với bốn service đang có.
- Ba hành vi chưa ghim: chép y hệt để hai bên giống nhau tuyệt đối; hoặc sửa ở Go và sửa nest-kit theo, chấp nhận hai bên khác nhau trong lúc chờ.
- Migration: goose chạy tệp SQL thuần, nhúng được vào binary; golang-migrate tương tự nhưng ít tiện cho Go nhúng.
- Mã gRPC sinh ra: một chỗ chung trong `packages/contracts` cho mọi service Go; hoặc mỗi service tự sinh, dễ lệch phiên bản.
- Bộ kiểm chuẩn: làm #609 trước để mọi service qua một bộ kiểm trên HTTP thật; hoặc go-kit tự viết lại bộ kiểm bằng Go, nhanh hơn nhưng thành hai bản.

## Quyết định

Ngày 2026-12-07, chủ dự án chọn:

1. `packages/go-kit` là module Go cho service Go, tự lắp sẵn chuỗi xử lý HTTP theo đúng thứ tự của các service NestJS và đọc sẵn các biến môi trường chung với cùng tên và giá trị mặc định đang dùng ở service NestJS.
2. Trên dây và trong vận hành, go-kit giữ cùng hành vi với nest-kit ở mọi điều bộ kiểm chuẩn đã ghim: request id, header bảo mật, CORS, phong bì thành công và lỗi với 12 mã `COMMON.*`, kiểm dữ liệu vào, phân trang, timeout, xác thực JWKS và scope, phân quyền vai trò và quyền dịch vụ, giới hạn tần suất và header của nó, tên trường log, múi giờ UTC của phiên cơ sở dữ liệu, metadata và ánh xạ lỗi gRPC, Kafka, phong bì sự kiện, outbox, job khoá, audit, health, OpenAPI.
3. OpenAPI và kiểm dữ liệu vào dùng huma v2; tệp OpenAPI xuất từ service Go phải trùng từng byte với tệp trong `packages/contracts/openapi/v1`.
4. Ba hành vi chưa ghim được sửa ở go-kit: thông điệp 404 không chứa query string, mã 4xx giữ đúng mã HTTP và dùng mã lỗi gần nhất, timeout huỷ handler qua `context`. nest-kit sửa theo ở issue riêng; sau đó bộ kiểm chuẩn ghim cả ba.
5. Migration của service Go dùng goose với tệp SQL. Bảng dùng chung (`audit_logs` kèm trigger chỉ ghi thêm, `outbox_events`, `processed_events`) giữ cùng cột và chỉ mục với service NestJS, tệp SQL nằm trong go-kit.
6. Mã Go sinh từ `packages/contracts/grpc/v1` nằm ở `packages/contracts/gen/go`, sinh bằng `buf`; CI kiểm mã sinh luôn khớp proto.
7. Bộ kiểm chuẩn chung ở `tests/conformance` (#609) chạy trên HTTP thật và áp cho cả service NestJS lẫn Go; go-kit không viết bộ kiểm chuẩn thứ hai, chỉ có route probe và công cụ phát token cho bộ kiểm dùng.
8. Thư viện nền: `jackc/pgx` v5, `twmb/franz-go`, `lestrrat-go/jwx` v3, `google.golang.org/grpc`, `log/slog` xuất cùng tên trường với pino, `rs/cors`, `caarlos0/env`, `santhosh-tekuri/jsonschema` v6, OpenTelemetry cho Go theo đặc tả của #386. Đổi thư viện nền làm qua ADR.

## Phạm vi và điều còn mở

- Phiên bản cụ thể của từng thư viện chốt khi làm #717 và ghi trong `go.mod`.
- Telemetry theo tên span và metric #386 chốt cho service NestJS.
