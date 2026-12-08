# Nghiệm thu REQ-001 — tài khoản và vòng đời phiên

## 1. Tóm tắt

Phạm vi là REQ-001, issue #4 và công việc kiểm toán #482. Baseline `staging` là `8521d706`; đã fetch và không có commit staging mới tại lần kiểm cuối. Những lỗi đồng thời ở backend/client được sửa; browser chuyển sang cookie theo ADR-0045 đã được duyệt. Các kết quả dưới đây phân biệt kiểm service, fixture và stack thật. Chưa dùng trạng thái issue con làm bằng chứng tính đúng đắn.

## 2. Kiến trúc và phạm vi

Luồng thực tế: `AccountEntry` → `identity-api.ts` → gateway `/api/identity/v1` → `BrowserAuthController`/`AuthController` → credential/token/OTP services → PostgreSQL và Notification → client session store. Refresh cookie do Identity quản lý; access token ở bộ nhớ. Gateway bỏ cookie ở route không thuộc Identity và không ghi header nhạy cảm vào access log.

ADR-0017/0020 định ranh giới web/monorepo; ADR-0024 định tài khoản và tenant; ADR-0028 định lớp UI; ADR-0034 định gateway; ADR-0041/0042 định component và token thiết kế. ADR-0045 bổ sung cookie HttpOnly, CSRF, phối hợp tab, proof thu hồi và thứ tự phiên theo browser. Social provider, phân quyền tenant và JWT offline vẫn giữ hợp đồng hiện có; không mở rộng UI social hay thay chính sách thu hồi tức thời ở service khác.

## 3. Ma trận truy vết

Đường dẫn có tiền tố tính từ root repo; tên service/repository rút gọn nằm dưới `services/identity/src/modules/identity/{services,repositories}`. `DB` là PostgreSQL integration trong `services/identity/test/identity.e2e-spec.ts`; `browser thật` là Chromium qua stack local HTTPS với PostgreSQL, gateway, Identity, Notification và mailbox.

| Yêu cầu | Tiêu chí                    | Vị trí thực thi                                                         | Bằng chứng test                                                                                  | Trạng thái                 | Khoảng trống                                                                             |
| ------- | --------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------- |
| REQ-001 | Đăng ký/email duy nhất      | `credential.service.ts`, `principal.repository.ts`, Prisma unique email | DB: chuẩn hoá email, đăng ký trùng; browser đăng ký                                              | IMPLEMENTED AND VERIFIED   | Không suy từ chỉ số issue                                                                |
| REQ-001 | Xác minh email              | `otp.service.ts`, `otp.repository.ts`                                   | DB: mã sai, quá số lần, dùng lại, tiêu thụ đồng thời; browser nhận thư và mã sai/đúng            | IMPLEMENTED AND VERIFIED   | Giới hạn Notification theo ADR-0030                                                      |
| REQ-001 | Đăng nhập/đình chỉ          | `CredentialService.login`, `TokenService.startSession`                  | DB: chưa xác minh, sai mật khẩu, sai đồng thời, đình chỉ trong lúc hash; browser login           | IMPLEMENTED AND VERIFIED   | Social thật cần credential provider riêng                                                |
| REQ-001 | Rotation/replay/revoke      | `TokenService.refresh`, `SessionRepository.touchActive`                 | DB: rotation, grace, replay, refresh đồng thời, refresh/revoke                                   | IMPLEMENTED AND VERIFIED   | JWT offline có độ trễ theo TTL đã chốt                                                   |
| REQ-001 | Khôi phục mật khẩu          | credential/OTP services                                                 | DB: reset vô hiệu phiên cũ; browser email/reset/login mật khẩu mới                               | IMPLEMENTED AND VERIFIED   | Không có staging đã triển khai                                                           |
| REQ-001 | Reload/cookie/CSRF          | browser controller; `identity-session.ts`                               | DB cookie/CSRF; browser reload, Origin âm/dương, TLS gateway thật                                | IMPLEMENTED AND VERIFIED   | DNS/TLS staging chưa kiểm                                                                |
| REQ-001 | Trạng thái client đồng thời | `createIdentitySession`, `browser-instance.ts`                          | Unit; browser hai tab, 40 lần tạo ID, cookie cũ đến muộn, mất body login rồi logout              | IMPLEMENTED AND VERIFIED   | Script nghiệm thu cục bộ không thay test bundle UI                                       |
| REQ-001 | Mất mạng/khôi phục          | `refresh`, `rotate`, `authorized`                                       | Browser hai tab không Web Locks, offline token còn/hết hạn, online, revoke                       | IMPLEMENTED AND VERIFIED   | Đồng hồ client được điều khiển để kiểm hết hạn client; không phải chờ JWT server hết hạn |
| REQ-001 | Không reset thế giới/guest  | `app/account-entry.tsx`, `app/game-root.tsx`, AccountPanel              | Browser fixture đăng nhập không đổi trang; real UI trở về `/`; room fake kiểm nút khi desktop mở | IMPLEMENTED AND VERIFIED   | Ba ca room fake đạt trên build riêng; đã khôi phục production                            |
| REQ-001 | Cấu hình triển khai         | `compose.https.yaml`, staging kustomization, runbook browser-session    | Traefik TLS thật; kubeconform và policy 196 tài nguyên đạt                                       | IMPLEMENTED BUT UNVERIFIED | Khung staging chưa rollout                                                               |
| REQ-002 | Thay đổi RBAC nghiệp vụ     | Hợp đồng tenant hiện có                                                 | Test hồi quy service                                                                             | OUT OF SCOPE               | Không thay quyền hoặc vai trò                                                            |
| REQ-001 | Đóng yêu cầu                | registry, issue #4/#482                                                 | #36/#37/#38 đã đóng; #482 còn mở                                                                 | BLOCKED                    | CI, nghiệm thu staging và trình tự PR/issue                                              |

## 4. Phần có sẵn và phần bổ sung

Đã có sẵn: tài khoản, hash mật khẩu, OTP, reset, JWT, refresh/revoke, social, audit/outbox, UI tài khoản và test fixture. Bổ sung: transaction cho cạnh tranh cấp/thu hồi phiên; tăng bộ đếm sai nguyên tử; browser endpoints không trả refresh token; bảo vệ Origin/CSRF/JSON; proof thu hồi; IndexedDB browser ID và binding transaction; loại trạng thái tài khoản cũ khi phản hồi mơ hồ; bỏ cookie ở service khác; vị trí nút tài khoản khi desktop mở; cấu hình HTTPS và hướng dẫn vận hành.

## 5. Vòng đời và chuyển trạng thái

Client dùng trạng thái hiện có, không thêm thư viện state machine. `INITIAL(checking)` → restore → authenticated hoặc anonymous. Register → awaiting verification → login; forgot → reset → login thuộc AccountPanel. Authenticated → refresh → authenticated; lỗi mạng giữ quyền chỉ tới hạn access token; sau hạn không gọi protected operation, có mạng thì xác minh cookie lại. Lỗi phiên vĩnh viễn → anonymous. Logout xoá state ngay và thu hồi đúng phiên; nếu chưa lưu/gửi được yêu cầu thì UI báo chưa xác nhận. Login mơ hồ xoá quyền cũ và cho phép xác minh lại; sai mật khẩu rõ ràng không huỷ phiên đang có.

`revision`, `loginSequence`, `logoutGeneration` chặn phản hồi cũ; Web Locks/queue phối hợp request; BroadcastChannel phát tín hiệu xoá state chứ không cấp quyền. Refresh fallback có giới hạn; phản hồi login đảo thứ tự được server xử lý bằng binding transaction, có thể yêu cầu đăng nhập lại theo ADR. Listener/timer được dọn khi huỷ đăng ký; world không nằm trong vòng đời session store.

## 6. Ma trận bất biến

| Nhóm                         | Thực thi                                             | Dương                              | Âm                                                            | Đồng thời/giới hạn                                  |
| ---------------------------- | ---------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| Email duy nhất/chuẩn hoá     | credential service + unique schema                   | Đăng ký/verify/login               | Đăng ký trùng không thêm tài khoản                            | Unique DB bảo vệ; không coi fixture là test DB      |
| Mật khẩu/xác minh/đình chỉ   | bcrypt; credential service; token transaction        | Login hợp lệ                       | Chưa xác minh, sai, bị khoá                                   | Sai đồng thời; đình chỉ trong lúc kiểm mật khẩu     |
| OTP hạn dùng/một lần         | OTP repository atomic update                         | Mã đúng                            | Sai, hết hạn, dùng lại, giới hạn resend/attempt               | Cùng mã hai request chỉ một thành công              |
| Không lộ bí mật              | logger redaction; DTO browser; Notification ADR-0030 | Cookie HttpOnly/JSON không refresh | Log token/proof được redact                                   | Hash lệnh OTP còn rủi ro đã ghi #339                |
| Access TTL/JWT claims        | token service; JWT guard                             | RS256/claims hợp lệ                | Phiên bản cũ, token lạ                                        | Service ngoài Identity kiểm offline theo TTL        |
| Refresh rotation/grace       | token service + transaction                          | Token mới dùng được                | Replay sau grace thu hồi; revoke không refresh                | Hai refresh chỉ một rotation; browser fallback thật |
| Logout/reset/suspension      | session repository + principal version               | Phiên mới hợp lệ                   | Phiên cũ/protected request bị từ chối                         | Revoke giữa đọc và ghi; login/refresh muộn          |
| Quyền sở hữu phiên           | SessionController/service                            | Chủ phiên revoke được              | Không revoke phiên người khác                                 | Không đổi chính sách tenant                         |
| Client không giữ quyền cũ    | revision/subject check/expiry                        | Hồ sơ đúng sau login/reload        | Response lỗi/đổi account/logout                               | Test unit và browser mất body sau cookie thật       |
| Phiên đa tab                 | IndexedDB + browser binding + BroadcastChannel       | Cùng origin chia sẻ cookie         | Cookie cũ không khôi phục phiên cũ                            | 40 ID init; hai login; hai refresh không locks      |
| Network khác session invalid | ApiError mapping + refresh                           | Online khôi phục                   | Offline hết TTL không có profile/quyền; revoke không hồi sinh | Browser CDP offline/online; không tắt rate limit    |

## 7. Phát hiện bảo mật

Không phát hiện P0 trong phạm vi đã kiểm. Các P1 được sửa: cạnh tranh cấp phiên sau đình chỉ; refresh sau revoke; stale response khôi phục state; đổi cookie nhưng giữ quyền tài khoản cũ; refresh token lộ cho JavaScript qua sessionStorage theo hướng mới đã duyệt. Mỗi nhóm có test hồi quy tại Identity E2E hoặc các tệp `identity-session.test.ts`, `browser-session.test.ts`, `browser-api.test.ts`; các ca cookie/CSRF có thêm kiểm browser thật.

P2 đã chấp nhận trong ADR-0030: dữ liệu OTP ở Notification tới lúc gửi xong, gRPC nội bộ chưa mã hoá và hash lệnh có thể dò mã ngắn khi đọc được DB; #339 theo dõi băm có khoá. HttpOnly không loại bỏ XSS: script cùng origin vẫn có thể thực hiện thao tác với quyền user. Chính sách xoay khoá proof hiện giữ một khoá cũ, phải vận hành theo runbook; [#484](https://github.com/netverse3d/netverse3d/issues/484) theo dõi nhiều đời khoá; chưa tự tuyên bố hỗ trợ nhiều lần xoay khi browser offline lâu.

## 8. UI và Design System

AccountPanel tiếp tục ghép component `@netverse/ui`; CSS màn hình chỉ bố cục. Nút tài khoản đổi vị trí khi desktop hoạt động, không tăng z-index tuỳ tiện. `ui:check` kiểm registry/component và token lớp. Fixture kiểm dialog, validation, pending, lỗi, OTP và keyboard theo các ca hiện có. Bản cuối đã kiểm Chromium ở 390×844, 844×390 và 1280×720, xem ảnh trực tiếp, bật reduced-motion, kiểm tên dialog/ô nhập qua accessibility tree, Tab và Escape trả focus về nút mở. Tab có thể đi ra thanh công cụ trình duyệt; khi đó document mất focus và dialog vẫn modal, không phải focus lọt vào game. Chưa thử phần mềm đọc màn hình hoặc thiết bị mobile vật lý.

## 9. Nhóm tệp thay đổi

- Web: `app/account-entry.tsx`, `src/net/{api-request,identity-api,identity-session,browser-instance}.ts`, AccountPanel/text và test: cookie, state, lỗi, race, vị trí nút.
- Identity: browser controller/DTO/config/module, credential/token service, principal/session repository, schema/migration và E2E: giao thức browser và nhất quán giao dịch.
- Shared: nest-kit logger/test, contracts OpenAPI và gateway docs: che dữ liệu nhạy cảm và đồng bộ hợp đồng.
- Infra: nguồn/render gateway, output Compose/Kubernetes, HTTPS overlay, TLS config, staging route: đường triển khai và loại cookie khỏi service khác.
- Docs: ADR-0045, README và runbook: quyết định, vận hành, bằng chứng và giới hạn.

## 10. Kết quả kiểm tra

| Loại                           | Kết quả đã có                                                                                            | Phạm vi                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| PostgreSQL integration         | 170/170 trên PostgreSQL với bản cuối, gồm OTP hết hạn và Content-Type (75.384 giây)                      | Không dùng mock database                            |
| Client unit                    | 32/32 sau sửa login mơ hồ; regression logout cookie hiện tại đạt                                         | API mock                                            |
| Web full                       | 259 đạt, 3 bỏ qua ở bản production cuối                                                                  | Fixture/browser; 3/3 ca room fake đạt ở build riêng |
| Gateway unit                   | 26/26                                                                                                    | Có ca HTTPS đỏ trước/xanh sau                       |
| Real-stack UI                  | Register, OTP sai/đúng, login, reload, logout, protected request sau logout, reset đạt                   | Chromium + gateway/DB/Notification/mailbox local    |
| Real-stack concurrency/network | ID init40, late login cookie, fallback hai tab, offline/recovery/revoke, damaged login body + logout đạt | Source client chạy trong Chromium, request thật     |
| Stack smoke                    | Đạt sau migration browser binding                                                                        | HTTP/gRPC/Kafka/Notification/Media/Identity         |
| Kubernetes                     | Platform91/local65/staging40 hợp lệ; 0 lỗi/skip                                                          | Kiểm tĩnh, không phải deployment                    |
| Repository gates               | Lượt đầu 12 hook lỗi PATH; đối chứng Git Bash13/13; các gate riêng đạt                                   | `pnpm verify --concurrency=1` đạt 26/26 tác vụ      |
| Staging smoke                  | BLOCKED                                                                                                  | Chưa có origin, DNS/TLS và deployment staging thật  |

Ca OTP hết hạn bổ sung ban đầu không biên dịch vì test đọc sai tên trường Prisma; đã sửa sang `emailVerifiedAt` và cả ba suite đạt. Trên stack thật, request `text/plain` bị validation từ chối 400 trước controller; Origin/marker sai bị từ chối 403. Không tính lượt assertion nhầm 403 cho `text/plain` là đạt.

`pnpm infra:smoke` mặc định còn dựng observability và stack gốc; không chạy đè stack đang có để thay bằng chứng stack cô lập. Không có thay đổi dependency; sử dụng dependency đã cài từ lockfile. Không báo install hoặc test chưa chạy là đạt.

## 11. Điều còn chặn và nợ

`pnpm verify --concurrency=1` cuối đạt 26/26 tác vụ, 23 cached, 7 phút 2.156 giây, mã thoát 0. Một lượt trước đó mất tiến trình trước tổng kết, không tính đạt. Lượt mặc định ban đầu dừng ở timeout 5 giây một ca nest-kit khi chạy song song; không tăng timeout hoặc bỏ test. Game-assets có một ca chỉ chạy trên CI được bỏ qua tại local. Kiểm vệ sinh và dò trùng đã đạt sau khi sửa lỗi công cụ được người dùng duyệt; không nới ngưỡng, có test đối chứng. Browser bundle cuối đã qua luồng tài khoản, UI responsive và focus. Review độc lập vòng cuối đã đạt phạm vi mã/cấu hình, không tìm thấy blocker cụ thể. Staging hiện chỉ là template; rollout thật phải có người vận hành và môi trường. Giới hạn Notification và JWT offline theo ADR không được che bằng test local xanh.

## 12. Nội dung PR dự kiến

Hoàn thiện phiên tài khoản theo REQ-001 và ADR-0045: cookie HttpOnly/Secure, CSRF/Origin, điều phối phiên giữa tab, thu hồi có bằng chứng, sửa cạnh tranh ở Identity và client. Bổ sung HTTPS Compose/staging template và runbook. Ghi chính xác bảng kết quả cuối khi mở PR. Liên kết #482; không dùng `Closes #4` trước khi các điều kiện parent hoàn tất. Giữ API token cũ; cần migration và cấu hình HTTPS/secret trước web mới.

## 13. Kết luận hiện tại

**BLOCKED BY ENVIRONMENT OR VERIFICATION** tại checkpoint này: kiểm local và stack cô lập đã đạt, nhưng chưa có smoke trên deployment staging thật và chưa có kết quả CI của PR. #36/#37/#38 đã đóng; actual child #482 vẫn mở. Giữ REQ-001 ở `accepted`. Không merge hay đóng #4 trong bước chuẩn bị PR. Cập nhật kết luận khi mọi gate và tiêu chí chặn có bằng chứng; không dùng phần trăm hoàn thành.
