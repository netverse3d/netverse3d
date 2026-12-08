# PostgreSQL host và database test

Áp dụng cho máy phát triển của người dẫn dắt theo REQ-048, ADR-0035 mục 13. Các máy khác và CI giữ cấu hình hiện hành. Một PostgreSQL host phục vụ nhiều database; mỗi service và mỗi lượt test có database và role riêng.

## Cấu hình máy

Tệp dùng chung mọi worktree: `~/.config/netverse3d/postgres.env`, quyền `600`. Có thể chọn đường dẫn khác bằng `NETVERSE_PG_CONFIG`. Không lưu credential vào repo, chat hoặc log.

```dotenv
NETVERSE_PG_MODE=host
NETVERSE_PG_ADMIN_URL=
```

Điền URL quản trị có quyền tạo database và role, trỏ tới `127.0.0.1:5432/postgres`. Mã hoá phần username/password theo URL nếu có ký tự đặc biệt. Không dùng URL database dev hoặc production làm URL quản trị. Chỉ chấp nhận địa chỉ loopback cổng 5432; tham số kết nối chỉ cho phép `sslmode`. Khi chế độ host đã bật, thiếu credential hoặc lỗi kết nối sẽ dừng, không khởi động PostgreSQL thay thế.

```sh
pnpm db:init
pnpm db:status
```

`db:init` tạo bốn database dev và role hạn chế, ghi các biến `NETVERSE_PG_IDENTITY_URL`, `NETVERSE_PG_MEDIA_URL`, `NETVERSE_PG_NOTIFICATION_URL`, `NETVERSE_PG_PAYMENT_URL` vào tệp máy bằng đổi tên tệp tạm quyền `600`. Chạy lại dùng cấu hình đã có; nếu thiếu credential nhưng inventory có database dev tương ứng, lệnh dừng để khôi phục cấu hình, không cấp thêm database bền vững. Không xoá database dev khi đóng worktree. Giữ bản sao tệp máy ở nơi lưu credential riêng; không đưa vào Git.

Metadata nằm trong schema `netverse_test_manager` ở database quản trị `postgres`, không nằm trong database nghiệp vụ. `db:status` liệt kê tài nguyên đã đăng ký, loại `dev` hoặc `test`, worktree và thời điểm tạo; không in URL/mật khẩu. Lệnh này không tự phát hiện hoặc nhận quyền sở hữu database cũ ngoài manager.

## Chạy ứng dụng

```sh
pnpm infra:up
pnpm infra:apps
pnpm infra:smoke
pnpm k8s:up
```

Trên máy đã cấu hình, dùng các lệnh này thay cho gọi `docker compose up` hoặc `kubectl apply` trực tiếp. Compose gốc vẫn chứa PostgreSQL để CI và máy khác có stack đầy đủ. Wrapper render cấu hình vào stdin, bỏ server/volume PostgreSQL và phụ thuộc vào container đó, đổi cả app lẫn migration sang host. `infra:apps` bật profile ứng dụng và cấu hình dev. Không thêm `--remove-orphans` để tự xoá tài nguyên cũ.

Compose dùng `host.docker.internal:5432`; Pod k3d dùng `host.k3d.internal:5432`, không dùng loopback của Pod. Wrapper k3d bỏ tài nguyên/operator CloudNativePG và Secret mẫu PostgreSQL khỏi tài liệu được apply; URL host nằm trong Secret riêng. Credential không được đưa vào đối số shell hoặc tệp manifest trong repo.

Kết nối được từ host chưa chứng minh kết nối được từ container/Pod. Nếu kết nối từ container/Pod thất bại, kiểm DNS, `listen_addresses`, `pg_hba.conf` và mạng Docker/k3d; chỉ cho phép nguồn cần thiết và xác thực bằng mật khẩu. Không đổi sang `trust`. Nếu stack/cụm cũ còn PostgreSQL chạy, wrapper dừng để kiểm kê và xử lý riêng; không tự xoá database hay volume cũ. Khi chuyển đổi, xác nhận cả tài nguyên CNPG có thể tái tạo Pod, không chỉ nhìn Pod đang chạy.

## Chạy test

Tại gốc repo:

```sh
pnpm --filter @netverse/identity test:e2e
pnpm --filter @netverse/media test:e2e
pnpm --filter @netverse/notification test:e2e
pnpm --filter @netverse/payment test:e2e
```

Hoặc `pnpm db:test identity` từ gốc. Mỗi lượt dùng một database/role mới; wrapper chạy migration rồi Jest. URL được truyền qua môi trường `DATABASE_URL` và `PAYMENT_IT_DATABASE_URL`; giá trị cũ không được dùng làm đích test ở chế độ host. Unit test thuần không cần database.

Chạy một lệnh tuỳ chọn trong database tạm, từ thư mục service cần kiểm:

```sh
node ../../scripts/infra/test-database.mjs payment -- pnpm exec jest --runInBand
```

Với lệnh tuỳ chọn, người gọi tự chạy migration nếu bộ kiểm cần schema. Wrapper không quản lý PostgreSQL của máy khác khi host mode chưa bật; e2e trên CI tiếp tục nhận database riêng của runner.

## Thu hồi và xử lý phần sót

```sh
pnpm db:status
pnpm db:reap
pnpm db:reap --apply
```

`db:reap` mặc định chỉ liệt kê, không xoá. `--apply` chỉ xét loại `test`; advisory lock của lượt và kết nối database/role đang dùng ngăn thu hồi lượt hoạt động. Trước khi xoá phải đối chiếu registry, OID database/role, owner và dấu nguồn. Lượt cấp phát dở được đối chiếu bằng role đã đăng ký và owner của database; tên có tiền tố giống nhau chưa đủ.

Sau test thành công, lỗi hoặc tín hiệu huỷ, wrapper đóng tiến trình con rồi thu hồi database/role. Nếu tiến trình bị SIGKILL hoặc máy mất điện, lần test tiếp theo đối chiếu để dọn phần sót; cũng có thể chạy `db:reap --apply`. Database có kết nối còn sống được giữ lại; không ép ngắt bằng `DROP DATABASE ... FORCE`. Trạng thái `unverified` cần xác minh thủ công, không chạy lệnh xoá hàng loạt. `dev` luôn được giữ lại.

## Nghiệm thu

| Phép kiểm                                                              | Đạt khi                                                                                         | Không khớp                                                    |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Credential trống, chạy `infra:up`, `db:test identity`                  | Lệnh trả khác 0; không thêm container/volume/DB                                                 | Có server mới hoặc chạy migration vào DB có sẵn: dừng         |
| `node --test scripts/infra/*.test.mjs`                                 | Các ca thuần xanh; ca PostgreSQL thật có thể báo bỏ qua rõ ràng                                 | Không coi ca bỏ qua là đã nghiệm thu                          |
| `NETVERSE_PG_ACCEPTANCE=1 node --test scripts/infra/postgres.test.mjs` | Hai lượt khác DB, không truy cập DB của nhau, giữ lượt hoạt động, dọn phần sót sau ngắt kết nối | Có DB/role test còn sót hoặc DB lạ bị đổi: dừng               |
| Chạy e2e thành công/lỗi/huỷ rồi `db:status`                            | Không còn DB test của lượt kết thúc; DB dev còn nguyên                                          | `active` cần đóng kết nối; `unverified` cần kiểm quyền sở hữu |
| `infra:apps` và `k8s:up` trên máy đã cấu hình                          | App/migration kết nối host, không thêm PostgreSQL container/CNPG/PVC                            | Chỉ render manifest không đủ chứng minh kết nối thật          |

Không in cấu hình Compose hoặc Secret đã render khi chứa credential. Kiểm trạng thái và truy vấn metadata thay cho chép URL vào báo cáo. Không dùng `docker system prune --volumes` hoặc xoá database theo tiền tố để nghiệm thu.
