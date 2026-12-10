# Sổ quyết định

Trang này được sinh từ các tệp ADR trong `docs/decisions`.

| Mã | Quyết định | Trạng thái |
| --- | --- | --- |
| [ADR-0001](./ADR-0001-monorepo.md) | Dùng một monorepo cho toàn bộ dự án | Đã chốt |
| [ADR-0002](./ADR-0002-product-scope.md) | Tiệm net là sản phẩm chính, AI làm sau | Đã chốt |
| [ADR-0003](./ADR-0003-seven-services.md) | Dựng theo kiến trúc 7 service | Đã chốt |
| [ADR-0004](./ADR-0004-game-core-boundary.md) | Game core do mentor làm ở repo riêng, nhóm kế thừa sau | Đã thay thế |
| [ADR-0005](./ADR-0005-public-repository.md) | Repo công khai, giữ bản quyền, kiểm soát nguồn gốc mã | Đã chốt |
| [ADR-0006](./ADR-0006-docs-as-wiki.md) | Wiki nằm trong repo | Đã chốt |
| [ADR-0007](./ADR-0007-branching-and-release.md) | Hai môi trường, phát hành bằng tag qua nút Release | Đã chốt |
| [ADR-0008](./ADR-0008-media-replaces-asset.md) | Media service đảm nhận luôn phần Asset | Đã chốt |
| [ADR-0009](./ADR-0009-traceability-and-drift.md) | Truy vết yêu cầu và hỏi lại khi lệch | Đã chốt |
| [ADR-0010](./ADR-0010-one-way-virtual-currency.md) | Tiền ảo nạp một chiều, chủ tiệm nhận điểm doanh thu riêng | Đã chốt |
| [ADR-0011](./ADR-0011-station-screens.md) | Màn hình máy là lớp 2D, chia sẻ video khi khách đồng ý, màn hình chung đồng bộ bằng trạng thái | Đã chốt |
| [ADR-0012](./ADR-0012-games-for-rl-bots.md) | Game trên máy do nhóm làm, bot học tăng cường chơi cùng người | Đã chốt |
| [ADR-0013](./ADR-0013-vertical-slice-roadmap.md) | Lộ trình theo lát cắt chạy được, room server giả trong lúc chờ core | Đã chốt |
| [ADR-0014](./ADR-0014-saigon-cyber-and-own-characters.md) | Bối cảnh Sài Gòn cyber, nhân vật và bot do nhóm tự thiết kế | Đã chốt |
| [ADR-0015](./ADR-0015-blender-sources-as-master.md) | Tệp Blender là bản gốc của tài sản 3D | Đã chốt |
| [ADR-0016](./ADR-0016-shop-identity-as-data.md) | Bản sắc tiệm là dữ liệu, mô hình không mang màu cố định | Đã chốt |
| [ADR-0017](./ADR-0017-web-client-layers.md) | Client game chia lớp, cảnh 3D và giao diện chỉ gặp nhau ở kho trạng thái | Đã chốt |
| [ADR-0018](./ADR-0018-script-generated-asset-sources.md) | Mô hình bàn máy và phòng có bản gốc là script trong repo | Đã chốt |
| [ADR-0019](./ADR-0019-registered-parts-and-one-render-standard.md) | Thế giới chỉ lắp từ thành phần đã đăng ký và dùng chung một chuẩn dựng hình | Đã chốt |
| [ADR-0020](./ADR-0020-monorepo-layout-and-index.md) | Bố cục monorepo, chỉ mục toàn repo và cách giữ chuẩn chung giữa các service | Đã chốt |
| [ADR-0021](./ADR-0021-two-real-money-flows.md) | Hai dòng tiền thật: người chơi nạp Xèng, chủ tiệm mua license máy | Đã chốt |
| [ADR-0022](./ADR-0022-per-component-release-tags.md) | Phát hành theo từng thành phần, mỗi thành phần một dòng tag | Đã chốt |
| [ADR-0023](./ADR-0023-media-service-origin-and-object-storage.md) | Nguồn gốc mã của media service và object storage ở môi trường dev | Đã chốt |
| [ADR-0024](./ADR-0024-identity-origin-and-shop-tenants.md) | Nguồn gốc mã của identity service và mỗi tiệm là một tenant | Đã chốt |
| [ADR-0025](./ADR-0025-media-access-by-tenant-model.md) | Quyền trên media theo mô hình tenant, duyệt nội dung là quyền nền tảng | Đã chốt |
| [ADR-0026](./ADR-0026-public-shop-media-and-tenant-creation.md) | Tệp công khai của tiệm mở cho mọi tài khoản, và service shop tạo tenant lúc mở tiệm | Đã chốt |
| [ADR-0027](./ADR-0027-notification-service-origin-and-channels.md) | Nguồn gốc mã của notification service và ba kênh thông báo | Đã chốt |
| [ADR-0028](./ADR-0028-service-to-service-communication.md) | Giao tiếp giữa các service: định danh service, Kafka cho sự việc, gRPC cho mệnh lệnh | Đã chốt |
| [ADR-0029](./ADR-0029-contract-checks-ensure-consistency.md) | Bước kiểm hợp đồng bảo đảm nhất quán, không chặn thay đổi | Đã chốt |
| [ADR-0030](./ADR-0030-notification-sending-rules.md) | Luật gửi của notification: loại template, hạn mức của tiệm, hạn của thông báo | Đã chốt |
| [ADR-0031](./ADR-0031-payment-service-code-provenance.md) | Nguồn gốc mã payment gateway | Đã chốt |
| [ADR-0032](./ADR-0032-no-dependabot.md) | Không dùng Dependabot, nâng thư viện có chủ đích | Đã chốt |
| [ADR-0033](./ADR-0033-credit-rate-play-block-and-starter-points.md) | Tỷ giá Xèng, block giờ máy 30 phút và điểm khởi đầu cho chủ tiệm mới | Đã chốt |
| [ADR-0034](./ADR-0034-api-gateway.md) | Cổng vào duy nhất bằng Traefik, định tuyến theo tên service | Đã chốt |
| [ADR-0035](./ADR-0035-kubernetes-platform.md) | Chạy hệ thống trên Kubernetes local bằng k3d, Kustomize và operator dữ liệu | Đã chốt |
| [ADR-0036](./ADR-0036-pr-merge-policy.md) | Gộp PR theo tiêu chí issue và pipeline, không bắt approval | Đã chốt |
| [ADR-0037](./ADR-0037-deploy-on-shared-host-with-k3d.md) | Staging và production chạy trên một máy chủ dùng chung, mỗi môi trường một cụm k3d, deploy từ GitHub Actions qua OIDC | Đã chốt |
| [ADR-0038](./ADR-0038-secrets-from-github-environments.md) | Secret bên ngoài lấy từ GitHub Environments, secret nội bộ sinh trong cụm | Đã chốt |
| [ADR-0039](./ADR-0039-observability-alerting-and-backup.md) | Quan sát tự host, cảnh báo qua Telegram, email và issue, sao lưu production ra ngoài máy | Đã chốt |
| [ADR-0040](./ADR-0040-saigon-soft-future-ui.md) | Saigon Soft-Future là ngôn ngữ của giao diện 2D | Đã chốt |
| [ADR-0041](./ADR-0041-registered-interface-components.md) | Giao diện chỉ ghép từ component đã đăng ký | Đã chốt |
| [ADR-0042](./ADR-0042-radix-headless-behaviour.md) | Hành vi component giao diện dùng Radix headless | Đã chốt |
| [ADR-0043](./ADR-0043-phosphor-icons.md) | Icon giao diện lấy từ bộ Phosphor | Đã chốt |
| [ADR-0044](./ADR-0044-recognizable-landmarks-and-city-art-review.md) | Công trình nổi tiếng nhìn là nhận ra, mô hình thành phố chờ duyệt bằng mắt | Đã chốt |
| [ADR-0045](./ADR-0045-browser-session-cookie.md) | Phiên trình duyệt dùng cookie do Identity quản lý | Đã chốt |
| [ADR-0046](./ADR-0046-issue-execution-contract.md) | Issue là hợp đồng thi hành | Đã chốt |
| [ADR-0047](./ADR-0047-native-issue-metadata.md) | Metadata quản trị của issue chỉ ở thanh bên GitHub | Đã chốt |
| [ADR-0048](./ADR-0048-avatar-recipe-identity.md) | Identity sở hữu công thức nhân vật và hợp đồng hồ sơ M1 | Đã chốt |
| [ADR-0049](./ADR-0049-real-time-rental-and-shop-balances.md) | Thuê máy theo thời gian thực và số dư riêng tại tiệm | Đã chốt |
| [ADR-0050](./ADR-0050-single-account-session-game-control.md) | Một phiên tài khoản và một tab điều khiển game | Đã chốt |
| [ADR-0051](./ADR-0051-auth-verification-outage-recovery.md) | Phục hồi máy sau sự cố xác minh quyền | Đã chốt |
| [ADR-0052](./ADR-0052-license-entitlements-expiry-and-recovery.md) | Thời hạn, bảo toàn phiên và bù quyền license máy | Đã chốt |
| [ADR-0053](./ADR-0053-license-compensation-audit.md) | Đối soát, điều chỉnh và audit quyền bù license | Đã chốt |
| [ADR-0054](./ADR-0054-game-rules-in-typescript.md) | Luật game trên máy viết bằng TypeScript, huấn luyện gọi qua tiến trình Node | Đã thay thế |
| [ADR-0055](./ADR-0055-admin-on-web-origin.md) | Trang quản trị chạy cùng origin với web, dưới đường /admin | Đã chốt |
| [ADR-0056](./ADR-0056-land-lease-and-shop-building.md) | Thuê đất theo kỳ trên lô cố định, xây tiệm tốn điểm theo món | Đã chốt |
| [ADR-0057](./ADR-0057-training-toolkit.md) | Huấn luyện bot bằng PettingZoo và PPO của Stable-Baselines3 | Đã chốt |
| [ADR-0058](./ADR-0058-social-service-and-livekit.md) | Service social cho giao lưu, voice qua LiveKit tự host | Đã chốt |
| [ADR-0059](./ADR-0059-economy-numbers-v0.md) | Bảng số kinh tế v0 cho thuê đất, điểm doanh thu và bài trí | Đã chốt |
| [ADR-0060](./ADR-0060-rl-bots-before-chatbot.md) | Bot học tăng cường làm trước chatbot, bot được đấu với người | Đã chốt |
| [ADR-0061](./ADR-0061-machine-tiers.md) | Hai hạng máy, giá giờ do chủ tiệm chọn trong khung của hạng | Đã chốt |
| [ADR-0062](./ADR-0062-helm-through-kustomize.md) | Dùng chart Helm chỉ qua Kustomize, chart ghim phiên bản | Đã chốt |
| [ADR-0063](./ADR-0063-reminder-worker.md) | Khung nhắc hạn có cấu hình ở workers/jobs, viết bằng NestJS và pg-boss | Đã chốt |
| [ADR-0064](./ADR-0064-team-built-game-core.md) | Nhóm tự viết core realtime bằng TypeScript trên Node, dùng chung mô phỏng với client | Đã thay thế |
| [ADR-0065](./ADR-0065-rental-hold-evidence-and-warnings.md) | Thời gian giữ máy, giữ khi sự cố, nhịp bằng chứng và cảnh báo số dư của phiên thuê | Đã chốt |
| [ADR-0066](./ADR-0066-rental-session-contract.md) | Hợp đồng phiên thuê máy: shop quyết định, game báo bằng chứng qua gRPC, lease 30 giây | Đã chốt |
| [ADR-0067](./ADR-0067-go-game-core-and-wasm.md) | Core realtime, mô phỏng và luật game viết một lần bằng Go, trình duyệt chạy bản WASM | Đã chốt |
| [ADR-0068](./ADR-0068-go-service-kit.md) | Bộ khung go-kit cho service Go giữ cùng hành vi trên dây với nest-kit | Đã chốt |
| [ADR-0069](./ADR-0069-username-as-player-id.md) | Username duy nhất là ID người chơi, room dùng id tài khoản | Đã chốt |
| [ADR-0070](./ADR-0070-player-hud-zones.md) | HUD người chơi dựng trên khung vùng của packages/ui | Đã chốt |
| [ADR-0071](./ADR-0071-player-settings-catalog.md) | Cài đặt người chơi khai một lần trong sổ, bảng Cài đặt sinh từ sổ | Đã chốt |
| [ADR-0072](./ADR-0072-web-game-localization.md) | Nạp gói ngôn ngữ và thoại NPC theo nhu cầu | Đã chốt |
| [ADR-0073](./ADR-0073-player-onboarding-names.md) | Màn nhập môn hỏi tên hiển thị và username trước khi vào game | Đã chốt |
| [ADR-0074](./ADR-0074-web-oauth-account-methods.md) | Google, GitHub và phương thức đăng nhập của tài khoản người chơi | Đã chốt |
| [ADR-0075](./ADR-0075-player-profile-layout.md) | Bố cục hồ sơ người chơi theo ý định và ánh sáng studio cho nhân vật | Đã chốt |
| [ADR-0076](./ADR-0076-player-interactions.md) | Thao tác với người chơi khác dùng chung một bộ hành động | Đã chốt |
| [ADR-0077](./ADR-0077-player-avatars.md) | Ảnh đại diện người chơi lưu trong kho Netverse | Đã chốt |
