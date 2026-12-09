# Sổ yêu cầu

Trang này được sinh từ `docs/requirements/registry.yaml`. Sửa trong tệp đó rồi chạy `pnpm docs:generate`.

## M0 · Nền móng

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-027 | Tách staging và production, phát hành theo tag | Đã chốt | Bắt buộc | `infra` |
| REQ-044 | Bố cục monorepo thống nhất và chỉ mục toàn repo | Đã chốt | Nên có | `infra` |
| REQ-049 | Gộp PR theo tiêu chí issue và pipeline, không bắt approval | Đã chốt | Bắt buộc | `infra` |

## M1 · Giao diện và Identity

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-001 | Đăng ký và đăng nhập bằng tài khoản | Đã làm | Bắt buộc | `identity` |
| REQ-002 | Phân quyền theo vai trò người chơi, chủ tiệm, quản trị | Đã làm | Bắt buộc | `identity` |
| REQ-003 | Tạo và chỉnh nhân vật | Đã chốt | Bắt buộc | `web-3d` |
| REQ-004 | Web 3D chạy trên máy tính và điện thoại | Đã chốt | Bắt buộc | `web-3d` |
| REQ-005 | Trang quản trị hệ thống | Đã chốt | Bắt buộc | `admin` |
| REQ-047 | Client chỉ gọi hệ thống qua một cổng vào | Đã chốt | Bắt buộc | `infra` |
| REQ-048 | Chạy toàn hệ thống trên Kubernetes local và trong CI | Đã chốt | Bắt buộc | `infra` |
| REQ-052 | Giao diện thống nhất theo hệ thiết kế | Đã chốt | Bắt buộc | `ui` |
| REQ-061 | Một phiên tài khoản và một tab điều khiển game | Đã chốt | Bắt buộc | `identity` |
| REQ-070 | Username duy nhất làm ID người chơi | Đã làm | Bắt buộc | `identity` |
| REQ-071 | HUD người chơi theo vùng và theo trạng thái | Đã chốt | Bắt buộc | `ui` |
| REQ-072 | Bảng cài đặt người chơi theo nhóm | Đã chốt | Bắt buộc | `ui` |
| REQ-074 | Giao diện và thoại NPC đa ngôn ngữ trên Web 3D và PWA | Đã chốt | Nên có | `web-3d` |
| REQ-075 | Thao tác với người chơi khác trong tiệm | Đã chốt | Nên có | `web-3d` |
| REQ-076 | Ảnh đại diện người chơi | Đã chốt | Bắt buộc | `web-3d` |

## M2 · Lát cắt đầu

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-006 | Lưu trữ và phân phối asset 3D | Đã chốt | Bắt buộc | `media` |
| REQ-032 | Màn hình máy cá nhân | Đã chốt | Bắt buộc | `web-3d` |
| REQ-033 | Game đầu tiên trên máy | Đã chốt | Bắt buộc | `web-3d` |
| REQ-036 | Vào tiệm dựng sẵn và ngồi máy với room server giả | Đã chốt | Bắt buộc | `web-3d` |
| REQ-039 | Thế giới mang bối cảnh Sài Gòn cyber | Đã chốt | Nên có | `web-3d` |
| REQ-040 | Mỗi tiệm có bản sắc riêng | Đã chốt | Bắt buộc | `game-assets` |
| REQ-041 | Góc console trong tiệm | Đã bỏ | Nên có | `game-assets` |
| REQ-069 | Trang mở đầu và chuyển tiếp vào game | Đã chốt | Nên có | `web-3d` |

## M3 · Xèng và Payment

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-008 | Thông báo realtime, trong ứng dụng và email | Đã chốt | Bắt buộc | `notification` |
| REQ-010 | Thanh toán qua PayOS | Đã chốt | Bắt buộc | `payment` |
| REQ-011 | Thuê máy theo thời gian và gia hạn | Đã chốt | Bắt buộc | `shop` |
| REQ-012 | Hoá đơn và lịch sử giao dịch | Nháp | Nên có | `payment` |
| REQ-028 | Tiền ảo Xèng nạp một chiều | Đã chốt | Bắt buộc | `payment` |
| REQ-029 | Sổ cái số dư ghi kép | Đã chốt | Bắt buộc | `payment` |
| REQ-031 | Phút miễn phí hằng ngày do hệ thống cấp | Nháp | Có thì tốt | `payment` |
| REQ-045 | License máy cho chủ tiệm | Đã chốt | Bắt buộc | `payment` |
| REQ-046 | Service gọi service bằng định danh riêng | Đã làm | Bắt buộc | `identity` |
| REQ-055 | Thư giữa người chơi | Đã bỏ | Có thì tốt | `notification` |
| REQ-057 | Món đồ nhân vật cần mở khoá | Nháp | Có thì tốt | `web-3d` |
| REQ-060 | Phục hồi và đối soát phiên thuê máy | Đã chốt | Bắt buộc | `shop` |
| REQ-062 | Khuyến mại nạp Xèng của tiệm | Nháp | Nên có | `shop` |
| REQ-068 | Nhắc hạn có cấu hình | Đã chốt | Nên có | `notification` |

## M4 · Chủ tiệm

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-007 | Người dùng tải lên ảnh và âm thanh có kiểm soát | Đã chốt | Nên có | `media` |
| REQ-009 | Chủ tiệm thuê đất để mở tiệm | Đã chốt | Bắt buộc | `shop` |
| REQ-013 | Chủ tiệm xây dựng và bài trí tiệm | Đã chốt | Bắt buộc | `world` |
| REQ-014 | Người chơi khám phá và chọn tiệm bất kỳ | Đã chốt | Bắt buộc | `world` |
| REQ-015 | Duyệt tiệm và nội dung | Đã chốt | Nên có | `admin` |
| REQ-016 | Nâng cấp tiệm và danh tiếng | Nháp | Nên có | `shop` |
| REQ-030 | Điểm doanh thu của chủ tiệm | Đã chốt | Bắt buộc | `shop` |
| REQ-042 | Thành phố mở nhiều khu | Đã chốt | Nên có | `web-3d` |
| REQ-043 | Thời tiết ngẫu nhiên trong thành phố | Đã chốt | Nên có | `web-3d` |
| REQ-054 | Bản đồ nhỏ và định vị trong thành phố | Nháp | Có thì tốt | `web-3d` |
| REQ-059 | Sự kiện cộng đồng | Nháp | Có thì tốt | `shop` |
| REQ-067 | Hạng máy và giá giờ theo hạng | Đã chốt | Nên có | `shop` |

## M5 · Tích hợp game core

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-017 | Vào tiệm và di chuyển đa người realtime | Đã chốt | Bắt buộc | `game` |
| REQ-018 | Ngồi vào máy và giữ chỗ không trùng | Đã chốt | Bắt buộc | `game` |
| REQ-019 | Từ 100 người trở lên trong một phòng | Đã chốt | Nên có | `game` |
| REQ-020 | Giao lưu giữa người chơi | Đã chốt | Nên có | `game` |
| REQ-021 | Máy bán nước và đồ ăn trong tiệm | Nháp | Có thì tốt | `game` |
| REQ-034 | Màn hình chung của tiệm | Đã chốt | Nên có | `game` |
| REQ-037 | Biểu cảm nhân vật khi chơi | Đã chốt | Nên có | `web-3d` |
| REQ-038 | Bot khách cho tiệm vắng | Đã chốt | Nên có | `game` |
| REQ-053 | Nhiệm vụ hằng ngày | Nháp | Có thì tốt | `game` |
| REQ-056 | Túi đồ của người chơi | Nháp | Có thì tốt | `game` |
| REQ-058 | Cấp độ người chơi | Nháp | Có thì tốt | `game` |
| REQ-063 | Voice và stream màn hình | Đã chốt | Nên có | `game` |
| REQ-064 | Nhạc chung và tranh trong tiệm | Đã chốt | Nên có | `game` |
| REQ-065 | Trang cài đặt quyền và thiết bị của người chơi | Đã chốt | Nên có | `web-3d` |
| REQ-066 | Tương tác với đồ vật trong tiệm | Đã chốt | Có thì tốt | `game` |
| REQ-073 | Thư viện hành động nhân vật và cảnh duyệt | Đã chốt | Nên có | `game-assets` |

## M6 · Bot học tăng cường

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-035 | Bot học tăng cường chơi game trên máy | Đã chốt | Nên có | `worker-ai` |

## M7 · Chatbot, TTS và NPC

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-022 | Chatbot AI trên máy tính trong game | Nháp | Nên có | `ai-chat` |
| REQ-023 | Đọc hội thoại bằng TTS tiếng Việt | Nháp | Nên có | `ai-chat` |
| REQ-024 | NPC phục vụ quán net huấn luyện bằng Reinforcement Learning | Nháp | Có thì tốt | `worker-ai` |

## M8 · Production

| Mã | Yêu cầu | Trạng thái | Ưu tiên | Thành phần |
| --- | --- | --- | --- | --- |
| REQ-025 | Quan sát hệ thống bằng metric, log và trace | Đã chốt | Nên có | `infra` |
| REQ-026 | Triển khai production trên Kubernetes | Đã chốt | Bắt buộc | `infra` |
| REQ-050 | Secret và cấu hình môi trường quản lý trên GitHub | Đã chốt | Bắt buộc | `infra` |
| REQ-051 | Sao lưu ngoài máy chủ và diễn tập khôi phục | Đã chốt | Bắt buộc | `infra` |

## Chi tiết

### REQ-001: Đăng ký và đăng nhập bằng tài khoản

Người dùng tạo tài khoản, đăng nhập và duy trì phiên làm việc an toàn.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`, `mentor-demo`

### REQ-002: Phân quyền theo vai trò người chơi, chủ tiệm, quản trị

Một người dùng có thể vừa là người chơi vừa là chủ tiệm; quản trị là vai trò riêng. Mỗi tiệm là một tenant. Người chơi là mọi tài khoản đã đăng nhập, chủ tiệm là thành viên tenant của tiệm mình, quản trị là quyền nền tảng trên tài khoản. Vai trò nằm trong token do identity cấp, theo ADR-0024.

Nguồn: `mentor-brief`, `mentor-architecture-full`

### REQ-003: Tạo và chỉnh nhân vật

Người chơi có thể tạo và chỉnh nhân vật trên bộ xương chung, chọn tóc, áo, quần, giày và tối đa một phụ kiện. M1 có năm mẫu cho mỗi nhóm cùng lựa chọn không dùng; khi không dùng áo, quần hoặc giày tùy chỉnh, nhân vật vẫn có lớp trang phục cơ bản kín đáo. Màu chọn từ bảng cố định. Tài khoản đổi nhân vật tự do và lưu công thức server-side trong module hồ sơ nhân vật của Identity. Khách dùng nhân vật mặc định; tài khoản có thể bỏ qua tạo nhân vật để dùng mặc định và mở lại màn tạo hoặc chỉnh sửa từ bảng tài khoản. Người đã đăng nhập xem được hồ sơ công khai của người chơi khác, gồm tên hiển thị, username theo REQ-070, nhân vật và ngày tham gia (chỉ tới ngày), từ nhân vật hoặc danh sách trong tiệm; hồ sơ chia mục theo ý định của người xem theo ADR-0075. Mọi chỗ cần nhìn rõ nhân vật (hồ sơ, màn tạo và chỉnh nhân vật) dùng chung bộ đèn studio nhân vật, máy quay ngang tầm mắt người xem. M1 cho phép dùng room giả để nghiệm thu luồng. Mở khóa món theo REQ-057, tìm người theo ID và kết bạn không thuộc đợt đầu.

Nguồn: `mentor-architecture-lite`, `mentor-demo`, `team-decision`

### REQ-004: Web 3D chạy trên máy tính và điện thoại

Giao diện 3D dùng được trên trình duyệt máy tính và trên điện thoại dạng PWA, có điều khiển phím và cần ảo.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`, `mentor-demo`

### REQ-005: Trang quản trị hệ thống

Quản trị viên quản lý người dùng, xem thống kê và cấu hình hệ thống. Ở M1, quản lý người dùng gồm danh sách có phân trang, tìm theo email, xem chi tiết, tạm khoá và mở khoá tài khoản; chưa có xoá tài khoản hay cấp vai trò. Quản trị viên thấy email đầy đủ; thao tác khoá và mở khoá ghi nhật ký kiểm toán. Trang quản trị chạy dưới `/admin` cùng origin với web, theo ADR-0055.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`, `mentor-demo`, `team-decision`

### REQ-006: Lưu trữ và phân phối asset 3D

Quản lý GLB, glTF, ảnh, âm thanh, video và metadata của hệ thống trên object storage chuẩn S3. Tệp được tải lên và tải về bằng URL ký sẵn có thời hạn, service không chuyển tiếp nội dung tệp. Tệp của một tiệm thuộc tenant của tiệm, và tiệm này không đọc được tệp không công khai của tiệm khác. Tệp ở mức công khai thì mọi tài khoản đã đăng nhập đọc được, theo ADR-0026. Trạng thái tệp đổi thì phát sự kiện. Phân phối qua CDN làm sau. Object storage ở dev là SeaweedFS, theo ADR-0023.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`

### REQ-007: Người dùng tải lên ảnh và âm thanh có kiểm soát

Nội dung người dùng tải lên là một lớp riêng với asset của hệ thống, có danh sách định dạng và giới hạn dung lượng riêng. Tệp chỉ được dùng sau lúc tải lên hoàn tất và khớp kích thước, loại đã khai. Quản trị viên duyệt, từ chối hoặc gỡ được nội dung; có thể bật chế độ phải duyệt trước lúc hiển thị. Tệp tải dở quá hạn và tệp đã xoá được dọn tự động. Theo ADR-0023.

Nguồn: `mentor-demo`

### REQ-008: Thông báo realtime, trong ứng dụng và email

Người dùng nhận được thông báo về tài khoản, thanh toán, gia hạn và sự kiện của tiệm qua ba kênh là email, hộp thư trong ứng dụng và push. Mỗi tiệm tự đặt template, thương hiệu và danh sách chặn; người nhận tự tắt được từng loại thông báo. Theo ADR-0027.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`

### REQ-009: Chủ tiệm thuê đất để mở tiệm

Muốn mở tiệm net, người dùng phải thuê một khu đất trong thế giới trước. Chủ tiệm mới thuê khu đất đầu tiên bằng điểm khởi đầu do hệ thống cấp một lần, theo ADR-0033. Lô đất vẽ sẵn trên bản đồ, có vài cỡ; thuê theo kỳ và gia hạn bằng điểm doanh thu. Hết kỳ không gia hạn thì tiệm đóng cửa, hết ân hạn thì thu đất và cất bố cục vào kho, theo ADR-0056. Cỡ lô, giá, kỳ thuê và ân hạn theo bảng v0 của ADR-0059.

Nguồn: `mentor-brief`, `mentor-architecture-full`, `team-decision`

### REQ-010: Thanh toán qua PayOS

PayOS dùng cho hai loại đơn theo ADR-0021, gồm người chơi nạp Xèng và chủ tiệm mua license máy. Webhook được xác thực và xử lý lặp an toàn. Chạy môi trường thử cho tới khi có quyết định khác.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`

### REQ-011: Thuê máy theo thời gian và gia hạn

Người chơi đã đăng nhập trả Xèng theo thời gian máy thực sự mở, với giá theo giờ đã xác nhận; thời gian máy khóa không tính phí. Chi phí chính xác được cộng qua các đoạn của cùng phiên, làm tròn một lần khi kết thúc hẳn tới 0,01 Xèng theo quy tắc gần nhất, đúng nửa lên; số thu không vượt số dư dành cho phiên. Giá thay đổi chỉ áp dụng sau khi người chơi xác nhận tại mốc tiếp theo. Room server dừng không làm mất hoặc trừ thêm tiền ngoài phần sử dụng hợp lệ. Quyền bật máy của chủ tiệm theo REQ-045.

Nguồn: `mentor-architecture-lite`, `mentor-demo`, `team-decision`

### REQ-012: Hoá đơn và lịch sử giao dịch

Người dùng và chủ tiệm xem được hoá đơn, lịch sử thanh toán của mình.

Nguồn: `mentor-architecture-lite`

### REQ-013: Chủ tiệm xây dựng và bài trí tiệm

Sau khi thuê đất, chủ tiệm vào chế độ xây dựng để đặt máy, bàn ghế, trang trí và chọn màu nhấn của tiệm. Chủ tiệm sửa bản nháp, khách thấy bản đã phát hành. Bàn ghế và trang trí tốn điểm doanh thu theo món; đặt máy không tốn điểm, bật máy theo license, theo ADR-0056. Giá món và hoàn điểm theo ADR-0059.

Nguồn: `mentor-brief`, `mentor-architecture-lite`, `team-decision`

### REQ-014: Người chơi khám phá và chọn tiệm bất kỳ

Người chơi xem danh sách tiệm, số máy còn trống, số người online và chọn tiệm để vào. Ở M4 chỉ có số máy trống; số người trong tiệm hiện từ M5 khi có room thật, theo ADR-0056.

Nguồn: `mentor-brief`, `mentor-architecture-lite`, `team-decision`

### REQ-015: Duyệt tiệm và nội dung

Quản trị viên hậu kiểm tiệm và xử lý nội dung vi phạm. Tiệm mở cửa ngay khi đủ điều kiện thuê đất và license, không chờ duyệt trước. Quản trị viên xem danh sách tiệm, ẩn hoặc khóa tiệm vi phạm kèm lý do, mọi thao tác có dấu vết. Khi tiệm bị khóa, tiệm không nhận khách mới; phiên thuê đang chạy bị khóa máy và chốt phần đã dùng theo ADR-0049, khách được báo; số dư Xèng của khách tại tiệm giữ nguyên và dùng lại được khi tiệm mở lại.

Nguồn: `mentor-architecture-lite`

### REQ-016: Nâng cấp tiệm và danh tiếng

Tiệm có danh tiếng; chủ tiệm dùng điểm doanh thu để mở rộng và bài trí tiệm theo REQ-030. Quyền bật số máy của tiệm được xác định bằng license theo REQ-045 và ADR-0021; điểm doanh thu không làm tăng quyền bật máy.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`

### REQ-017: Vào tiệm và di chuyển đa người realtime

Nhiều người chơi cùng ở trong một tiệm, thấy nhau di chuyển với độ trễ thấp, server có thẩm quyền.

Nguồn: `mentor-brief`, `mentor-architecture-full`, `mentor-demo`

### REQ-018: Ngồi vào máy và giữ chỗ không trùng

Một máy chỉ có một người dùng tại một thời điểm, kể cả khi nhiều người tranh cùng lúc.

Nguồn: `mentor-brief`, `mentor-architecture-full`, `mentor-demo`

### REQ-019: Từ 100 người trở lên trong một phòng

Một phòng giữ ổn định ít nhất 100 người chơi thật; tiệm đông hơn thì mở thêm bản sao song song của tiệm. Game server mở rộng được theo chiều ngang. Ngưỡng đạt đo trên pod giới hạn tài nguyên theo ADR-0067 mục 12.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`

### REQ-020: Giao lưu giữa người chơi

Người chơi chat văn bản trong kênh của tiệm, kênh chung toàn app, nhóm và nhắn riêng giữa bạn bè; lịch sử chat lưu 90 ngày, có lọc từ và báo cáo vi phạm. Người chơi tìm người theo tên hiển thị, kết bạn, chặn, lập nhóm và xem bạn đang ở tiệm nào. Phần này thuộc service social theo ADR-0058. Voice và stream màn hình theo REQ-063; nhạc chung và tranh trong tiệm theo REQ-064.

Nguồn: `mentor-architecture-lite`, `mentor-demo`, `team-decision`

### REQ-021: Máy bán nước và đồ ăn trong tiệm

Người chơi mua đồ ăn thức uống ảo từ máy bán hàng trong tiệm.

Nguồn: `mentor-architecture-lite`

### REQ-022: Chatbot AI trên máy tính trong game

Người chơi ngồi vào máy và trò chuyện với chatbot dùng LLM chạy local.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`

### REQ-023: Đọc hội thoại bằng TTS tiếng Việt

Hội thoại của chatbot và NPC được đọc bằng giọng tiếng Việt chạy local.

Nguồn: `mentor-architecture-full`, `mentor-architecture-lite`

### REQ-024: NPC phục vụ quán net huấn luyện bằng Reinforcement Learning

Bắt đầu từ một NPC giao đồ trong quán, huấn luyện trên mô phỏng headless, kiểm định độc lập rồi mới đưa vào tiệm. Làm ở M7, sau bot chơi game của REQ-035, theo ADR-0060.

Nguồn: `mentor-chat-npc`, `mentor-chat-arena`

### REQ-025: Quan sát hệ thống bằng metric, log và trace

Metric, log, trace cho mọi service và hạ tầng (máy chủ, cụm, Postgres, Kafka, object storage, cổng, sao lưu); cảnh báo qua Telegram, email và issue sự cố; probe ngoài cụm báo khi bộ quan sát ngừng, theo ADR-0039.

Nguồn: `mentor-architecture-full`, `team-decision`

### REQ-026: Triển khai production trên Kubernetes

Staging và production chạy trên một máy chủ dùng chung, mỗi môi trường một cụm k3d; deploy từ GitHub Actions qua OIDC, theo ADR-0037. Hệ thống có Kafka cho sự kiện; việc nền định kỳ chạy ở `workers/jobs` bằng pg-boss theo ADR-0063. Nền móng chạy local và CI ở REQ-048.

Nguồn: `mentor-architecture-full`, `team-decision`

### REQ-027: Tách staging và production, phát hành theo tag

Mọi thay đổi được test trên staging trước; tag kích hoạt phát hành, ai trong nhóm cũng phát hành được nếu đúng quy trình. Mỗi thành phần triển khai có dòng tag riêng, để sửa và đưa riêng thành phần đó lên mà không kéo theo thành phần khác, theo ADR-0022.

Nguồn: `team-decision`

### REQ-028: Tiền ảo Xèng nạp một chiều

Người dùng nạp tiền thật qua PayOS để nhận Xèng tại một tiệm; số dư chỉ dùng tại tiệm đó, không rút, không chuyển cho người khác hoặc giữa các tiệm, không đổi ngược ra tiền. Một Xèng bằng 1.000đ; tiền mỗi đơn nạp là bội số 1.000đ. Số dư ghi nhận đến 0,01 Xèng. Xèng đã nạp và Xèng khuyến mại được theo dõi riêng, cùng vòng đời tại tiệm; khi trả phí máy, trừ Xèng khuyến mại trước.

Nguồn: `team-decision`

### REQ-029: Sổ cái số dư ghi kép

Mọi thay đổi số dư Xèng và điểm doanh thu đi qua sổ cái ghi kép, không sửa số dư trực tiếp. Mỗi lần nạp gắn với mã đơn để webhook lặp lại không cộng hai lần.

Nguồn: `team-decision`

### REQ-030: Điểm doanh thu của chủ tiệm

Xèng người chơi trả cho giờ máy bị huỷ, hệ thống cấp điểm doanh thu cho chủ tiệm theo một tỷ lệ. Chủ tiệm mới được cấp điểm khởi đầu một lần, đủ thuê lô đất nhỏ nhất, theo ADR-0033. Điểm chỉ dùng để thuê đất, nâng cấp và bài trí tiệm, theo ADR-0021; không chuyển, không đổi ra Xèng. Chủ tiệm dùng máy tiệm mình không tạo điểm; bot khách tạo điểm có giới hạn theo REQ-038. Tỷ lệ cấp điểm, điểm khởi đầu và trần điểm từ bot theo ADR-0059.

Nguồn: `team-decision`, `mentor-architecture-lite`

### REQ-031: Phút miễn phí hằng ngày do hệ thống cấp

Thay cho tặng phút giữa người chơi trong bản demo, hệ thống cấp một lượng thời gian miễn phí mỗi ngày.

Nguồn: `mentor-demo`, `team-decision`

### REQ-032: Màn hình máy cá nhân

Ngồi vào máy thì mở lớp màn hình 2D gồm game của Netverse, trình duyệt nhúng theo danh sách cho phép và video nhúng. Người khác thấy ảnh xem trước trên màn hình 3D của máy đó; xem video màn hình chỉ khi khách chủ động chia sẻ, theo REQ-063 và ADR-0011.

Nguồn: `mentor-demo`, `mentor-followup`

### REQ-033: Game đầu tiên trên máy

Một game web do nhóm tự thiết kế, chơi được trên màn hình máy. Thể loại là đấu chiến thuật theo lượt, một đối một trên lưới nhỏ, luật do nhóm tự thiết kế. Luật game viết một lần dưới dạng bước tất định để dùng chung cho giao diện, huấn luyện và chấm điểm bot. Ở M2 người chơi đấu một mình với bot dùng luật đơn giản; hai người thật đấu nhau cần room server và để M5.

Nguồn: `mentor-followup`, `mentor-chat-arena`, `team-decision`

### REQ-034: Màn hình chung của tiệm

Mỗi tiệm có màn hình lớn, chủ tiệm chọn một trong ba loại nội dung là video xem chung, trận game trên máy đang diễn ra tại máy của tiệm, và bảng xếp hạng top 10 theo số trận thắng tại tiệm trong tuần (không tính trận với bot). Nội dung đồng bộ bằng trạng thái, mỗi máy tự hiển thị, theo ADR-0011.

Nguồn: `mentor-followup`, `mentor-demo`

### REQ-035: Bot học tăng cường chơi game trên máy

Bot huấn luyện bằng học tăng cường trên mô phỏng headless, kiểm định độc lập rồi mới được vào tiệm. Bot ngồi máy, chơi và đấu với người, luôn hiện rõ là bot. Chỉ bot khách tạo điểm doanh thu, theo REQ-038. Bot khách theo luật cố định thuộc REQ-038, NPC phục vụ thuộc REQ-024; thứ tự và phạm vi đấu với người theo ADR-0060.

Nguồn: `mentor-followup`, `mentor-chat-npc`, `mentor-chat-arena`

### REQ-036: Vào tiệm dựng sẵn và ngồi máy với room server giả

Trước khi có core realtime ở M5, người chơi vào một tiệm dựng sẵn bằng tài khoản khách, đi lại, thuê miễn phí và ngồi vào máy một mình trên room server giả theo giao thức nháp. Trừ Xèng được nối ở M3. Bản giả chỉ dùng để phát triển và test, không triển khai.

Nguồn: `team-decision`, `mentor-architecture-lite`

### REQ-037: Biểu cảm nhân vật khi chơi

Người chơi đổi được giữa mười hai biểu cảm khi đang chơi và người xung quanh nhìn thấy. Biểu cảm là trạng thái lúc chơi, không lưu trong công thức nhân vật.

Nguồn: `team-decision`

### REQ-038: Bot khách cho tiệm vắng

Tiệm vắng có bot khách đi lại, chọn máy và ngồi chơi như người, luôn hiện rõ là bot. Chỉ tiệm mới nhận điểm doanh thu từ bot khách, có trần theo ngày và thấp hơn nhiều so với khách thật.

Nguồn: `mentor-followup`, `team-decision`

### REQ-039: Thế giới mang bối cảnh Sài Gòn cyber

Một con hẻm và tiệm mẫu theo bối cảnh TP.HCM phiên bản cyber về đêm và chuẩn mỹ thuật ở ADR-0014, làm khuôn cho các khu sau này. Phố lắp từ module trên lưới ô đường 4 m, lô tiệm 8 × 8 m nhìn ra hẻm rộng 4 m. Có xe máy và ô tô đậu trước tiệm và chạy theo làn; người qua lại là bot robot trên vỉa hè. Đường chân trời gợi hình TP.HCM, không chép và không dùng tên công trình. Pháo hoa vào các dịp lễ Tết.

Nguồn: `team-decision`

### REQ-040: Mỗi tiệm có bản sắc riêng

Một con phố có nhiều tiệm và mỗi tiệm trông khác nhau. Hình dáng và màu của đồ đạc, gồm cả gradient nhiều màu như bàn phím, cùng bố cục, biển hiệu và kiểu đèn được lưu thành công thức của tiệm. Các tiệm dùng chung một bộ mô hình.

Nguồn: `team-decision`

### REQ-041: Góc console trong tiệm

Tiệm có thể có một góc giải trí riêng với sofa, bàn trà, máy console, tay cầm và TV lớn để người chơi ngồi chơi chung. Bỏ ngày 2026-12-06 vì sofa, bàn trà, console, tay cầm, TV là món chủ tiệm đặt trong chế độ xây dựng theo REQ-013 và ADR-0061.

Nguồn: `team-decision`

### REQ-042: Thành phố mở nhiều khu

Thế giới ngoài tiệm là một thành phố mở gồm nhiều khu nối nhau, người chơi đi bộ từ hẻm ra đường lớn. Đường có nhiều cấp, từ hẻm 4 m tới đại lộ nhiều làn, có ngã ba, ngã tư, vạch qua đường và đèn tín hiệu; xe chạy theo làn và theo đèn. Thành phố có lô đất, toà nhà phức hợp, công viên, sông và cầu. Công trình nổi tiếng chỉ gợi hình, mang tên riêng của Netverse, theo ADR-0014. Mọi thứ hiện trong thành phố là thành phần đã đăng ký trong thư viện 3D và dùng chung một chuẩn ánh sáng, đổ bóng, theo ADR-0019. Thành phố dựng theo từng đợt, đợt đầu là một khu mẫu có một trục đường lớn và một ngã tư có đèn.

Nguồn: `team-decision`

### REQ-043: Thời tiết ngẫu nhiên trong thành phố

Thành phố luôn là ban đêm theo ADR-0014, nhưng thời tiết đổi ngẫu nhiên theo thời gian giữa các trạng thái như tạnh, mưa nhẹ, mưa lớn và sương dày. Trạng thái chuyển dần, không đổi đột ngột. Người chơi ở cùng một khu thấy cùng một thời tiết. Mưa đi cùng mặt đường ướt và hạt mưa bắt sáng theo chuẩn dựng hình ở ADR-0019. Mức chất lượng thấp tắt được hiệu ứng mà không đổi trạng thái thời tiết.

Nguồn: `team-decision`

### REQ-044: Bố cục monorepo thống nhất và chỉ mục toàn repo

Mỗi thư mục cấp cao của repo có vai trò và quy tắc đặt tên được ghi rõ. Mọi thư mục cấp cao và mọi thành phần được khai ở một nơi, trang chỉ mục sinh từ đó và công cụ kiểm chặn khi lệch. Hợp đồng đặt phiên bản theo thư mục. Service giữ chuẩn chung qua hợp đồng và bộ kiểm chạy trên service thật, không phụ thuộc ngôn ngữ viết service, theo ADR-0020.

Nguồn: `team-decision`, `mentor-backend-sample`

### REQ-045: License máy cho chủ tiệm

Chủ tiệm trả tiền thật qua PayOS để có quyền bật máy tại một tiệm. Mỗi khoản mua có số quyền và thời hạn riêng; thời hạn bắt đầu khi thanh toán được xác minh và quyền được cấp thành công. Tiệm chỉ bật máy trong giới hạn quyền còn hiệu lực và không cấp phiên mới vượt giới hạn này; khi quyền hết hạn, phân bổ quyền còn lại và bảo toàn phiên hiện có theo ngoại lệ tại ADR-0052. Quyền chỉ được cấp sau webhook được xác thực và số tiền khớp đơn, xử lý an toàn với webhook lặp. Phần quyền không sử dụng được do lỗi hệ thống được đối soát và bù tương ứng sau khi xác minh. License không tạo ra Xèng hay điểm doanh thu, không chuyển cho tiệm khác và không hoàn lại. Giá 1.000đ một máy trong 30 ngày, là cấu hình. Theo ADR-0021 và ADR-0052.

Nguồn: `team-decision`, `mentor-backend-sample`, `mentor-architecture-full`

### REQ-046: Service gọi service bằng định danh riêng

Một service gọi service khác bằng token của chính nó do identity cấp, không dùng token của người dùng và không mượn quyền quản trị. Token của service ngắn hạn, mang quyền do nền tảng cấp, và chỉ dùng được ở những route khai quyền đó. Sự việc đi qua Kafka, mệnh lệnh đi qua gRPC, theo ADR-0028.

Nguồn: `team-decision`

### REQ-047: Client chỉ gọi hệ thống qua một cổng vào

Mọi yêu cầu HTTP và WebSocket từ client đi qua một cổng theo `/api/<service>/v1` và `/ws`; cổng không chứa nghiệp vụ, chặn đường nội bộ, giới hạn tần suất và cỡ yêu cầu; service tự xác thực. Môi trường phát triển có một giao diện `/docs` để chọn tài liệu API công khai của từng service và thử API qua cổng; staging và production không phục vụ giao diện hoặc đặc tả này, theo ADR-0034.

Nguồn: `mentor-architecture-full`, `team-decision`

### REQ-048: Chạy toàn hệ thống trên Kubernetes local và trong CI

Cụm k3d chạy cổng Traefik theo Gateway API, các service, Kafka bằng Strimzi và object storage; manifest đóng gói bằng Kustomize; CI dựng cụm và chạy bộ kiểm cổng cùng kịch bản xuyên service, với PostgreSQL riêng bằng CloudNativePG. Trên máy phát triển của người dẫn dắt, dev, test và k3d dùng chung PostgreSQL đã cài trên host tại cổng 5432; không dựng PostgreSQL khác bằng container và không tự chuyển sang server khác khi thiếu kết nối. Compose vẫn giữ PostgreSQL cho stack đầy đủ nhưng đường chạy trên máy này không khởi động nó. Database test phải có chủ sở hữu, được cô lập và thu hồi sau lượt chạy; phần sót sau crash phải có cơ chế thu hồi an toàn. Ngoại lệ này không đổi cấu hình PostgreSQL của CI, staging, production hoặc máy phát triển khác, theo ADR-0035.

Nguồn: `team-decision`

### REQ-049: Gộp PR theo tiêu chí issue và pipeline, không bắt approval

PR công việc vào staging phải đóng issue có REQ hoặc ADR và đáp ứng mục Xong khi nào của issue; người merge xác nhận chức năng đạt yêu cầu và mọi check bắt buộc xanh. PR promote staging lên main tuân theo điều kiện phát hành ở ADR-0007 và được miễn issue/REQ như quy định hiện có. Cả hai luồng PR đều không cần approval; review và bình luận là tùy chọn. Nếu review CHANGES_REQUESTED đang chặn theo quy tắc của GitHub, người merge được quyền dismiss sau khi kiểm tra tiêu chí issue hoặc điều kiện promote cùng trạng thái pipeline. Approval của lần phát hành production vẫn bắt buộc theo ADR-0007.

Nguồn: `team-decision`

### REQ-050: Secret và cấu hình môi trường quản lý trên GitHub

Nguồn duy nhất của secret bên ngoài là GitHub Environments; deploy thất bại khi thiếu khoá; có sổ kê secret và quy trình xoay; theo ADR-0038.

Nguồn: `team-decision`

### REQ-051: Sao lưu ngoài máy chủ và diễn tập khôi phục

Production sao lưu ra ngoài máy, diễn tập khôi phục hằng tháng có số đo RPO/RTO; theo ADR-0039.

Nguồn: `team-decision`

### REQ-052: Giao diện thống nhất theo hệ thiết kế

Mọi màn hình 2D của người chơi, chủ tiệm và quản trị dùng chung một bộ token và component trong packages/ui theo ngôn ngữ Saigon Soft-Future nền tối, và đạt các tiêu chí có mã ở trang tiêu chí giao diện. Màu riêng của tiệm chỉ đổi tầng accent, không làm mất tương phản hay ý nghĩa của màu trạng thái. Kính mờ luôn có bản nền đặc cho máy yếu, chuyển động có bản giảm. Token, component và trạng thái của chúng xem được ở Thư viện giao diện. Theo ADR-0040.

Nguồn: `team-decision`

### REQ-053: Nhiệm vụ hằng ngày

Người chơi có vài nhiệm vụ nhỏ mỗi ngày như đăng nhập, chơi một trận, ghé một chỗ trong thành phố, thấy tiến độ và nhận thưởng khi xong. Thưởng không được tạo Xèng ngoài luồng nạp. Cơ chế thưởng, người đặt nhiệm vụ và cách xác nhận sự kiện còn ở câu hỏi mở.

Nguồn: `team-decision`

### REQ-054: Bản đồ nhỏ và định vị trong thành phố

Người chơi thấy vị trí của mình, hướng bắc, tiệm và điểm đáng chú ý trên bản đồ nhỏ ở góc màn hình, phóng to thu nhỏ được, để đi tới tiệm cần tới mà không lạc. Nguồn dữ liệu bản đồ, những gì được hiện và ngân sách hiệu năng còn ở câu hỏi mở.

Nguồn: `team-decision`

### REQ-055: Thư giữa người chơi

Người chơi gửi và nhận thư với người chơi khác, đọc lại trong hộp thư. Hộp thư thông báo của hệ thống đã thuộc REQ-008. Ai được gửi cho ai, duyệt nội dung theo REQ-015, chặn và báo cáo, việc đính kèm còn ở câu hỏi mở; không được dùng thư để chuyển Xèng. Bỏ ngày 2026-12-06 vì nhắn riêng giữa bạn bè gộp vào REQ-020 theo ADR-0058.

Nguồn: `team-decision`

### REQ-056: Túi đồ của người chơi

Người chơi xem được những gì mình đang có và dùng lại chúng. Túi chứa gì, đồ thuộc tài khoản hay từng tiệm, có trao đổi hay tặng không còn ở câu hỏi mở; đồ không được trở thành kênh chuyển giá trị trái REQ-028.

Nguồn: `team-decision`

### REQ-057: Món đồ nhân vật cần mở khoá

Màn tạo nhân vật cho thấy món nào đã có, món nào chưa và cách để có. Quyền dùng món được kiểm phía server, client không tự mở khoá. Mở khoá bằng Xèng, bằng cách chơi hay bằng sự kiện còn ở câu hỏi mở.

Nguồn: `team-decision`

### REQ-058: Cấp độ người chơi

Người chơi có cấp độ và thanh tiến độ hiện cạnh ảnh đại diện. Điểm kinh nghiệm đến từ đâu, cấp độ mở ra gì, có liên quan danh tiếng tiệm ở REQ-016 hay không còn ở câu hỏi mở; cấp độ không được quy đổi ra Xèng.

Nguồn: `team-decision`

### REQ-059: Sự kiện cộng đồng

Người chơi xem và tham gia các sự kiện do hệ thống hoặc chủ tiệm tổ chức, như giải đấu nhỏ hay buổi gặp mặt trong tiệm. Ai được tạo sự kiện, sự kiện có thưởng gì, liên hệ với giao lưu ở REQ-020 còn ở câu hỏi mở.

Nguồn: `team-decision`

### REQ-060: Phục hồi và đối soát phiên thuê máy

Khi người chơi mất mạng, thời gian thuê tiếp tục tính khi máy còn mở, trừ khi room server gián đoạn hoặc sự kiện khác yêu cầu ngừng tính; không coi mất mạng là thu hồi quyền. Khi room server gián đoạn, ngừng tính phí từ thời điểm gián đoạn có bằng chứng; nếu không xác định chính xác, dùng mốc cuối đáng tin cậy và không thu khoảng không có bằng chứng. Không thu thêm hồi tố khi có bằng chứng đến sau. Khi kết nối hoạt động nhưng không xác minh được phiên đăng nhập, khóa máy và tạm dừng tính phí đến khi xác thực lại. Nếu quyền được xác minh lại, cùng phiên còn hợp lệ, đúng máy và đủ điều kiện chơi thì tự mở lại và thông báo; chỉ tính tiếp sau khi máy mở thành công. Sự cố hệ thống không xác minh được quyền áp dụng chính sách giữ riêng của nền tảng trong giới hạn tổng. Nếu một lượt giữ đã bắt đầu trước sự cố, giữ nguyên thời hạn đã thông báo; chính sách sự cố áp dụng khi bắt đầu lượt khóa mới. Ngoài lượt giữ áp dụng chính sách sự cố, máy khóa được giữ theo chính sách tiệm; thời gian máy khóa không tính phí; hết quyền giữ thì kết thúc và chốt phiên cũ. Khoản nạp xác minh thành công được cộng một lần vào ví tại tiệm; sau nạp chỉ tự mở lại máy đang giữ khi máy còn thuộc phiên đủ điều kiện và người chơi đã xác nhận trước. Số tiền nạp vẫn ở ví tiệm khi máy không còn đủ điều kiện. Đăng xuất chủ động tại máy cần xác nhận, sau đó chốt và rời máy; đăng xuất từ thiết bị khác hoặc tài khoản bị quản trị khóa phải khóa quyền ngay, dừng tính phí và xử lý phiên theo quy tắc đối soát tương ứng.

Nguồn: `team-decision`

### REQ-061: Một phiên tài khoản và một tab điều khiển game

Một tài khoản người dùng chỉ có một phiên đăng nhập hoạt động; khi đăng nhập thành công ở nơi khác, các phiên tài khoản cũ bị thu hồi và nơi cũ bị yêu cầu đăng nhập lại. Các tab trong cùng phiên browser tiếp tục chia sẻ đăng nhập nhưng chỉ một tab điều khiển game; tab khác chỉ được tiếp quản sau khi người chơi xác nhận. Ở phiên tài khoản cũ, hiển thị hộp thoại giải thích đã đăng nhập ở nơi khác và cho phép đăng nhập lại khi giao diện có thể nhận thông báo; server kiểm và từ chối quyền cũ theo contract, không phụ thuộc hộp thoại; khi không xác minh được quyền hiện hành thì áp dụng quy tắc khóa và đối soát. Khi tiếp quản tab, giữ nguyên phiên thuê và máy đang dùng, từ chối lệnh điều khiển của tab cũ sau khi chuyển quyền; tab cũ hiển thị thông báo quyền điều khiển đã chuyển mà không báo đã đăng xuất tài khoản. Nếu phiên tài khoản cũ đang thuê máy khi bị thay thế, khóa quyền, chốt phần sử dụng hợp lệ và nhả máy sau đối soát theo REQ-060. Nếu không xác minh được quyền phiên hiện hành, khóa máy và tạm dừng tính phí để đối soát theo REQ-060.

Nguồn: `team-decision`

### REQ-062: Khuyến mại nạp Xèng của tiệm

Chủ tiệm tạo chương trình khuyến mại nạp Xèng trong giới hạn nền tảng, dạng nạp một tặng một hoặc tặng theo phần trăm; Xèng tặng ghi riêng là Xèng khuyến mại theo REQ-028 và làm tròn tới 0,01 Xèng, gần nhất, đúng nửa lên. Chương trình chỉ giới hạn theo thời gian diễn ra, không có trần tổng lượt hay ngân sách; chủ tiệm có thể giới hạn số lần mỗi người nhận, trong cả chương trình hoặc theo ngày, tuần, tháng. Lịch và chu kỳ tính theo múi giờ của tiệm, tuần bắt đầu Thứ Hai; đổi múi giờ tiệm không làm đổi chương trình đang chạy. Chủ tiệm chọn đối tượng bằng nhóm có sẵn (tất cả khách, khách chưa từng chơi tại tiệm, khách đã từng chơi tại tiệm) và danh sách chọn tay; chương trình áp dụng cho người thuộc nhóm hoặc được chọn tay. Đã từng chơi nghĩa là đã kết thúc bình thường ít nhất một phiên có máy mở thành công tại tiệm đó. Khi vào tiệm, người chơi được thông báo mọi chương trình và xem trên bảng thông báo của tiệm. Luồng nạp theo bước nhập số tiền, chọn ưu đãi, xác nhận; ưu đãi được tính lại theo số tiền, xếp từ có lợi nhất, tự chọn ưu đãi có lợi nhất và cho người chơi đổi; mỗi đơn một ưu đãi, không cộng chồng; màn xác nhận hiện số nạp, số tặng và tổng nhận. Ưu đãi, điều kiện và chu kỳ được chốt lúc tạo đơn và giữ trong thời hạn đơn; đơn chưa thanh toán giữ tạm suất của người đó; khi suất đang được giữ, người chơi tiếp tục hoặc hủy đơn cũ trước khi tạo đơn mới. Mỗi thanh toán hợp lệ chỉ cộng Xèng và ưu đãi một lần, kể cả khi yêu cầu đồng thời hoặc webhook lặp. Còn mở - giới hạn nền tảng, cách hiện chương trình người chơi không đủ điều kiện và xử lý thanh toán thành công sau khi đơn hết hạn hoặc bị hủy, chờ kết quả nghiên cứu PayOS sandbox.

Nguồn: `team-decision`

### REQ-063: Voice và stream màn hình

Người chơi nói chuyện bằng giọng trong nhóm ở bất cứ đâu trong thành phố và trong kênh chung của tiệm, và phát màn hình máy mình đang chơi cho người khác xem. Mặc định bấm để nói, tự tắt tiếng từng người, chủ tiệm khoá micro trong kênh tiệm, có báo cáo, không ghi âm. Hạ tầng theo ADR-0058. Chia sẻ màn hình chỉ khi khách đồng ý từng phiên và chỉ phát nội dung do Netverse vẽ; chủ tiệm có bảng quản lý máy, nhân viên cần quyền xem riêng; ghi hình chỉ khi có sự cố, lưu 7 ngày; tất cả theo ADR-0011.

Nguồn: `team-decision`

### REQ-064: Nhạc chung và tranh trong tiệm

Chủ tiệm phát nhạc chung cho cả tiệm và treo tranh trong tiệm; người trong tiệm nghe và thấy giống nhau. Nhạc lấy từ thư viện nhạc có giấy phép tự do do nhóm chọn; người chơi bấm bật nhạc tiệm một lần, lệch giữa hai người nghe tối đa 1 giây. Khung tranh là món bài trí tốn điểm, tối đa 10 tranh mỗi tiệm; ảnh tranh duyệt theo REQ-007 và REQ-015.

Nguồn: `team-decision`

### REQ-065: Trang cài đặt quyền và thiết bị của người chơi

Người chơi có một trang cài đặt chia nhóm rõ ràng gồm micro và giọng (bấm để nói hay nói tự do, thiết bị micro), màn hình và chia sẻ (hỏi mỗi phiên, luôn cho bạn bè xem, không bao giờ), riêng tư (hiện tiệm mình đang ở cho bạn bè, ai được mời kết bạn, danh sách đã chặn), thông báo, đồ hoạ và âm thanh. Quyền của trình duyệt chỉ xin đúng lúc cần lần đầu, lựa chọn được nhớ và sửa được trong trang này, để người chơi không bị hỏi quyền lặp lại. Theo ADR-0011 và ADR-0058.

Nguồn: `team-decision`

### REQ-066: Tương tác với đồ vật trong tiệm

Ngoài việc ngồi máy, người chơi có ba hành động với đồ vật trong tiệm là ngồi sofa hoặc ghế chờ, xem TV hoặc màn hình chung, và đứng tựa quầy. Mỗi món khai điểm tương tác của mình; phím dùng gọi hành động của món gần nhất. Trạng thái tương tác đi qua giao thức phòng để người khác trong tiệm thấy, làm trước trên phòng giả rồi mới nối máy chủ phòng thật.

Nguồn: `team-decision`

### REQ-067: Hạng máy và giá giờ theo hạng

Tiệm có hai hạng máy là Thường và Tốt. Chủ tiệm gán hạng cho từng máy và chọn giá giờ cho từng hạng trong khung của hạng, v0 là 5–10 và 10–20 Xèng mỗi giờ. Người chơi thấy hạng và giá trước khi ngồi. platform_admin cấu hình bộ mẫu đồ, tính năng, ứng dụng, game và khung giá của từng hạng. License máy như nhau cho mọi hạng. Theo ADR-0061.

Nguồn: `team-decision`

### REQ-068: Nhắc hạn có cấu hình

Hệ thống nhắc trước khi một quyền có hạn hết hạn, license máy làm đầu tiên. platform_admin đặt bộ mốc nhắc mặc định và phạm vi; chủ tiệm bật, tắt và chọn mốc cho tiệm mình trong phạm vi đó. Nhắc tự động theo mốc, nhắc khi chủ tiệm hoặc nhân viên có quyền đăng nhập, gửi qua hộp thư trong game và email; platform_admin gửi nhắc tay tới chủ tiệm. Nhân viên có quyền quản lý license xem và nhận nhắc, chỉ chủ tiệm mua và gia hạn; khách đang ngồi chỉ được báo khi phiên bị ảnh hưởng. Theo ADR-0063 và ADR-0052.

Nguồn: `team-decision`

### REQ-069: Trang mở đầu và chuyển tiếp vào game

Trang mở đầu giới thiệu Netverse bằng cảnh thật của game, hiện lần đầu trên mỗi trình duyệt hoặc thiết bị và khi người chơi chủ động quay lại. Khi chuẩn bị vào game có đoạn trình diễn, thời lượng là cấu hình, khởi tạo 15 giây. Trình diễn và trạng thái game sẵn sàng độc lập nhau; bỏ qua trình diễn không có nghĩa là game đã sẵn sàng. Người chơi đã bỏ qua thì tự vào game khi sẵn sàng; chưa bỏ qua thì hiện nút vào game khi sẵn sàng và chờ người chơi chọn, kể cả khi trình diễn đã hết. Trình diễn hết trước khi game sẵn sàng thì giữ màn tải có cảnh chuyển động nhẹ. Khởi tạo lỗi thì giải thích, cho thử lại hoặc về trang mở đầu, không bắt đăng nhập lại. Âm thanh mặc định tắt. Thiết bị không giữ được 30 khung hình ở phân vị 5% theo ADR-0017 thì xem video quay sẵn của cùng cảnh. Cảnh chọn sau bản xem thử từ bốn nguồn khu mẫu đầu tiên, tiệm mẫu bên trong, đi từ phố vào tiệm và hai tháp điểm nhấn.

Nguồn: `team-decision`

### REQ-070: Username duy nhất làm ID người chơi

Mỗi tài khoản có một username duy nhất do người chơi tự chọn trước khi vào game, dài 3–20 ký tự gồm a-z, 0-9, dấu chấm và gạch dưới, bắt đầu bằng chữ, không phân biệt hoa thường, có danh sách tên cấm cấu hình được. Tài khoản đã có được hỏi ở lần đăng nhập tới. Trước khi vào game, tài khoản thiếu tên hiển thị hoặc username qua một màn nhập môn hỏi cả hai, có xem trước tên hiển thị ở trên và @username ở dưới; tên hiển thị bắt buộc, không duy nhất, điền sẵn tên từ nhà cung cấp đăng nhập nếu có; username được gợi ý từ tên hiển thị. Form đăng ký trên web chỉ có email và mật khẩu; API đăng ký của REQ-001 không đổi. Username đổi được, mỗi lần cách nhau số ngày cấu hình, khởi tạo 30; tên cũ được giữ trong cùng khoảng đó. Hồ sơ công khai hiện username; trong room realtime người chơi được định danh bằng id tài khoản không đổi, theo ADR-0069 và ADR-0073.

Nguồn: `team-decision`

### REQ-071: HUD người chơi theo vùng và theo trạng thái

Khi chơi, giao diện 2D chia thành các vùng cố định, mỗi vùng trả lời một câu hỏi và chỉ một nguồn trạng thái ghi vào. Đợt đầu có bốn vùng. Thẻ trạng thái hiện giờ, tiệm đang đứng, số Xèng và lối tắt tới hộp thư, tài khoản. Gợi ý hành động hiện phím và nhãn của hành động mà vật gần nhất khai, dùng chung cho máy, sofa, TV, quầy và các vật về sau. Thanh mở ứng dụng là cửa vào chung cho nhân vật, bạn bè, chat, hộp thư, cài đặt. Thanh theo trạng thái đổi theo việc người chơi đang làm, ví dụ đang ngồi máy thì có giờ thuê còn lại và nút kết thúc phiên. Vùng nào hiện tuỳ trạng thái người chơi; thông báo nhanh có vùng riêng, không che vùng khác ở màn 390px. Người chơi thu gọn hoặc mở rộng từng vùng ngay trên vùng đó, ẩn được các vùng không thiết yếu, và bật chế độ ẩn toàn bộ HUD để chụp ảnh hoặc trình diễn; gợi ý hành động không ẩn được khi còn vật để tương tác, thanh theo trạng thái không ẩn được khi đang thuê máy. Trạng thái mở, gọn, ẩn của từng vùng được nhớ trên thiết bị. Bản đồ nhỏ và theo dõi nhiệm vụ không thuộc đợt đầu. Theo ADR-0070.

Nguồn: `team-decision`

### REQ-072: Bảng cài đặt người chơi theo nhóm

Người chơi mở bảng Cài đặt trong lúc chơi, game vẫn chạy phía sau. Bảng chia theo nhóm; đợt đầu có Đồ hoạ và Giao diện, các nhóm Âm thanh, Điều khiển và các nhóm của REQ-065 gắn vào cùng khung khi có tính năng. Mỗi cài đặt có nhãn, mô tả ngắn và ô điều khiển hợp với kiểu giá trị của nó. Thay đổi áp ngay, không có nút Lưu; thay đổi có thể làm khó thao tác tiếp thì cho hoàn tác. Mỗi nhóm có khôi phục mặc định. Cài đặt lưu trên thiết bị, trừ những cài đặt REQ-065 lưu theo tài khoản; giá trị lưu hỏng hoặc không còn hợp lệ thì dùng mặc định. Bảng dùng được trên màn 390px. Theo ADR-0071.

Nguồn: `team-decision`

### REQ-073: Thư viện hành động nhân vật và cảnh duyệt

Thư viện 3D có một danh mục dùng chung để nhóm kiểm duyệt hành động và biểu cảm của nhân vật. Danh mục bao quát di chuyển, lên xuống bậc và phương tiện, mở đóng cửa, thao tác bàn máy, giao tiếp, nhận cầm đặt đồ, ăn uống, khu chờ, quầy phục vụ, console và billiard. Mỗi hành động có mã ổn định, nguồn tài sản, nhân vật và vật thể phù hợp, cảnh đối chiếu, lỗi cần sửa và trạng thái duyệt. Người duyệt phát, tạm dừng, soi từng khung hình và xem nhiều góc. Hành động chỉ sẵn sàng tích hợp sau khi đạt kiểm kỹ thuật và được duyệt bằng mắt trong cảnh sử dụng với bằng chứng kèm theo. Việc tích hợp hành động vào gameplay, đồng bộ phòng, quyền vận hành và giao dịch tuân theo các yêu cầu nghiệp vụ tương ứng.

Nguồn: `team-decision`

### REQ-074: Giao diện và thoại NPC đa ngôn ngữ trên Web 3D và PWA

Người chơi dùng Web 3D và PWA bằng Tiếng Việt hoặc English. Trong Cài đặt của HUD, họ đổi ngôn ngữ giao diện và giọng thoại NPC, bật hoặc tắt phụ đề. Giao diện đổi khi gói chữ sẵn sàng và giữ cảnh, kết nối phòng cùng phiên đang chơi. Gói ngôn ngữ và clip thoại tải theo nhu cầu. Giọng mặc định theo giao diện và có thể chọn riêng. Phụ đề mặc định bật và theo giao diện. Câu đang phát giữ giọng đã bắt đầu, câu tiếp theo dùng lựa chọn mới. Mốc đầu có một lời chào NPC cố định được thu bằng cả hai ngôn ngữ trong một tiệm mẫu. Lựa chọn nhớ trên thiết bị theo REQ-072. Trang báo mất mạng của PWA dùng lựa chọn đã lưu khi đọc được. Vòng đời gói và cách thêm ngôn ngữ theo ADR-0072.

Nguồn: `team-decision`

### REQ-075: Thao tác với người chơi khác trong tiệm

Người chơi đi tới cách một người có tài khoản trong vòng 1,5 m (tâm tới tâm) thì vùng gợi ý hành động hiện phím dùng kèm tên người đó; bấm phím mở menu thao tác với người đó. Danh sách người trong tiệm cho thấy mỗi người đang ngồi máy nào hay đang đứng và cách mình bao xa, xếp người gần lên đầu, có ô tìm theo tên hiển thị hoặc username và chọn nhóm tất cả, có tài khoản, khách. Mỗi dòng có cùng menu thao tác như khi đến gần, thêm mục Tìm trong tiệm để đánh dấu người đó trong cảnh và chỉ hướng khi họ ngoài màn hình. Menu đợt đầu có Xem hồ sơ, Nhắn tin và Kết bạn; hai mục sau hiện ở dạng sắp có tới khi REQ của chat và bạn bè xong. Đứng cạnh khách thì không có menu vì khách chưa có hồ sơ; dòng của khách chỉ có Tìm trong tiệm. Không lộ thêm dữ liệu ngoài những gì cảnh đã cho thấy. Cơ chế theo ADR-0076.

Nguồn: `team-decision`

### REQ-076: Ảnh đại diện người chơi

Mỗi tài khoản luôn có một ảnh đại diện hiện ở dải danh tính của hồ sơ, danh sách người trong tiệm và những chỗ cần nhận ra người chơi. Người chơi chọn một ảnh trong bộ vẽ sẵn render từ nhân vật 3D của Netverse, hoặc tải ảnh của chính mình lên; ảnh tải lên được máy chủ kiểm, cắt vuông, xoá siêu dữ liệu và lưu trong kho của Netverse. Tài khoản đăng ký bằng Google hoặc GitHub dùng ảnh của nhà cung cấp, được tải về kho Netverse một lần; tài khoản email chưa có ảnh được gán sẵn một ảnh trong bộ vẽ sẵn. Ảnh tự chọn hoặc tự tải thắng ảnh nhà cung cấp, ảnh nhà cung cấp thắng ảnh gán sẵn. Người xem không tải ảnh từ máy chủ ngoài. Khách không có ảnh đại diện và dùng chân dung chụp từ nhân vật. Nguồn, ngưỡng và cách nạp bộ vẽ sẵn theo ADR-0077.

Nguồn: `team-decision`
