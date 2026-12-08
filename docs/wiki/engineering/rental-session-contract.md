# Hợp đồng phiên thuê máy v0

Bản v0 đã duyệt ngày 2026-12-07 ở #551; bốn điểm kiến trúc ở mục 14 ghi tại [ADR-0066](../../decisions/ADR-0066-rental-session-contract.md). Chưa có mã nào chạy theo hợp đồng này. Schema sự kiện, tệp `.proto` và thông điệp realtime được viết vào `packages/contracts` ở các issue triển khai theo mục 16; đổi nghĩa một điều ở đây thì sửa trang này trong cùng PR.

Căn cứ: REQ-011, REQ-028, REQ-029, REQ-045, REQ-060, REQ-061; [ADR-0010](../../decisions/ADR-0010-one-way-virtual-currency.md), [ADR-0021](../../decisions/ADR-0021-two-real-money-flows.md), [ADR-0028](../../decisions/ADR-0028-service-to-service-communication.md), [ADR-0045](../../decisions/ADR-0045-browser-session-cookie.md), [ADR-0049](../../decisions/ADR-0049-real-time-rental-and-shop-balances.md), [ADR-0050](../../decisions/ADR-0050-single-account-session-game-control.md), [ADR-0051](../../decisions/ADR-0051-auth-verification-outage-recovery.md), [ADR-0052](../../decisions/ADR-0052-license-entitlements-expiry-and-recovery.md), [ADR-0061](../../decisions/ADR-0061-machine-tiers.md), [ADR-0067](../../decisions/ADR-0067-go-game-core-and-wasm.md), [ADR-0065](../../decisions/ADR-0065-rental-hold-evidence-and-warnings.md), [ADR-0066](../../decisions/ADR-0066-rental-session-contract.md).

## 1. Ai quyết định gì

| Dữ liệu hoặc quyền                                                   | Nơi quyết định                 | Bên dùng              | Không được suy ra                                                              |
| -------------------------------------------------------------------- | ------------------------------ | --------------------- | ------------------------------------------------------------------------------ |
| Tài khoản, phiên đăng nhập và version phiên                          | identity                       | shop, game            | JWT còn hạn không chứng minh phiên chưa bị thu hồi (ADR-0045, ADR-0050 mục 5). |
| Phiên thuê, quyền giữ, đoạn tính phí, mốc hết số dư, phân bổ license | shop, module phiên thuê        | game, payment, client | Thanh toán thành công không chứng minh máy còn thuộc phiên.                    |
| Sổ cái, số dư dành, chốt, giải phóng, khoản license                  | payment                        | shop                  | Sự kiện đã phát không chứng minh bên nghe đã áp dụng.                          |
| Máy thực sự mở hay khóa, bằng chứng thời gian, chỗ ngồi trong phòng  | game                           | shop                  | Gửi lệnh mở không chứng minh máy đã mở.                                        |
| Quyền điều khiển tab                                                 | game                           | client                | BroadcastChannel hay UI đã đóng không chứng minh lệnh tab cũ bị từ chối.       |
| Hiển thị số dư, thời gian còn lại, xác nhận của người chơi           | client hiển thị, shop ghi nhận | người chơi            | Số hiển thị đã làm tròn không dùng để ghi sổ hay xác định mốc khóa.            |

Nơi quyết định phiên thuê đặt trong `services/shop` (ADR-0066 mục 1):

- #63 đã đặt logic phiên và tính phí ở shop; shop đã giữ máy, hạng và giá theo ADR-0061 mục 8.
- Shop là một database cho mọi tiệm, nên "một tài khoản chỉ thuê hoặc giữ một máy trên toàn nền tảng" là một chỉ mục duy nhất có điều kiện trên bảng phiên thuê, không cần service mới.
- Ràng buộc giữ chỗ ở database của game (ADR-0067 mục 9) vẫn là lớp chặn cuối cho chỗ ngồi trong phòng. Với máy thuê, game chỉ cho ngồi khi có lệnh mở từ shop mang phiên và version hợp lệ.

## 2. Định danh và version

| Tên                           | Do ai cấp | Ý nghĩa                                                                                                                                                           |
| ----------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rentalId`                    | shop      | UUID của một phiên thuê. Thuê lại sau khi hết giữ là `rentalId` mới.                                                                                              |
| `rentalVersion`               | shop      | Số nguyên tăng mỗi lần phiên đổi trạng thái. Mọi lệnh giữa shop và game mang cặp `rentalId` và `rentalVersion`; bên nhận từ chối version nhỏ hơn version đã thấy. |
| `sessionId`, `sessionVersion` | identity  | `sid` và `ver` trong JWT. Phiên thuê ghi phiên đăng nhập đã tạo ra nó.                                                                                            |
| `controlEpoch`                | game      | Số nguyên tăng mỗi lần tab khác tiếp quản điều khiển (ADR-0050 mục 2).                                                                                            |
| `priceQuoteId`                | shop      | Bản báo giá người chơi đã xác nhận: hạng máy, giá theo 0,01 Xèng mỗi giờ, version cấu hình giá.                                                                   |
| `requestId`                   | bên gọi   | Khoá chống trùng của một lệnh gRPC. Cùng khoá cùng nội dung trả kết quả đã ghi; cùng khoá khác nội dung trả `CONFLICT`.                                           |
| `evidenceId`, `seq`, `bootId` | game      | Mỗi bằng chứng máy một UUID; `seq` tăng trong một phiên; `bootId` đổi mỗi lần worker phòng khởi động lại.                                                         |

Khoá chống trùng phải gắn với ràng buộc nghiệp vụ duy nhất trong cùng transaction với kết quả, như cách #575 sửa hoàn tiền. Không dựa riêng vào `IdempotencyService` dùng chung, vì phép thử ghi ở #551 cho thấy nó có thể chạy thao tác hai lần khi dừng trước `finish`.

## 3. Tiền và phép tính

- Đơn vị tiền là cent, tức 0,01 Xèng, kiểu số nguyên 64 bit. Giá giờ lưu theo cent mỗi giờ. Không dùng số thực nhị phân ở bất kỳ bước nào.
- Thời lượng lưu theo mili giây nguyên.
- Mỗi đoạn sử dụng hợp lệ `i` có tích `giá_i × ms_i`. Phiên giữ tổng `T = Σ giá_i × ms_i` dạng số nguyên, không chia giữa chừng. Ở TypeScript dùng `bigint` cho `T`.
- Khi phiên kết thúc hẳn: `phí = floor((T + 1.800.000) / 3.600.000)` cent, tức làm tròn gần nhất, đúng nửa lên; số thu là `min(phí, số dư dành)`.
- Mốc hết số dư là mili giây đầu tiên mà `T ≥ số dư dành × 3.600.000`. Với đoạn đang chạy: `ms còn lại = ceil((số dư dành × 3.600.000 − T_trước) / giá hiện tại)`.
- Payment trừ Xèng khuyến mại trước Xèng đã nạp và giải phóng phần còn lại về ví của tiệm.

| Ca                                                 | Tính                                                     | Kết quả                 |
| -------------------------------------------------- | -------------------------------------------------------- | ----------------------- |
| 500 cent/giờ, 60 giây                              | `T = 30.000.000`; `(30.000.000 + 1.800.000) / 3.600.000` | 8 cent = 0,08 Xèng      |
| 600 cent/giờ, 3 giây                               | `T = 1.800.000`; đúng nửa                                | 1 cent = 0,01 Xèng      |
| 500 cent/giờ, hai đoạn 30 giây, khóa ở giữa        | `T = 30.000.000`, không tính lúc khóa                    | 8 cent, chốt một lần    |
| 500 cent/giờ, dành 8 cent                          | `8 × 3.600.000 / 500`                                    | hết số dư ở 57.600 ms   |
| Chốt 8 cent, dành 3 cent khuyến mại và 10 cent nạp | Trừ khuyến mại trước                                     | trừ 3 + 5, giải phóng 5 |

## 4. Bằng chứng thời gian

Game là nơi duy nhất biết máy thực sự mở hay khóa. Mỗi bằng chứng gồm `evidenceId`, `rentalId`, `rentalVersion`, `machineId`, `seq`, `bootId`, loại mốc, `monotonicMs` của worker phòng và `occurredAt` theo UTC.

| Loại       | Khi nào                                                 |
| ---------- | ------------------------------------------------------- |
| `opened`   | Máy đã mở xong cho người chơi.                          |
| `alive`    | Mỗi 10 giây khi máy đang mở (ADR-0065 mục 4, cấu hình). |
| `locked`   | Máy đã khóa, kèm lý do.                                 |
| `released` | Người chơi rời máy, máy đã trả về trạng thái trống.     |

Quy tắc shop áp khi nhận:

1. Chỉ nhận bằng chứng có `rentalVersion` hiện hành và `seq` lớn hơn `seq` đã nhận. Bằng chứng trùng `evidenceId` trả kết quả cũ.
2. Thời lượng một đoạn tính bằng hiệu `monotonicMs` trong cùng `bootId`. `occurredAt` chỉ dùng để đối soát và hiển thị, vì đồng hồ UTC có thể bị chỉnh.
3. Đoạn tính phí bắt đầu ở `opened` và kết thúc ở `locked` hoặc `released`. Nếu worker phòng dừng hay đổi `bootId` mà không có `locked`, đoạn kết thúc ở bằng chứng cuối đã nhận của `bootId` cũ.
4. Bằng chứng đến sau khi đoạn đã đóng không kéo dài đoạn, không phát sinh thu thêm (ADR-0049 mục 6).
5. Không dùng giờ của client hay giờ shop nhận được làm mốc tính phí.
6. Mốc khóa thực tế trễ hơn mốc hết số dư thì vẫn chỉ thu tới số dư dành; ghi cả hai mốc để đối soát.

## 5. Lease quyền tiếp tục

Shop trả lời mỗi bằng chứng `alive` bằng một lease: mốc `continueUntil` theo `monotonicMs` của worker phòng, bằng mốc nhỏ hơn giữa mốc hết số dư và độ dài lease kể từ bằng chứng đó.

- Game khóa máy khi tới `continueUntil` mà chưa có lease mới. Lý do khóa là `AUTH_UNVERIFIED` nếu shop không trả lời, `BALANCE_DEPLETED` nếu tới mốc hết số dư.
- Trước khi gia hạn lease, shop kiểm phiên đăng nhập còn hiện hành. Shop giữ trạng thái phiên đăng nhập theo sự kiện thu hồi của identity và gọi `GetSessionState` khi trạng thái đã cũ hơn độ dài lease. Identity không trả lời thì shop không gia hạn.
- Độ dài lease là thời gian tối đa một máy còn chạy sau khi mất xác minh, và là độ trễ tối đa từ lúc thu hồi phiên tới lúc khóa máy. Độ dài lease là 3 nhịp, tức 30 giây, cấu hình (ADR-0066 mục 2).

Mất mạng riêng của khách không làm mất lease: game vẫn phát `alive` khi máy còn mở, nên phiên tiếp tục tính phí theo REQ-060.

## 6. Lệnh gRPC

Mọi lệnh có hạn chờ và `requestId` theo ADR-0028 mục 14. Hết hạn chờ là kết quả chưa biết: gọi lệnh tra cứu hoặc gửi lại cùng `requestId`, không tạo khoá mới, không báo thất bại.

| Lệnh                    | Gọi → nhận      | Dữ liệu chính                                                    | Kết quả cần phân biệt                                                                             |
| ----------------------- | --------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `GetSessionState`       | shop → identity | `accountId`, `sessionId`                                         | `ACTIVE` kèm version, `REVOKED` kèm lý do (`REPLACED`, `LOGGED_OUT`, `ADMIN_LOCKED`), `NOT_FOUND` |
| `ReserveBalance`        | shop → payment  | `rentalId`, `accountId`, `shopId`, `requestId`                   | `RESERVED` kèm cent khuyến mại và cent nạp, `INSUFFICIENT`, `CONFLICT`                            |
| `ExtendReservation`     | shop → payment  | `rentalId`, `creditId` của khoản nạp, `requestId`                | `EXTENDED`, `NOT_ELIGIBLE`, `CONFLICT`                                                            |
| `CaptureAndRelease`     | shop → payment  | `rentalId`, cent cần thu, `rentalVersion` cuối, `requestId`      | `CAPTURED` kèm phần khuyến mại, phần nạp, phần giải phóng; `ALREADY_CAPTURED`; `CONFLICT`         |
| `GetShopEntitlements`   | shop → payment  | `shopId`                                                         | danh sách khoản quyền còn hiệu lực kèm `entitlementVersion`                                       |
| `GetLedgerOperation`    | shop → payment  | `requestId`                                                      | kết quả đã ghi, hoặc `NOT_FOUND`                                                                  |
| `OpenMachine`           | shop → game     | `rentalId`, `rentalVersion`, `machineId`, `accountId`, lease đầu | `OPENED` kèm bằng chứng `opened`, `STALE_VERSION`, `SEAT_TAKEN`, `PLAYER_ABSENT`                  |
| `LockMachine`           | shop → game     | `rentalId`, `rentalVersion`, lý do                               | `LOCKED` kèm bằng chứng `locked`, `STALE_VERSION`                                                 |
| `ReleaseMachine`        | shop → game     | `rentalId`, `rentalVersion`                                      | `RELEASED` kèm bằng chứng `released`, `STALE_VERSION`                                             |
| `GetMachineState`       | shop → game     | `machineId`                                                      | trạng thái thực, `rentalId` và `rentalVersion` đang gắn                                           |
| `ReportMachineEvidence` | game → shop     | bằng chứng ở mục 4                                               | `ACCEPTED` kèm lease, `DUPLICATE` kèm lease cũ, `STALE` kèm lệnh khóa                             |

Người chơi gọi shop qua gateway bằng HTTP (ADR-0028 mục 15) để bắt đầu thuê, xác nhận giá mới, xác nhận tự mở lại sau khi nạp, và kết thúc phiên. Bắt đầu thuê trả `CREATED` kèm `rentalId`, hoặc `ACCOUNT_BUSY`, `MACHINE_BUSY`, `NO_LICENSE`, `QUOTE_STALE`, `INSUFFICIENT_BALANCE`, `SHOP_SUSPENDED`. Các endpoint này nằm ở `openapi/v1/shop.yaml` khi triển khai.

## 7. Sự kiện Kafka

Theo vỏ chung `events/v1/envelope`, bên nghe ghi mã sự kiện đã xử lý (ADR-0028 mục 10). Không mang token hay bằng chứng thu hồi (ADR-0050 mục 8).

| Sự kiện                                                             | Bên phát | Khoá thông điệp | Bên nghe                        | Ghi chú                                                                                                                                  |
| ------------------------------------------------------------------- | -------- | --------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `session.revoked`                                                   | identity | `accountId`     | shop, game                      | Mới; `identity.schema.json` hiện chưa có. Kèm `sessionId`, `sessionVersion`, lý do.                                                      |
| `credit.topped-up`                                                  | payment  | `shopId`        | shop, notification              | Khoản nạp đã ghi vào ví tiệm. Shop xét tự mở lại máy.                                                                                    |
| `license.granted`, `license.expired`                                | payment  | `shopId`        | shop                            | Từ #567; shop cập nhật bản chiếu quyền có version.                                                                                       |
| `rental.started`, `rental.locked`, `rental.resumed`, `rental.ended` | shop     | `shopId`        | notification, thống kê, payment | `rental.ended` kèm số cent thu, tách cent Xèng khuyến mại và cent Xèng nạp, và lý do kết thúc. Payment nghe để cấp điểm doanh thu (#86). |
| `rental.reconciliation-opened`                                      | shop     | `shopId`        | công cụ đối soát                | Mở khi một kết quả còn chưa xác định quá hạn tra cứu.                                                                                    |

## 8. Trạng thái phiên thuê

| Trạng thái    | Tính phí | Ý nghĩa                                                                                 |
| ------------- | -------- | --------------------------------------------------------------------------------------- |
| `RESERVING`   | không    | Đã nhận xác nhận thuê, đang dành số dư.                                                 |
| `OPENING`     | không    | Đã dành số dư, đang chờ game mở máy.                                                    |
| `ACTIVE`      | có       | Có bằng chứng `opened`, lease còn hiệu lực.                                             |
| `LOCKED`      | không    | Máy đã khóa, đang trong thời gian giữ. Ghi lý do và hạn giữ đã thông báo.               |
| `ENDING`      | không    | Đã quyết kết thúc, đang chốt tiền và nhả máy.                                           |
| `ENDED`       | không    | Đã chốt và nhả máy.                                                                     |
| `RECONCILING` | không    | Có kết quả chưa xác định quá hạn tra cứu; không tự mở, không tự cấp máy cho người khác. |

| Từ                     | Sự việc                                                                                    | Sang          | Việc phải làm                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| —                      | Người chơi xác nhận thuê, tài khoản không có phiên khác, máy trống, tiệm còn quyền license | `RESERVING`   | Ghi phiên và chỉ mục duy nhất theo tài khoản trong một transaction.                                                                       |
| `RESERVING`            | `RESERVED`                                                                                 | `OPENING`     | Gọi `OpenMachine`.                                                                                                                        |
| `RESERVING`            | `INSUFFICIENT`                                                                             | `ENDED`       | Không thu, báo người chơi.                                                                                                                |
| `OPENING`              | `OPENED`                                                                                   | `ACTIVE`      | Bắt đầu đoạn tính phí từ bằng chứng `opened`.                                                                                             |
| `OPENING`              | Hết hạn chờ                                                                                | `OPENING`     | Gọi `GetMachineState`; chưa rõ quá hạn tra cứu thì `RECONCILING`.                                                                         |
| `ACTIVE`               | Tới mốc hết số dư                                                                          | `LOCKED`      | Lý do `BALANCE_DEPLETED`, giữ theo tiệm.                                                                                                  |
| `ACTIVE`               | Tới mốc xác nhận giá mà người chơi chưa xác nhận giá mới                                   | `LOCKED`      | Lý do `PRICE_CONFIRMATION`, giữ theo tiệm.                                                                                                |
| `ACTIVE`               | Lease hết vì không xác minh được quyền                                                     | `LOCKED`      | Lý do `AUTH_UNVERIFIED`, giữ khi sự cố tới hết giới hạn tổng (ADR-0065 mục 3).                                                            |
| `ACTIVE`               | Worker phòng dừng, không có `locked`                                                       | `LOCKED`      | Đóng đoạn ở bằng chứng cuối, lý do `ROOM_INTERRUPTED`, giữ khi sự cố.                                                                     |
| `ACTIVE`               | Người chơi mất mạng                                                                        | `ACTIVE`      | Không đổi; vẫn tính khi máy còn mở (REQ-060).                                                                                             |
| `ACTIVE` hoặc `LOCKED` | `session.revoked` hoặc `GetSessionState` trả `REVOKED`                                     | `ENDING`      | Khóa nếu đang mở, chốt tới mốc khóa, nhả máy sau đối soát (ADR-0049 mục 9).                                                               |
| `ACTIVE` hoặc `LOCKED` | Quản trị viên khóa tiệm (REQ-015)                                                          | `ENDING`      | Khóa nếu đang mở, chốt tới mốc khóa, nhả máy, báo khách; số dư tại tiệm giữ nguyên. Tiệm bị khóa không nhận phiên mới (`SHOP_SUSPENDED`). |
| `ACTIVE`               | Người chơi xác nhận kết thúc tại máy                                                       | `ENDING`      | Khóa, chốt, nhả.                                                                                                                          |
| `LOCKED`               | Đủ điều kiện mở lại (bên dưới)                                                             | `ACTIVE`      | Gọi `OpenMachine` với version mới; tính tiếp từ `opened` mới, cộng vào cùng `T`.                                                          |
| `LOCKED`               | Hết hạn giữ đã thông báo                                                                   | `ENDING`      | Chốt và nhả máy (ADR-0051 mục 4).                                                                                                         |
| `ENDING`               | `CAPTURED` và `RELEASED`                                                                   | `ENDED`       | Phát `rental.ended`.                                                                                                                      |
| bất kỳ                 | Kết quả chưa xác định quá hạn tra cứu                                                      | `RECONCILING` | Phát `rental.reconciliation-opened`; giữ chỉ mục duy nhất tới khi đối soát xong.                                                          |

Điều kiện mở lại một phiên `LOCKED`, phải đủ cả: phiên đăng nhập hiện hành và chưa bị thu hồi; phiên thuê chưa hết hạn giữ; máy vẫn gắn `rentalId` này theo `GetMachineState`; số dư dành còn lớn hơn phần đã dùng; không còn giá mới chờ xác nhận; tiệm còn quyền license hoặc phiên có quyền bảo toàn (ADR-0052 mục 4); với khoản nạp mới, người chơi đã xác nhận tự mở lại trước đó (ADR-0049 mục 10).

Giữ máy theo ADR-0065: mặc định 5 phút, tiệm chỉnh 0–15 phút; mỗi lượt khóa liên tục tối đa 30 phút kể cả gia hạn; khóa do sự cố giữ tới hết 30 phút tính từ đầu lượt, trừ khi lượt giữ của tiệm đã bắt đầu trước sự cố.

Cảnh báo khi thời gian còn lại ước tính còn 10, 5 và 1 phút; game gửi cho client theo lease, không phải căn cứ khóa.

## 9. Điều khiển tab

Game giữ `controlEpoch` theo tài khoản. Khi tab mới được người chơi xác nhận tiếp quản, game tăng `controlEpoch` và từ chối mọi lệnh mang epoch cũ. Phiên thuê, máy và lease không đổi. Kết quả tiếp quản chưa rõ thì client tra lại, không để hai tab cùng điều khiển (ADR-0050 mục 3).

## 10. Giao điểm license

- Payment là nguồn khoản license; shop giữ bản chiếu có version, cập nhật từ `license.granted` và `license.expired`, và tra payment khi bản chiếu chưa đủ tin cậy.
- Phân bổ quyền cho phiên ghi trong transaction của shop, mỗi ô quyền một dòng có chỉ mục duy nhất, để một quyền không gán cho hai phiên.
- Mỗi khoản quyền có hiệu lực trong khoảng nửa mở `[startsAt, expiresAt)` theo UTC do payment ghi lúc cấp quyền; đúng `expiresAt` là đã hết. Shop so mốc này với giờ của shop khi nhận `license.expired` hoặc khi tra `GetShopEntitlements`, không dùng giờ client.
- "Bắt đầu sớm nhất" xếp theo số thứ tự tạo phiên trong database shop, tăng đơn điệu, nên không có hai phiên cùng hạng.
- Khi quyền giảm, shop xếp phiên đang chơi và đang giữ theo mốc bắt đầu sớm nhất; phiên không còn ô quyền chuyển sang bảo toàn theo số dư đã dành tại mốc hết hạn (ADR-0052 mục 3). Máy trống không còn quyền được `LockMachine` với lý do `LICENSE_EXPIRED`.

## 11. Tương thích với realtime v1

`realtime/v1/protocol` đang là nháp. Không đổi nghĩa `seat.granted.endsAt` và `serverTime`. Phần mới chỉ thêm kiểu thông điệp hoặc trường tuỳ chọn theo ADR-0013:

- `seat.locked` kèm lý do và hạn giữ; `seat.resumed`; `balance.warning` kèm số phút còn lại ước tính.
- Trường tuỳ chọn `rentalId` trên `seat.granted`.
- Không thêm giá trị mới vào enum `seat.denied.reason` hay `seat.ended.reason`, vì client cũ có thể từ chối giá trị lạ; dùng kiểu thông điệp mới.

Room giả `apps/web-3d/dev/fake-room.ts` và `room-session.ts` sửa trong cùng PR đổi protocol (ADR-0029). Chưa có dữ liệu thuê thật nào cần chuyển, vì shop chưa có mã và payment mới có cổng thanh toán.

Mọi thay đổi ở mục 16 chỉ thêm lệnh gRPC, kiểu sự kiện, kiểu thông điệp hoặc trường tuỳ chọn, nên quay về bản trước bằng cách triển khai lại bản cũ của service: bên nhận cũ bỏ qua kiểu lạ. Trước khi quay về shop, đưa mọi phiên `ACTIVE` sang `LOCKED` với lý do `ROOM_INTERRUPTED` để đoạn tính phí đóng ở bằng chứng cuối; phiên chưa chốt được xử lý tiếp sau khi bản mới chạy lại. Kế hoạch này chưa được diễn tập.

## 12. Ma trận kiểm thử

| Ca                                                         | Kỳ vọng                                                                       | Issue      |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------- |
| Ghi sổ xong rồi mất phản hồi; dừng trước khi lưu kết quả   | Gửi lại cùng `requestId` không tạo bút toán thứ hai                           | #84        |
| Cùng `requestId` khác nội dung                             | `CONFLICT`, không đổi sổ                                                      | #84        |
| Hai tiệm cùng lúc cho một tài khoản thuê                   | Chỉ một phiên được ghi; bên kia nhận `ACCOUNT_BUSY`                           | #63        |
| Các ví dụ ở mục 3                                          | Đúng từng cent; tổng chỉ làm tròn một lần                                     | #63        |
| Worker phòng khởi động lại giữa đoạn; đồng hồ UTC bị chỉnh | Đoạn đóng ở bằng chứng cuối của `bootId` cũ; thời lượng theo `monotonicMs`    | #63, #718  |
| Bằng chứng đến muộn sau khi đoạn đóng                      | Không kéo dài đoạn, không thu thêm                                            | #63        |
| Shop không trả lời lease                                   | Game khóa ở `continueUntil`, lý do `AUTH_UNVERIFIED`, không tính phí lúc khóa | #63, #718  |
| Đăng nhập nơi khác khi sự kiện thu hồi đến muộn            | Máy khóa chậm nhất sau một độ dài lease; chốt tới mốc khóa                    | #557, #63  |
| Tiếp quản tab rồi tab cũ gửi lệnh                          | Lệnh epoch cũ bị từ chối; phiên thuê giữ nguyên                               | #558       |
| Khoản nạp đến cùng lúc hết giữ                             | Cộng một lần vào ví tiệm; chỉ mở lại nếu phiên còn giữ và máy còn gắn phiên   | #85, #63   |
| `OpenMachine` hết hạn chờ sau khi game đã mở               | Tra `GetMachineState`; không mở lần hai, không cấp máy khác                   | #63, #718  |
| Quyền license giảm khi có phiên đang chơi và đang giữ      | Phiên bắt đầu sớm giữ ô quyền; một ô không gán hai phiên                      | #568, #569 |
| Webhook PayOS lặp, đến muộn, đảo thứ tự                    | Kiểm trên sandbox, không kết luận từ fake                                     | #546, #62  |

## 13. Thứ tự triển khai

1. #84: sổ cái, `ReserveBalance`, `ExtendReservation`, `CaptureAndRelease`, `GetLedgerOperation`.
2. #557: `session.revoked` và `GetSessionState` ở identity.
3. #57 rồi #63: module phiên thuê ở shop, bảng trạng thái ở mục 8, lease ở mục 5.
4. #718: game phát bằng chứng, thi hành lệnh mở và khóa, khóa khi hết lease, trên room server của #67.
5. #62 rồi #85: nạp tiền và `credit.topped-up`.
6. #567, #568, #569: license và phân bổ.
7. #558: hộp thoại phiên bị thay và tiếp quản tab.
8. #570: bù quyền license.

## 14. Đã chốt khi review

Chủ dự án duyệt ngày 2026-12-07, ghi ở ADR-0066:

- Nơi quyết định phiên thuê đặt trong `services/shop` như mục 1.
- Độ dài lease 30 giây, cấu hình.
- Bằng chứng máy đi từ game sang shop bằng gRPC, shop trả lease; shop phát sự kiện sau khi ghi.
- Thu hồi phiên qua sự kiện `session.revoked` cộng tra `GetSessionState`; độ trễ khóa tối đa bằng độ dài lease.

## 15. Chưa kiểm

Mọi điều trên là thiết kế. Chưa có kết quả chạy cho shop, game, sổ cái hay luồng thu hồi. Hành vi PayOS chỉ kết luận sau #546 trên sandbox của #60.

## 16. Tệp hợp đồng và issue viết chúng

| Tệp trong `packages/contracts`     | Nội dung                                                                         | Issue                              |
| ---------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------- |
| `grpc/v1/payment.proto`            | `ReserveBalance`, `ExtendReservation`, `CaptureAndRelease`, `GetLedgerOperation` | #84                                |
| `grpc/v1/payment.proto`            | `GetShopEntitlements`                                                            | #567                               |
| `events/v1/payment.schema.json`    | `credit.topped-up`                                                               | #85                                |
| `events/v1/payment.schema.json`    | `license.granted`, `license.expired`                                             | #567                               |
| `grpc/v1/identity.proto`           | `GetSessionState`                                                                | #557                               |
| `events/v1/identity.schema.json`   | `session.revoked`                                                                | #557                               |
| `grpc/v1/shop.proto`               | `ReportMachineEvidence`                                                          | #63                                |
| `grpc/v1/game.proto`               | `OpenMachine`, `LockMachine`, `ReleaseMachine`, `GetMachineState`                | #63 viết, #718 hiện thực phía game |
| `events/v1/shop.schema.json`       | `rental.*`                                                                       | #63                                |
| `openapi/v1/shop.yaml`             | Bắt đầu thuê, xác nhận giá, xác nhận tự mở lại, kết thúc phiên                   | #63                                |
| `realtime/v1/protocol.schema.json` | `seat.locked`, `seat.resumed`, `balance.warning`, trường `rentalId`              | #63                                |
| `realtime/v1/protocol.schema.json` | Thông điệp tiếp quản tab và `controlEpoch`                                       | #558                               |

Issue đầu tiên cần một tệp thì tạo tệp đó; issue sau chỉ thêm phần của mình. Khi chưa có `services/game` (#67), #63 kiểm phía shop bằng game giả theo `grpc/v1/game.proto`.
