# identity

Service: Đăng ký, đăng nhập, username, JWT, RBAC.

- Stack: NestJS, Prisma, PostgreSQL
- Milestone: M1
- Trạng thái: có mã, có image, chạy trên `packages/nest-kit`, chạy được trong `infra/compose`; xem [kịch bản chạy thử](../../docs/runbooks/stack-smoke.md)
- Nguồn gốc mã và mô hình vai trò: [ADR-0024](../../docs/decisions/ADR-0024-identity-origin-and-shop-tenants.md)

Service quản lý tài khoản, phiên đăng nhập, token, tenant và vai trò. Service khác không gọi sang đây để kiểm quyền; chúng xác minh token bằng khoá công khai lấy từ `/.well-known/jwks.json`.

## Mô hình

- **Principal**: một tài khoản, email là duy nhất toàn hệ thống.
- **Tenant**: không gian của một tiệm.
- **Membership**: nối tài khoản với tenant, kèm **Role** do từng tenant tự định và danh sách quyền.

Người chơi là mọi tài khoản đã đăng nhập, dùng token không gắn tenant. Chủ tiệm là thành viên tenant của tiệm mình. Quản trị là quyền nền tảng gắn trên tài khoản.

Tên vai trò `platform_admin` dành riêng cho nền tảng: tenant không tạo được vai trò trùng tên, và tên đó chỉ có trong token không gắn tenant. Ở production service từ chối khởi động nếu khoá hoặc mật khẩu quản trị là giá trị mẫu.

## Username

Mỗi tài khoản có một username duy nhất làm ID người chơi, theo [ADR-0069](../../docs/decisions/ADR-0069-username-as-player-id.md) và [ADR-0073](../../docs/decisions/ADR-0073-player-onboarding-names.md). Username dài 3–20 ký tự gồm `a-z`, `0-9`, dấu chấm, gạch dưới, bắt đầu bằng chữ; không phân biệt hoa thường và lưu chữ thường. Tài khoản mới chưa có username; web hỏi tên hiển thị và username ở màn nhập môn trước khi vào game. Id tài khoản vẫn là khoá tham chiếu giữa các service và là `playerId` trong room; username không dùng vào việc đó.

- `GET /v1/usernames/:username/availability` cho biết tài khoản đang đăng nhập lấy được tên này không, kèm lý do `invalid`, `reserved`, `taken` hoặc `held`.
- `PUT /v1/me/username` chọn hoặc đổi username. Lần chọn đầu không tính; sau mỗi lần đổi phải chờ `USERNAME_CHANGE_DAYS` ngày, mặc định 30, mới đổi tiếp. Tên cũ được giữ cho chính chủ cũ trong cùng khoảng đó rồi mới nhả cho người khác.
- `GET /v1/me` trả `username` và `usernameChangeableAt`. `PATCH /v1/me` từ chối tên hiển thị trống hoặc chỉ khoảng trắng.

`USERNAME_RESERVED` là danh sách tên cấm, phân tách bằng dấu phẩy, mặc định `admin,netverse,support`. Việc dọn định kỳ xoá các tên đã hết hạn giữ.

## Hồ sơ công khai

`GET /v1/players/:player` trả hồ sơ công khai của một người chơi, theo [ADR-0048](../../docs/decisions/ADR-0048-avatar-recipe-identity.md) mục 5–7. `:player` là id tài khoản hoặc username, không phân biệt hoa thường. Chỉ token người dùng gọi được; khách nhận 401, token service nhận 403.

- Thân trả về chỉ có `id`, `username`, `displayName`, `avatar` và `joinedOn` (ngày tạo tài khoản, chỉ tới ngày theo UTC). Không có email, membership hay trạng thái đăng nhập.
- Tài khoản bị quản trị khoá (`SUSPENDED`) trả 403 `IDENTITY.PLAYER_LOCKED`, không kèm dữ liệu tài khoản.
- Id hay username không tồn tại, kể cả vé khách trong room, trả 404 `IDENTITY.PLAYER_NOT_FOUND`.
- Khoá đăng nhập tạm vì nhập sai mật khẩu không được tính là bị khoá và không lộ qua hồ sơ.

Nhân vật 3D theo công thức sẽ thêm vào hồ sơ khi có module hồ sơ nhân vật (#101).

## Đăng nhập

Web dùng API cookie theo [ADR-0045](../../docs/decisions/ADR-0045-browser-session-cookie.md). Cấu hình HTTPS Compose, secret Kubernetes, thứ tự triển khai và rollback nằm trong [runbook phiên trình duyệt](../../docs/runbooks/browser-session.md).

| Cách              | Endpoint                         | Ghi chú                                                                    |
| ----------------- | -------------------------------- | -------------------------------------------------------------------------- |
| Email và mật khẩu | `POST /v1/auth/login`            | Phải xác minh email trước; tự khoá tạm lúc sai nhiều lần                   |
| Mạng xã hội       | `POST /v1/auth/social/:provider` | Mỗi nhà cung cấp chỉ bật lúc có cấu hình; `GET /v1/auth/providers` liệt kê |

Google và GitHub tra tài khoản qua liên kết đã lưu. Nếu email đã xác minh trùng tài khoản Netverse mà danh tính chưa được liên kết, người chơi phải xác nhận liên kết theo ADR-0074.

Web 3D bắt đầu OAuth tại `POST /v1/auth/browser/oauth/start/:provider`. Đăng ký URL quay lại của cả hai nhà cung cấp là origin của Web 3D kèm đường dẫn `/`. Cấp `GOOGLE_WEB_CLIENT_SECRET` cho client đầu tiên trong `GOOGLE_CLIENT_IDS` và cặp `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` cho ứng dụng GitHub. Bản Compose HTTPS đọc các biến này từ môi trường khởi chạy. Trình duyệt chỉ hiển thị nhà cung cấp đã cấu hình.

## Token

Access token ký RS256, có `sub`, `tenant_id` nếu đã chọn tenant, `roles`, `permissions`, `sid`, `ver`. `TOKEN_AUDIENCES` khai các audience được cấp. `POST /v1/auth/switch-tenant` đổi sang token gắn một tenant mà tài khoản là thành viên.

Refresh token xoay vòng mỗi lần dùng. Dùng lại token cũ sau thời gian ân hạn sẽ thu hồi cả phiên. Các route của chính service này kiểm thêm trạng thái phiên, nên đăng xuất có hiệu lực ngay; ở service khác token còn dùng được tới lúc hết hạn, mặc định 15 phút.

Theo [ADR-0045](../../docs/decisions/ADR-0045-browser-session-cookie.md), các endpoint `/v1/auth/browser/*` dùng cookie HttpOnly và mặc định chưa bật. Để bật, đặt `BROWSER_SESSION_ENABLED=true`, `BROWSER_ORIGIN` bằng HTTPS origin chính xác của web và `BROWSER_CSRF_SECRET` bằng khoá ngẫu nhiên riêng có ít nhất 32 ký tự. Cấp khoá qua secret của môi trường, không ghi vào image hay kho mã. Identity từ chối khởi động nếu bật mà thiếu cấu hình hợp lệ. Web dùng các endpoint này nên môi trường chạy web cần cấu hình Identity và TLS tương ứng trước khi triển khai; HTTP Compose mặc định chưa đáp ứng điều kiện đó.

Khi xoay khoá CSRF, `BROWSER_CSRF_PREVIOUS_SECRET` cho phép xác minh bằng chứng thu hồi đã cấp bằng khoá ngay trước đó; token CSRF vẫn chỉ dùng khoá mới. Phải giữ khoá cũ cho đến khi các bằng chứng đang chờ đã được xử lý. Cấu hình hiện chỉ hỗ trợ một khoá trước đó; không xoay tiếp hoặc loại khoá cũ khi còn bằng chứng cần xác nhận.

Khoá ký được mã hoá trong cơ sở dữ liệu bằng `KEY_ENCRYPTION_SECRET`, một chuỗi 64 ký tự hex. Mất khoá này thì mọi khoá ký không dùng được nữa. Quản trị nền tảng xoay khoá bằng `POST /v1/keys/rotate`; khoá cũ còn xác minh được trong thời gian chuyển.

## Tài khoản của service

Một service gọi service khác bằng token của chính nó, theo [ADR-0028](../../docs/decisions/ADR-0028-service-to-service-communication.md).

- Quản trị nền tảng tạo tài khoản ở `POST /v1/admin/service-clients`, khai tên, các audience được phép và các quyền. Khoá bí mật chỉ hiện một lần trong câu trả lời và được lưu ở dạng băm.
- Service đổi mã và khoá bí mật lấy token ở `POST /v1/auth/service-token`, nêu một audience. Token sống `SERVICE_TOKEN_TTL_SECONDS` giây, mặc định 300, không có refresh token, không gắn tenant, không mang vai trò.
- `POST /v1/admin/service-clients/:id/rotate-secret` đổi khoá, khoá cũ hết dùng ngay. `POST /v1/admin/service-clients/:id/revoke` thu hồi tài khoản vĩnh viễn. Token đã cấp còn dùng được tới lúc hết hạn.
- Audience chỉ nhận các tên có trong `TOKEN_AUDIENCES`.

Token của service chỉ vào được route khai quyền bằng `@Permissions`; mọi route khác từ chối nó.

## Mã một lần

Mã xác minh email, liên kết đăng nhập và đặt lại mật khẩu gửi qua cổng `OtpSender`. `OTP_DELIVERY=log` ghi mã ra log và chỉ dùng lúc phát triển; ở production service từ chối khởi động với giá trị này. `OTP_DELIVERY=webhook` gửi mã tới `OTP_WEBHOOK_URL` kèm chữ ký HMAC.

`OTP_DELIVERY=notification` gửi mã qua lệnh gRPC của notification ở `OTP_NOTIFICATION_ADDRESS`, viết dạng `máy-chủ:cổng` với tên máy chủ hoặc địa chỉ IPv4, theo ADR-0028. Token mang audience `OTP_NOTIFICATION_AUDIENCE`, mặc định `notification`, và phải trùng `AUTH_AUDIENCE` của notification. Lúc khởi động identity tự tạo một tài khoản service tên `identity` với quyền `notification:send` nếu chưa có, rồi ký token từ đúng tài khoản đó. Quản trị nền tảng thấy tài khoản này trong danh sách và thu hồi được; thu hồi thì identity ngừng gửi mã, chậm nhất sau thời gian sống của token service (`SERVICE_TOKEN_TTL_SECONDS`, mặc định 5 phút), và khởi động lại không tự mở lại. Quản trị mở lại bằng `POST /v1/admin/service-clients/:id/activate`. Mỗi lần khởi động identity đặt lại audience và quyền của tài khoản này theo cấu hình hiện tại. Tên `identity` được giữ riêng. Identity gọi lệnh ở phạm vi nền tảng, chỉ qua email, và đặt hạn của thông báo bằng hạn của mã để mã quá hạn không bị gửi muộn. Loại sự kiện là `identity.otp.email_verification`, `identity.otp.social_link`, `identity.otp.email_change`, `identity.otp.password_setup` và `identity.otp.password_reset`, biến là `code` và `expiresInMinutes`. Quản trị nền tảng phải tạo sẵn template email loại `TRANSACTIONAL` cho các loại sự kiện này ở notification; thiếu template thì mã không tới được người dùng. Notification không nhận được lệnh thì identity ghi log lỗi, người dùng xin gửi lại mã.

## Ảnh đại diện

Theo [ADR-0077](../../docs/decisions/ADR-0077-player-avatars.md), mọi tài khoản luôn có `avatar` gồm `source` và `mediaId`; identity không lưu và không trả đường dẫn ảnh. Thứ tự: ảnh người chơi tự chọn (`PRESET` hoặc `UPLOAD`, hoặc chọn quay lại `PROVIDER`), rồi ảnh Google hoặc GitHub đã nhập (`PROVIDER`), rồi ảnh vẽ sẵn gán theo id tài khoản. Phép gán tính lúc đọc từ `assignedAvatarPreset` của `@netverse/nest-kit`, cùng id luôn ra cùng ảnh; mã media của ảnh vẽ sẵn suy ra cố định bằng `avatarPresetMediaId`, trùng với bản media seed.

- `PUT /v1/me/avatar` nhận `{ source: "PRESET", presetId }`, `{ source: "UPLOAD", mediaId }` hoặc `{ source: "PROVIDER" }`. Ảnh tự tải phải là ảnh đại diện đã xử lý xong do chính tài khoản tải lên media; media khác trả `422 IDENTITY.AVATAR_MEDIA_REJECTED`. Chưa có ảnh nhà cung cấp mà chọn `PROVIDER` thì trả `422 IDENTITY.PROVIDER_AVATAR_MISSING`.
- Identity hỏi media ở `MEDIA_API_URL` bằng token tự ký cho chính tài khoản, audience `MEDIA_AUDIENCE` (mặc định `media`, phải có trong `TOKEN_AUDIENCES`), sống 60 giây. Media không phản hồi thì trả `503 IDENTITY.MEDIA_UNAVAILABLE`.
- Tài khoản đăng ký bằng Google hoặc GitHub được nhập ảnh nhà cung cấp một lần ở nền. Lúc đăng ký identity giữ đường dẫn ảnh ở cột `avatar_url` như một việc chờ; job `ProviderAvatarImportJob` (mỗi `AVATAR_IMPORT_INTERVAL_SECONDS`, mặc định 60) chỉ tải từ các origin trong `PROVIDER_AVATAR_ORIGINS` (mặc định `lh3`–`lh6.googleusercontent.com` và `avatars.githubusercontent.com` qua https), không theo chuyển hướng, chờ tối đa 5 giây, nhận PNG, JPEG, WebP tới 2 MB, rồi gửi byte ảnh tới `POST /v1/media/avatars`. Thành công thì ghi `providerAvatarMediaId` và xoá đường dẫn. Đường dẫn lạ, ảnh hỏng hay media từ chối thì xoá đường dẫn, tài khoản dùng ảnh gán sẵn. Lỗi tạm của nhà cung cấp hoặc media thì thử lại, tối đa 5 lần.
- Tài khoản đăng ký bằng email rồi liên kết Google hoặc GitHub, kể cả liên kết tự động theo email đã xác minh hoặc xác nhận gộp trên web, cũng được nhập ảnh theo cùng cách nếu chưa có ảnh nhà cung cấp. Đã có ảnh nhà cung cấp thì liên kết thêm không thay ảnh đó.
- Identity nghe sự kiện `media.deleted` trên topic của media khi `EVENT_TRANSPORT=kafka` (nhóm `EVENT_CONSUMER_GROUP`, mặc định `identity`; cần `KAFKA_BROKERS`). Media bị xoá là ảnh đang chọn thì tài khoản quay về ảnh nhà cung cấp, rồi ảnh gán sẵn; là ảnh nhà cung cấp thì bỏ nguồn đó. Mỗi sự kiện chỉ xử lý một lần nhờ bảng `processed_events`. `EVENT_TRANSPORT=none` thì không nghe.
- `GET /v1/me` trả thêm `providerAvatarMediaId` để giao diện cho chọn lại ảnh nhà cung cấp. `PATCH /v1/me` chỉ còn đổi tên hiển thị.

## Cấu hình tuỳ chọn

Các biến này không có trong `.env.example`, chỉ khai lúc dùng tới:

| Biến                                                        | Dùng cho                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`                    | Đăng nhập Facebook                                                  |
| `ZALO_APP_SECRET`                                           | Đăng nhập Zalo                                                      |
| `GOOGLE_WEB_CLIENT_SECRET`                                  | Google OAuth browser dùng client đầu tiên trong `GOOGLE_CLIENT_IDS` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`                  | Đăng nhập GitHub                                                    |
| `OTP_WEBHOOK_URL`, `OTP_WEBHOOK_SECRET`                     | Gửi mã một lần qua webhook                                          |
| `OTP_NOTIFICATION_ADDRESS`, `OTP_NOTIFICATION_AUDIENCE`     | Gửi mã một lần qua notification                                     |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`         | Tạo quản trị nền tảng đầu tiên                                      |
| `USERNAME_CHANGE_DAYS`, `USERNAME_RESERVED`                 | Khoảng cách giữa hai lần đổi username, danh sách tên cấm            |
| `MEDIA_API_URL`, `MEDIA_AUDIENCE`                           | Kiểm ảnh đại diện tự tải lên với media                              |
| `PROVIDER_AVATAR_ORIGINS`, `AVATAR_IMPORT_INTERVAL_SECONDS` | Nhập ảnh Google, GitHub về media                                    |

## Sự kiện

Ghi vào `outbox_events` cùng giao dịch: `user.registered`, `user.email-verified`, `user.deactivated`, `user.reactivated`, `membership.added`, `membership.revoked`, `role.changed`. Sự kiện gửi ra theo vỏ chung của hệ thống, phần `data` theo `packages/contracts/events/v1/identity.schema.json`; khai `KAFKA_BROKERS` thì sự kiện lên topic `netverse.identity.events.v1`, để trống thì chỉ ghi log. Sự kiện `user.email-verified` không mang email; notification dùng mã tài khoản để gửi lời chào trong hộp thư ứng dụng.

## Hợp đồng HTTP

`openapi.yaml` được sinh từ mã, theo OpenAPI 3.1. Bản công bố nằm ở `packages/contracts/openapi/v1/identity.yaml` và phải trùng với bản sinh ra. Sau lúc đổi API:

```
pnpm --filter @netverse/identity openapi:export
pnpm format
cp services/identity/openapi.yaml packages/contracts/openapi/v1/identity.yaml
```

## Kiểm tra

```
pnpm --filter @netverse/identity lint
pnpm --filter @netverse/identity test
pnpm --filter @netverse/identity build
```

Test đầu cuối cần PostgreSQL trống; script tự áp migration:

```
DATABASE_URL=postgresql://... pnpm --filter @netverse/identity test:e2e
```

Unit test nằm ở `test/unit`. Prisma client của service được sinh vào `generated/` và không commit. Cấu hình đọc từ biến môi trường, xem `.env.example`. Trước lúc sửa, đọc [chuẩn thành phần](../../docs/wiki/engineering/component-standard.md).
