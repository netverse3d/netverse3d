# Shop

Nền tảng NestJS/Prisma cho REQ-011 và REQ-060, theo ADR-0020/0049/0051. Service hiện chỉ cung cấp `/livez` và `/healthz`, dùng xác thực, log, lỗi và health chung từ `@netverse/nest-kit`. Chưa có endpoint nghiệp vụ, worker hoặc relay sự kiện.

Phiên thuê thuộc #63, license thuộc #568, sổ cái thuộc #84 và webhook thuộc #85. Hai bảng `audit_logs`/`outbox_events` là hạ tầng chung, chưa phát sinh bản ghi nghiệp vụ.

## Chạy phát triển

Từ gốc repo, dùng Node/pnpm đã khai ở `.nvmrc` và `package.json`:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @netverse/shop... build
Copy-Item services/shop/.env.example services/shop/.env
```

Điền mật khẩu riêng vào tệp `.env` bị Git bỏ qua. `DATABASE_URL` phải dùng PostgreSQL, có user và trỏ đúng `/shop`; không nhận query hoặc fragment để tránh đổi ngầm server/database. `AUTH_JWKS_URL`, `AUTH_ISSUER`, `AUTH_AUDIENCE` là cấu hình bắt buộc của thư viện xác thực; health công khai không gọi JWKS. Dùng issuer phát triển hiện có của nhóm khi bổ sung API cần đăng nhập. `PORT` mặc định 3000, đổi khi có service khác đang chiếm cổng.

PostgreSQL phải hoạt động trước bước tạo database. Quản trị viên tạo trước role đăng nhập `shop` với mật khẩu riêng bằng công cụ quản trị/`\password`; role phải `NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`. Không dùng role chung của `core` và không cấp đặc quyền toàn cụm cho role chạy Shop.

Provision dùng kết nối quản trị riêng `SHOP_ADMIN_DATABASE_URL` tới database bảo trì `/postgres` trên cùng host/port với `DATABASE_URL`. Tài khoản này cần quyền đọc catalog, `CREATEDB` và quyền đặt owner thành role Shop, cùng quyền đặt comment database vừa tạo (superuser phát triển cũng thực hiện được). Nhập URL quản trị bằng biến môi trường hoặc kho bí mật cục bộ, không đưa vào tệp được theo dõi hay cấu hình runtime của service. Không dùng database `core` làm kết nối bảo trì.

```powershell
pnpm --filter @netverse/shop db:provision
pnpm --filter @netverse/shop prisma:migrate:deploy
pnpm --filter @netverse/shop start:dev
```

`db:provision` nạp `.env` trong thư mục Shop, tạo `shop` từ `template0` với UTF8 và marker comment `netverse:shop:v1`. Lệnh dùng catalog và advisory lock trong `/postgres`, chạy được trên cả cụm/volume mới lẫn volume đã có; không phụ thuộc việc chạy lại `init.sql`. Chỉ tạo database khi tên chưa tồn tại. Chạy lại trên database có đúng marker, owner, encoding và trạng thái kết nối thì không đổi dữ liệu. Các lần gọi cạnh tranh dùng cùng lock; một lần tạo, những lần còn lại xác minh và trả về `existing`. Provision phát triển bị chặn khi `NODE_ENV=production`.

`prisma:migrate:deploy` cần bản build trước, xác minh quyền sở hữu bằng role runtime qua `/postgres` rồi mới chạy Prisma. Role runtime cần `CONNECT` vào database bảo trì để đọc catalog và quyền owner trên `shop`. Không gọi trực tiếp `prisma migrate deploy` hoặc `db push` để bỏ qua bước xác minh. Khởi động HTTP không tự provision hay migration và không cần kết nối quản trị.

```powershell
Invoke-RestMethod http://localhost:3000/livez
Invoke-RestMethod http://localhost:3000/healthz
```

`/livez` chỉ kiểm tiến trình, trả 200; `/healthz` thực hiện `SELECT 1` trên Shop, trả 200 khi DB truy cập được, 503 khi DB lỗi. Kết nối Prisma mở lười: tiến trình vẫn khởi động và báo readiness 503 nếu DB đang mất kết nối. `DATABASE_CONNECT_TIMEOUT_MS` mặc định 5000; không có phụ thuộc Kafka/JWKS trong phép kiểm DB này. Production từ chối mật khẩu mẫu, cần `KAFKA_BROKERS` theo chuẩn cấu hình chung và luôn tắt Swagger.

## Đối soát và khôi phục provision

Nếu `shop` đã có nhưng thiếu marker, khác owner, không phải UTF8 hoặc không cho kết nối, lệnh dừng trước khi kết nối để ghi/migration lên database đó. Không tự nhận database trùng tên là của Shop, kể cả owner có cùng tên. Lệnh cũng từ chối role runtime có đặc quyền hoặc URL quản trị khác đích. Thông báo CLI không in URL/mật khẩu.

Nếu lỗi trước `CREATE DATABASE`, sửa kết nối/quyền rồi chạy lại. Nếu database đã tạo nhưng đặt marker thất bại hoặc tiến trình dừng giữa hai bước, lần sau sẽ dừng để đối soát. Quản trị viên phải xác nhận đúng server, nguồn gốc dữ liệu, owner, encoding, trạng thái kết nối và sao lưu trước khi quyết định phục hồi. Chỉ sau khi xác minh đó đúng là database Shop mới hoàn thiện quyền/marker bằng thao tác quản trị được ghi nhận rồi chạy lại lệnh xác minh/migration. Không tự đóng dấu lên database chưa rõ nguồn gốc; không xóa, đổi tên, reset database/volume để làm lệnh đi qua. Các lệnh này không sửa dữ liệu/schema của `core` và không chứa chức năng dọn database.

## Kiểm

```powershell
pnpm --filter @netverse/shop lint
pnpm --filter @netverse/shop test
pnpm --filter @netverse/shop... build
pnpm --filter @netverse/shop openapi:export
pnpm --filter @netverse/shop test:e2e
pnpm catalog:check
pnpm verify
```

`test:e2e` yêu cầu Docker hoạt động và ảnh `postgres:17-alpine` có thể tải được. Runner tạo container riêng tên/nhãn ngẫu nhiên, bind cổng loopback ngẫu nhiên, không gắn host volume và không nhận URL database thật. Password fixture sinh ngẫu nhiên, chỉ truyền cho container và tiến trình kiểm. Không có Docker thì bộ kiểm thất bại rõ ràng; không bỏ qua hoặc chuyển sang PostgreSQL của người dùng.

Fixture tạo `core` với dữ liệu sentinel; tạo một `shop` chưa xác minh để kiểm provision cạnh tranh/migration bị chặn, giữ nguyên bảng và không tạo `_prisma_migrations`; sau đó đổi tên database fixture ấy để giữ bằng chứng và thử tạo Shop mới. Bộ kiểm chạy provision cạnh tranh, migration, provision lặp trên dữ liệu có sẵn, owner sai/role đặc quyền, health 200→503→200 và liveness khi DB mất. Cuối cùng chỉ gỡ đúng container đã tạo sau khi đối chiếu ID và nhãn; không xóa database/volume trên cụm phát triển thật.

OpenAPI xuất ra `openapi.yaml`, chỉ có hai endpoint health. Không xuất hợp đồng API nghiệp vụ khi chưa có nghiệp vụ. Docker build từ gốc repo:

```powershell
docker build -f services/shop/Dockerfile -t netverse-shop:dev .
```

Image chạy bằng user `node`, probe `/livez`, không tự migration. Cấp cấu hình runtime riêng khi chạy; `.env` và URL quản trị không nằm trong image. Cấu hình mẫu phục vụ phát triển, không phải kế hoạch triển khai production.
