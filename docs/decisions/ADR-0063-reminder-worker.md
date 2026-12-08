# ADR-0063: Khung nhắc hạn có cấu hình ở workers/jobs, viết bằng NestJS và pg-boss

- Trạng thái: accepted
- Ngày: 2026-12-06
- Xem thêm: [ADR-0028](./ADR-0028-service-to-service-communication.md), [ADR-0035](./ADR-0035-kubernetes-platform.md), [ADR-0052](./ADR-0052-license-entitlements-expiry-and-recovery.md), [ADR-0055](./ADR-0055-admin-on-web-origin.md)

## Bối cảnh

ADR-0052 mục 6 để mốc cảnh báo license và quyền nhân viên cho quyết định riêng, nên #571 chưa làm được. Hệ thống còn những thứ khác có hạn, như thuê lô đất theo kỳ ([ADR-0056](./ADR-0056-land-lease-and-shop-building.md)). `workers/jobs` đang giữ chỗ cho việc định kỳ, stack chưa chốt.

Repo hiện có: mọi service viết bằng NestJS với `packages/nest-kit`, Prisma, mỗi service một database PostgreSQL 17, Node 22; sự kiện đi qua outbox lên Kafka (ADR-0028); payment dùng `@nestjs/schedule` kèm lease tự viết cho outbox. Redis chưa lên cụm (ADR-0035 mục 8).

## Các lựa chọn và hệ quả

- NestJS và pg-boss trên PostgreSQL riêng của worker: dùng lại chuẩn của service; pg-boss (MIT, cần Node 22.12 và PostgreSQL 13 trở lên) có hẹn giờ theo từng việc, khoá chống trùng, thử lại có giãn cách, nhiều bản chạy cùng lúc an toàn. Thêm một thư viện phải khai giấy phép.
- NestJS và bảng lịch tự viết: không thêm thư viện, nhưng phải tự viết khoá, hẹn giờ, thử lại và chống trùng.
- NestJS và BullMQ: phổ biến, nhưng cần Redis, phải đổi ADR-0035 mục 8 và vận hành thêm Redis.
- Temporal: mạnh cho quy trình dài, nhưng thêm hạ tầng nặng.
- CronJob của Kubernetes: đơn giản, nhưng Compose dev không có và không hẹn giờ theo từng đối tượng được.

## Quyết định

Ngày 2026-12-06, chủ dự án chốt các ý về nhắc hạn và giao phân tích stack; lựa chọn NestJS và pg-boss được nhận.

1. `workers/jobs` viết bằng NestJS với `packages/nest-kit` và Prisma, có database PostgreSQL riêng. Lịch hẹn giờ dùng pg-boss trên database này; không dùng Redis.
2. Khung nhắc hạn dùng chung cho mọi loại hạn. License máy là loại đầu tiên; loại khác thêm sau bằng cách khai loại hạn và nguồn sự kiện.
3. Worker nghe sự kiện thay đổi hạn qua Kafka, đặt lịch nhắc theo mốc cấu hình, mỗi lịch có khoá theo loại hạn, đối tượng và mốc để không nhắc trùng. Hạn đổi thì lịch cũ bị huỷ và đặt lại.
4. Tới mốc, worker phát sự kiện nhắc hạn qua outbox theo ADR-0028. Notification nhận sự kiện, gửi vào hộp thư trong game và email. Sự kiện không mang bí mật.
5. platform_admin đặt bộ mốc mặc định và phạm vi được chọn trên trang quản trị (ADR-0055). Chủ tiệm bật, tắt và chọn mốc cho tiệm mình trong phạm vi đó. Chưa có giá trị nào được đặt thì không gửi nhắc tự động.
6. platform_admin gửi nhắc tay tới chủ tiệm của một hoặc nhiều tiệm; nhắc tay đi cùng đường sự kiện nhắc hạn và ghi lại ai gửi, lúc nào.
7. Khi chủ tiệm hoặc nhân viên có quyền đăng nhập mà một hạn đã vào khoảng nhắc, web hiện nhắc từ trạng thái hạn hiện hành; việc này không cần worker.
8. Với license máy: nhân viên được chủ tiệm cấp quyền quản lý license thì xem hạn, số quyền và nhận nhắc; chỉ chủ tiệm mua và gia hạn. Khách đang ngồi chỉ được báo khi phiên của họ bị ảnh hưởng, tức khi chuyển sang bảo toàn theo ADR-0052 mục 3.

## Phạm vi và điều còn mở

- Giá trị khởi tạo của bộ mốc mặc định do platform_admin đặt khi vận hành; ADR này không đặt số.
- Template nội dung nhắc seed cùng đợt template chung của notification, không thêm lẻ.
- Nhắc hạn thuê lô đất làm khi có issue riêng.
