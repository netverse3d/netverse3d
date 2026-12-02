# Triển khai và nghiệm thu phiên trình duyệt

Áp dụng REQ-001 và [ADR-0045](../decisions/ADR-0045-browser-session-cookie.md). Chỉ triển khai sau khi migration, test Identity, test web và `pnpm verify` đạt. API token cũ vẫn phục vụ consumer hiện tại; web mới dùng API cookie và cần đăng nhập lại một lần.

## Điều kiện và thứ tự triển khai

1. Có một HTTPS origin cho web và API qua cùng gateway, chứng chỉ có SAN khớp hostname và được trình duyệt tin cậy. Không dùng HTTP hay tắt `Secure` để khắc phục lỗi đăng nhập.
2. Cấp `BROWSER_CSRF_SECRET` ngẫu nhiên riêng, ít nhất 32 ký tự, từ secret của môi trường. Không đưa giá trị vào image, Git hoặc nhật ký.
3. Sao lưu database theo quy trình môi trường, áp migration Identity trước bản ứng dụng mới. Migration thêm `browser_session_bindings`; không sửa dữ liệu tài khoản cũ.
4. Triển khai Identity với `BROWSER_SESSION_ENABLED=true`, `BROWSER_ORIGIN` là origin chính xác, không dấu `/` cuối, và secret. Kiểm endpoint browser qua HTTPS trước khi đưa web mới lên.
5. Triển khai web. Bản mới xoá refresh token cũ trong sessionStorage, không chuyển token đó sang cookie. Các phiên cũ trên server giữ vòng đời hiện tại; đăng nhập browser tạo phiên mới.

## Compose với HTTPS

Ngoài cấu hình trong [stack smoke](./stack-smoke.md), cung cấp các biến sau bằng tệp env cục bộ ngoài Git:

| Biến                  | Nội dung                                             |
| --------------------- | ---------------------------------------------------- |
| `BROWSER_ORIGIN`      | Ví dụ `https://127.0.0.1:58080`, khớp `GATEWAY_PORT` |
| `BROWSER_CSRF_SECRET` | Secret ngẫu nhiên riêng                              |
| `BROWSER_TLS_CERT`    | Đường dẫn tuyệt đối tới PEM certificate/full chain   |
| `BROWSER_TLS_KEY`     | Đường dẫn tuyệt đối tới PEM private key              |

Chạy từ root repo, thay đường dẫn env bằng tệp của môi trường:

```sh
docker compose --env-file /absolute/path/browser.env -f infra/compose/compose.yaml -f infra/compose/compose.https.yaml --profile apps config --quiet
docker compose --env-file /absolute/path/browser.env -f infra/compose/compose.yaml -f infra/compose/compose.https.yaml --profile apps up -d --build
```

Overlay đổi cổng web hiện tại sang TLS; cổng storage giữ giao thức hiện có. Không ghép `compose.dev.yaml` với overlay này: đường tài liệu dev không được bật ở cấu hình HTTPS này. Compose HTTP gốc dùng cho kiểm thử service/guest; không dùng để nghiệm thu đăng nhập web mới. Chứng chỉ local phải được trust trên máy kiểm thử; không dùng kết quả bỏ kiểm chứng chỉ để xác nhận cấu hình TLS staging.

## Kubernetes staging

Overlay `infra/k8s/overlays/staging` là khung kiểm tĩnh, chưa phải địa chỉ staging đã triển khai. Trước khi áp dụng:

- Thay `https://web.staging.invalid` trong `identity-config` bằng origin thật.
- Cấp `BROWSER_CSRF_SECRET` trong secret `identity-secrets` đã được Deployment nạp. Không lưu giá trị thật vào overlay.
- Cấp TLS secret `netverse-tls` trong namespace `netverse`, kiểm SAN và chuỗi chứng chỉ.
- Các HTTPRoute web/API gắn với `websecure`; listener HTTPS dùng cổng nội bộ 8443, service Traefik công bố 443. Kiểm trạng thái `Accepted`/`ResolvedRefs` của route và `Programmed` của Gateway, rồi gọi HTTPS từ bên ngoài cụm.
- Chạy `pnpm k8s:check`. Chỉ kiểm manifest không chứng minh rollout hoặc DNS/TLS ngoài cụm.

## Xoay khoá và rollback

Khi đổi khoá CSRF, giữ khoá ngay trước trong `BROWSER_CSRF_PREVIOUS_SECRET` của Identity để xác nhận các bằng chứng thu hồi đang chờ. CSRF mới chỉ dùng khoá mới. Cấu hình hiện hỗ trợ một khoá trước: không xoay lần tiếp hoặc loại khoá đó khi vẫn cần xác nhận bằng chứng cũ. Phải kiểm tình huống client offline qua lần xoay khoá trước khi áp chính sách xoay của môi trường; đây là giới hạn vận hành cần giải quyết nếu môi trường yêu cầu nhiều đời khoá.

Nếu browser login/refresh thất bại sau rollout, giữ migration và API cũ, rollback web và Identity về cặp image đã kiểm cùng nhau. Không xoá bảng đang có phiên để rollback, không đổi HTTPS về HTTP trên bản web cookie, không công bố secret cũ trong ticket. Web cũ có thể yêu cầu đăng nhập lại. Không đóng REQ khi chỉ rollback thành công.

## Bảng nghiệm thu

Tạo hai tài khoản thử A và B trên môi trường được phép; không dùng tài khoản người thật. Ghi commit, image, origin, thời điểm, lệnh và kết quả từng ca. Phân biệt browser fixture, PostgreSQL integration, stack local và staging đã triển khai.

| Ca                                               | Kỳ vọng                                                                                     | Nếu khác kỳ vọng                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Origin sai/thiếu, marker thiếu, login không JSON | 403; không tạo cookie                                                                       | Dừng rollout                                  |
| Đăng ký, OTP sai rồi đúng                        | Sai bị từ chối; mã đúng chỉ dùng một lần; email qua Notification                            | Kiểm database/notification; chưa nghiệm thu   |
| Login và reload                                  | Cookie HttpOnly/Secure/host-only; không có refresh token trong JSON/Web Storage; hồ sơ đúng | Dừng rollout                                  |
| Hai tab refresh, có và không Web Locks           | Không dùng tài khoản khác; cookie mới hợp lệ hoặc yêu cầu đăng nhập lại theo ADR            | Giữ bằng chứng request để tái hiện            |
| Mất mạng trước refresh                           | Không coi là thu hồi; token hết hạn không cấp quyền; có mạng thì xác minh lại               | Không gộp lỗi mạng với logout                 |
| Mất phản hồi login sau Set-Cookie                | Không giữ quyền tài khoản cũ; logout phải xử lý cookie hiện tại                             | Dừng rollout                                  |
| Logout lúc refresh/login đang chờ                | Phản hồi cũ không phục hồi trạng thái; thu hồi đúng phiên hoặc báo chưa xác nhận            | Dừng rollout                                  |
| Hai login đảo thứ tự phản hồi                    | Phiên cũ không còn quyền; cookie cũ tới muộn có thể buộc đăng nhập lại                      | Dừng rollout                                  |
| Reset mật khẩu/đình chỉ/thu hồi phiên            | Identity từ chối token/refresh liên quan; service JWT offline theo thời hạn đã chốt         | Không tuyên bố thu hồi tức thời toàn hệ thống |
| Desktop mở, bàn phím, mobile                     | Nút tài khoản tiếp cận được; dialog không lọt input xuống game; guest vẫn chơi được         | Chưa đạt UI                                   |

Giãn bước khi kiểm chức năng để không vượt hạn mức thật. Kiểm rate limit riêng bằng ca âm và báo 429 đúng; không tăng hạn mức để làm test xanh. Chỉ ghi READY TO CLOSE khi mọi tiêu chí chặn có bằng chứng và review cuối hoàn tất.
