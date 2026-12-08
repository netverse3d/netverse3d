# Bộ ghép toà phức hợp — kiểm lại #251

Lượt này hoàn thiện mối ghép và đưa ba công thức đã có vào cùng `buildTower` của #480 để duyệt khối xám. Giữ đóng góp PR #475 và tỷ lệ đã chốt ngày 29/11/2026. Issue #251 được mở lại ngày 06/12: lần chốt cũ không thay cho nghiệm thu toàn công trình theo hợp đồng mới. Chưa đánh dấu xong #251, chưa chuyển sang thêm vật liệu, đồ trang trí hay ánh sáng mới.

## Kết quả kiểm nguồn cũ

- Có đủ planner, mô hình bốn mặt, sân mái và tum; ảnh nhà ống dạng lát mặt tiền không chứng minh tower cũng thiếu thân.
- Lab gọi `buildTower` và `mergeGeometries` nhưng thiếu import, khiến bộ tầm trung lỗi `buildTower is not defined`. Ba bộ tower vẫn clone từng module, chưa dùng đường lắp tối ưu.
- Lab bỏ atlas mặt tiền của #478. `shopMaterials` trả vật liệu decal trong suốt khi không có atlas; bản xa vì thế trông như chồng các sàn rỗng. Danh mục đã gắn atlas; đây là lỗi đường xem trong lab.
- Bề rộng mặt đứng 3,9 m trên bước 4 m để hở khoảng 10 cm giữa module; sân mái 3,98 m cũng hở ở mối ghép. Nguồn `hero_towers.py` nay cho mặt đứng và mái phủ đủ bước 4 m, giữ góc bo, số tầng và số tam giác. Sàn nằm trong lớp mặt đứng để tránh mặt đầu sàn trùng mặt đầu tường. Băng sàn góc bo nối với kính và kín ở chỗ tiếp tầng.

`tower-volumes.test.mjs` đọc tam giác thật từ GLB, lắp bằng `buildTower`, bắn tia từ ngoài vào bốn mặt ở từng tầng và từ trên xuống từng ô mái. Tia ở hai phía mối ghép cách mép 1 mm tránh sai số dấu phẩy động ngay trên cạnh tam giác; đây không phải dung sai để chấp nhận khe 1 mm. Test đã đỏ trên bản cũ ở mối nối `[2, 2, -4]`. Bounds và hai LOD đều được kiểm. Đây là kiểm hình học tại các mẫu, không chứng minh mesh kín nước hay thay cho duyệt bằng mắt.

## Công thức và API bàn giao

`runtime/tower-plan.mjs` là nguồn công thức `TOWER_EXAMPLES`; không viết lại thuật toán cho lab hoặc #256. Mỗi ô ngang/cao 4 m. `origin` là tâm ô đầu tiên ở chân đế; mặt có sảnh ở phía −Z. Footprint chiếm từ `origin.x/z − 2` đến `origin.x/z + 4 × (width/depth − 1) + 2`. Phần khung có thể nhô vài mm theo bounds thật của module.

| Công thức                   | Đế (ô × ô × tầng) | Thân trên đế                      | Cao cả tum, đo GLB | Footprint đế |
| --------------------------- | ----------------- | --------------------------------- | -----------------: | ------------ |
| Tháp 20 tầng trên đế 3 tầng | 6 × 5 × 3         | 4 × 3 × 20, lùi 1 ô hai chiều     |            95,95 m | 24 × 20 m    |
| Hai tháp chung khối đế      | 8 × 5 × 2         | Hai thân 3 × 3, cao 14 và 18 tầng |            83,95 m | 32 × 20 m    |
| Tháp góc bo                 | 5 × 5 × 3         | 3 × 3 × 16, lùi 1 ô hai chiều     |            79,95 m | 20 × 20 m    |

```js
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOWER_EXAMPLES, towerPlan } from './runtime/tower-plan.mjs';
import { buildTower, disposeTower } from './runtime/tower-assembly.mjs';
import { kitFacadeTexture } from './runtime/facade-look.mjs';
import { kitLightmap, shopMaterials } from './runtime/three-shop.mjs';

const recipe = { ...TOWER_EXAMPLES[0], origin: [40, 0, 24] };
const materials = shopMaterials(THREE, paletteRecipe, paletteRows, {
  lightmap: kitLightmap(towerKitScene),
  facade: kitFacadeTexture(towerKitScene),
});
const building = buildTower(THREE, towerKitScene, recipe, materials, {
  slots: towerKitConfig.slots,
  mergeGeometries,
  lod: 'auto',
});
scene.add(building);
const placements = towerPlan(recipe);
scene.remove(building);
disposeTower(building);
```

`THREE`, scene, kit đã nạp, cấu hình kit, công thức màu và tên hàng màu do bên gọi cung cấp. `placements` là dữ liệu `[part, [x, y, z], yaw]` để kiểm/đăng ký, không lắp lần nữa cạnh `building`. Gốc trong recipe chỉ áp một lần. Các mesh nguồn và vật liệu dùng chung do bên gọi giữ vòng đời; `disposeTower` chỉ huỷ hình học gộp/instance thuộc bộ ghép. #542/#256 nhận công thức và API này để tích hợp; lượt này không sửa map, schema, district builder hay viewer #640.

`litRatio` trong recipe chọn biến thể mẫu cửa a/b; không phải tỷ lệ số ô sáng của shader. Tỷ lệ ánh sáng mặt tiền vẫn do hệ #478 cung cấp, mặc định một phần ba. LOD tự đổi theo khoảng cách tới bounds ở 48 m, giữ hysteresis 5% của #480; không đo khoảng cách tới tâm tháp cao.

## Xem và đo lại

```sh
pnpm assets:library
node packages/game-assets/tools/measure-towers.mjs --complex
node --test packages/game-assets/tools/tower-volumes.test.mjs
node packages/game-assets/tools/review-towers.mjs /duong-dan/ngoai-repo/tower-review
```

Lệnh review tự mở server ở `PORT` (mặc định 4173, phải còn trống), dùng Chrome và helper CDP có sẵn, ghi ảnh và `review.json` vào thư mục đầu ra. Chạy với Node 22 theo repo. Không có phụ thuộc mới. Lệnh đo không có `--complex` vẫn đo ba toà tầm trung như #480; không nhầm ngân sách tầm trung thành ngân sách cho tháp 20 tầng.

Mở `lab.html?set=Tháp%2020%20tầng%20trên%20đế%203%20tầng&look=graybox&lod=near&spin=0`. Đổi `set` sang hai tên còn lại trong bảng. Các tham số:

| Tham số                        | Kết quả                                                       |
| ------------------------------ | ------------------------------------------------------------- |
| `look=graybox`                 | Vật liệu xám chuẩn phòng ánh sáng, giữ nhân vật tham chiếu    |
| `view=front/side/back/top/iso` | Các mặt và toàn cảnh                                          |
| `view=pedestrian`              | Camera cao 1,65 m, trong dải 1,35–1,8 m của C1                |
| `lod=near/far`                 | Cố định một LOD cho cả toà; bỏ tham số để tự đổi              |
| `lighting=street-night`        | Preset phố đêm hiện có, không tự thêm đèn                     |
| Bật Xoay                       | Quay quanh toàn công trình; script chụp thêm một vòng đủ 360° |

Nhà thấp cạnh tháp vẫn là bộ mặt tiền `shopfront/storey/roof` trên staging, đã quay mặt về camera so tỷ lệ. Chưa phải vỏ nhà hoàn chỉnh của PR #691 (#181). Ảnh này không được dùng để nghiệm thu nhà ống hay kết luận AC-2 đã đủ bằng chứng toàn công trình bên cạnh.

`view=lobby` hoặc nút **Cận sảnh** đưa camera đến gần cửa chính ở cao độ 1,65 m để đọc các lớp khung, cửa và tường. Hai nút tầm người/cận sảnh chỉ hiện với ba bộ tower.

Mặc định script dùng SwiftShader; trên Windows có thể đặt `CHROME_ANGLE=d3d11` để dùng backend Direct3D. JSON đầu ra ghi backend đã chọn. Vòng quay được giữ cố định từng góc 30° trong lúc chụp, tránh lệch góc khi máy render chậm; đây là chuỗi góc xem, không phải phép đo tốc độ quay hoặc FPS.

## Ảnh khối xám ngày 07/12/2026

Ba bảng ghép dưới gồm chéo, trước, hông, sau, trên và tầm người. Ảnh chụp từ lab thật, cắt phần canvas và thu nhỏ 50%; ảnh cận sảnh nằm riêng để đọc cấu tạo. Chưa có comment duyệt khối xám cho hợp đồng mở lại.

![Tháp 20 tầng trên đế 3 tầng ở sáu góc, chờ duyệt](./tower-buildings/tower-1-gray.png)

![Hai tháp chung khối đế ở sáu góc, chờ duyệt](./tower-buildings/tower-2-gray.png)

![Tháp góc bo ở sáu góc, chờ duyệt](./tower-buildings/tower-3-gray.png)

![Cận sảnh của ba công thức ở vật liệu xám](./tower-buildings/lobbies.png)

![Vòng quay kiểm toàn công trình, chưa phải nghiệm thu mỹ thuật](./tower-buildings/turntable.gif)

![Bản xa trong studio và tầm người dưới preset phố đêm](./tower-buildings/lod-night.png)

Ảnh phố đêm ở tầm người có cửa sáng. Ở góc toàn cảnh, camera cách toà hơn 200 m trong khi sương của preset phố đêm kết thúc ở 90 m (`OUTDOOR_LIGHTING.fog`), nên hình chìm trong sương. Không dùng ảnh đó để đánh dấu đạt ánh sáng xa; phần xử lý/duyệt ánh sáng còn ở AC-4 sau duyệt khối.

[Dữ liệu 43 ảnh, bounds, camera, chi phí từng LOD và dấu vân tay nguồn/GLB](./tower-buildings/review.json) ghi cả bộ tầm trung: 9.672/16.848/22.788 tam giác gần, mỗi toà 9 lần vẽ. Mở lại thư viện bằng script review để lấy ảnh gốc 1.600 × 1.000. Ảnh Chrome headless (D3D11 trong lượt này) không thay số đo GPU/điện thoại của #107.

## Ngân sách và giới hạn nghiệm thu

| Công thức                              | Tam giác gần | Tam giác xa | Lần vẽ gần/xa |
| -------------------------------------- | -----------: | ----------: | ------------: |
| Tháp 20 tầng/đế 3 tầng                 |       34.568 |       2.024 |       15 / 15 |
| Hai tháp chung khối đế                 |       45.808 |       2.580 |       15 / 15 |
| Tháp góc bo                            |       76.136 |       9.648 |       13 / 13 |
| Tổng ba công thức, chưa cắt khung nhìn |      156.512 |      14.252 |       43 / 43 |

Các số chỉ tính công trình, không cộng nhân vật, nhà tham chiếu, sàn/lưới hỗ trợ, hậu xử lý hoặc LOD ẩn. Bảng riêng các toà trong lab cũng tách các phần đó. Bộ đếm góc dưới đọc đúng pass cảnh; nó có thể thấp hơn tổng hình học vì cắt khung nhìn. Đây không phải số FPS trên thiết bị thật.

Nguồn ngân sách là [#239](https://github.com/netverse3d/netverse3d/issues/239) và [bảng hiệu năng](./performance-budget.md): 250.000 tam giác/300 lần vẽ cho cả khu, 12.000 tam giác/ô phân bổ. Cả ba toà cùng hiện ở bản gần sẽ dùng 62,6% ngân sách tam giác khu, chưa có đường, xe, người hay các bộ khác; không thể suy ra khu đã đạt ngân sách chỉ từ bảng này. Trần 25.000/5.000 tam giác và 12 lần vẽ của #480 áp cho công thức tầm trung, vẫn được test cũ kiểm. Không tăng hoặc tự đặt trần tower trong lượt này.

| Mã mỹ thuật | Bằng chứng hiện có                                               | Trạng thái                              |
| ----------- | ---------------------------------------------------------------- | --------------------------------------- |
| H1          | Khung, tường, cửa lõm từ #478; ảnh xám cận cảnh                  | Chờ duyệt                               |
| H2          | Đế lùi, sân mái, băng tầng kỹ thuật; ba công thức                | Chờ duyệt                               |
| H3          | Sửa khe module, test bốn mặt/mái trên GLB thật; kiểm mặt trùng   | assets:check qua; chờ duyệt             |
| H4          | Toàn cảnh ba dáng, một vòng quay                                 | Chờ duyệt                               |
| H7          | Atlas đã nối lại vào lab, ô kính ở bản gần/xa                    | Chờ duyệt                               |
| V1–V4       | Tái dùng vật liệu cũ, chưa nâng lớp vật liệu trong bước khối xám | Chưa nghiệm thu                         |
| A7          | Dùng hệ #478, ảnh preset phố đêm để kiểm lỗi hiển thị            | Chưa nghiệm thu ánh sáng                |
| B1          | Ba công thức khác nhau và nhà thấp/nhân vật tham chiếu           | Chờ duyệt; nhà hoàn chỉnh còn ở PR #691 |
| B2–B5       | Bố cục toàn khu, đồ phố và đường chân trời                       | Thuộc #256, không nghiệm thu ở đây      |

Ảnh phố đêm chỉ đối chiếu những gì đã có. Theo hợp đồng #251 và [ADR-0044](../../decisions/ADR-0044-recognizable-landmarks-and-city-art-review.md), phải có comment duyệt khối xám trước khi nâng lớp tiếp theo và comment duyệt trực quan trước khi merge. Không bật tự merge.
