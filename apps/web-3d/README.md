# web-3d

Ứng dụng: Web 3D và PWA cho người chơi và chủ tiệm.

- Stack: Next.js (xuất tĩnh), React, Three.js, TypeScript
- Milestone: M1
- Trạng thái: dựng một tiệm từ công thức, nhân vật đi lại trong tiệm, camera góc ba theo sau

## Chạy

```
pnpm --filter @netverse/web-3d dev
pnpm --filter @netverse/web-3d build
pnpm --filter @netverse/web-3d preview
pnpm --filter @netverse/web-3d test
```

`dev` và `build` chép mô hình, công thức và `assets.config.json` từ `packages/game-assets` vào `public/game-assets/` (thư mục này không commit). Máy cần `git lfs pull` để có mô hình thật.

Test khói chỉ chạy khi mô hình là tệp thật; trên máy chưa `git lfs pull` hoặc trên CI chưa tải LFS thì ca đó được ghi là bỏ qua, không phải xanh.

## Gói ngôn ngữ

Bản xuất mặc định dùng Tiếng Việt. Gói chữ ở `src/ui/text/`, danh mục tại `locale-catalog.ts`. Next.js tách gói theo phiên bản và trình duyệt chỉ yêu cầu gói được chọn. Mã giao diện dùng khoá chuỗi và định dạng theo locale.

Khi thêm locale, cung cấp cùng bộ khoá và tham số. Bước build kiểm cấu trúc, tham số và nhánh số nhiều. Chạy `NETVERSE_LOCALE_PREVIEW=1 pnpm --filter @netverse/web-3d build` để dựng bản kiểm chữ dài ở màn 390px. Điều kiện chuyển locale trong phiên theo ADR-0072.

## Cài Netverse trên thiết bị

- Mở bản web qua HTTPS hoặc dùng `pnpm --filter @netverse/web-3d build` rồi `preview` trên `localhost` để thử trên máy phát triển.
- Trên Android, chọn **Cài ứng dụng** khi Chrome cung cấp nút này, hoặc dùng mục cài đặt ứng dụng trong menu trình duyệt. Trên iPhone, dùng Safari, chọn **Chia sẻ** rồi **Thêm vào MH chính**.
- Biểu tượng mở thẳng trang game. Khi thấy **Cập nhật ứng dụng**, chọn nút này để tải bản mới. Phiên đăng nhập trong cùng cửa sổ được khôi phục sau khi tải lại.
- Nếu mở game khi mất mạng, ứng dụng hiện trang thử lại. Game cần kết nối để tải cảnh và dùng dịch vụ. Service worker chỉ theo dõi điều hướng trang chính và không lưu dữ liệu API hay mô hình game.

## Tài khoản

Nút **Đăng nhập** trong tiệm mở các bước đăng nhập bằng email và mật khẩu, Google hoặc GitHub, đăng ký, xác minh email và đặt lại mật khẩu. Form đăng ký chỉ hỏi email và mật khẩu. Lỗi mã xác minh hoặc mật khẩu hiện ngay dưới ô gây lỗi và đưa con trỏ về ô đó.

Tài khoản chưa có tên hiển thị hoặc username phải qua màn nhập môn trước khi vào game: tên hiển thị bắt buộc, điền sẵn tên từ nhà cung cấp đăng nhập nếu có; username được gợi ý từ tên hiển thị và kiểm còn trống với Identity; thẻ xem trước hiện tên ở trên và `@username` ở dưới.

Sau khi đăng nhập, thanh tài khoản hiện tên và `@username`. Bấm vào tên hoặc mục **Tài khoản** trong Cài đặt mở màn Tài khoản: đổi username, đổi email, đặt hoặc đổi mật khẩu, liên kết hoặc gỡ Google và GitHub, đăng xuất. Đổi username bị khoá tới ngày được đổi lại. Đăng xuất đi qua bước xác nhận; quay lại hoặc Escape thì vẫn đăng nhập.

Phiên trình duyệt dùng cookie HttpOnly của Identity theo [ADR-0045](../../docs/decisions/ADR-0045-browser-session-cookie.md); access token chỉ giữ trong bộ nhớ để gọi API. Khi tải lại trang, ứng dụng khôi phục phiên qua Identity. Đăng xuất dọn phiên trên trình duyệt và yêu cầu Identity thu hồi phiên.

Các yêu cầu tài khoản dùng `/api/identity/v1` qua gateway. Khi chạy `pnpm dev`, Next.js chuyển đường dẫn này tới gateway Compose ở `http://127.0.0.1:58080`. Nếu gateway dùng cổng khác, truyền `GATEWAY_PORT` vào tiến trình dev. Xem [kịch bản chạy thử stack](../../docs/runbooks/stack-smoke.md) để bật Identity và nhận mã xác minh ở môi trường dev.

Sau khi đăng nhập, nút **Thông báo** mở hộp thư của tài khoản. Người chơi có thể đánh dấu từng tin hoặc tất cả là đã đọc. Giao diện đồng bộ số chưa đọc qua `/api/notification/v1/inbox` mỗi 30 giây khi tab hiển thị, và tải danh sách khi mở hộp thư. Ở dev, các yêu cầu thông báo cũng đi qua gateway Compose.

## Người trong tiệm

Nút **Người trong tiệm** ở lối mở nhanh liệt kê những người khác đang ở cùng phòng, kể cả khách; dòng phụ dưới tiêu đề đếm số người. Phòng gửi vị trí của họ; cảnh vẽ mỗi người một nhân vật đứng ở đúng chỗ, chưa có tư thế ngồi. Mỗi dòng có ảnh đại diện 64 px (khách dùng chân dung chụp từ nhân vật), tên, và dòng trạng thái: đang ngồi máy nào hay đang đứng, cách mình bao nhiêu mét (dưới 1 m ghi ngay cạnh). Danh sách xếp người gần lên đầu; ô tìm lọc theo tên hoặc `@username` không phân biệt dấu, bộ chọn nhóm tách người có tài khoản và khách. Bấm vào cả dòng thì dòng mở rộng ra hàng nút thao tác ngay bên dưới, đẩy các dòng sau xuống (REQ-075, ADR-0076): **Xem hồ sơ**, **Tìm trong tiệm**, **Nhắn tin** và **Kết bạn** đang tắt kèm nhãn sắp có; dòng của khách chỉ có **Tìm trong tiệm**. Mỗi lúc chỉ một dòng mở, bấm lại dòng đó thì thu. Chạm vào nhân vật trong cảnh vẫn mở thẳng hồ sơ. Nhân vật bị tường, bàn ghế hay biển hiệu che khuất thì chạm vào chỗ đó không mở hồ sơ; phần bị cắt đi khi nhìn xuyên tường và vật trong suốt không tính là che.

Thao tác dùng chung một danh sách ở `src/ui/person-actions.ts`. Đi tới cách một người có tài khoản trong vòng 1,5 m (`PERSON_REACH` ở `src/game/people.ts`) thì vùng gợi ý hành động hiện **E · Tương tác với <tên>**; bấm E hoặc nút **Tương tác** mở menu ngay trên vùng đó, đi ra khỏi tầm thì menu đóng. **Tìm trong tiệm** đóng hộp danh sách, đặt vòng sáng và cột sáng lên người đó, hiện nhãn **Đang tìm** có nút bỏ, và mũi tên ở mép màn khi người đó ngoài khung hình; tới trong tầm 1,5 m hoặc người đó rời tiệm thì dấu tự bỏ. Khoảng cách và ghế lấy từ snapshot room đang vẽ nhân vật, cảnh chỉ báo lại khi số mét đổi.

Hồ sơ theo ADR-0075: dải danh tính cố định ở đầu (ảnh đại diện 256 px của tài khoản, khách thì ảnh chân dung đầu và vai chụp từ nhân vật; tên hiển thị, `@username`, tháng tham gia, nút **Nhắn tin** và **Kết bạn** đang tắt kèm dòng "sắp có"), dưới là hai mục. **Tổng quan** có ảnh toàn thân nhìn thẳng, số ngày ở Netverse và dòng cùng tiệm. **Nhân vật** cho nhân vật đứng trên bệ xoay 360°: kéo ngang hoặc dùng phím mũi tên để xoay, có nút dừng và nút về góc đầu; bật giảm chuyển động thì không tự xoay. Lúc mở hồ sơ, cảnh chụp nhân vật của đúng người đó trong một cảnh studio riêng dưới preset `character-studio`, nền trong suốt, khung tự căn theo hộp bao nhân vật (`packages/game-assets/runtime/avatar-studio.mjs`, dùng chung với công cụ render ảnh đại diện vẽ sẵn). Khách cũng có hai mục nhưng không có hồ sơ công khai.

Hồ sơ lấy từ `GET /api/identity/v1/players/{id}` và chỉ mở được khi đã đăng nhập; chưa đăng nhập thì hộp mời đăng nhập kèm nút **Đăng nhập** và không gọi Identity. Tài khoản bị quản trị khoá, tài khoản không tồn tại và lỗi mạng mỗi loại một khung báo riêng có biểu tượng và màu riêng; lỗi mạng có nút thử lại. Hồ sơ đã tải được giữ trong phiên, đổi tài khoản thì tải lại.

Ảnh đại diện theo REQ-076 và ADR-0077. Hồ sơ chỉ trả `avatar { source, mediaId }`; trình duyệt xin đường dẫn ký sẵn theo lô qua `POST /api/media/v1/media/issue-download-urls` (`src/net/avatar-urls.ts` gom các mã trong cùng một nhịp, giữ đường dẫn 55 phút, xin lại trước khi hết hạn 2 phút, mã không có thì thử lại sau 5 phút). Trong bảng tài khoản, mục **Ảnh đại diện** cho chọn một trong 24 ảnh vẽ sẵn (`GET /api/identity/v1/me/avatar/presets`), tải ảnh của mình lên hoặc dùng lại ảnh Google/GitHub đã nhập về kho. Ảnh tải lên được kiểm loại (PNG, JPEG, WebP) và cỡ (≤ 2 MB) ngay trên trình duyệt, rồi gửi thẳng byte tới `POST /api/media/v1/media/avatars`; Media cắt vuông, ra WebP 256 và 64 px và xoá bản gốc. Sau đó web gọi `PUT /api/identity/v1/me/avatar` để chọn ảnh đó.

Ở bản room giả, thêm `people` vào URL (`/?people`) để có sẵn năm người mẫu trong tiệm: hai tài khoản, một tài khoản bị khoá, một id không tồn tại và một khách.

Tham số trên URL: `?shop=<id>` chọn tiệm mẫu, `?quality=low|medium|high` ép mức chất lượng, `?probe=context-loss` giả lập mất ngữ cảnh WebGL để kiểm khôi phục, `?people` thêm người mẫu vào room giả.

## Bảng gỡ lỗi

Bảng gỡ lỗi ở góc trên trái hiện FPS, lời gọi vẽ, tam giác, trạng thái sẵn sàng, ô chọn tiệm, công tắc bóng tiếp đất và ô chọn chất lượng. Người chơi không thấy bảng này.

- Khi chạy `pnpm --filter @netverse/web-3d dev`, bảng luôn hiện.
- Ở bản build, kể cả bản production và bản build room giả, thêm `debug` vào URL để bật, ví dụ `/?debug` hoặc `/?quality=low&measure=1&debug` khi đo khung hình trên máy thật. Không cần build riêng, không có cờ trong `docs/flags.yaml`.
- Khi bảng ẩn, các thuộc tính `data-*` của `#stage` (`data-ready`, `data-quality`, `data-frames`, `data-rebuilds`, `data-recipe`, `data-lighting` và các thuộc tính khác) vẫn có, nên smoke và công cụ đo đọc được như cũ. Các thuộc tính `data-hud-*` nằm trong bảng nên chỉ có khi bảng hiện.

## Điều khiển

| Việc         | Máy tính                  | Điện thoại                      |
| ------------ | ------------------------- | ------------------------------- |
| Đi           | W A S D hoặc phím mũi tên | Chạm và kéo ở nửa trái màn hình |
| Chạy         | Giữ Shift                 | Kéo cần ảo ra gần hết vành      |
| Xoay camera  | Nhấn giữ chuột và kéo     | Chạm và kéo ở nửa phải màn hình |
| Phóng camera | Lăn chuột                 | Chưa có                         |

- Hướng đi tính theo hướng camera đang nhìn: tiến là đi ra xa camera.
- Nhân vật bị chặn bởi hộp va chạm của tường, bàn, ghế, thùng máy lấy từ mô hình. Mép ngoài của tiệm cũng bị chặn, nên chưa đi ra khỏi cửa được cho tới khi có phố.
- Camera mặc định nhìn chéo từ góc phòng, trên cao, bằng ống kính hẹp. Lăn chuột phóng liền mạch từ toàn cảnh xuống sát sau vai nhân vật; càng gần ống kính càng mở rộng.
- Camera ra ngoài phòng thì tường và trần nằm giữa camera và lòng phòng tự cắt đi. Bàn, ghế, thùng máy chắn đường nhìn thì camera tự dừng trước món đó.
- Bóng trên bề mặt lấy từ lightmap xám nung sẵn trong từng bộ mô hình, nhân với bảng màu của tiệm.
- Đứng chạm vào bất kỳ cạnh nào của một cụm máy trống thì hiện gợi ý ngồi máy: trên máy tính là chữ kèm phím E, trên thiết bị có màn hình chạm có thêm một nút. Chạm hai cụm cùng lúc thì gợi ý máy có ghế gần hơn.
- Nhấn E hoặc bấm nút thì xin máy với phòng. Được cấp thì nhân vật ngồi vào ghế, quay mặt về màn hình, không đi lại được; nhấn E lần nữa để đứng dậy về đúng chỗ đã đứng. Bị từ chối thì gợi ý ghi lý do.
- Việc ngồi máy cần một phòng. Hiện chỉ có room server giả: `pnpm dev` tự bật nó, còn bản build chỉ có nó khi đặt `NEXT_PUBLIC_ROOM=fake` lúc build. Bản build thường không chứa mã phòng giả và không hiện gợi ý ngồi máy.
- Cần ảo chưa có hình vẽ trên màn hình.

## Cấu trúc

```
app/                  layout, trang và component giữ canvas, nơi duy nhất nối giao diện với cảnh
src/state/            kho Redux Toolkit: slice và store, chỉ import @reduxjs/toolkit
src/settings/         sổ cài đặt người chơi (ADR-0071): khai mục, lưu trên thiết bị, slice và khôi phục theo nhóm
src/scene/            dựng cảnh three.js từ công thức, nhân vật, camera, mức chất lượng; lớp duy nhất dùng three
src/game/             đọc phím, chuột, chạm thành ý định di chuyển; vòng đi bộ theo nhịp cố định; biên của tiệm; máy trong tầm với và chỗ ngồi
src/net/              phiên làm việc với phòng: vào phòng, xin máy, rời máy, và tóm tắt chuyện ngồi máy cho giao diện
src/types/            khai kiểu cho mã chạy JavaScript của game-assets
src/ui/               giao diện React phủ trên canvas, đọc kho bằng useSelector và gửi lệnh bằng dispatch
src/ui/text/          danh mục locale, gói chữ và định dạng hiển thị
dev/                  room server giả chạy trong trình duyệt theo giao thức nháp; chỉ được nạp khi bật cờ `NEXT_PUBLIC_ROOM=fake`
scripts/              chép tài sản vào public, máy chủ xem bản xuất tĩnh
test/                 thử trang bằng Chrome headless trên bản xuất tĩnh
```

Mỗi component có một tệp `.module.css` cạnh nó; màu, cỡ chữ và khoảng cách lấy từ biến trong `app/globals.css`. Kho trạng thái chỉ giữ thứ đổi thưa mà giao diện cần (số đo mỗi nửa giây, mức chất lượng, lỗi, tiệm đang chọn); vị trí và khung xương không đi qua kho. Luật ranh giới giữa các lớp ở `docs/wiki/engineering/web-client.md`.

Bảng gỡ lỗi hiện FPS, lời gọi vẽ và tam giác của mỗi khung, kể cả hậu xử lý. Mức chất lượng mặc định là Tự động, tức là chọn theo máy: điện thoại hoặc máy yếu ở mức thấp, đồ hoạ tích hợp ở mức vừa, card rời ở mức cao. Người chơi đổi mức trong nhóm Đồ hoạ của bảng Cài đặt (nút bánh răng ở lối mở nhanh); mức đã chọn lưu trên thiết bị, khôi phục mặc định đưa về Tự động. `?quality=` trên URL ép mức cho lần tải đó mà không đổi giá trị đã lưu. Mất ngữ cảnh WebGL thì cảnh tự dựng lại khi trình duyệt trả lại ngữ cảnh.

Docker: build từ gốc repo, `docker build -f apps/web-3d/Dockerfile .`, ra một ảnh nginx phục vụ bản xuất tĩnh.

Trước khi thêm mã, đọc [chuẩn thành phần](../../docs/wiki/engineering/component-standard.md).
