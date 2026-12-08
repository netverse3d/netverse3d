# ADR-0037: Staging và production chạy trên một máy chủ dùng chung, mỗi môi trường một cụm k3d, deploy từ GitHub Actions qua OIDC

- Trạng thái: accepted
- Ngày: chốt 2026-11-18, ghi 2026-12-06
- Xem thêm: [ADR-0007](./ADR-0007-branching-and-release.md), [ADR-0022](./ADR-0022-per-component-release-tags.md), [ADR-0035](./ADR-0035-kubernetes-platform.md), [ADR-0038](./ADR-0038-secrets-from-github-environments.md), [ADR-0039](./ADR-0039-observability-alerting-and-backup.md)

## Bối cảnh

Workflow **release** đã tạo tag theo từng thành phần (ADR-0022), **build-staging** build và đẩy image, **deploy-production** gắn tag production lên image đã test. Chưa có bước nào đưa image lên một cụm thật. ADR-0035 chạy Kubernetes bằng k3d ở local và CI, overlay `staging` mới là khung kiểm tĩnh. REQ-026 đặt production trên Kubernetes nhưng còn draft, nên mọi thay đổi hạ tầng đều bị coi là lệch nghiệp vụ.

## Các lựa chọn và hệ quả

- Cài k3s thẳng lên máy chủ: ít lớp hơn, nhưng k3s sửa iptables và mạng của máy, đụng các ứng dụng khác đang chạy trên máy; gỡ ra khó. Loại.
- Thuê VPS riêng cho mỗi môi trường: tách biệt tốt, nhưng tốn phí hằng tháng mà nhóm chưa có ngân sách. Loại.
- GitOps bằng Argo CD, cụm tự kéo manifest: không cần quyền đẩy từ CI, nhưng thêm một hệ thống phải vận hành trong cụm và tách nơi xem kết quả deploy khỏi GitHub. Loại ở giai đoạn này.
- k3d trên một máy dùng chung, GitHub Actions đẩy vào cụm bằng OIDC token của workflow: luật mạng Kubernetes nằm trong container, không chạm mạng của máy; không có khoá cá nhân hay SSH từ CI. Chọn.

## Quyết định

Ngày 2026-11-18, chủ dự án chốt:

1. Staging và production chạy trên một máy chủ dùng chung (D1). Cụm chạy bằng k3d, không cài k3s thẳng lên máy (D9).
2. Ba cụm k3d: `netverse-stg`, `netverse-prod`, `netverse-ops`, cùng mạng Docker `netverse-k3d` (`10.200.0.0/24`). Manifest ứng dụng giữ namespace `netverse`, `netverse-data` như ADR-0035.
3. Deploy bằng push từ GitHub Actions; vào cụm bằng OIDC token của workflow (D2). Kube API của mỗi cụm chỉ tin token của đúng repo, đúng Environment, đúng workflow trong danh sách cho phép, mỗi workflow một quyền RBAC tối thiểu:
   - `netverse-stg`, `netverse-prod`: deploy, platform, xoay secret, và workflow kiểm chỉ đọc;
   - `netverse-ops`: platform và diễn tập khôi phục.

   Không Jenkins, không SSH từ CI, không khoá cá nhân.

4. TLS kết thúc ở reverse proxy sẵn có của máy, đang giữ cổng 80 và 443. Traefik trong cụm chỉ nghe HTTP trong mạng `netverse-k3d`. Không dùng cert-manager.
5. Tên miền gốc `netverse3d.qizhub.com` (D6). Host phẳng một cấp dưới `qizhub.com` vì Universal SSL của Cloudflare chỉ phủ một cấp:
   - qua proxy Cloudflare: `netverse3d`, `netverse3d-stg`, `netverse3d-ops`;
   - chỉ DNS, tránh giới hạn upload 100 MB: `netverse3d-storage`, `netverse3d-stg-storage`.
6. Tầng nền (dữ liệu, route, RBAC, quan sát) áp bằng workflow `platform` từ `main`, qua Environment `platform` có duyệt, staging trước production cùng một commit. Tag chỉ dành cho thành phần có Dockerfile.
7. Production có một lượt duyệt lúc tạo tag. Rollback và xoay secret production chạy tay vẫn cần duyệt (D7), qua một job dùng Environment `production-release` chạy trước.
8. Bước cần quyền root trên máy chỉ đi qua một script do root sở hữu, được whitelist trong sudoers (D8).

## Hệ quả

- ADR-0035 mục 4 thay đổi: overlay `staging` không còn chỉ là khung kiểm tĩnh mà được áp lên cụm `netverse-stg`. Overlay production thêm theo việc triển khai.
- ADR-0022 thêm bước rollout lên cụm sau khi tag được tạo; dạng tag không đổi.
- Staging và production chia tài nguyên của một máy: staging chạy tải nặng có thể làm chậm production. Cần giới hạn tài nguyên theo cụm.
- Mất máy là mất cả hai môi trường; sao lưu ra ngoài máy theo ADR-0039 là bắt buộc với production.
