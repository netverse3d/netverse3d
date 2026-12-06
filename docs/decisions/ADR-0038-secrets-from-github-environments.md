# ADR-0038: Secret bên ngoài lấy từ GitHub Environments, secret nội bộ sinh trong cụm

- Trạng thái: accepted
- Ngày: chốt 2026-11-18, ghi 2026-12-06
- Xem thêm: [ADR-0035](./ADR-0035-kubernetes-platform.md), [ADR-0037](./ADR-0037-deploy-on-shared-host-with-k3d.md)

## Bối cảnh

ADR-0035 mục 11 để người vận hành tạo Secret của staging và production ngoài repo, chưa nói nguồn nào là gốc, ai được đổi, thiếu khoá thì sao. Deploy theo ADR-0037 chạy từ GitHub Actions, nên secret cần nằm ở nơi workflow đọc được mà không lộ cho người không có quyền.

## Các lựa chọn và hệ quả

- Mã hoá secret trong repo bằng SOPS: secret đi cùng lịch sử Git, nhưng khoá giải mã lại phải nằm ở đâu đó, và repo công khai nên lộ khoá là lộ toàn bộ lịch sử. Loại.
- Kho secret riêng như Vault: mạnh, nhưng thêm một hệ thống phải vận hành và sao lưu. Loại ở giai đoạn này.
- GitHub Environments làm nguồn của secret bên ngoài, secret nội bộ sinh trong cụm: dùng sẵn quyền và lượt duyệt của GitHub; mật khẩu nội bộ không bao giờ rời cụm. Chọn.

## Quyết định

Ngày 2026-11-18, chủ dự án chốt:

1. Secret bên ngoài (khoá JWT, khoá mã hoá, khoá cổng thanh toán, SMTP) có nguồn duy nhất là GitHub Environment của môi trường đó (D2).
2. Secret nội bộ (mật khẩu role PostgreSQL, khoá object storage) sinh ngẫu nhiên trong cụm một lần, không đi qua GitHub.
3. Token gửi thông báo vận hành là secret cấp repo.
4. Fail-closed: thiếu bất kỳ khoá nào mà thành phần khai là cần thì deploy dừng, không chạy với giá trị mặc định hay giá trị mẫu.
5. Khoá một chiều, mất là không khôi phục được dữ liệu (như khoá mã hoá), phải có bản offline do chủ dự án giữ.
6. Có sổ kê secret theo thành phần và quy trình xoay. Xoay secret production chạy tay và cần duyệt qua job dùng `production-release` (ADR-0037 mục 7).
7. Environment:

| Environment          | Dùng cho                                           | Ref được dùng                   | Duyệt                                                                               |
| -------------------- | -------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| `release-staging`    | Workflow release tạo tag staging                   | `staging`                       | Không                                                                               |
| `production-release` | Workflow release tạo tag production                | `main`                          | Một thành viên khác duyệt                                                           |
| `staging`            | Deploy thành phần và đọc secret lên cụm staging    | tag `*/stg-v*`, nhánh `staging` | Không                                                                               |
| `production`         | Deploy thành phần và đọc secret lên cụm production | tag `*/prod-v*`, nhánh `main`   | Không; đã duyệt lúc tạo tag, rollback và xoay secret duyệt qua `production-release` |
| `platform`           | Workflow platform áp tầng nền                      | `main`                          | Một thành viên khác duyệt                                                           |

## Hệ quả

- ADR-0035 mục 11 thay đổi: Secret của staging và production theo ADR này, không tạo tay ngoài repo.
- Ai có quyền admin repo đọc được danh sách tên secret nhưng không đọc được giá trị.
- Xoá cụm là mất secret nội bộ; dữ liệu sao lưu phải khôi phục cùng secret nội bộ tương ứng (ADR-0039).
