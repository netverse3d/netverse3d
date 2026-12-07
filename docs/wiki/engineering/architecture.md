# Kiến trúc

Theo [ADR-0003](../../decisions/ADR-0003-seven-services.md) về số service và [ADR-0020](../../decisions/ADR-0020-monorepo-layout-and-index.md) về bố cục repo. Các ô nét đứt chưa có hoặc chưa chốt.

```mermaid
flowchart TB
  subgraph Clients
    W[Web 3D và PWA]
    AD[Admin]
  end
  subgraph Edge
    GW[API Gateway Traefik]
  end
  subgraph Realtime
    GG[Game Gateway]:::pending
    RS[Room Server]:::pending
  end
  subgraph Services
    ID[identity]
    CO[shop]
    WO[world]
    ME[media]
    PA[payment]
    AI[ai-chat]
    NO[notification]
  end
  subgraph Platform
    K[Kafka]
    R[Redis]
    WK[Workers]
    PG[PostgreSQL]
    S3[Object storage chuẩn S3]
  end
  W --> GW
  AD --> GW
  GW -.-> GG --> RS
  GW --> ID & CO & WO & ME & PA & AI & NO
  RS --> CO & WO
  ID & CO & WO & ME & PA & NO --> PG
  ME --> S3
  ID & CO & WO & ME & PA & AI & NO --> K
  CO & WO & RS --> R
  K --> WK
  classDef pending stroke-dasharray: 5 5
```

## Vai trò từng phần

Xem [danh sách thành phần](./components.md).

## Bố cục repo

| Thư mục     | Chứa gì                                                               |
| ----------- | --------------------------------------------------------------------- |
| `apps/`     | Giao diện chạy trên trình duyệt                                       |
| `services/` | Tiến trình phục vụ API hoặc kết nối realtime, mỗi service một thư mục |
| `workers/`  | Tiến trình xử lý việc nền                                             |
| `packages/` | Mã và dữ liệu dùng chung, không tự triển khai                         |
| `infra/`    | Compose, Kubernetes, cổng vào `infra/gateway`, cấu hình quan sát      |
| `tests/`    | Kiểm chạy trên nhiều thành phần: kiểm chuẩn, đầu cuối, tải            |
| `scripts/`  | Công cụ của repo                                                      |
| `docs/`     | Yêu cầu, quyết định, wiki, runbook                                    |

Mỗi thư mục trên có `README.md` sinh từ `docs/catalog.yaml`. Thêm thư mục cấp cao hoặc thành phần mới thì khai trong catalog trước, `pnpm catalog:check` sẽ chặn nếu thiếu.

## Đối chiếu với bản mẫu của mentor

`services/identity`, `services/media` và `services/notification` đã có mã, chạy trên `packages/nest-kit`. `identity` cấp token; `media` và `notification` kiểm token bằng khoá công khai của `identity`. Ba service chạy được cùng nhau trong `infra/compose`, theo [kịch bản chạy thử](../../runbooks/stack-smoke.md). Các service còn lại đang giữ chỗ.

Mentor có một bản backend mẫu ở repo riêng, gồm bốn ứng dụng. Bảy service của nhóm chia nhỏ hơn; phần tương ứng của từng service ghi ở trường `maps_to` trong catalog và ở bảng trong [ADR-0020](../../decisions/ADR-0020-monorepo-layout-and-index.md). Game server của bản mẫu viết bằng Go, nói chuyện với client qua WebSocket bằng JSON. Nhận mã từ bản mẫu phải qua [quy trình nhận service](../../runbooks/import-service.md).

## Chuẩn chung giữa các service

| Tầng                | Nội dung                                                                | Để ở đâu                               |
| ------------------- | ----------------------------------------------------------------------- | -------------------------------------- |
| Chuẩn trên dây      | Hình response, lỗi, phân trang, health, nội dung token, vỏ sự kiện, log | `packages/contracts` và wiki           |
| Kiểm chuẩn          | Bộ kiểm gọi HTTP thật vào service đang chạy                             | `tests/conformance`                    |
| Bộ khung theo stack | Mã dùng chung của các service cùng stack; NestJS có sẵn, Go làm ở #717  | `packages/nest-kit`, `packages/go-kit` |

Service viết bằng Go dùng bộ khung Go theo [ADR-0067](../../decisions/ADR-0067-go-game-core-and-wasm.md) mục 13; service viết bằng Python tự viết phần khung của mình. Mọi service qua cùng bộ kiểm chuẩn. Service realtime chỉ chịu phần health, token, log và sự kiện.

## Giao tiếp

| Kiểu                 | Dùng cho                                            | Khai ở đâu                       |
| -------------------- | --------------------------------------------------- | -------------------------------- |
| HTTP qua API Gateway | Client gọi service tại `/api/<service>/v1`          | `packages/contracts/openapi/v1`  |
| WebSocket            | Gameplay realtime                                   | `packages/contracts/realtime/v1` |
| gRPC                 | Service gọi đồng bộ với nhau, chỉ khi thật cần      | `packages/contracts`             |
| Kafka                | Sự kiện và việc nền, cách mặc định giữa các service | `packages/contracts/events/v1`   |

Sự kiện đi từ bảng outbox của service lên Kafka. Mỗi service phát vào một topic `netverse.<service>.events.v1`, khoá thông điệp là mã tenant của sự kiện hoặc `platform`, nên sự kiện của một tiệm giữ đúng thứ tự. Sự kiện được kiểm theo hợp đồng trong `packages/contracts` trước lúc phát; sự kiện sai hợp đồng bị gác lại ở outbox. Một sự kiện chưa gửi được thì các sự kiện sau của service đó chờ, và broker lỗi không làm mất sự kiện. Bên nghe đưa sự kiện không xử lý được vào topic cùng tên thêm đuôi `.dlq`. Chi tiết ở [ADR-0028](../../decisions/ADR-0028-service-to-service-communication.md).

Mệnh lệnh giữa các service đi qua gRPC. Hợp đồng nằm ở `packages/contracts/grpc/v1`, kiểu dùng trong mã được sinh từ hợp đồng. Bên gọi mang token của tài khoản service, nêu hạn chờ và khoá chống trùng; bên nhận kiểm token và quyền của từng mệnh lệnh. `notification` là service đầu tiên nhận mệnh lệnh, với lệnh gửi thông báo.

## Cổng vào

Traefik là cổng chung cho web, API và WebSocket theo [ADR-0034](../../decisions/ADR-0034-api-gateway.md). Client gọi API cùng origin ở `/api/<service>/v1/…`; cổng bỏ tiền tố `/api/<service>` trước khi chuyển đến service, còn service tự xác thực. Môi trường dev có một Swagger UI ở `/docs` để chọn đặc tả của Identity, Media và Notification và thử API trên cùng origin; staging và production không phục vụ tài liệu. Route `/ws/game` chỉ được bật khi game server sẵn sàng; hiện `/ws/_probe` phục vụ kiểm thử trên môi trường local. Danh sách route và chính sách lấy từ `infra/gateway/routes.yaml`; xem [runbook cổng vào](../../runbooks/gateway.md) để sửa và kiểm tra.

## Quy tắc kiến trúc

- Mỗi service sở hữu cơ sở dữ liệu của mình. Không đọc thẳng bảng của service khác.
- Tiền và quyền sử dụng chỉ đổi sau khi webhook được xác thực, và xử lý phải an toàn khi lặp lại.
- Game server có thẩm quyền: client chỉ gửi ý định, server quyết định trạng thái.
- Dữ liệu cá nhân chỉ nằm ở service cần nó.
- Mỗi thành phần triển khai được phát hành riêng; thay đổi schema và hợp đồng phải chạy được với bản liền trước của bên còn lại. Xem [nhánh và phát hành](./branching-and-release.md).

### Ranh giới bên trong service NestJS

Controller nhận và trả dữ liệu giao thức, uỷ quyền ca sử dụng cho service; không trực tiếp gọi repository, Prisma hay tự thực hiện mật mã. Service giữ chính sách và điều phối, repository giữ truy cập dữ liệu; các thao tác phải nguyên tử tiếp tục dùng chung transaction. Module khác đi qua API nội bộ của module sở hữu, không tự truy cập chi tiết lưu trữ của module đó.

- Guard nhận ngữ cảnh xác thực và gọi service để kiểm chính sách phiên; guard có thể trả về hoặc từ chối theo kết quả, không tự truy vấn repository.
- Job, consumer và adapter là đường vào: job chịu trách nhiệm lịch và khóa hạ tầng, consumer kiểm hợp đồng giao thức; nghiệp vụ và thay đổi trạng thái được ủy quyền cho service sở hữu. `LockedJob` dùng database trực tiếp để lấy advisory lock, không dùng kết nối đó làm đường tắt truy vấn nghiệp vụ.
- Tệp module được khai báo provider, import và export để ghép ứng dụng; repository chỉ được cung cấp trong module sở hữu, không export làm API cho module khác. Module dùng service hoặc port được export để phối hợp.
- Khi một hành động phải cập nhật dữ liệu của nhiều module trong cùng database, service điều phối truyền cùng transaction cho API của từng module và bảo toàn thứ tự khóa; không tách thành nhiều transaction để thỏa hình thức phân lớp. Transaction và một số kiểu Prisma còn đi qua API nội bộ payment, cần đánh giá khi thiết kế port độc lập hạ tầng.

`pnpm boundaries:check` tự tìm controller trong `services/*/src` và kiểm import tĩnh, import động và `require` có đường dẫn chữ, kể cả alias `@app/` và một số dạng export lại. Bộ kiểm phát hiện controller phụ thuộc repository, hạ tầng Prisma hoặc gói mật mã Node; module nhập repository module khác; và service/use case trong `src` truy cập Prisma hoặc SQL trực tiếp. Service/use case được nhận diện theo hậu tố `.service`, các thư mục `services`, `application`, `use-cases`, `usecases`, hoặc lớp có hậu tố `Service`; thư mục repository, adapter, infrastructure và mã sinh được loại khỏi phép kiểm service. Phát hiện repository dựa vào thư mục `repositories`, hậu tố tệp `.repository`/`.repo` hoặc tên lớp `Repository`/`Repo`. Bộ kiểm không chứng minh được toàn bộ logic nghiệp vụ đã đúng tầng; nó không phân tích đầy đủ giá trị tạo lúc chạy, mọi alias TypeScript, mọi kiểu export, scope hay luồng dữ liệu của transaction. Review vẫn phải kiểm service, job, adapter, transaction và ranh giới giữa module. Trong payment, một số API nội bộ vẫn truyền transaction và kiểu Prisma để bảo toàn giao dịch xuyên module; đây là phụ thuộc hạ tầng còn tồn tại.

## Môi trường chạy

Staging và production chạy trên một máy chủ dùng chung, mỗi môi trường một cụm k3d; cụm thứ ba giữ bộ quan sát. GitHub Actions deploy vào cụm bằng OIDC token. Xem [ADR-0037](../../decisions/ADR-0037-deploy-on-shared-host-with-k3d.md), [ADR-0038](../../decisions/ADR-0038-secrets-from-github-environments.md), [ADR-0039](../../decisions/ADR-0039-observability-alerting-and-backup.md).

```mermaid
flowchart LR
  gha[GitHub Actions] -- OIDC --> stg
  gha -- OIDC --> prod
  gha -- OIDC --> ops
  proxy[Reverse proxy TLS] --> stg
  proxy --> prod
  proxy --> ops
  subgraph host[Máy chủ dùng chung, mạng netverse-k3d]
    stg[netverse-stg]
    prod[netverse-prod]
    ops[netverse-ops: Prometheus, Loki, Tempo, Grafana]
  end
  stg -- Alloy --> ops
  prod -- Alloy --> ops
  prod -- sao lưu --> offsite[(Đích ngoài máy)]
  probe[Probe ngoài cụm] --> proxy
```

## Hạ tầng dev

`pnpm infra:up` chạy PostgreSQL, Redis, Kafka, object storage, Prometheus, Grafana, Loki và OpenTelemetry Collector bằng Docker Compose. Stack ứng dụng trong Compose dùng cổng web `http://localhost:58080` và cổng storage `http://localhost:58334`. Object storage ở dev là SeaweedFS, nói giao thức S3, theo [ADR-0023](../../decisions/ADR-0023-media-service-origin-and-object-storage.md).

Cụm Kubernetes local chạy bằng k3d ở cổng web `http://localhost:58180` và cổng storage `http://localhost:58335`. Cách dựng và nghiệm thu nằm trong [runbook Kubernetes local](../../runbooks/k8s-local.md), theo [ADR-0035](../../decisions/ADR-0035-kubernetes-platform.md).

| Dịch vụ                      | Địa chỉ mặc định                                   |
| ---------------------------- | -------------------------------------------------- |
| PostgreSQL                   | `localhost:55432`                                  |
| Redis                        | `localhost:56379`                                  |
| Kafka                        | `localhost:59092`                                  |
| Object storage, giao thức S3 | `http://localhost:58333`                           |
| Grafana                      | `http://localhost:53000`                           |
| Prometheus                   | `http://localhost:59090`                           |
| OTLP                         | `localhost:54317` (gRPC), `localhost:54318` (HTTP) |
