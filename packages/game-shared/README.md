# game-shared

Package dùng chung: luật chơi chạy giống nhau ở client và game server, không phụ thuộc Three.js hay trình duyệt.

- Stack: TypeScript, build ra ES module chạy trên Node và trình duyệt
- Milestone: M2
- Trạng thái: có di chuyển và va chạm, hộp va chạm lấy từ mô hình, nhịp mô phỏng cố định, giao diện kết nối phòng

Theo [ADR-0067](../../docs/decisions/ADR-0067-go-game-core-and-wasm.md), mô phỏng, di chuyển, va chạm, giữ chỗ và luật game chuyển sang `packages/game-sim` viết bằng Go. Gói này còn giữ `room-client`, `room-protocol` và lớp nạp bản WASM; các phần mô phỏng và luật TypeScript bên dưới được gỡ khi bản WASM thay được.

## Đấu lõi

`@netverse/game-shared/core-duel` là bản luật v0 hiện chạy, theo [luật đã duyệt](../../docs/wiki/product/first-game-rules.md) và #92. Không có DOM, Three.js, mạng hoặc dependency mới.

```ts
import {
  applyMove,
  chooseBotMove,
  createDuel,
  getResult,
  legalMoves,
} from '@netverse/game-shared/core-duel';

let state = createDuel(12);
const available = legalMoves(state);
const action = chooseBotMove(state);
if (action) state = applyMove(state, action);
const result = getResult(state);
```

- `createDuel(seed)` nhận số nguyên an toàn; seed chẵn cho A đi trước, seed lẻ cho B đi trước, kể cả số âm. Ngoài lựa chọn này không có ngẫu nhiên. `CORE_DUEL_RULES` công khai số ô, máu, tầm, sát thương và giới hạn lượt lấy nguyên từ luật v0.
- `DuelState` có `seed`, `turn`, số lượt đã dùng `turns.A/B`, hai `cores` và danh sách `pieces`. Toạ độ `{ x, y }` bắt đầu từ 0: `a1 = { x: 0, y: 0 }`, `d7 = { x: 3, y: 6 }`. ID `A-0`…`A-4` và `B-0`…`B-4` giữ thứ tự cận trái, cận phải, cơ động, xa trái, xa phải; thứ tự trái/phải theo cột bàn như bảng vị trí đầu.
- `DuelMove` là `{ type: 'pass' }` hoặc `{ type: 'unit', pieceId, to, attack? }`. `to` là ô cuối của một đường vuông góc còn trống trong tầm đi; không cần truyền lại đường. `attack` là ô quân/lõi địch sau khi đã đi. Có thể đứng yên để đánh hoặc không đánh, đi mà không đánh, hoặc nghỉ.
- `legalMoves(state)` chỉ sinh nước đúng luật, kể cả nghỉ, không trả nước nào khi ván đã kết thúc. Đường bắn tầm xa được xét trên bàn sau di chuyển: ô xuất phát vừa giải phóng không chặn đạn. Danh sách được xếp ổn định theo thứ tự quân, cột/hàng ô đích rồi cột/hàng mục tiêu.
- `applyMove` trả trạng thái mới, không sửa đầu vào; nước sai ném `RangeError`. Mỗi nước hợp lệ tiêu thụ một lượt của bên đang đi. Quân hết máu bị gỡ; lõi về không dừng ở không. `getResult` trả `null` khi còn chơi, hoặc `{ winner: 'A' | 'B' | null, reason }`, `winner: null` là hoà sau giới hạn lượt. Ưu tiên kết thúc ngay vì lõi/hết quân trước so điểm sau 40 lượt mỗi bên.
- `chooseBotMove` xét đánh lõi → hạ quân → đánh quân ít máu → ô gần lõi nhất theo Manhattan → nghỉ; phá thế ngang theo luật. Nước đứng yên không đánh cũng là nước hợp lệ trong nhóm so khoảng cách; bot không có thêm tiêu chí chiến thuật ngoài luật v0. Hết ván trả `null`.
- Trạng thái/nước đi qua JSON vẫn phát lại được. Giao diện và cầu Python dùng nguyên module này; không chép thuật toán. Dữ liệu trạng thái truyền vào phải là trạng thái hợp lệ từ bộ luật hoặc bản JSON của nó; API không phải bộ kiểm quyền của room server.

Các ca kiểm AC-1–AC-6 nằm ở `test/unit/core-duel.test.ts`: trạng thái đóng băng, phát lại qua JSON và 100 seed bot đấu bot, mỗi ván không quá 80 nước. AC-7 đối chiếu import/dependency và chạy kiểm ranh giới package.

## Di chuyển và va chạm

`@netverse/game-shared/movement` có hàm `stepPlayer(player, intent, obstacles, seconds)`:

- `player` là `{ x, z, yaw }` trên mặt sàn, đơn vị mét, `yaw` bằng 0 khi nhìn về +z.
- `intent` là `{ x, z, run }`, vector dài tối đa 1. Phím và cần ảo cùng đưa về vector này.
- `obstacles` là danh sách hộp `{ minX, maxX, minZ, maxZ }` song song với trục.
- Hàm trả về trạng thái mới và không sửa trạng thái cũ.

Người chơi là hình tròn bán kính `PLAYER_RADIUS`.

- Chạm tường thì trượt dọc tường, kể cả khi tường ghép từ nhiều hộp kề nhau.
- Khe hẹp hơn thân người thì không lọt qua.
- Quãng đi được chia thành các sải ngắn nên không xuyên tường mỏng.
- `seconds` lớn hơn `MAX_STEP_SECONDS` bị cắt về trần đó. `seconds` hoặc `intent` không phải số hữu hạn thì người chơi đứng yên.
- Đang lấn vào hộp, ví dụ vừa xuất hiện, thì được đẩy ra qua cạnh gần nhất.
- Vòng qua góc hộp có thể đi dài hơn quãng của một bước vài phần trăm.

## Hộp va chạm của tiệm

`collisionBoxes(placements, anchors)` đổi các điểm neo `collision_*` trong tệp mô hình thành danh sách hộp cho `stepPlayer`. Client và server gọi cùng hàm này nên hai bên chặn người chơi ở cùng một chỗ.

- `placements` là danh sách món đã đặt, mỗi món `{ part, position, yaw }` với `position` là `[x, y, z]`. Đây là hình dạng món đặt mà `shopPlan` của `game-assets` trả về; có nhiều danh sách thì nối lại rồi đưa vào.
- `anchors` là kết quả `kitAnchors` của từng tệp mô hình gộp lại: theo tên món, rồi theo tên điểm neo, mỗi điểm neo có `position` là tâm hộp tính từ gốc món và `scale` là nửa kích thước hộp.
- Món xoay 90 độ thì hộp đổi chiều rộng và chiều sâu. Món xoay lệch góc vuông cho hộp song song trục bao quanh hộp đã xoay, nên chặn rộng hơn hình thật một chút.
- Độ cao bị bỏ qua: mọi hộp đều chặn từ sàn lên.
- Món không có điểm neo va chạm, hoặc không có tên trong `anchors`, thì không sinh hộp và không báo lỗi. Gộp thiếu một tệp mô hình vì thế cho ra tường đi xuyên được; nơi gọi phải gộp đủ.
- Số đo không hữu hạn hoặc nửa kích thước không dương thì ném `TypeError` kèm tên món.
- Cạnh hộp được làm tròn tới phần triệu mét. Với món đặt theo góc vuông, mọi máy ra cùng một số; góc lệch thì có thể chênh một phần triệu mét giữa các máy.

## Ngồi máy

Luật chọn máy mà client và phòng phải hiểu giống nhau nằm ở `seating`:

- `seatIdOf(station)` đặt tên máy theo thứ tự cụm máy trong tiệm, đếm từ một: `seat-1`, `seat-2`.
- `withinSeatReach(point, footprint)` cho biết người đứng ở `point` có với tới cụm máy có vùng `footprint` hay không. Tầm với `SEAT_REACH` bằng thân người cộng 20 cm, đo từ mép vùng.
- `gapToBox(box, point)` là khoảng hở từ một điểm tới một hộp trên sàn, bằng 0 khi điểm nằm trong hộp.

Client dùng luật này để hiện gợi ý; phòng dùng nó để từ chối yêu cầu ngồi với lý do `too_far`.

## Nhịp mô phỏng cố định

`@netverse/game-shared/simulation` tách luật chơi khỏi tốc độ khung hình. Luật chạy `TICK_RATE` nhịp mỗi giây, mỗi nhịp dài đúng `TICK_SECONDS`, nên máy 144 Hz và máy 20 Hz ra cùng một trạng thái sau cùng số nhịp.

- `createSimulation(state)` tạo mô phỏng.
- `advanceSimulation(simulation, frameSeconds, step)` gọi mỗi khung hình và trả mô phỏng mới. Hàm `step(state, seconds, tick)` được gọi đủ số nhịp đã tới hạn, `tick` đếm liền mạch từ 0; thời gian dư cộng dồn sang khung sau.
- Mô phỏng trả về có `previous`, `current` và `alpha` (0 đến dưới 1) để vẽ giữa hai nhịp bằng `interpolatePlayer(previous, current, alpha)`. Hướng nhìn quay theo cung ngắn nhất.
- Khung hình đứng lâu chỉ chạy bù tối đa `MAX_TICKS_PER_FRAME` nhịp, phần còn lại bỏ. Máy dưới 6 khung hình mỗi giây vì thế chạy chậm hơn thời gian thật.
- `step` ném lỗi thì cả khung hình đó không được ghi nhận; đừng gửi thông điệp từ trong `step`.

## Kết nối phòng

Client nói chuyện với phòng qua `createRoomClient(connection)` trong `@netverse/game-shared/room-client`. Room server giả và game server thật cùng cắm vào bằng một `connection` có ba hàm:

- `send(text)`: gửi một thông điệp dạng JSON; ném lỗi nếu chưa gửi được.
- `listen(onText)`: đăng ký nhận thông điệp, trả về hàm huỷ đăng ký.
- `close()`: đóng kết nối. Client là bên giữ kết nối và gọi hàm này đúng một lần.

Client có `join`, `move`, `requestSeat`, `leaveSeat`, `subscribe`, `close`. Sau `close()` thì `close()` gọi lại không làm gì, các hàm còn lại ném lỗi.

`room()` trả trạng thái phòng:

- `tick`: nhịp của server, bằng -1 khi chưa nhận gì.
- `players`: người chơi theo `playerId`, mỗi người là `{ playerId, x, z, yaw, seatId }`, cùng hình dạng với `stepPlayer` và `interpolatePlayer`.
- `seats`: máy đang bận và người đang ngồi, luôn khớp với `seatId` của từng người.
- `denied`: lần bị từ chối máy gần nhất, được gỡ lúc xin máy lần nữa.
- `error`: lỗi gần nhất từ server, được gỡ lúc nhận snapshot kế tiếp.

Thông điệp hỏng không làm đổi trạng thái và được đếm ở `rejected()`.

Người nghe đăng ký bằng `subscribe`:

- Được báo sau mỗi thông điệp server được áp, kể cả thông điệp lặp lại nội dung cũ. Thông điệp bị bỏ (hỏng, delta cũ, cấp máy cho người không có trong phòng) thì không báo.
- Thay đổi phát sinh giữa một lượt báo được xếp hàng: mọi người nghe thấy đủ từng trạng thái, đúng thứ tự.
- Người nghe ném lỗi thì các người nghe còn lại vẫn được báo, sau đó lỗi được gom vào một `AggregateError` có thông điệp `Room listeners failed`. Lỗi gửi của `connection` thì ném nguyên dạng.

Người chơi trên đường truyền không có khoá `seatId` được hiểu là không ngồi máy nào.

Thông điệp theo giao thức nháp `packages/contracts/realtime/v1/protocol.schema.json`. Phần dựng và đọc thông điệp nằm ở `@netverse/game-shared/room-protocol`.

Chưa có, sẽ bổ sung lúc ghép game server thật:

- Trạng thái kết nối (đang mở, đã rớt) và nối lại.
- `playerId` của chính mình: giao thức nháp chưa có hồi đáp cho `join`.
- Đối chiếu vị trí client tự tính với vị trí server trả về. `move` hiện gửi vị trí do client tính; nếu game server thật tự tính vị trí từ ý định di chuyển thì `move` và giao thức phải đổi.

## Chạy test

```
pnpm --filter @netverse/game-shared test
pnpm --filter @netverse/game-shared lint
pnpm --filter @netverse/game-shared build
```

Trước khi thêm mã vào đây, đọc [chuẩn thành phần](../../docs/wiki/engineering/component-standard.md).
