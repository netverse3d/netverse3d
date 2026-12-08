# ADR-0035: Chạy hệ thống trên Kubernetes local bằng k3d, Kustomize và operator dữ liệu

- Trạng thái: accepted
- Ngày: 2026-11-15
- Bổ sung: 2026-12-06 — PostgreSQL host cho máy phát triển của người dẫn dắt, theo quyết định của người sở hữu dự án.
- Một phần được thay bởi [ADR-0037](./ADR-0037-deploy-on-shared-host-with-k3d.md), [ADR-0038](./ADR-0038-secrets-from-github-environments.md), [ADR-0039](./ADR-0039-observability-alerting-and-backup.md): mục 4 (overlay staging), mục 8 (bộ quan sát), mục 11 (Secret của staging và production). Mục 5 được [ADR-0062](./ADR-0062-helm-through-kustomize.md) thay một phần: cho chart Helm qua Kustomize.
- Xem thêm: [ADR-0003](./ADR-0003-seven-services.md), [ADR-0022](./ADR-0022-per-component-release-tags.md), [ADR-0023](./ADR-0023-media-service-origin-and-object-storage.md), [ADR-0028](./ADR-0028-service-to-service-communication.md), [ADR-0034](./ADR-0034-api-gateway.md)

## Bối cảnh

ADR-0003 chọn Kubernetes để triển khai, và REQ-026 đặt production trên Kubernetes ở mốc M8. Hiện hệ thống chỉ chạy bằng Compose. Nhóm muốn chạy được trên Kubernetes ngay, để cổng vào, service và dữ liệu được kiểm trên cùng nền tảng sẽ dùng thật, mà chưa cần máy chủ.

## Quyết định

1. Cụm local là k3d một node chạy k3s, tắt Traefik đi kèm để dùng bản Traefik đã ghim.
2. Compose giữ cho dev hằng ngày. Cùng các route chạy trên cụm, và một bộ kiểm cổng chạy cho cả hai môi trường.
3. Dữ liệu mặc định chạy trong cụm; ngoại lệ PostgreSQL trên máy phát triển của người dẫn dắt được quy định ở mục 13:
   - PostgreSQL bằng CloudNativePG. Mỗi service có một database và một role riêng làm chủ database đó.
   - Kafka bằng Strimzi, một node KRaft.
   - Object storage là SeaweedFS chạy bằng StatefulSet.
   - Ở cụm local có thêm hộp thư giả lập.
4. Manifest đóng gói bằng Kustomize: `base` cho từng phần, overlay `local` chạy thật, overlay `staging` là khung được kiểm tĩnh. Production để việc triển khai production.
5. Manifest của bên thứ ba (Gateway API, Traefik, CloudNativePG, Strimzi) được tham chiếu bằng URL ghim theo tag phát hành, không chép vào repo.
6. Migration chạy trong initContainer của từng service bằng `prisma migrate deploy`. Prisma giữ khoá trên database nên nhiều bản chạy cùng lúc vẫn an toàn.
7. Topic Kafka do service tạo lúc khởi động như trong Compose; không khai topic bằng tài nguyên của Strimzi.
8. Redis và bộ quan sát chưa lên cụm, vì chưa service nào dùng Redis và yêu cầu quan sát còn ở mốc M8.
9. Namespace tách theo vai trò:
   - `netverse`: ứng dụng, Gateway và route;
   - `netverse-data`: dữ liệu;
   - `netverse-system`: Traefik;
   - `cnpg-system`, `strimzi`: operator.

   Namespace ứng dụng chặn mọi lưu lượng vào, trừ từ cổng và từ chính nó.

10. Manifest phải qua hai bước kiểm tĩnh:
    - kubeconform với schema của mọi kind, không bỏ qua kind nào;
    - một bộ luật của repo về workload: image ghim, giới hạn bộ nhớ, chạy không root, probe, nhãn Pod Security, NetworkPolicy, không đặt giá trị Secret ở overlay staging.
11. Secret của cụm local mặc định dùng các giá trị mẫu chỉ dùng ở local như Compose. Credential truy cập PostgreSQL host theo mục 13 được cấu hình riêng ngoài repo, không lấy giá trị mẫu để thay thế. Ở staging và production, Secret do người vận hành tạo ngoài repo.
12. Phiên bản ghim:

| Thành phần     | Phiên bản             |
| -------------- | --------------------- |
| k3d            | 5.9.0                 |
| k3s            | v1.35.9+k3s1          |
| kubectl        | 1.35.10               |
| Gateway API    | v1.6.3, kênh Standard |
| Traefik        | v3.7.17               |
| CloudNativePG  | 1.30.1                |
| PostgreSQL     | 17.11                 |
| Strimzi        | 1.3.0                 |
| Kafka trên cụm | 4.2.1                 |
| SeaweedFS      | 4.53                  |
| kubeconform    | 0.8.0                 |

13. Trên máy phát triển của người dẫn dắt, dev, test và mọi worktree, kể cả ứng dụng chạy trong k3d, dùng PostgreSQL đã cài trên host tại cổng 5432:
    - Không khởi tạo PostgreSQL thứ hai bằng Docker, Compose hoặc CloudNativePG trên máy này. Không tự chuyển sang server khác khi thiếu kết nối hoặc credential; dừng và báo lỗi rõ ràng.
    - Compose vẫn khai báo PostgreSQL để giữ stack đầy đủ. Đường chạy dành cho máy này không khởi động service PostgreSQL; cả ứng dụng và migration phải trỏ về host, với probe và phụ thuộc phù hợp.
    - Địa chỉ `127.0.0.1:5432` dành cho tiến trình chạy trên host. Container và Pod phải dùng địa chỉ host truy cập được từ môi trường của chúng; không dùng loopback của container hoặc Pod làm địa chỉ PostgreSQL host.
    - Mỗi service tiếp tục sở hữu database riêng. Database test cô lập theo lượt chạy, có thông tin chủ sở hữu và vòng đời dùng chung giữa các worktree; không dùng database dev bền vững làm đích test.
    - Thu hồi database test sau lượt chạy thành công, thất bại hoặc bị huỷ; có cơ chế đối chiếu và thu hồi phần sót sau crash. Chỉ xoá database có bằng chứng thuộc lượt test đã kết thúc, không xoá theo tiền tố tên đơn thuần hoặc tác động database của lượt đang chạy.
    - Credential nằm ngoài repo và log. Không đổi xác thực sang `trust` để vượt lỗi kết nối.
    - CI tiếp tục dùng PostgreSQL riêng trong môi trường runner hoặc cụm CI. Ngoại lệ không đổi PostgreSQL của staging, production hay máy phát triển khác; bảng phiên bản ghim vẫn áp dụng cho PostgreSQL trong cụm.

## Hệ quả

- Dev muốn chạy cụm cần Docker, k3d và kubectl đúng bản. Cụm local cần khoảng 6 GB RAM cho Docker.
- Kafka trên cụm là 4.2 trong lúc Compose vẫn là 3.9. Kịch bản xuyên service chạy trên cả hai để bắt lệch.
- Ứng dụng web chạy image nginx có tiến trình chính là root, nên được miễn luật chạy không root và chạy ở mức Pod Security baseline.
- CI dựng cụm thật cho mọi thay đổi hạ tầng, nên thời gian chạy của các PR đó dài hơn.
- TLS thật, máy chủ staging và production chưa có trong quyết định này.

- Đường chạy dùng PostgreSQL host cần kiểm chứng kết nối từ container/Pod và tương thích với PostgreSQL 17 của CI. Quyết định bổ sung này chưa có nghĩa cấu hình và cơ chế quản lý database đã được triển khai.
