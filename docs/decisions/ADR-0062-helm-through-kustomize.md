# ADR-0062: Dùng chart Helm chỉ qua Kustomize, chart ghim phiên bản

- Trạng thái: accepted
- Ngày: 2026-12-06
- Thay một phần: [ADR-0035](./ADR-0035-kubernetes-platform.md) mục 5
- Xem thêm: [ADR-0037](./ADR-0037-deploy-on-shared-host-with-k3d.md), [ADR-0039](./ADR-0039-observability-alerting-and-backup.md)

## Bối cảnh

ADR-0035 mục 5 tham chiếu manifest của bên thứ ba bằng URL ghim theo tag phát hành và không nói tới Helm. Workflow áp tầng nền lên cụm (#381) và bộ quan sát ở cụm `ops` (#385) lại render chart bằng `kustomize --enable-helm` với `helmCharts` ghim phiên bản. Prometheus, Alertmanager, Loki, Tempo, Grafana và Alloy chủ yếu phát hành dưới dạng chart Helm; tự render và giữ manifest của chúng bằng tay tốn công cập nhật. Đợt soát chồng lấn ngày 06/12 phát hiện chỗ lệch này.

## Các lựa chọn và hệ quả

- Cho Helm, chỉ qua Kustomize: dùng chart chính thức, một đường render duy nhất là `kubectl kustomize`; cần cài helm đúng bản ở máy dev và CI.
- Giữ ADR-0035, bỏ Helm: không thêm công cụ, nhưng phải tự render và cập nhật manifest của bộ quan sát.
- Chỉ cụm `ops` dùng Helm: phạm vi hẹp, nhưng có hai cách đóng gói song song và #381 phải tách bước áp tầng nền.

## Quyết định

Ngày 2026-12-06, chủ dự án chọn cho Helm, chỉ qua Kustomize:

1. Chart Helm chỉ được dùng qua mục `helmCharts` của Kustomize và render bằng `kubectl kustomize --enable-helm`. Không chạy `helm install` hay `helm upgrade`, không giữ release Helm trên cụm.
2. Mỗi chart ghim `version`. Phiên bản helm và từng chart ghi trong `infra/k8s/versions.json`.
3. CI cài helm đúng bản ghim kèm sha256, như kubectl và kubeconform.
4. Manifest render từ chart vẫn qua hai bước kiểm tĩnh của ADR-0035 mục 10.
5. Manifest bên thứ ba không có chart vẫn theo ADR-0035 mục 5: URL ghim theo tag phát hành, không chép vào repo.

## Phạm vi và điều còn mở

- Chọn chart cụ thể và giá trị cấu hình thuộc #381, #385.
