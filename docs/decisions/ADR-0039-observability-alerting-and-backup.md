# ADR-0039: Quan sát tự host, cảnh báo qua Telegram, email và issue, sao lưu production ra ngoài máy

- Trạng thái: accepted
- Ngày: chốt 2026-11-18, ghi 2026-12-06
- Xem thêm: [ADR-0035](./ADR-0035-kubernetes-platform.md), [ADR-0037](./ADR-0037-deploy-on-shared-host-with-k3d.md), [ADR-0038](./ADR-0038-secrets-from-github-environments.md)

## Bối cảnh

Dev đã có OpenTelemetry Collector, Prometheus, Loki và Grafana trong Compose, nhưng service chưa phát trace hay metric và chưa có cảnh báo. ADR-0035 mục 8 để bộ quan sát ngoài cụm vì REQ-025 còn ở M8. Staging và production chung một máy (ADR-0037), nên khi máy hay bộ quan sát chết thì cần một nơi ngoài máy báo động, và production cần bản sao lưu nằm ngoài máy.

## Các lựa chọn và hệ quả

- Grafana Cloud: không phải vận hành, nhưng gói miễn phí giới hạn lượng log và metric, dữ liệu vận hành rời khỏi hạ tầng của dự án. Loại.
- Tự host bộ quan sát trong cụm `netverse-ops`, thêm probe ngoài cụm và dead man's switch: tự chủ, không tốn phí; phải tự vận hành và chính bộ quan sát có thể chết, nên cần tín hiệu từ bên ngoài. Chọn.

## Quyết định

Ngày 2026-11-18, chủ dự án chốt:

1. Quan sát tự host, thêm probe ngoài cụm chạy bằng GitHub Actions và dead man's switch báo khi chính bộ quan sát ngừng (D3).
2. Cụm `netverse-ops` chạy Prometheus nhận remote write, Alertmanager, Loki, Tempo và Grafana đăng nhập bằng GitHub. Cụm staging và production chạy Grafana Alloy và kube-state-metrics, gửi về `netverse-ops`.
3. Phạm vi: metric, log, trace cho mọi service và hạ tầng gồm máy chủ, cụm, PostgreSQL, Kafka, object storage, cổng vào, sao lưu.
4. SLO production: 99,5% trong 30 ngày cho `/api/*`, p95 dưới 800 ms.
5. Kênh cảnh báo: Telegram, email, issue GitHub tự mở (D4). Mức cảnh báo:
   - critical: Telegram, email và issue;
   - warning: Telegram;
   - staging: chỉ Telegram, có tiền tố `[STG]`.
6. Staging không sao lưu. Production sao lưu PostgreSQL (WAL liên tục và base backup) và bucket object storage ra ngoài máy chủ.
7. Đích sao lưu ngoài máy chưa chốt (D5); chốt ở issue sao lưu thuộc REQ-051.
8. Diễn tập khôi phục hằng tháng chạy trong cụm `netverse-ops`, ghi số đo RPO và RTO; dữ liệu diễn tập không rời máy chủ.

## Hệ quả

- ADR-0035 mục 8 thay đổi: bộ quan sát lên cụm `netverse-ops`. Redis vẫn chưa lên cụm.
- Cụm `netverse-ops` chiếm thêm tài nguyên của máy dùng chung.
- Khi chưa chốt đích sao lưu, production chưa đủ điều kiện mở cho người ngoài nhóm.
