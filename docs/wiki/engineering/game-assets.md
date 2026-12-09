# Tài sản 3D

Người thêm một món hoặc biến thể mới bắt đầu ở [Thêm một thành phần 3D](./add-component.md); trang đó có thứ tự khai báo, xuất, soi và bảng kiểm trước PR.

Hai tháp #479 dùng hệ mặt tiền chung, LOD và sương theo chiều cao; nguồn số đo và giới hạn kiểm chứng nằm ở [Tỷ lệ và mặt tiền hai tháp](./landmark-proportions.md).

Nhân vật và đồ vật nằm ở `packages/game-assets`. Lý do chọn cách làm này ở [ADR-0015](../../decisions/ADR-0015-blender-sources-as-master.md).

Ngân sách cho hẻm và khu thành phố, phép đo instancing và quy ước LOD nằm ở [ngân sách hiệu năng thành phố](./performance-budget.md). Tiêu chí mỹ thuật cho hình khối, vật liệu, ánh sáng, mặt đường, xe và thời tiết nằm ở [tiêu chí mỹ thuật thành phố](../product/art-criteria.md) (kèm bảng kiểm duyệt mô hình và cảnh).

Bộ vỏ và công thức nhà ống hoàn chỉnh của #181, trạng thái khối xám, cách đối chiếu các mặt và đo riêng công trình nằm ở [Nhà ống có thể tích](./row-houses.md).

Hàm dựng khung, cửa kính lõm và lam dọc dùng chung, vật liệu kính cùng atlas cho LOD xa nằm ở [mặt tiền dùng chung](./facades.md). Mật độ nướng của công trình theo [chuẩn mật độ lightmap](#chuẩn-mật-độ-lightmap).

## Xem những gì đã có

[Thư viện 3D](https://netverse3d.github.io/netverse3d/game-assets/library/) cho xem nhân vật với 24 hành động, 12 biểu cảm, bản có và không phụ kiện, con hẻm Sài Gòn, bộ sưu tập các hướng đã thử và tiệm mẫu. Xem tại máy bằng `pnpm assets:library`, rồi mở `http://localhost:4173/library/`. Máy cần có mạng vì trang tải three.js và phông chữ từ CDN.

Thư viện mở ra ở trang Tổng quan, chia mục theo loại tài sản: Nhân vật, Món đồ, Phòng, Phố, Tiệm mẫu, Soi lỗi và Lưu trữ. Thanh mục, bộ màu, kiểu chữ, thẻ và nút dùng chung nằm ở `library/shared/`; danh sách mục khai trong `library/shared/sections.json`, chữ trên khung nằm ở `library/shared/text.json`. Mỗi mục mang một nhãn: đã dựng lại theo khung mới, còn mở trang cũ, hoặc sắp có. Mục còn trang cũ khai các trang con của nó trong `pages` và được mở bên trong khung qua `library/view.html?section=<mục>&page=<số>`, nên thanh mục không bao giờ biến mất; trang cũ vẫn mở riêng được bằng đường dẫn gốc của nó.

Mỗi bộ mô hình trong `assets.config.json` thuộc đúng một mục của thư viện, khai ở trường `kits` của mục đó trong `sections.json`: Món đồ giữ bộ bàn máy và góc console, Phòng giữ module phòng và biển hiệu, Phố giữ bộ đường phố. Ba mục này dùng chung một trang danh mục, `library/catalog.html?section=<mục>`, vẽ mọi món của các bộ thuộc mục: đổi bộ màu tiệm, lọc theo bộ, tìm theo tên, so số tam giác của từng món với mức trần của ô; bộ màu phím và LED chỉ hiện ở mục có bàn phím. Trang Tổng quan có bảng chỉ mục liệt kê từng bộ kèm mục chứa nó. Thêm một bộ mô hình mới thì phải thêm nó vào `kits` của một mục và đặt tên tiếng Việt cho bộ và các ô của nó trong `text.json`; test `tools/library-index.test.mjs` sẽ đỏ nếu thiếu. Mục đã dựng lại khai trang mới ở `href`; các trang cũ còn cần của nó vẫn nằm trong `pages` và hiện thành dãy thẻ cạnh trang mới. Tham số riêng của trang cũ đi kèm địa chỉ khung, ví dụ `view.html?section=parts&part=mic_b&spin=0` mở đúng món đó trong trang soi.

Mục có nhiều trang đã dựng lại khai chúng ở trường `views` trong `sections.json`; các trang đó hiện thành dãy thẻ mở thẳng. Mục Tiệm mẫu có hai trang như vậy, `library/shop.html` và `library/showcase.html`. Một trang đã dựng lại không mang bảng kiểu riêng: nó nạp `shared/gallery.css`, có `aside#nav` cùng khối đầu trang, và gọi `shared/page-head.mjs?section=<mục>&view=<số>` để vẽ thanh mục và dãy thẻ; test trong `tools/library-gallery.test.mjs` giữ luật này.

Mục Nhân vật (`library/characters.html`) nạp `player.glb` và bản nhẹ `player-lod.glb`, mặc đồ bằng đúng `createActorLook` của game, và cho chọn từng hành động, từng biểu cảm (các hành động có tiền tố `ex_`), bật tắt kính, tai nghe, ba lô, bộ xương và bản nhẹ. Khuôn mặt đi kèm mỗi hành động và đồ cầm tay khai ở `library/shared/characters-data.mjs`; bảng số tam giác so từng phần với mức trần trong `assets.config.json`. Thêm hành động hay biểu cảm mới thì thêm tên tiếng Việt vào `text.json`, test `tools/library-characters.test.mjs` sẽ đỏ nếu thiếu. Trang cũ nhiều tab `studio.html` còn mở được ở thẻ phụ của mục, và ba tab bản phác của nó nằm ở mục Lưu trữ, mục duy nhất còn dùng trang cũ.

Mục Soi lỗi (`library/checks.html`) dựng một bàn máy lắp đủ món bằng đúng `stationPlan` và `buildShop` mà game dùng, rồi đặt nhân vật ngồi tại vị trí ghế cộng điểm neo `seat_anchor`, cùng phép tính với `shopSeats` của game. Trang cho đổi bộ màu tiệm, mẫu của từng ô và hành động ngồi, có sáu góc nhìn bám vào bàn máy, bật tắt được nhân vật, hộp va chạm, điểm neo và khung xương. Bảng Số đo đọc khoảng hở theo từng khung hình: cổ tay tới mặt phím hoặc mặt bàn, mũi chân tới sàn, xếp ba mức lún, chạm, hở; tay đặt ngoài bàn thì ghi là không đặt trên bàn. Trạng thái nằm trên địa chỉ, ví dụ `checks.html?recipe=bien-sau&speaker=b&clip=sit_idle&view=feet&play=0`, nên gửi được đúng cảnh đang soi. Phần tính toán nằm ở `library/shared/checks-data.mjs` và có test riêng.

Hai luật rút ra từ trang này. Đế sao của ghế phải có một chân chĩa thẳng về phía bàn, để nó lọt vào khe giữa hai bàn chân; vùng đặt chân tính từ điểm neo `seat_anchor` và có test đo trên mô hình ghế thật (`footZoneHits`). Nhân vật bỏ ba lô ở mọi hành động ngồi vì ba lô nhô ra sau hông hơn ba mươi phân và sẽ xuyên qua lưng ghế; luật nằm ở `wearsBackpack` trong `runtime/actor-look.mjs`, game và trang Soi lỗi cùng gọi.

Ngồi và rời máy chạy theo một trình tự chung ở `runtime/seat-motion.mjs`, game và trang Soi lỗi cùng gọi. Lúc ngồi: ghế trượt ra khỏi bàn 0,24 m, nhân vật bước vào chỗ đã lùi và chạy `sit_down` ở đó để tay và đầu gối không kẹt vào mép bàn, rồi ghế cùng nhân vật trượt vào sát bàn và chuyển sang `typing`. Lúc nhân vật còn đứng, ghế lùi thêm 0,12 m so với chỗ nhân vật để ống chân không dính vào mép trước của đệm; khoảng đó khép lại trong lúc ngồi xuống và mở ra trong lúc đứng dậy. Lúc rời máy thì ngược lại: trượt ra, chạy `stand_up`, nhân vật bước về chỗ đứng trước lúc ngồi; ghế để ngoài cho tới lúc người chơi đi xa hơn 0,8 m rồi mới trượt về, để không đẩy xuyên qua họ. Trong game, `src/game/seat-drive.ts` giữ và thả người chơi theo trình tự này, còn `placeInstance` trong `runtime/three-shop.mjs` dời đúng chiếc ghế của máy đó. Chỉ trình tự này được chọn hành động cho nhân vật lúc ngồi: `src/scene/clip-track.ts` không tự chuyển hành động lúc một hành động chạy một lần kết thúc, và chạy lại hành động đó từ đầu mỗi lần nó được chọn lại. Trong trang Soi lỗi, chọn Ngồi xuống hoặc Đứng dậy sẽ lặp lại cả trình tự.

Hành động `sit_idle` đặt hai tay lên bàn: các xương tay của nó lấy tư thế ở khung đầu của `typing`, còn thân và đầu giữ nhịp thở riêng. Đổi tư thế tay của `typing` thì sửa lại `sit_idle` cho khớp trong `source/clips.blend` rồi xuất lại nhân vật.

Trang cũ nhiều tab giờ là `library/studio.html`. Tab Hành động của nó dùng đúng mô hình trong `exported/`, nên xuất xong tải lại trang là thấy. Các tab phố Sài Gòn, bộ sưu tập, xưởng và tiệm là bản phác để chốt hướng, gồm hình khối dựng bằng mã và hai mô hình thử nghiệm trong `library/models/`, chưa phải tài sản chính thức, và được xếp vào mục Lưu trữ. Thư viện chỉ để xem; game thật viết trong `apps/web-3d`.

## Bốn nguyên tắc

1. Tệp `.blend` trong `source/` là bản gốc. Mọi sửa đổi làm trong Blender.
2. Không sửa tay `exported/`. Chỉ lệnh xuất mới ghi vào đó.
3. Mỗi tệp `.blend` chỉ một người sửa tại một thời điểm, vì không gộp được như mã.
4. `assets.config.json` là hợp đồng giữa người làm 3D và người viết mã.

## Tệp gốc

| Tệp                     | Chứa                                                                                                               | Mở khi cần                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| `character-base.blend`  | Bộ xương `rig`, thân `body`                                                                                        | Sửa dáng người, áo, quần, giày, mặt                     |
| `clips.blend`           | 36 clip chuyển động                                                                                                | Sửa hoặc thêm chuyển động                               |
| `hair-default.blend`    | Tóc `hair`                                                                                                         | Nặn lại tóc                                             |
| `accessories.blend`     | `glasses`, `headset`, `backpack`, `cup`, `crate`                                                                   | Sửa phụ kiện và đồ cầm tay                              |
| `props-station.blend`   | Bàn máy liền khối `station`, bản cũ còn dùng cho thư viện                                                          | Không sửa nữa, sẽ thay bằng bộ ô đồ                     |
| `parts-station.blend`   | Mười ô đồ của bàn máy: `desk`, `monitor`, `keyboard`, `mouse`, `mat`, `headset`, `mic`, `speaker`, `chair`, `case` | Sửa một món hoặc thêm biến thể                          |
| `environment-kit.blend` | Module phòng: `floor`, `wall`, `corner`, `door`, `window`, `ceiling`, `light`, `marker`                            | Sửa hoặc thêm module phòng                              |
| `parts-signs.blend`     | Bộ biển hiệu: biển ngang `sign`, biển vẫy `blade`, biển dọc `tower`, biển nóc nhà `rooftop`                        | Sửa hoặc thêm biển hiệu (REQ-040)                       |
| `parts-skyline.blend`   | Đường chân trời gợi hình TP.HCM làm nền xa: `landmark_a`, `bridge_a`, `highrise_a`, `highrise_b`, `highrise_c`     | Sửa mô hình nền xa (REQ-039, ADR-0014)                  |
| `parts-vehicles.blend`  | Bộ xe cộ Sài Gòn: xe máy `motorbike` (`a` xe số, `b` xe ga) và ô tô `car` (`a` sedan, `b` MPV 7 chỗ)               | Sửa hoặc thêm xe cộ (REQ-039)                           |
| `parts-traffic.blend`   | Bộ giao thông: `signal`, `walk`, `roadsign` (`a`, `b`, `c`), `streetlight` (`a`, `b`), `camera`                    | Sửa hoặc thêm hạ tầng giao thông (REQ-042)              |
| `parts-furniture.blend` | Bộ tiện ích phố: `shelter`, `bench`, `railing`, `bollard`, `binpair`, `cabinet`, `hydrant`, `manhole`, `adpillar`  | Sửa hoặc thêm tiện ích đường phố lớn (REQ-042)          |
| `parts-river.blend`     | Bộ sông và cầu: `water`, `quay`, `quaystep`, `pier`, `deck`, `pylon`, `ramp`                                       | Sửa hoặc thêm hạ tầng sông và cầu (REQ-042, Issue #254) |
| `parts-road.blend`      | Bộ đường lớn và nút giao: `lane`, `median`, `verge`, `mark`, `junction`, `crossing`, `kerb_corner`, `island`       | Sửa đường lớn hoặc nút giao (REQ-042, Issue #247, #248) |

Đồng Xèng dùng `parts-credit-coin.blend` làm nguồn trung gian. Chạy `pnpm assets:generate parts-credit-coin` để sinh lại từ `pipeline/credit_coin.py`, rồi chạy `pnpm assets:export`. Bộ `credit-coin.glb` giữ vật liệu đồng thau khi xem trong thư viện. Mặt trước dập chữ N bằng hình học, mặt sau tạo dấu dập XÈNG và NETVERSE theo vành qua bản đồ pháp tuyến và sắc độ do `pipeline/credit_coin_finish.py` sinh. Bộ khai `libraryOnly`, nên công thức tiệm không chọn biến thể Xèng. Trần 800 tam giác nằm ở `assets.config.json` theo quyết định trong [#760](https://github.com/netverse3d/netverse3d/issues/760).

Đối tượng tên `guide_...` là khung dây để canh khoảng cách. Chúng không được xuất ra.

Có hai loại tệp gốc (ADR-0018). Nhân vật, clip, tóc, phụ kiện và `props-station.blend` dựng tay trong Blender nên `.blend` là gốc. Bộ ô đồ bàn máy, module phòng và cảnh tiệm giới thiệu sinh từ script Python chạy trong Blender, nằm ở `packages/game-assets/pipeline/`; với chúng, script là gốc, còn `.blend` là kết quả trung gian được commit để lệnh xuất và Git LFS làm việc như cũ, không sửa tay. Tệp nào sinh từ script thì khai `generator` ngay cạnh `source` trong `assets.config.json`; tệp không có `generator` là dựng tay.

| Tệp gốc                   | Script                           | Thư viện dùng chung                                                                                                 |
| ------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `parts-station.blend`     | `pipeline/make_station_hero.py`  | `hero_kit.py` (HeroPart, loft, cage, bake), `hero_station.py`, `hero_desks.py`, `hero_chair.py`, `hero_mic_boom.py` |
| `parts-signs.blend`       | `pipeline/make_sign_kit.py`      | `hero_signs.py`, `hero_kit.py`                                                                                      |
| `environment-kit.blend`   | `pipeline/make_room_kit.py`      | `hero_kit.py`                                                                                                       |
| `parts-skyline.blend`     | `pipeline/make_skyline_kit.py`   | `hero_skyline.py`, `hero_kit.py`                                                                                    |
| `parts-vehicles.blend`    | `pipeline/make_vehicle_kit.py`   | `hero_vehicles.py`, `hero_kit.py`                                                                                   |
| `parts-traffic.blend`     | `pipeline/make_traffic_kit.py`   | `hero_traffic.py`, `hero_kit.py`                                                                                    |
| `parts-furniture.blend`   | `pipeline/make_furniture_kit.py` | `hero_furniture.py`, `hero_kit.py`                                                                                  |
| `parts-river.blend`       | `pipeline/make_river_kit.py`     | `hero_river.py`, `hero_solid.py`, `hero_kit.py`                                                                     |
| `parts-road.blend`        | `pipeline/make_road_kit.py`      | `hero_road.py`, `hero_solid.py`, `hero_kit.py`                                                                      |
| `showcase-tim-neon.blend` | `pipeline/make_showcase.py`      | `pipeline/showcase_plan.mjs` sinh `showcase-plan.json` từ công thức và điểm neo của hai bộ đã xuất                  |

`pnpm assets:generate` chạy mọi generator theo thứ tự trong config; thêm tên tệp gốc để chạy một cái, ví dụ `pnpm assets:generate environment-kit`. Lệnh ghi `.blend` vào `source/`, sau đó vẫn phải `pnpm assets:export`. Script trong `pipeline/` không được chứa đường dẫn tuyệt đối tới máy ai (có test chặn), không mang ảnh hay mô hình tham chiếu của bên khác vào repo, và theo cùng luật không chú thích như mã khác. `pipeline/render_part.py` render một món từ tệp `.blend` ra bốn góc để nghiệm thu ngoài trình duyệt.

Thêm cờ `--preview` để bỏ bước nướng AO khi đang tìm dáng một món: `pnpm assets:generate parts-lounge --preview` chỉ dựng hình khối trong vài giây, ảnh bóng là ảnh trắng mang hậu tố `-preview`. Xuất xong vẫn xem được trong lab và trang Món đồ, nút AO bị khoá và ghi là bản xem thử. Bộ kiểm trong repo từ chối tệp xuất mang ảnh xem thử, nên trước khi commit phải sinh lại không có cờ rồi xuất lại. Cờ chỉ tác dụng với các bộ nướng từng món (`station-parts`, `lounge-parts`); tiệm giới thiệu vẫn nướng như cũ.

Đang tìm dáng một món thì phác trước trong Blender đang mở qua MCP rồi mới viết thành script: xem [runbook phác hình](../../runbooks/blender-mcp-sketch.md), lệnh `pnpm assets:sketch <tệp.py> [ảnh.png]`.

## Bộ ô đồ và bộ màu

Để mỗi tiệm có bản sắc riêng (REQ-040), bàn máy và phòng không còn là một khối. Chúng ghép từ các món rời khai trong `kits` của `assets.config.json`, và mọi món đổi màu qua một bộ màu chung thay vì mang màu riêng.

### Module toà nhà

Bộ `tower-parts.glb` sinh từ `pipeline/make_tower_kit.py` và `hero_towers.py`, nguồn trung gian `source/parts-tower.blend`. Module rộng, sâu và cao theo bước 4 m. Sảnh, cửa hàng và góc đế lắp dưới các tầng kính, tầng lam, tầng kỹ thuật và góc vuông hoặc bo; sân mái có ô trong, mép và góc lan can, tum có khung biển và đèn báo không. Tất cả dùng bộ màu chung, AO nướng và hộp `collision_main`.

`towerPlan({ podium, towers, origin, litRatio })` trong `runtime/tower-plan.mjs` sinh cùng định dạng placement với `buildShop`. Gốc `origin` nằm tại tâm ô đầu tiên ở chân đế. Kích thước đế, vị trí và kích thước thân tháp tính bằng ô 4 m; số tầng thân tính riêng với tầng đế. Hàm từ chối tháp vượt đế hoặc chồng nhau. Trường cũ `litRatio` từ 0 đến 1 chọn biến thể mẫu cửa `a/b` bằng vị trí và tầng, giữ kết quả ổn định qua các lần lắp. Với hệ mặt tiền #478, cả hai biến thể đều có mẫu cửa sáng riêng; tỷ lệ ô sáng và hạt giống nằm trong `facade_grid`, không dùng trường này như công tắc tắt hết/sáng hết. Cửa sáng dùng hàng `screen` và một số ô lấy sắc `warm_lamp`, cùng thang phát sáng cửa sổ của `lighting.mjs`.

Ba bộ ghép trong lab là “Tháp 20 tầng trên đế 3 tầng”, “Hai tháp chung khối đế” và “Tháp góc bo”, có nhà ống và nhân vật để so tỉ lệ. Mỗi module có bản `_low` chuyển ở 48 m theo LOD hiện có của lab. Khối xám đã được An chốt tỉ lệ ngày 29/11/2026, trước bước chi tiết. Bộ này là nền dùng chung cho các toà chung cư và văn phòng của #252.

Ba công thức nhà tầm trung ở `MIDRISE_EXAMPLES` cũng gọi `towerPlan`: 6 tầng dùng Cam Retro, 9 tầng dùng Biển Sâu và 12 tầng dùng Tím Neon. Các ô `tower_apartment`, `tower_office`, `tower_garage` và `tower_housing_roof` nằm trong cùng bộ `tower-parts.glb`. Hình học chung cư, văn phòng, hầm xe, bồn nước, giàn nóng và sân phơi nằm ở `pipeline/hero_tower_housing.py`, được gọi từ cùng generator. Bộ ghép “Ba toà nhà tầm trung” giữ ba màu riêng và có nhân vật để so tỉ lệ. Bản nhẹ bỏ các thanh nhỏ và giảm số ô kính, nan phơi, cạnh bồn nước.

### Ô đồ và biến thể

Mỗi `kit` có một tệp gốc, một tệp xuất và danh sách ô đồ `slots`. Mỗi ô khai `variants`, `maxTriangles`, `size`, và tuỳ chọn `anchors`, `grid`. Đối tượng trong Blender đặt tên `<ô>_<biến thể>`, ví dụ `chair_a`. Thêm biến thể `b` là thêm đối tượng `chair_b` và thêm `"b"` vào `variants`. Mọi biến thể của một ô phải nằm gọn trong `size` (rộng, cao, sâu, tính bằng mét) để đổi món không làm vỡ bố cục.

Gốc đối tượng nằm dưới chân món, giữa mặt đáy. Người chơi ngồi ở phía +Y của bàn và nhìn về −Y; ghế quay mặt về −Y. Apply mọi transform trước khi xuất, đối tượng còn transform sẽ bị lệnh xuất từ chối.

### Biển hiệu và tỉ lệ mặt chữ decal

Bộ biển hiệu (`sign-parts.glb`, REQ-040, ADR-0018) gồm các biển ngang, biển vẫy, biển dọc cao tầng và biển nóc nhà:

- `sign` (biển ngang gắn tường): khung 2 × 0,75 × 0,3 m. Mặt chữ `decal` kích thước 1,2 × 0,3 m, tỉ lệ ngang : dọc là 4 : 1.
- `blade` (biển vẫy hai mặt): khung 0,2 × 1,4 × 0,7 m. Mặt chữ `decal` kích thước 0,26 × 1,04 m, tỉ lệ ngang : dọc là 1 : 4.
- `tower` (biển dọc cao tầng): khung 0,9 × 5,6 × 0,4 m, gắn mặt đứng hai tầng nhà, gốc toạ độ ở tâm mặt lưng gắn tường. Mặt chữ `decal` kích thước 0,64 × 4,8 m, tỉ lệ ngang : dọc là 1 : 7,5.
- `rooftop` (biển đứng trên mái): khung 3,6 × 1,8 × 0,9 m, có chân chống giàn thép chữ A và đèn rọi đỉnh, gốc toạ độ giữa mặt đáy. Mặt chữ `decal` kích thước 3,0 × 1,0 m, tỉ lệ ngang : dọc là 3 : 1.
- `festoon` (dây đèn giăng ngang hẻm): dài 4,0 m võng nhẹ, chín bóng tròn phát sáng (`strip`), dây và đui đèn (`body`), hai đầu neo ở cùng cao độ để nối liên tiếp trên lưới 4 m, mức trần 500 tam giác.
- `lantern` (đèn lồng treo): cao 0,5 m theo phong cách hiện đại, khung và nắp chụp kim loại (`metal`, `top`), chụp khuếch tán tản sáng (`soft`), lõi phát sáng bên trong (`accent`), gốc toạ độ ở móc treo đỉnh, mức trần 400 tam giác.

Mọi biển hiệu dùng vật liệu `decal` với toạ độ UV phủ trọn `(0, 0, 1, 1)` để hệ thống vẽ tên tiệm khi chạy phủ đúng tỉ lệ, kết hợp các vòng ống neon viền nổi `strip` và `accent` trên nền tối `body`.

### Điểm neo

Điểm neo là Empty gắn làm con của món, tên `<món>__<neo>` với hai gạch dưới. Vị trí của Empty là điểm neo; với hộp va chạm, scale của Empty là nửa kích thước hộp.

| Neo              | Dùng cho                                                 |
| ---------------- | -------------------------------------------------------- |
| `socket_<ô>`     | Chỗ đặt gốc của món khác, ví dụ `desk_a__socket_monitor` |
| `interact_point` | Chỗ người chơi đứng để bấm tương tác                     |
| `seat_anchor`    | Chỗ đặt hông nhân vật khi ngồi                           |
| `collision_*`    | Hộp va chạm, một món có thể mang nhiều hộp               |

Neo đã khai trong `anchors` của ô mà thiếu trong tệp thì lệnh xuất báo lỗi.

### Bộ màu

Vật liệu có năm tên: `surface`, `glow`, `display`, `decal`, `legend`. Hai vật liệu đầu không mang màu. Mỗi mặt chọn màu bằng toạ độ UV trỏ vào một hàng của ảnh bộ màu 12 hàng, do game tạo lúc chạy từ bộ màu của tiệm:

| Hàng         | Vật liệu  | Tên hàng                                                                                      |
| ------------ | --------- | --------------------------------------------------------------------------------------------- |
| các ô cũ, 35 | `surface` | `body`, `metal`, `soft`, `top`, `floor`, `wall`, `ceiling`, `trim`; `plastic` ở ô dự phòng 35 |
| các ô cũ     | `glow`    | `strip`, `keycap`, `screen`, `accent`                                                         |

V của UV phải nằm đúng giữa hàng. U chạy từ 0 đến 1 dọc theo dải màu của hàng, nên một hàng có thể là một màu hoặc một dải chuyển màu; bàn phím nhiều màu chỉ cần đặt U khác nhau cho từng phím. `display` và `decal` là vật liệu ảnh cho màn hình và logo, dùng UV tự do trong 0..1. Vật liệu tên khác, UV lệch hàng hoặc ra ngoài 0..1 đều bị lệnh xuất từ chối.

### Bàn phím

Sáu biến thể bàn phím đều là bố cục chuẩn (năm ANSI Mỹ và một bố cục Apple compact, biến thể `f`, phím chiclet thấp trên vỏ nhôm mỏng, hợp với bộ màu `mac`), sinh từ dữ liệu chứ không vẽ tay: `tools/keyboards.mjs` mô tả từng hàng phím (nhãn, bề rộng theo đơn vị 19,05 mm, mã `KeyboardEvent.code`, ký tự khi giữ Shift, vùng màu) và ghi ra `keyboards.json`; test giữ tệp JSON khớp với bộ sinh, kiểm số phím (60% có 61, TKL 87, 75% có 82, 65% có 68, full-size 104), không phím nào chồng nhau hay lọt ra ngoài bàn, và mỗi hàng khối chính rộng đúng 15 đơn vị. `pipeline/hero_keyboard.py` đọc tệp đó để dựng vỏ và từng keycap (ba vòng vát, 18 tam giác một phím; biến thể `d` dùng profile thấp kiểu chiclet), nên thêm một bố cục mới là thêm vào `keyboards.mjs`, chạy lại `node tools/keyboards.mjs` và thêm chữ cái vào `variants`.

Màu và chữ của keycap không nằm trong mô hình. Cả mặt trên lẫn bốn thân keycap dùng hàng ảnh `legend`: mặt trên trỏ vào ô của phím trong atlas (ảnh nhìn từ trên của từng bàn, các bàn xếp chồng thành dải), thân phím trỏ vào một cột hẹp bên trái ô (`atlas.sideColumn`) luôn là màu nền. Lúc chạy, `runtime/keyboard-legends.mjs` vẽ hai atlas bằng Canvas2D theo công thức: ảnh màu và ảnh phát sáng. Công thức chọn trong trường `keyboard` (hợp đồng `shop-look.v1`, trường tuỳ chọn): `colorway` là bộ màu keycap chia ba vùng alpha, modifier và accent theo các bộ phím cơ thật (`neon` lấy dải màu hàng `keycap` của công thức và trong suốt kiểu pudding; `retro`, `graphite`, `arctic`, `rose`, `forest` là màu cố định, danh sách ở `runtime/keyboard-styles.mjs`), `led` là chế độ đèn (`rainbow` theo vị trí phím, `single` theo hàng `strip`, `white`, `off`). Ảnh phát sáng vẽ chữ bằng màu LED (chữ xuyên sáng), viền hở quanh chân phím và dải sáng lan lên thân với bộ pudding, nên bloom và đèn cảnh ăn đúng chỗ. Vật liệu `legend` của `shopMaterials` nhận hai ảnh qua tuỳ chọn `legends` và vẫn nhân lightmap. Mã `code` của từng phím là chỗ nối cho luồng gõ phím về sau.

### Chuột và tai nghe

Chuột (`pipeline/hero_mouse.py`) là một khối subdivision liền: mười hai vòng tiết diện chữ D (đáy phẳng, mép đáy bo, vòm trên là cung siêu elip) xếp dọc thân, vòng đầu và đuôi thu nhỏ vừa phải để mũi tù như chuột thật chứ không nhọn như quả trứng. Nút, đệm hai bên, rãnh giữa và dải sáng đều là hàng màu trên các cột mặt của cùng khối đó, không có mảnh vỏ rời nào nổi phía trên, nên thân không thể chọc xuyên qua nút. Rãnh giữa hạ thấp thật hơn một milimét ở nửa trước; con lăn nằm trong rãnh và chỉ lộ khoảng ba milimét. Nút bên và con lăn ngón cái đặt bằng cùng hàm tiết diện rồi lùi vào trong vỏ, chỉ nhô khoảng một milimét. Ba mẫu: `a` gaming công thái học tay phải (nút hai tông màu, đệm hai bên, hai nút bên, đèn logo ở lưng), `b` thấp và trơn kiểu chuột cảm ứng, một khối liền không con lăn không dải sáng, `c` chuột làm việc vòm cao có chỗ tựa và con lăn ngón cái; đổi mẫu là đổi bảng số đo, không vẽ lại.

Tai nghe (`pipeline/hero_headset.py`) treo trên đế để bàn: vành đầu là loft tiết diện chữ nhật bo góc dọc cung tròn, đệm vành là dải thứ hai bên trong, củ tai là revolve hai mươi cạnh với đệm bo tròn và lưng củ có vòng điểm nhấn, càng kim loại nối vành với trục củ. Ba mẫu: `a` gaming có mic cần và đế phát sáng, `b` studio củ to lưng kim loại, `c` on-ear nhỏ vành mỏng.

### Ghế

Ba mẫu, mỗi tiệm mẫu dùng một mẫu. `a` là ghế gaming lưng cao (`pipeline/hero_chair.py`). `b` và `c` nằm trong `pipeline/hero_chairs.py`: `b` là ghế công thái lưng lưới có tựa đầu, đệm thắt lưng và tay vịn; `c` là ghế làm việc tối giản với một đệm lưng, không tay vịn. Cả ba dùng chung đế sao và trụ nâng của `build_base`, cùng một điểm ngồi `SEAT_ANCHOR`. Mặt đệm ngồi phải đi theo đáy đùi của nhân vật lúc ngồi: cao 0,40 m ở phía hông rồi dốc xuống khoảng 0,32 m ở mép trước, vì nhân vật chân ngắn nên đầu gối thấp hơn hông; đệm phẳng hoặc cao hơn thì đùi lún vào. Test `thighSink` đo độ lún đó trên mô hình thật của từng mẫu và chặn ở một phân. Mặt trước của lưng ghế phải lùi sau tâm ghế ít nhất 0,19 m, nếu không lưng nhân vật sẽ xuyên vào. Mỗi mẫu có hộp va chạm riêng trong `CHAIR_COLLISIONS`. Thêm mẫu mới thì xem nó trong trang Soi lỗi với nhân vật ngồi trước khi nướng bóng.

### Thùng máy

Ba mẫu, mỗi tiệm mẫu dùng một mẫu. `a` là tháp kính hông có ba quạt trước (`build_case` trong `pipeline/hero_station.py`). `b` và `c` nằm trong `pipeline/hero_cases.py`: `b` là máy mini vuông bo góc đặt trên kệ thấp hai tầng, tầng dưới có hộp lưu trữ, vì ô thùng máy nằm dưới sàn cạnh bàn nên máy mini cần kệ để còn nhìn thấy; `c` là tháp hiện đại thân tối bo góc, mặt trước là hàng nan dọc trên nền lưới tối, nút nguồn và cổng nằm trên nóc, dải sáng chạy ở chân mặt trước và hai bên. Phần phát sáng của cả ba dùng các hàng `strip`, `accent`, `screen` nên ăn theo bộ màu của tiệm. Mỗi mẫu có hộp va chạm riêng khai trong `CASE_COLLISIONS`; thêm mẫu mới thì thêm một dòng ở đó. Chi tiết gắn lên mặt vỏ phải nhô ít nhất 2 mm, và hai khối chồng lên nhau không được chung mặt đáy hay mặt bên, nếu không bộ kiểm đồng phẳng sẽ báo.

### Ô speaker

Hai mẫu trong `pipeline/hero_speakers.py`. `a` là cặp đặt hai bên màn hình, thùng bo góc với hai củ tròn có vành sáng. `b` là một thanh dài 0,6 m nằm giữa bàn dưới màn hình, có dải sáng ở chân mặt trước và núm âm lượng trên nóc. Mẫu nào lắp ở đâu do chính mô hình khai: mẫu mang điểm neo `mount_center` thì `stationPlan` chỉ lắp một chiếc tại `socket_speaker_center` của bàn, mẫu không mang thì lắp hai chiếc tại `socket_speaker_left` và `socket_speaker_right`. Mã chạy không biết tên biến thể nào là thanh, nên thêm mẫu thanh mới chỉ cần gắn điểm neo đó. `socket_speaker_center` nằm trước chân của cả ba mẫu màn hình và sau bàn phím; thanh đứng trên hai đế cao 12 mm để vượt mép lót chuột.

### Pad chuột

Ba pad: `a` có viền sáng và logo, `b` trơn cỡ lớn, `c` trơn cỡ nhỏ đặt lệch về phía chuột (gốc món vẫn ở socket chung, lưới dời sang phải 25 cm) cho kiểu bàn tối giản. Bàn phím và chuột vẫn đặt ở độ cao mặt pad nên với pad nhỏ, bàn phím nổi 4 mm trên mặt bàn; chấp nhận cho tới khi socket theo biến thể.

### Góc console

Bộ ô đồ thứ ba `lounge-parts.glb` (sinh từ `pipeline/make_lounge_kit.py` và `hero_lounge.py`) phục vụ REQ-041 còn ở trạng thái nháp: sofa ba chỗ với đệm ngồi và đệm lưng là pillow subdivision, bàn trà có kệ dưới và hai socket `socket_console`, `socket_gamepad` trên mặt bàn, máy console nằm ngang hai cánh sáng kẹp lõi tối với vạch LED, tay cầm hai báng với hai cần, touchpad và dải sáng, TV 65 inch trên chân giữa với màn hình dùng vật liệu `display`. Các món đổi màu theo công thức như mọi ô đồ khác và nướng AO từng món riêng. Chúng xem được trong lab (bộ ghép "Góc console") và danh mục; công thức tiệm phải khai biến thể cho năm ô này nhưng bố cục tiệm chưa đặt góc console, việc đó chờ REQ-041 được chốt.

Bộ ô đồ `sign-parts.glb` (sinh từ `pipeline/make_sign_kit.py` và `hero_signs.py`) là bộ biển hiệu dùng chung cho tiệm và đường phố. Ô `sign` có ba hộp biển gắn tường: `sign_a` hộp neon hai vòng ống, `sign_b` bảng LED có hàng đèn báo, `sign_c` bảng gỗ có hai đèn rọi; ô `blade` là biển vẫy dọc hai mặt có tay gắn tường. Gốc toạ độ của mỗi món nằm ở tâm mặt lưng gắn tường, mặt chữ hướng ra phía trước. Mặt chữ là vật liệu `decal` tỉ lệ 4:1 với UV phủ trọn 0..1, nên món nào có một mặt như vậy đều nhận được tên tiệm. `runtime/shop-sign.mjs` chọn màu chữ lệch sắc nhiều nhất so với ống viền (tiệm chỉ một tông thì lấy màu đối), vẽ tên tiệm lên canvas theo kiểu của công thức (`neon` là nét ống có lõi sáng, `led` là chấm sáng trên nền đen, `painted` là chữ sơn có bóng đổ), tự thu cỡ chữ cho vừa, rồi đặt một biển phía trong trên cửa, một biển mặt ngoài và một biển vẫy cạnh cửa. Trong game, biển ẩn cùng lúc với bức tường có cửa khi camera đứng phía đó.

### Bộ phố

Trong `street-block.v1`, mỗi đồ của khối hoặc của lô có thể khai `kit` bằng tên bộ không có đuôi `.glb`, như `alley-parts`. Bỏ `kit` thì dùng `street-parts` như trước. Kế hoạch đặt món giữ tên bộ trên từng món; bộ kiểm đối chiếu `slot` và biến thể với đúng bộ đã đăng ký trong `assets.config.json`. Trang Hẻm mẫu nạp các bộ mà khối dùng và báo tên bộ hoặc món thiếu. Lô có `kind: empty` giữ vị trí 2 × 2 ô, không dựng trệt, tầng và mái, nhưng vẫn đặt đồ của lô theo mép phố; bỏ `kind` thì lô là nhà phố như trước. Khối `hem-mau` để lô thứ hai trống và đặt thùng, bảng từ `alley-parts` để soi việc ghép nhiều bộ.

Bộ hẻm có thêm `road_d`: ô ngã tư 4 × 4 m không có rãnh chạy ngang lòng đường, nắp cống ở tâm, dùng `kind: cross` trong `street-block.v1`. `sidewalk_b` là dải 4 × 1 m có đoạn hạ lề rộng 2 m ở giữa: mép ngoài hạ xuống 0,02 m, phần trong vẫn cao 0,15 m. `kerb_a` lấp góc vuông 1 × 1 m giữa hai dải vỉa hè vuông góc, bo góc ngoài; xoay món này để ghép đủ bốn góc. Bộ ghép **Ngã tư hẻm** trong phòng lab đặt bốn góc, các dải vỉa hè và một nhân vật cạnh mối nối để soi khe hở và tỷ lệ. Ba món dùng chung bảng màu và năm vật liệu của bộ phố.

Ảnh kiểm trong phòng lab: [góc chéo](./assets/issue-218/iso.png), [góc trước](./assets/issue-218/front.png), [góc trên](./assets/issue-218/top.png), [bộ ánh sáng phố đêm](./assets/issue-218/night.png). Ảnh phố đêm rất tối khi bộ ghép không có đèn; cần soi mối nối ở ba ảnh còn lại và duyệt trực tiếp trong lab.

Bộ ô đồ `street-parts.glb` (sinh từ `pipeline/make_street_kit.py` và `hero_street.py`) mở đầu REQ-039 với lưới ô đường 4 m, gấp đôi ô phòng: mặt hẻm `road` bốn biến thể (rãnh hai mép, rãnh góc, rãnh một mép, ngã tư không rãnh ngang) cùng nắp cống, vỉa hè `sidewalk` 4 × 1 m có bó vỉa, cột điện bê tông với xà, sứ và hộp biến áp, dây điện võng `wires` nối hai cột cách nhau 4 m, đèn đường có cần vươn ra lòng đường và tấm sáng hàng `strip`, thùng rác, chậu cây (chậu tròn thuôn có vành và dải sáng ở chân, mười hai lá dài cong toả ra, mỗi lá là một dải loft mảnh) và biển chữ A `board` đứng trên vỉa hè với mặt neon hàng `accent` (biển treo và biển vẫy nằm ở bộ biển hiệu riêng). Các tấm mặt hẻm dùng hàng `wall`, thân đường và rãnh thoát nước `body`, gạch vỉa hè `floor` trên nền `top`, bó vỉa và kim loại `metal`, bê tông cột `top`, lá cây `trim`, sứ và đất chậu `soft`, dây điện và nóc hộp biến áp `body`, mặt neon `accent`, tấm đèn và nhãn thùng rác `strip`; công thức tiệm hay công thức phố sau này đổi màu được cả hẻm qua các hàng này. Bộ ghép "Hẻm mẫu" trong lab đặt ba ô đường, ba ô vỉa hè, hai cột với dây, đèn và đồ vỉa hè để soi tỷ lệ với nhân vật. Mặt tiền nhà ống (`hero_facade.py`) cũng nằm trong bộ này: module rộng 4 m, mỗi tầng cao 3,8 m, xếp chồng theo trục z; `shopfront` là tầng trệt với cửa cuốn, hộp biển 2 × 0,5 m có mặt chữ `decal` 1,84 × 0,46 m (tỉ lệ 4:1, UV 0..1 để vẽ tên tiệm lúc chạy) viền ống neon `strip` và mái hiên; `storey` có hai mẫu, a với ban công sắt và cửa kính, b với cửa sổ, máy lạnh và ống nước; `roof` là lan can mái, tôn lợp dốc về sau, bồn nước và ăng-ten. Mặt tường gắn tại y = 0 với bề dày 0,3 m, mặt phố hướng −y; kính cửa sổ dùng hàng `screen` nên sáng về đêm; tường `wall`, trụ và sàn ban công `top`, cửa cuốn, khung cửa, lan can, máy lạnh và tôn `metal`, lá cửa cuốn và quạt máy lạnh `body`, vải mái hiên `soft`. Bộ ghép "Nhà ống mẫu" xếp hai căn ba và hai tầng cạnh nhau trên vỉa hè.

Ba biến thể nhà ống mới nằm trong cùng `street-parts.glb`: `shopfront_b` là tầng trệt kính toàn tấm với cửa trượt hai cánh, khung nhôm tối, hộp biển 2 × 0,5 m có mặt chữ `decal` 1,84 × 0,46 m (UV 0..1) và viền phát sáng hàng `strip`; `storey_c` có cửa kính lớn, lam chắn nắng dọc và dải sáng hắt dưới ban công; `roof_b` là sân thượng có lan can kính, hai tấm pin mặt trời và cục nóng máy lạnh. Cả ba dùng năm vật liệu cùng bảng màu của bộ phố, rộng 4 m, gốc ở chân món, mặt phố hướng −Y trong Blender và mang `collision_main`. Bộ ghép "Nhà ống mẫu" trong lab đặt một căn dùng đủ ba biến thể bên cạnh hai căn cũ để soi tỷ lệ và mối nối tầng.

Khối phố lắp từ dữ liệu theo hợp đồng `street-block.v1` (`packages/contracts/world/v1/street-block.schema.json`, còn nháp): ô đường 4 m có kiểu rãnh (`straight`, `corner`, `tee`, `cross`) và hướng, dải vỉa hè bám một cạnh ô, lô tiệm 2 × 2 ô có hướng mặt phố, danh sách tầng lầu, mái và đồ trước cửa, cùng đồ của khối theo mét từ góc tây-bắc. `runtime/street-look.mjs` có `streetPlan(block)` trả danh sách đặt module cùng khuôn với `roomPlan` (mỗi lô hai cột mặt tiền 4 m: trệt, các lầu cao 3,8 m rồi mái; dây điện tự nối hai cột cùng hàng cách một ô), `sidewalkWaypoints` cho bot đi vỉa hè, `roadLane` cho xe, `missingParts` và `blockIssues` để kiểm món có trong bộ và lô không lấn đường, không chồng nhau, không ra ngoài khối. Dải vỉa hè nằm trong mét ngoài cùng của ô đường kề lô nên che rãnh thoát nước ở cạnh đó; đồ phố và dây điện đặt ở cao độ mặt vỉa hè 0,15 m; dây tự nối cả cột xếp dọc trục z. Đồ của lô ghi theo [dọc mặt tiền trái sang phải, ra phố] nên lô quay hướng nào cũng giữ đúng vị trí so với cửa. Khối mẫu nằm ở `blocks/hem-mau.json`; trang `library/street.html` lắp nó với bộ màu của tiệm, có lớp hộp va chạm và lớp điểm chờ/làn; trang báo rõ khi không đọc được dữ liệu. Máy chủ thư viện (`pnpm assets:library`) nạp danh sách thư mục phục vụ lúc khởi động, nên đổi `tools/serve-library.mjs` hay `tools/library-files.mjs` rồi kéo staging là chưa đủ: phải khởi động lại máy chủ đang chạy.

Bot trong hẻm mẫu lấy các dải liên tục từ `sidewalkPlacements(block)`, sinh một bot cho mỗi hai ô vỉa hè và đi giữa các điểm chờ, có những lần dừng ngắn. `createSidewalkBots(block, { plan, crossings })` ở `runtime/sidewalk-bots.mjs` giữ khoảng cách 0,52 m giữa bot và 0,85 m với người chơi; nếu bị chắn, bot quay lại sau 1,5–1,8 giây. `sidewalkCrossings(junction, { position, grid })` lấy mã vạch từ `junctionPlanFor(junction).crossings`, đặt vạch sau vạch dừng và ghép hai lề hạ `sidewalk_b` với `crossing_a` đã đăng ký. Bot chỉ vào vạch khi `canCross(plan, crossingId, t)` cho phép, dùng cùng thời gian cảnh truyền vào `update(delta, playerPose, t)`; đã vào vạch thì đi hết dù pha đổi, không quay đầu giữa đường. Bot kiểm tra cả lối ra trước khi vào vạch để tránh kẹt vì người chơi đứng ở lề đối diện. Kiểm thử mô phỏng 10 phút ở 30 bước/giây cho hẻm trống và người chơi đứng yên ở giữa vỉa hè hoặc hai đầu vạch, kiểm khoảng cách, giới hạn vỉa hè/vạch và thời gian đứng liên tục dưới 11 giây, kể cả chờ đèn. Trang `library/street.html` có nút đặt nhân vật trên vỉa hè để thử tránh người chơi. Clip đứng và đi lấy từ nhân vật đầy đủ, chuyển sang xương robot qua `runtime/bot-clips.mjs`; bản nhân vật LOD chỉ cung cấp hình học, không có clip. Phạm vi #184 kết thúc tại thư viện theo chốt ngày 03/12/2026; tích hợp vào game thuộc #256.

Bộ `stall-parts.glb` dựng bằng `make_stall_kit.py` và `hero_stall.py` gồm hai biến thể ô `cart` dùng chung một thân ki-ốt inox: tủ có hộp đèn mặt trước `screen`, viền LED `strip`, tấm thương hiệu `decal` tỉ lệ 4:1 (UV 0..1), nẹp gấp, tấm chống đá, đường ghép tấm ở hông và lưng, bàn gấp bên trái, hai bánh lớn có chắn bùn ở đầu −x và bánh xoay nhỏ ở đầu +x; cả ba bánh chạm đất. Cả hai cùng dùng mái tôn gân hộp hàng `wall` trên bốn cột mảnh, biển tên nhỏ dưới mép trước mái và diềm lượn. Tủ trưng bày dùng khung inox mở, nẹp kính và vệt phản chiếu chéo hàng `trim`, nắp kim loại mảnh, hai cửa trượt phía người bán với một nửa mở. Xe bánh mì đặt năm ổ bánh ngắn, đầu tròn, dài khoảng 0,25 m trên khay thành ba ổ dưới và hai ổ đặt ngang phía trên; mỗi ổ là một khối kín có đường xẻ dọc hình thấu kính, mép vỏ nhấc lên và ruột sáng thấp hơn, vỏ và dải bụng dùng hàng `trim`, ruột dùng hàng `screen`; cạnh tủ kính có bếp than dạng máng thép với than hồng, vỉ dây và xiên thịt, phía người bán có bình gas nối ống, túi giấy, chai sốt và thớt. Xe nước bày ly có nắp và ống hút, chai siro, lọ vuông, hộp sữa hoặc trà và bình bơm nhỏ trong tủ kính, với hai hộp đèn menu ở hai đầu. Cả hai có gốc ở chân xe và hộp `collision_main`, dùng năm vật liệu chung và nằm trong khung 1,7 × 0,9 × 2,2 m để đặt trên vỉa hè sâu 1 m. Bộ ghép "Xe hàng rong" trong lab đặt cả hai trên vỉa hè cạnh nhân vật để xem tỷ lệ.

Cùng bộ có ô `stool` với hai biến thể: ghế đẩu nhựa vuông thấp có vòm khoét tròn ở bốn mặt, vòng chân thấp, mặt nổi có lỗ tròn giữa và gân vuông; ghế nhựa tựa lưng đúc liền có lưng vỏ cong kín, vùng trang trí lõm, tay liền chân trước và bốn chân xoè. `lowtable` là bàn nhựa vỉa hè cao 0,5 m, mặt lõm nhẹ có gờ bo, yếm dày và bốn chân xoè tiết diện góc vát, không có giằng chéo. `parasol` là dù đường kính 2,2 m cao 2,4 m với tám nan dưới mái, mái vòm bo mượt tám múi xen kẽ, diềm lượn rõ nét, vòng trượt, tay quay và đế tròn đúc vòm có cổ kẹp cột; hộp va chạm chỉ ôm cột. `cooler` là thùng đá nhựa vát thuôn đáy, bo tròn bốn góc đứng, hai gân ngang quanh thân, dải chân đúc, nắp dày gờ nổi trùm thân có hai gân nông trên mặt, hai quai đúc dày bên hông và nút xả phía trước. Bốn món nhựa `stool_a`, `stool_b`, `lowtable_a`, `cooler_a` dùng hàng `plastic` của bộ màu tiệm để nổi bật trên nền tối; `cam-retro` dùng dải đỏ/cam, còn `tim-neon` và `bien-sau` dùng dải xanh. Các mặt dưới và chi tiết tối vẫn dùng hàng `soft`, không dùng texture riêng. Mọi món có gốc ở chân, hộp `collision_main` và dùng chung năm vật liệu. Bộ ghép "Cà phê vỉa hè" trong lab đặt xe nước và thùng đá sát mép trong vỉa hè cao 0,15 m; bàn, bốn ghế, dù và nhân vật đứng trên mép hẻm ở cao độ 0, để trống dải đi bộ trên vỉa hè.

Bộ xe cộ `vehicle-parts.glb` (sinh từ `pipeline/make_vehicle_kit.py` và `hero_vehicles.py`, tệp nguồn `parts-vehicles.blend`) bổ sung xe đường phố Sài Gòn hiện đại cho REQ-039 và [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md): ô `motorbike` gồm biến thể `a` xe số (`~1,84 m`, mức trần 1.800 tam giác) và `b` xe ga (`~1,83 m`), mang điểm neo `socket_rider` tại yên xe hướng −Y và `collision_main`; ô `car` gồm biến thể `a` sedan nhỏ gọn (`~4,40 m`, mức trần 3.000 tam giác) và `b` MPV/SUV 7 chỗ (`~4,72 m`), mang `collision_main`. Gốc của mỗi xe đặt ở mặt đất dưới tâm xe, đầu xe hướng −Y trong Blender. Các bánh xe được tách thành mesh con độc lập đặt gốc ngay tại tâm trục quay (`motorbike_<biến thể>_wheel_front`, `_rear`; `car_<biến thể>_wheel_fl`, `_fr`, `_rl`, `_rr`) để mã chạy xoay bánh trực tiếp theo tốc độ di chuyển; `tools/lib.mjs` cộng dồn tam giác và khung kích thước từ các mesh con về nút xe cha và cho phép mesh con giữ vị trí dịch chuyển tương đối trong khi vẫn chặn scale/rotation chưa apply. Tương tự, đèn pha và đèn hậu được tách thành hai mesh con riêng (`<mẫu>_lights_head`, `<mẫu>_lights_tail`) dùng bảng phát sáng `glow` tại các hàng gần trắng/đỏ nhất trong các công thức sẵn có (`screen` ở `key_u = 0,0` cho đèn pha và `keycap` ở `key_u = 1,0` cho đèn hậu, vì `bien-sau` không có hàng đỏ và `tim-neon` không có hàng trắng); bước runtime giao thông (#183 runtime step) sẽ gán thẳng màu phát sáng trắng cho `*_lights_head` và đỏ cho `*_lights_tail` theo tên mesh con / nhóm mặt để đèn luôn đọc đúng màu ở mọi công thức mà không sửa bảng màu chung. Để đổi màu sơn giữa các xe mà không thêm hàng hay sửa công thức, toàn bộ mặt sơn thân xe đặt trên hàng `trim` với `key_u` riêng (`motorbike_a` `0,08`, `motorbike_b` `0,5`, `car_a` `0,5`, `car_b` `0,05`), cô lập khỏi kính tối, khung kính, lốp xe và ốp cản (`ceiling` — hàng bề mặt tối nhất ở cả ba công thức, tránh lốp bị ngả nâu như `soft` trong `cam-retro`), yên xe và sàn gầm (`floor`), khung máy và rãnh khe cửa (`body`), kim loại, mâm đa chấu và ống xả (`metal`), biển số trơn (`top`) và đèn báo rẽ (`strip`). Toàn bộ bộ xe được nướng AO tiếp xúc mặt đất (`ground_for` bật cho thân xe và tắt cho bánh xoay để tránh vết bóng quay theo lốp) và có bộ ghép `"Làn xe và nhân vật"` trong `library/lab.html` đặt đủ bốn xe trên mặt đường và vỉa hè cạnh nhân vật để kiểm tỷ lệ.

Ở runtime, `parkedVehiclePlacements(block)` lấy các lô có `shop` trong dữ liệu khối phố, dùng mép `lotFrontage` làm điểm neo đặt xe: hẻm rộng 4 m có hai xe máy xếp dọc bó vỉa và giữ khoảng vỉa hè trước cửa; đường có hai dải ô đường liền nhau trở lên mới đặt ô tô dọc bó vỉa. `createTrafficLane(block)` lấy các tâm ô từ `roadLane` làm quỹ đạo chung của lớp làn, nội suy theo quãng đường với thời gian hoàn tất mỗi lượt và pha cách đều giữa các xe; `positionAt(t)` cho cùng kết quả ở cùng thời điểm, quay về đầu làn sau mỗi lượt, còn `wheelSpinAngle` đổi quãng đường tích luỹ thành góc quay theo bán kính bánh. `createVehicle` dùng chung hình học của `vehicle-parts.glb` nhưng sao chép vật liệu mặt sơn và chỉ thay các điểm màu `trim` của riêng từng xe theo định danh; mesh đèn đầu nhận ánh sáng trắng mức `vehicleHeadlight`, mesh đèn hậu nhận đỏ mức `vehicleTaillight` từ `EMISSIVE_SCALE`. Hẻm mẫu trong `library/street.html` ghép xe đậu và xe chạy từ bộ xe đã đăng ký, cập nhật vị trí và bánh xe theo đồng hồ cảnh.

Bản đồ `city-map.v1` còn là hợp đồng nháp tại `packages/contracts/world/v1/city-map.schema.json`: thành phố gồm các khu, khối phố tham chiếu theo mã và tọa độ lưới 4 m, đường có cấp và số làn, trục đường nằm giữa mặt đường nhiều làn với mỗi ô làn rộng 4 m, nút giao có nhánh, pha đèn và vạch qua đường, còn lô có cỡ, hướng và thành phần đã đăng ký. Món chưa có khai trong `pending` với bộ, ô và số issue, sau khi đăng ký phải bỏ khỏi danh sách chờ.

Mẫu `city-maps/khu-mau.json` ([sơ đồ](./assets/issue-542/khu-mau.svg)) là khu mẫu của #256: đại lộ `dai-lo` bốn làn chạy đông tây cắt đường hai làn `hai-lan` tại ngã tư có đèn `nga-tu`, bốn nhánh đều có vạch qua đường. Cụm ba khối `hem-mau` quanh ngã ba hẻm `junction` nối ra đường hai làn qua hẻm `hem-ra-hai-lan` và ra đại lộ qua hẻm `hem-ra-dai-lo`. Dọc đường có nhà ống của các khối hẻm, đế toà phức hợp ghép từ `tower-parts` ở góc ngã tư, một lô trống, công viên và hai hàng cây, đèn, ghế dọc đại lộ. Bộ kiểm báo `road-gap` khi đầu đường không nối vào đâu, nên đầu đại lộ và đầu đường hai làn tạm dừng vào một khối hẻm; khi có khu bên cạnh thì nối sang đường của khu đó. Danh sách chờ đang trống. Map chưa khai được thân tháp nhiều tầng: lô chỉ đặt module ở mặt đất, muốn dựng tháp theo `towerPlan` phải mở rộng schema và planner.

Lô tiệm của khu mẫu là `lo-1` của khối `districts[0].blocks[1]` (`hem-mau` tại ô `[4, -3]`, không xoay): chiếm ô x 4–5, z −3 đến −2, quay mặt về nam ra vỉa hè phía bắc của hẻm tại hàng z −1, cửa ở khoảng `(18, −6)` m. Tuyến đề xuất: đi đông theo vỉa hè hẻm tới mép đường hai làn ở x 30 m, rẽ nam theo dải 2 m giữa khối hẻm và mép đường (x 30–32 m), tới góc tây bắc của ngã tư ở khoảng `(31, 27)` m; vạch qua đường nhánh bắc và nhánh tây nằm ngay góc đó. Map chỉ khai trục và số làn; `cityPlan` hiện chỉ đặt `lane_a` cho đường hai làn và đại lộ, chưa đặt `verge`, `kerb_corner`, `junction`, `crossing` hay vạch dừng, và ô hẻm nối vào đường lớn chồng lên ô làn. Dữ liệu vỉa hè có sẵn chỉ là `sidewalks` trong khối hẻm; hộp `collision_main` chỉ có ở module toà nhà, dải phân cách và đảo dẫn hướng. Vùng đi được dọc đường lớn và qua ngã tư phải dựng ở #531 hoặc #532.

`runtime/city-map.mjs` cung cấp `cityMapIssues`, `cityPlan`, `mapBounds(map, { blocks })`, `junctionPlanFor` và `stopLinesFor`. Mã kiểm trả đường dẫn cùng mã `block-missing`, `block-invalid`, `duplicate-id`, `junction-kind-arms`, `road-end-no-arm`, `stop-line-range`, `road-not-axis`, `road-gap`, `junction-arm-road`, `signal-order-arm`, `lot-on-road`, `lot-overlap`, `shop-lot-no-sidewalk`, `unregistered` hoặc `pending-resolved`. Vạch dừng tính từ hình học làn và khoảng cách tới tâm nút; dữ liệu được nối với pha đèn qua plan. Xe theo làn rẽ để chặng sau.

### Dựng cả khu từ một hợp đồng

`runtime/district-scene.mjs` cung cấp `buildDistrict(THREE, map, { blocks, config, base, loader, signal })`. `blocks` là bảng khối theo mã; `config` là `assets.config.json`; `base` là URL gốc chứa `exported/`. Hàm kiểm schema map và mọi block được tham chiếu trước khi lắp, dùng `cityPlan` và `mapBounds`, rồi nạp các bộ cần thiết qua `modelUrl` và `GLTFLoader`. Có thể truyền một loader có `loadAsync(url)` để kiểm thử hoặc dùng kho model của consumer. Builder không đặt đèn, camera, điều khiển hay collision.

```js
import { buildDistrict } from '../runtime/district-scene.mjs';

const district = await buildDistrict(THREE, cityMap, {
  blocks,
  config,
  base: '/game-assets',
  signal: controller.signal,
});
scene.add(district.group);
console.log(district.bounds, district.placements, district.pendingPlacements);
district.dispose();
```

`placements` là kế hoạch logic đã dựng, không phải số child hoặc draw call của Three.js. `pendingPlacements` giữ các món được khai chờ hợp lệ cùng số issue; chúng không có mesh trong group. Dữ liệu sai trả lỗi `Invalid city map` với mã và đường dẫn, thành phần không đăng ký trả `Unregistered component`, part thiếu trong model trả `Missing model part`, còn lỗi tải/parse nêu tên bộ. Không trả group hoàn thành một phần nếu bất kỳ model bắt buộc nào lỗi. `signal` hủy trước hoặc trong lúc tải khiến lời gọi thất bại; kết quả tới muộn không được gắn vào cảnh.

`runtime/generated/district-validators.mjs` là validator ESM sinh bằng Ajv từ schema gốc map và block; browser không cần Ajv, `require`, tải schema hay biên dịch động. Sau khi schema thay đổi, chạy `pnpm --filter @netverse/game-assets validators:generate`; `validators:check` và test đối chiếu mã sinh chặn bản cũ. Không sửa tay mã sinh. Lỗi block nêu mã khối cùng đường dẫn dữ liệu sai. Test HTTP dùng Chrome, module Three.js local và GLTFLoader mặc định với model fixture; không cần mạng CDN hoặc mô hình LFS. Khi máy không có Chrome, ca này được báo bỏ qua.

Khi hủy hoặc một model tải lỗi, nguồn riêng đã nhận được dọn ngay; các model về muộn được dọn khi nhận, không chờ một yêu cầu khác còn treo.

`dispose()` gọi nhiều lần an toàn: gỡ group khỏi parent, dọn buffer instancing và material do lần dựng tạo. Loader mặc định thuộc builder nên geometry, material và texture của model nạp riêng cũng được dọn. Khi truyền loader của consumer, model và texture nguồn được coi là dùng chung, builder không dọn chúng; consumer dọn nguồn sau khi mọi handle dùng chung đã kết thúc. Với loader giả hoặc loader riêng do builder quản lý, đặt `ownsLoadedModels: true` để builder chịu trách nhiệm dọn nguồn, kể cả khi tải lỗi hoặc hủy. Nếu nhiều khu dùng cùng model, giữ mặc định `ownsLoadedModels: false` khi truyền loader chung. `dispose` không dọn đèn hay renderer của consumer.

### Cổng thành phần đăng ký

Dữ liệu khối phố, bản đồ thành phố và công thức tiệm chỉ được tham chiếu bộ, ô và biến thể đã khai trong `assets.config.json`. Món chưa có khai trong `pending` với bộ, ô và số issue; khi món đã đăng ký phải xoá mục chờ. Cổng kiểm dùng lại kiểm tra công thức, khối phố và bản đồ, báo tên tệp cùng thành phần sai.

Mã cảnh không tự dựng hình học cho vật thể và không ghi trực tiếp đường dẫn tệp mô hình. `modelUrl` là điểm phân giải mô hình duy nhất theo tên đã khai; sau này #52 sẽ chuyển nguồn sang media. Các ngoại lệ hiện có gồm hạt mưa, hạt pháo hoa và ba hình gỡ lỗi hộp va chạm, điểm chờ, đường làn. Thêm ngoại lệ phải ghi lý do và được người dẫn dắt duyệt.

Chạy `pnpm --filter @netverse/game-assets test` để kiểm dữ liệu và mã cảnh.

### Bộ giao thông

Bộ ô đồ `traffic-parts.glb` (sinh từ `pipeline/make_traffic_kit.py` và `hero_traffic.py`, gốc `source/parts-traffic.blend`) phục vụ hạ tầng giao lộ của REQ-042 và thuộc mục Phố trong thư viện. Do tên ô `sign` và `lamp` đã được dùng ở bộ biển hiệu và bộ phố, năm ô của bộ này mang tên riêng không trùng: `signal` (trụ đèn tín hiệu vươn cần dài có hộp đếm ngược, trần 1.500 tam giác), `walk` (trụ đèn đi bộ có nút bấm và hình người đứng/đi nổi khối không dùng decal, trần 1.000 tam giác), `roadsign` (biển báo ba biến thể `a` tròn, `b` tam giác, `c` chữ nhật có mặt lưng, kẹp cột, viền nổi và mặt `decal` UV `0..1`, trần 800 tam giác), `streetlight` (đèn đường cao 9 m gồm biến thể `a` cần đơn và `b` cần đôi với mặt LED phát sáng hàng `strip` tách thành lưới con riêng, trần 1.200 tam giác), và `camera` (trụ camera giao thông kèm tủ điều khiển dưới chân, trần 1.200 tam giác). Mọi món đặt gốc toạ độ ở chân cột và gắn hộp va chạm `collision_main`.

Để giữ đúng hợp đồng năm vật liệu dùng chung (`surface`, `glow`, `display`, `decal`, `legend`) và các hàng màu hiện có mà vẫn bật/tắt được từng pha đèn lúc chạy, các bóng đèn tín hiệu và đèn đi bộ là các đối tượng lưới con tách rời gắn dưới đối tượng cha trên vật liệu `glow` với tên ổn định (`signal_a_bulb_red`, `signal_a_bulb_yellow`, `signal_a_bulb_green`, `signal_a_countdown`, `walk_a_stop`, `walk_a_go`). Mặt LED của đèn đường cũng là lưới con trên `glow` tên `streetlight_a_led` và `streetlight_b_led` (biến thể `b` gom cả hai mặt LED của hai cần vào một lưới), để lúc chạy nâng riêng mặt LED lên mức `streetLamp` thay vì mức neon của vật liệu `glow` dùng chung. Test `tools/traffic-lights.test.mjs` đọc bản xuất `traffic-parts.glb` và đỏ ngay khi một tên lưới con mà `runtime/signal-look.mjs` cần bị đổi hoặc mất, thay vì đèn lặng lẽ tắt. Màu đỏ, vàng hổ phách và xanh lá của các bóng đèn không lấy từ bộ màu tiệm: logic chuyển pha ở #245 đặt trực tiếp màu phát sáng và cường độ cho từng bóng theo tên lưới con (theo thang phát sáng `EMISSIVE_SCALE` của #236: `trafficSignal` 2,0–3,0 mặc định 2,5; `streetLamp` 2,5–3,5 mặc định 3,0). Hàng màu gán sẵn trên mô hình (`accent` cho pha đỏ, `strip` cho pha vàng, `keycap` cho pha xanh, `screen` cho đếm ngược) chỉ là giá trị giữ chỗ để xem trước trong thư viện. Trên biển báo `roadsign`, viền vật lý dùng hàng kim loại trung tính `metal`, còn vòng viền đỏ và biểu tượng của biển nằm trên mặt ảnh `decal`. Bộ ghép "Ngã tư đèn tín hiệu" trong `library/lab.html` đặt đầy đủ các món giao thông trên góc ngã tư cùng nhân vật để soi tỷ lệ.

`runtime/signal-phases.mjs` tạo một kế hoạch cho từng nút giao bằng `createJunctionPlan({ arms, order, green, yellow, allRed, offset, crossings })`. Mỗi nhánh lần lượt xanh, vàng rồi đỏ toàn phần trước khi chuyển sang nhánh kế tiếp; thời lượng tính bằng giây và mọi máy lấy cùng pha từ `signalStateAt(plan, t)` với cùng mốc thời gian `t`. Mỗi nhánh trả `vehicle`, `pedestrian` và `remaining` để cập nhật đèn và hộp đếm ngược. `crossings` khai mã vạch đi bộ cùng danh sách `conflictingArms`; chỉ khi mọi nhánh xung đột đỏ thì vạch đó mới cho đi. `runtime/signal-look.mjs` gán màu đỏ, hổ phách, xanh và độ sáng theo `EMISSIVE_SCALE.trafficSignal` cho từng lưới bóng đã sao vật liệu riêng; bóng tắt vẫn sáng mờ. Hộp đếm ngược sáng ở cả ba pha xe khi `remaining > 0`, mang màu của pha đang chạy, và hiện số giây còn lại làm tròn lên (tối đa 99) bằng chữ số bảy đoạn vẽ lúc chạy lên một `CanvasTexture` nhỏ 112 × 160 trên tấm phẳng `signal_a_countdown_digits` gắn sát mặt trước hộp; mặt hộp giữ tối gần đen không phát sáng màu pha để chỉ các vạch chữ số phát sáng tương phản rõ, canvas chỉ vẽ lại khi số đổi, và khi hết giờ thì chữ số tắt. `createStreetLampLook` thay vật liệu riêng màu trắng ấm cố định (`#ffe2b8`) ở mức `EMISSIVE_SCALE.streetLamp` mặc định 3,0 cho `streetlight_a_led` và `streetlight_b_led`, độc lập với bảng màu tiệm; các trang thư viện hiển thị bộ giao thông (`library/lab.html`, `library/shared/parts.mjs`, `library/gallery.html`) đều dùng và giải phóng bộ điều khiển này. Khi bỏ đèn khỏi cảnh, gọi `dispose()` của bộ điều khiển để giải phóng vật liệu, tấm chữ số và texture.

Xe dùng `createTrafficLane(block, { stopLines: [{ distance, arm, plan }], deceleration, minimumGap, stopOffset })`: `distance` là mét dọc theo làn từ tâm ô đường đầu tiên tới vạch trước giao lộ; `arm` phải có trong kế hoạch của nút giao. Tâm xe dừng cách vạch `stopOffset` (mặc định 2,4 m cho ô tô), nên đầu xe không lấn vạch khi đỏ. Khi vàng, xe dừng nếu khoảng còn lại đủ cho quãng hãm `v² / (2 × deceleration)` cộng quãng đi trong một bước 0,1 giây; xe đã quá gần tiếp tục qua, kể cả khi đèn vừa chuyển đỏ. Xe giữ khoảng cách tối thiểu với xe trước kể cả khi xếp hàng và lấy vị trí tất định từ bước mô phỏng 0,1 giây theo đồng hồ chung. #242 cần khai mã nút giao, các nhánh có thứ tự, vạch dừng theo khoảng cách trên từng làn, và làn rẽ gắn nhánh cấp quyền tương ứng; chỉ chuyển làn/rẽ khi có hợp đồng bản đồ của #242. #184 cho bot tra `canCross(plan, crossingId, t)` ở từng lần quyết định bước vào vạch, dùng cùng đồng hồ với xe và đèn; bot đã vào vạch cần hoàn tất lượt đi theo điều khiển di chuyển của #184.

Làn có vạch dừng được mô phỏng theo bước 0,1 giây và chỉ giữ hai khung gần nhất, nên bộ nhớ không tăng theo thời gian chạy. Mô phỏng bắt đầu lại từ cách xếp xe đều nhau ở đầu mỗi kỳ dài bằng bội số nhỏ nhất của chu kỳ nút giao mà không ngắn hơn 600 giây; vị trí xe vì thế vẫn là hàm thuần của `t`, mọi máy thấy giống nhau và tính một mốc rất xa chỉ tốn tối đa một kỳ. Đổi lại, xe có thể nhảy vị trí một lần ở ranh giới kỳ. Trang `library/street.html?view=junction` đặt camera nhìn thẳng vào cụm đèn thử trên vỉa hè phía bắc của hẻm mẫu.

### Bộ tiện ích đường phố lớn

Bộ ô đồ `furniture-parts.glb` (sinh từ `pipeline/make_furniture_kit.py` và `hero_furniture.py`, tệp nguồn `source/parts-furniture.blend`) bổ sung hạ tầng tiện ích đường phố lớn Sài Gòn hiện đại cho REQ-042 và thuộc mục Phố trong thư viện 3D. Chín ô của bộ mang tên riêng biệt không trùng lặp: `shelter` (trạm chờ xe buýt hiện đại với mái kính cường lực, đèn trần hắt sáng, ghế chờ tích hợp bên trong và bảng thông tin lộ trình phát sáng hàng `screen`, trần 2.200 tam giác), `bench` (ghế dài vỉa hè ba chân thép đúc uốn công thái học kèm tay vịn, nan gỗ bo viền hàng `top` và thanh giằng chịu lực, trần 1.200 tam giác), `railing` (lan can bảo vệ vỉa hè module 2 m liên tiếp, tay vịn bo tròn, thanh chân, nan đứng và huy hiệu trang trí hình học hàng `trim`, trần 900 tam giác), `bollard` (cột chắn xe vỉa hè inox hình trụ với đế mặt bích bốn bu lông, dải phản quang viền rãnh hàng `strip` và đỉnh nắp vòm, trần 600 tam giác), `binpair` (thùng rác đôi phân loại rác tái chế và rác vô cơ gắn trên một khung chân chung, hai thân thùng vát góc có khe cửa dịch vụ, nắp che mưa tích hợp khay gạt tàn thuốc và nhãn phân loại màu sắc hàng `trim` và `soft`, trần 1.400 tam giác), `cabinet` (tủ điện hạ thế vỉa hè đặt trên bệ bê tông hàng `top`, vỏ kim loại hai cánh cửa có khe chia âm, bản lề nổi, khoá xoay, các cụm nan thông gió dập nổi và biển báo nguy hiểm hàng `trim`, trần 1.200 tam giác), `hydrant` (trụ cứu hoả ba họng thân trụ sơn đỏ hàng `top` trên mặt bích sáu bu lông, họng cấp chính phía trước và hai họng phụ hai bên có nắp xích kim loại treo hàng `metal` và đai ốc thao tác năm cạnh trên đỉnh, trần 1.400 tam giác), `manhole` (nắp hố ga vỉa hè nâng nhẹ 4 cm trên mặt vỉa hè, khung vuông vát mép tiếp giáp, nắp tròn có gờ ma sát chống trượt dạng lưới trám nổi, hai lỗ móc nâng và biển định danh, trần 800 tam giác), và `adpillar` (trụ quảng cáo đứng đa lớp gồm đế bệ thép, hai cột chịu lực, hộp đèn chiếu sau, mặt hiển thị hai phía dùng vật liệu `decal` với toạ độ UV 0..1 phát sáng hàng `screen` và nắp che thời tiết trên đỉnh kèm đèn rọi hắt, trần 1.500 tam giác).

Mọi món đặt gốc toạ độ tại chân đế (cao độ mặt vỉa hè Z = 0) và các món cản trở di chuyển đều mang hộp va chạm `collision_main` (ngoại trừ nắp hố ga là bề mặt người chơi đi lên được). Cường độ phát sáng của bảng thông tin và trụ quảng cáo tuân thủ thang `EMISSIVE_SCALE.screen` (mức 1,0). Bộ ghép "Tiện ích phố lớn" trong `library/lab.html` tái sử dụng `road_a` và `sidewalk_a` để tái hiện 16 m vỉa hè đường lớn trưng bày đầy đủ chín món tiện ích cùng nhân vật `player` để đối chiếu tỷ lệ thực tế.

### Bộ đường lớn

Bộ ô đồ `road-parts.glb` (sinh từ `pipeline/make_road_kit.py` và `hero_road.py`, tệp nguồn `source/parts-road.blend`) bổ sung module đường hai làn và đại lộ nhiều làn trên lưới 4 m cho REQ-042 (Issue #247), thuộc mục Phố trong thư viện 3D. Bốn tên ô cố định được bản đồ thành phố của #242 tham chiếu trực tiếp gồm:

- `lane` (ô làn đường 4 × 4 m, lưới `[0, 2]` bước 4 m, mặt đường tại cao độ Z = 0 khớp `road_a`, trần 300 tam giác): mặt nhựa đường (`wall`) có hai dải vệt bánh xe hẹp tối màu (`body`, rộng ~0,48 m, tâm cách nhau 1,7 m nối khít liên tục qua mép ô) cùng 1–2 miếng vá nhựa cắt thẳng dạng chữ nhật hoặc chữ L (`soft`, `floor`) đặt khác nhau theo từng biến thể và tránh trùng vạch sơn; biến thể `a` vạch đứt, `b` vạch liền có đoạn mòn và nắp hố ga tròn (`metal`/`body`), `c` làn sát bó vỉa có rãnh thoát nước chìm và ba song chắn kim loại hàng `metal`.
- `median` (dải phân cách dài 4 m dọc trục X, lưới `[0]` bước 4 m, gốc tại mặt đường Z = 0, mang hộp va chạm `collision_main`, trần 500 tam giác): biến thể `a` bê tông thấp vát cạnh, `b` dải phân cách có bồn cây liền khối vát cạnh và các cụm khối tán lá đa diện nhỏ cao thấp không đều hàng `foliage` và `grass`.
- `verge` (bó vỉa và vỉa hè đường lớn 4 × 2 m, lưới `[0]` bước 4 m, gốc tại Z = 0, trần 550 tam giác): biến thể `a` có bó vỉa vát cạnh hàng `metal` đóng đầu kín vát mép ở hai biên và mặt sàn gạch lát vát cạnh cao bằng đúng `0,15 m` (`SIDEWALK_TOP`) tại toàn bộ chu vi để khớp khít phẳng hoàn toàn với `sidewalk_a` của hẻm.
- `mark` (vạch kẻ mặt đường nổi 2 mm phía trên mặt đường để tránh trùng phẳng và không bị `coplanar.mjs` báo lỗi, trần 250 tam giác): biến thể `a` mũi tên đi thẳng, `b` mũi tên đi thẳng và rẽ, `c` vạch dừng xe ngang làn, `d` biểu tượng xe tay ga nhìn nghiêng (hai vòng bánh hở, thân yếm và ghi-đông) đọc rõ từ tầm mắt người lái 10–20 m.

Toàn bộ bộ đường lớn dùng năm vật liệu dùng chung và các hàng màu sẵn có trong palette (không thêm hàng mới), đồng thời các ô mặt đường `lane_*` được nhận diện qua `isRoadSurfacePart` (`runtime/street-look.mjs`) để chỉ riêng mặt nhựa đường nhận độ nhám ướt từ `calculateRoadRoughness` (từ 0,85 xuống 0,15 khi trời mưa), giữ nguyên bề mặt nhám lì cho dải phân cách cây xanh và bó vỉa. Trong `library/lab.html` có hai bộ ghép kiểm chứng trên lưới 4 m: `"Đường hai làn 8 m"` và `"Đại lộ 16 m có dải phân cách"`, cả hai đều nối thẳng với hẻm hai ô `road_a` và hai vỉa hè `sidewalk_a` khít mép sau `verge_a` kèm nhân vật `player` để soi tỷ lệ.

**Nút giao.** Cùng bộ `road-parts.glb` có thêm `junction` (mặt nhựa 4 × 4 m, biến thể `a`, `b`, trần 300 tam giác), `crossing` (vạch qua đường 4 × 4 m nổi 2 mm trên mặt đường, trần 250 tam giác), `kerb_corner` (góc vỉa hè bo bán kính 2 m và 4 m, mặt trên cao đúng `SIDEWALK_TOP = 0,15 m`, bó vỉa bê tông uốn theo cùng tiết diện với `verge_a`, đoạn hạ bó vỉa còn 0,02 m và dốc sâu 1,2 m có trường thanh lát cảnh báo, mặt lát chia mạch cùng chỗ phẳng đặt chân cột đèn, trần 600 tam giác), và `island` (đảo dẫn hướng có bó viền vát tròn, cụm tán lá nhỏ cao thấp theo `median_b` và `collision_main`, trần 500 tam giác). Ghép bốn ô `junction_*` thành mặt 8 × 8 m; ghép mười sáu ô thành mặt 16 × 16 m; nút chữ T dùng cùng các ô mặt nhựa cho phần giao nhau, đóng nhánh thiếu bằng `kerb_corner_*` hoặc `island_a` và nối các nhánh còn lại bằng `lane_*`. Xoay `crossing_a` theo cạnh đường rồi nối một ô cho mỗi làn để các thanh sơn tiếp tục đúng nhịp; `mark_c` đặt trước vạch qua đường làm vạch dừng. Cảnh `"Ngã tư đại lộ"` trong lab minh hoạ đại lộ 16 m có dải phân cách cắt đường hai làn 8 m, bốn góc bo, bốn vùng qua đường, vỉa hè `verge_a` liên tục dọc hai bên của cả bốn nhánh, đèn xe, đèn đi bộ và đèn đường đặt trên vùng phẳng của từng góc. `junction_*` đi chung đường nhận độ nhám ướt qua `isRoadSurfacePart`; vạch sơn, vỉa hè và đảo dẫn hướng giữ độ nhám vật liệu riêng.

### Bộ sông và cầu

Bộ ô đồ `river-parts.glb` (sinh từ `pipeline/make_river_kit.py` và `hero_river.py`, tệp nguồn `source/parts-river.blend`) bổ sung hạ tầng sông nước, bờ kè, bến thuyền và cầu dây văng hiện đại cho REQ-042 (Issue #254) và thuộc mục Phố trong thư viện 3D. Để đảm bảo tính độc nhất của tên ô đồ trong toàn bộ dự án (ô `bridge` đã thuộc bộ `skyline-parts.glb`), bảy ô đồ của bộ mang tên kỹ thuật riêng biệt:

- `water` (mặt nước: tấm phẳng module 16 m, đặt trên các hàng `body` và `floor` của vật liệu `surface`, được `runtime/water-look.mjs` chuyển sang bề mặt phản chiếu lúc chạy, trần 400 tam giác).
- `quay` (bờ kè sông: module 4 m gồm tường kè đá vát xiên, vỉa hè đi dạo, lan can an toàn và cặp đèn bollard inox gắn bu lông phát sáng hàng `accent`, trần 1.800 tam giác).
- `quaystep` (bậc bến sông: module 4 m hạ độ cao từ bờ kè xuống mặt nước với khối bậc thang đúc liền, mũi bậc chống trượt kim loại, tường cánh hai bên tích hợp đèn rãnh hắt sáng hàng `strip` và lan can dốc, trần 1.800 tam giác).
- `pier` (bến thuyền: sàn pontoon nổi với hệ đệm cao su D-fender giảm chấn, cọc bích buộc tàu đôi, hai trụ dẫn hướng hoa tiêu có đèn báo hiệu đỉnh hàng `accent` và trạm phao cứu sinh, trần 2.000 tam giác).
- `deck` (nhịp Cầu Cánh Buồm: dầm hộp khí động học module 16 m tách quanh khe giữa rộng 1,2 m; mỗi bên giữ nguyên một làn xe rộng 4 m và vỉa hè ngoài rộng 2 m, lan can có dải LED hàng `strip`; tám bệ neo cáp nằm trên sống dầm giữa tại X = ±1,5 m, ±3,5 m, ±5,5 m, ±7,5 m, trần 2.800 tam giác).
- `pylon` (trụ tháp Cầu Cánh Buồm: một thân tháp vát cạnh cao 28 m đứng trên móng giữa sông, xuyên qua khe giữa của mặt cầu và nghiêng 12° về nhịp sau để tạo dáng cánh buồm; bốn dây văng hàng `strip` nằm trong mặt phẳng giữa, toả đều đến neo X = 1,5 m, 3,5 m, 5,5 m, 7,5 m của nhịp chính và được cân bằng bằng cụm bốn neo nhịp sau quanh X = -7,5 m, trần 4.500 tam giác).
- `ramp` (đoạn dẫn lên cầu: dầm dốc 16 m độ dốc 7,5% chuyển tiếp liên tục không bậc từ cao độ mặt đường Z = 0 lên cao độ dầm cầu Z = 1,20 m cho làn xe và từ Z = 0,15 m lên Z = 1,35 m cho vỉa hè; mặt cắt giữ làn xe 4 m và vỉa hè 2 m mỗi bên, mở dần khe giữa từ 0 lên 1,2 m để nối khít cả road kit lẫn `deck_a`, trần 2.800 tam giác).

Mọi món đặt gốc toạ độ tại chân đế (Z = 0). Hộp va chạm chỉ ôm vật thực sự chặn đường: lan can ngoài dùng các hộp `collision_left*` và `collision_right*`, sống dầm giữa và móng trụ dùng `collision_main`, còn mặt làn xe, vỉa hè, dốc và bậc thang không bị hộp va chạm phủ lên. Cảnh `Sông và cầu` ghép hai ramp, deck và pylon cùng trục; đầu thấp của mỗi ramp tiếp tục đúng bề rộng và cao độ của `lane_*` cùng `verge_a` ở hai bờ, kèm `player` để kiểm tỷ lệ.

**Mức phát sáng và chiếu sáng**: Các nguồn sáng tuân thủ nghiêm ngặt chuẩn `runtime/lighting.mjs` và [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md):

- Cáp dây văng và dải LED gầm lan can sử dụng hàng `strip` tuân theo thang `neon` (mặc định 2,2; cho phép 1,8 – 2,8), đủ rực rỡ tạo vệt sáng phản chiếu trong sương đêm mà không làm mờ chi tiết kim loại.
- Đèn bollard bờ kè và đèn hoa tiêu/phao bến thuyền sử dụng hàng `accent` tuân theo thang `streetLamp` (mặc định 3,0; cho phép 2,5 – 3,5).

**Phản chiếu mặt nước**: `runtime/water-look.mjs` chỉ nhận part `water_a`, nhân màu bề mặt với sắc `#8fb6d6`, đặt `roughness = 0,06`, `metalness = 0` và `envMapIntensity = 1,35`. Vì preset ngoài trời cung cấp PMREM từ bầu trời đêm, nước phản chiếu môi trường và ánh sáng cầu mà không cần thêm vật liệu hay hàng palette. Trang lab và danh mục cùng áp look này và giải phóng vật liệu clone khi dựng lại. Các giá trị đã chốt nằm trong [chuẩn ánh sáng dùng chung](./lighting.md).

**Tên gọi cầu**: Tên hiển thị đã chốt là **Cầu Cánh Buồm**; mã dùng khi cần định danh riêng là `sail_bridge`. Các slot kỹ thuật `deck`, `pylon` và `ramp` được giữ nguyên để không phá hợp đồng thư viện.

Bộ ghép "Sông và cầu" trong `library/lab.html` tái hiện khúc sông dài 48 m với bờ kè hai bên, bậc bến, bến thuyền và Cầu Cánh Buồm. Hai đầu thấp của `ramp_a` nối trực tiếp với hai ô `lane_*` rộng 4 m và `verge_a` hai bên ở cao độ 0/0,15 m; hai đầu cao nối `deck_a` ở cao độ 1,20/1,35 m. Cảnh có `player` để đối chiếu tỷ lệ, còn `tools/coplanar.mjs` và `tools/river-kit.test.mjs` kiểm các mối ghép không chồng mặt đồng phẳng.

`park-parts.glb` có ô 4 m cho cỏ, lối lát và bó viền, hai cỡ cây, bụi cây, bồn hoa, ghế, đèn thấp, cổng, đài phun và cầu trượt. Bảng màu chung dùng `grass` cho cỏ, `foliage` cho lá, `warm_lamp` cho đèn thấp và `cool_water` cho điểm sáng quanh đài phun. Các hàng thêm nằm xen giữa tâm UV cũ, nên bộ phố và các bộ khác giữ nguyên tọa độ màu. `hero_vegetation.py` dựng tán và thân dùng chung với cây phố của #224. Mặt nước tĩnh của đài phun dùng hàng `body` như bộ sông. Mẫu 16 m trong lab dùng lại `bin_a` từ bộ phố và có nhân vật để so tỉ lệ. Cổng giữ hai hộp va chạm riêng ở trụ để chừa lối đi giữa.

`landmark-parts.glb` chứa hai tháp gợi hình của REQ-042. Vành Mây có 58 tầng cao 3 m, thân kính thuôn cao 174 m tính từ đế và đài tròn nhô ngang có dải kính. Nhịp Trời gồm sáu thân xếp bậc, tầng cao 4 m, thân chính 52 tầng và chóp vươn tới khoảng 229 m tính từ đế. Khung kim loại tách các hàng kính. Đèn viền và đỉnh của bộ dùng mức phát sáng `neon` theo #236 trong lab và danh mục. Hai chân tháp có quảng trường, bậc và sảnh phía trước. Lab có góc từ chân tháp cạnh nhân vật, góc tầm trung cho từng tháp và toàn cảnh dùng bản nhẹ từ 190 m.

`alley-parts.glb` đăng ký hai cây phố và bồn gốc 1 m. Cây cao khoảng 6,5 m có tán rộng, cây thấp khoảng 3,5 m có tán thưa cho hẻm nhỏ. Tán dùng hàng `foliage` chung với công viên, thân dùng `body` và `soft`. Bồn có viền đá và lưới gang ngang cao độ vỉa hè 0,15 m. Phòng lab đặt cả hai cây cạnh cột điện và nhân vật.

Lô trống trong bộ Đồ hẻm ghép bốn tấm `plot_a` thành nền 8 × 8 m ngang vỉa hè. Module `fence_a` dài 4 m, có khung thép có gân và hộp va chạm. `notice_a` có hai chân, mặt chữ 4:1 và viền sáng. Lab và danh mục vẽ chữ **LÔ TRỐNG** lên mặt `decal`.

Đồ lặt vặt trong hẻm gồm chồng ba két nhựa `crate_a`, bình gas có van và quai `gas_a` và gương cầu trên trụ `mirror_a`. Mặt gương dùng hàng `screen`, cả ba món có hộp va chạm. Trụ nước và cọc chắn trong mẫu ghép dùng lại `hydrant_a` và `bollard_a` của bộ tiện ích phố.

### Bầu trời đêm, sương và bản đồ môi trường ngoài trời

Theo [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md), thế giới ngoài tiệm dùng chung một chuẩn ánh sáng, bầu trời và sương khai báo tại `packages/game-assets/runtime/lighting.mjs`, không tự đặt đèn riêng lẻ ở từng cảnh. Xem [chuẩn ánh sáng dùng chung](./lighting.md) để biết preset, đơn vị, quy ước màu và cổng kiểm. `runtime/street-look.mjs` giữ các hàm tiện ích riêng cho cảnh ngoài trời và re-export các hàm tương thích:

- **Vòm trời đêm (`NIGHT_SKY`)**: Phối màu chuyển sắc từ đỉnh trời (`zenith: #080614`) qua vùng trung gian (`mid: #140f2d`), quầng sáng thành phố ở chân trời (`glow: #342258`), đường chân trời (`horizon: #24193d`) và nền đất (`nadir: #0c0a18`). Dải chuyển sắc được vẽ lên canvas tỉ lệ equirectangular qua `renderNightSkyCanvas` và `createNightSkyTexture`.
- **Bản đồ môi trường ngoài trời**: Sinh động từ chính texture vòm trời equirectangular qua `THREE.PMREMGenerator.fromEquirectangular(skyTexture)`, thay thế cho bản đồ môi trường căn phòng (`RoomEnvironment`) khi ở ngoài trời. Nhờ đó, phản chiếu trên kính nhà, xe cộ và mặt đường ướt đồng bộ 100% với màu trời đêm thực tế.
- **Sương theo khoảng cách (distance fog)**: Sử dụng màu sương trùng khớp với màu chân trời (`#24193d`), khoảng bắt đầu `near: 16 m`, khoảng kết thúc `far: 90 m` (`density: 0.018`). Nhờ cùng màu chân trời, các khối nhà, cột điện và công trình ở xa chìm dần vào đường chân trời một cách tự nhiên, không lộ đường cắt mép.
- **Đăng ký thành phần**: Khai báo trong `assets.config.json` dưới mục `"environments" -> "night-sky"` để quản lý tập trung theo chuẩn ADR-0019.
- **Hàm tiện ích `setupOutdoorEnvironment(THREE, scene, renderer, options)`** trong `runtime/lighting.mjs`: Tự động cấu hình `scene.background`, `scene.environment`, `scene.environmentIntensity` (0,45), `scene.fog`, độ phơi sáng `renderer.toneMappingExposure` (1,0) cùng đèn bán cầu `HemisphereLight` (`#3c2e74` / `#120c24`) và đèn mặt trăng `DirectionalLight` (`#9fb4ff`). Trang `library/street.html` áp dụng trực tiếp hàm này, đồng thời hỗ trợ nút bật/tắt sương (`Sương`) trên thanh hiển thị.

### Thang phát sáng và mức bloom chung

Theo [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md) và [REQ-040](../../requirements/registry.yaml), các nguồn sáng trong thế giới (tiệm cyber và đường phố đêm) tuân thủ bảng thang phát sáng chuẩn `EMISSIVE_SCALE` khai báo tại `runtime/lighting.mjs` và cấu hình `assets.config.json` để giữ bối cảnh đêm luôn đạt tiêu chí mỹ thuật (A2 nền tối thật, A5 quầng mềm, A6 neon tiết chế, chữ đọc được, C3 bloom chuẩn):

| Loại nguồn       | Mã định danh       | Khoảng cường độ | Mặc định | Đặc tả mỹ thuật                                                                                                               |
| :--------------- | :----------------- | :-------------- | :------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **Ống neon**     | `neon`             | 1,8 – 2,8       | 2,2      | Ống neon viền biển hiệu, đèn lồng, dây đèn giăng. Đủ rực để vượt ngưỡng bloom nhưng không cháy trắng làm mất nét chữ `decal`. |
| **Màn hình**     | `screen`           | 0,8 – 1,4       | 1,0      | Màn hình máy trạm, TV, bảng hiển thị. Sáng dịu trong đêm, đọc rõ nội dung và giao diện.                                       |
| **Đèn đường**    | `streetLamp`       | 2,5 – 3,5       | 3,0      | Tấm sáng đèn đường có cần vươn, chùm sáng định hướng chiếu rọi mặt vỉa hè và lòng đường.                                      |
| **Đèn tín hiệu** | `trafficSignal`    | 2,0 – 3,0       | 2,5      | Đèn tín hiệu giao thông, đèn báo pha; nhìn rõ từ xa trong sương.                                                              |
| **Cửa sổ nhà**   | `window`           | 0,6 – 1,3       | 0,9      | Kính cửa sổ tầng lầu nhà ống (hàng `screen`). Sáng ấm không đều giữa các ô (tiêu chí A7).                                     |
| **Đèn trước xe** | `vehicleHeadlight` | 3,0 – 4,5       | 3,6      | Đèn pha ô tô/xe máy; dải sáng mảnh chiếu xa có quầng trong sương.                                                             |
| **Đèn sau xe**   | `vehicleTaillight` | 1,5 – 2,5       | 2,0      | Đèn hậu xe màu đỏ ngả cam; sáng tăng cường khi phanh.                                                                         |

- **Chuẩn bloom chung (`STANDARD_BLOOM`)**: Áp dụng chung cho cả game (`apps/web-3d`) và các trang thư viện 3D (`library/street.html`, `library/shop.html`, `library/lab.html`):
  - Ngưỡng bloom (`threshold`): **0,85**. Chỉ các phần tử có cường độ phát sáng cao hơn 0,85 mới sinh quầng sáng, bảo toàn nền trời đêm tối thật và ngăn bề mặt khuếch tán thông thường bị mờ đục.
  - Cường độ bloom (`strength`): **0,35** (khoảng cho phép 0,25 – 0,45 tuỳ chế độ đèn tiệm).
  - Bán kính (`radius`): **0,4**. Tạo quầng hào quang mềm mại bao quanh nguồn sáng trong sương.
- **Ngân sách ánh sáng và quy ước hắt sáng (`LIGHT_BUDGET`)**:
  - Ánh sáng hắt của neon và đèn tĩnh lên tường, mặt đất được nướng sẵn vào lightmap (AO/occlusion map) hoặc tận dụng vệt phản chiếu mặt đường ướt (roughness map kết hợp bản đồ môi trường PMREM).
  - Giới hạn tối đa **6 đèn động thời gian thực** (`maxDynamicLightsPerBlock: 6`) cho mỗi khối phố (block) nhằm đảm bảo hiệu năng 60 FPS trên thiết bị di động và GPU tích hợp theo REQ-004.

### Hệ thống thời tiết ngẫu nhiên và hiệu ứng mưa phố đêm

Theo `REQ-043`, [ADR-0014](../../decisions/ADR-0014-saigon-cyber-and-own-characters.md) và [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md), thành phố luôn là ban đêm nhưng thời tiết biến đổi ngẫu nhiên, tất định giữa 4 trạng thái theo chu kỳ khai báo tại `runtime/weather.mjs` và cấu hình `assets.config.json`:

| Trạng thái    | Mã định danh | Mật độ sương (`density`) | Số hạt mưa (`rainCount`) | Tốc độ rơi (`speed`) | Độ ướt (`wetness`) | Đặc tả mỹ thuật (tiêu chí T1, T2, M1, M2)                                                                 |
| :------------ | :----------- | :----------------------- | :----------------------- | :------------------- | :----------------- | :-------------------------------------------------------------------------------------------------------- |
| **Tạnh**      | `clear`      | 0,018 (xa 90 m)          | 0                        | 0 m/s                | 0,0                | Trời trong, sương nhẹ ở chân trời, mặt đường khô ráo (`roughness: 0,85`).                                 |
| **Mưa nhẹ**   | `lightRain`  | 0,024 (xa 75 m)          | 600                      | 14 m/s               | 14 m/s (xiên 0,12) | Hạt mưa xiên nhẹ, mặt đường ẩm loang lổ, vệt đèn bắt đầu kéo dài.                                         |
| **Mưa lớn**   | `heavyRain`  | 0,035 (xa 55 m)          | 1800                     | 22 m/s               | 1,0                | Mưa dày xiên gió 0,28 rad, mặt đường ướt sũng bóng loáng (`roughness: 0,15`), phản chiếu vệt neon rõ rệt. |
| **Sương dày** | `denseFog`   | 0,045 (xa 35 m)          | 0                        | 0 m/s                | 0,25               | Tầm nhìn hạn chế, vật ở xa chìm hẳn vào sương lạnh, quầng đèn đường và neon toả rộng.                     |

- **Bộ chọn trạng thái ngẫu nhiên tất định**:
  - Dựa trên hàm băm `hashSeed(seed, intervalIndex)` và ma trận xác suất chuyển trạng thái `TRANSITION_PROBABILITIES`. Cùng một khu phố (`seed`) và thời gian thế giới (`timestamp`), tất cả người chơi đều thấy chính xác một trạng thái thời tiết mà không cần trao đổi liên tục qua mạng.
- **Chuyển tiếp mượt mà và trễ làm khô mặt đường**:
  - Thời lượng chuyển trạng thái mặc định 30 giây (`transitionDuration: 30s`). Mọi thông số sương, ánh sáng môi trường và số hạt mưa nội suy tuyến tính mượt mà.
  - **Trễ làm khô (Drying lag)**: Khi tạnh mưa, mặt đường khô chậm hơn nhiều so với tốc độ dứt hạt mưa (`dryingDuration: 90s` so với 30s), phản ánh đúng hiện tượng thực tế: sau khi mưa ngắt hạt, mặt đường vẫn đọng vũng và phản chiếu ánh neon thêm một khoảng thời gian.
- **Phản chiếu mặt đường ướt (Tiêu chí M1, M2)**:
  - Hàm `calculateRoadRoughness(baseRoughness, wetness)` hạ độ nhám mặt đường từ 0,85 xuống mức tối thiểu 0,15 khi mưa lớn (`wetness: 1,0`), biến mặt đường thành tấm gương phản chiếu bản đồ môi trường PMREM và quầng neon kéo dài.
- **Mức chất lượng đồ hoạ (REQ-004, Tiêu chí T3)**:
  - Mức `high`: 100% hạt mưa và hiệu ứng giọt nước.
  - Mức `medium`: 50% hạt mưa.
  - Mức `low`: Tắt hoàn toàn hạt mưa (`rainCount: 0`) nhưng giữ nguyên trạng thái thời tiết, mật độ sương và độ ướt mặt đường, đảm bảo trải nghiệm mỹ thuật đồng nhất trên thiết bị yếu.

### Pháo hoa dịp lễ Tết trên bầu trời đêm (REQ-039)

Theo `REQ-039` và [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md), bầu trời đêm thành phố kích hoạt hiệu ứng pháo hoa rực rỡ vào các dịp lễ Tết truyền thống và sự kiện lớn:

- **Hệ thống hạt pháo hoa (`createFireworksSystem`)**: Module `runtime/fireworks.mjs` quản lý hệ thống hạt GPU (`THREE.Points`) với bộ đệm đỉnh tĩnh `Float32Array` không cấp phát rác (zero GC). Các vụ nổ toả hình cầu đều với gia tốc trọng lực nhẹ (`gravity: 3.8`), lực cản khí động (`drag: 0.965`) và phân rã độ trong suốt theo tuổi thọ hạt (`maxAge`).
- **Kích hoạt hiệu ứng quầng sáng Bloom**: Mỗi hạt pháo hoa sử dụng bảng màu rực rỡ `FIREWORK_COLORS` nhân cường độ `bloomBoost: 2.2` kết hợp `toneMapped: false` và chế độ hoà trộn `AdditiveBlending`. Nhờ đó hạt tự động vượt ngưỡng bloom `threshold: 0.85` của chuẩn bloom ADR-0019, tạo quầng hào quang phát sáng mà không cần pass xử lý riêng.
- **Lịch sự kiện lễ Tết (`HOLIDAY_SCHEDULE`)**:
  - **Lễ Dương lịch**: Giao thừa Dương lịch (`12-31`), Tết Dương lịch (`01-01`), Giải phóng miền Nam (`04-30`), Quốc tế Lao động (`05-01`), Đêm trước Quốc khánh (`09-01`), Quốc khánh (`09-02`).
  - **Tết Nguyên Đán**: Tra cứu động âm lịch từ năm 2025 đến 2030, tự động nhận diện đêm giao thừa (tần suất bắn dồn dập `burstRate: 1.5`) và các ngày Tết (mùng 1 đến mùng 4 với `burstRate: 1.1`).
  - Hàm `getHolidayEvent(dateInput)` và `isHolidayFireworks(dateInput)` kiểm tra lịch theo ngày hiện tại hoặc chuỗi ngày ISO `YYYY-MM-DD`.
- **Tích hợp kiểm tra trong thư viện 3D**:
  - Trang hẻm khối phố `library/street.html` và trang cảnh giới thiệu `library/showcase.html` hỗ trợ kiểm tra qua tham số URL `?fireworks=1` hoặc `?date=YYYY-MM-DD` (ví dụ `?date=2026-02-16` để kiểm tra đêm giao thừa Tết Bính Ngọ).
  - Cung cấp nút bật/tắt pháo hoa trên thanh hiển thị và danh sách chọn giả lập sự kiện lễ Tết trong bảng điều khiển.

### Module phòng

Phòng ghép từ module trên lưới ô 2 m, tường cao 3,6 m; cửa cao 2,28 m, phần tường phía trên cửa để treo biển; dải hắt sáng của trần mỏng 12 cm với đáy ở 3,36 m. Gốc module ở tâm ô, trên sàn. Tường nằm dọc cạnh −Y của ô và quay mặt vào trong. Ô khai `grid` phải có kích thước là bội số của ô lưới trên các trục đã khai (trục của glTF: 0 là ngang, 2 là sâu), nếu không lệnh xuất báo lỗi. Tường, góc, cửa, cửa sổ mang hộp `collision_*`. Module góc là một khối liền: hai cánh tường cắt ngắn và đâm vào một cột góc 32 cm, nên không có mặt nào chồng lên nhau ở góc; dải trang trí của mọi module chạy hết chiều rộng ô để hai module kề nhau khít mép. Trụ ốp ở hai mép module chỉ chạy từ mép trên dải chân tường tới mép dưới dải đèn, vì trụ cao hết tường có mặt trên trùng phẳng với dải băng trần và nhấp nháy khi nhìn từ trên xuống.

Bề mặt mịn nhờ ba luật trong `pipeline/hero_kit.py`. Một: khi hoàn thiện một món, cạnh nào có hai mặt lệch nhau trên 62° thành cạnh cứng, phần còn lại dùng pháp tuyến có trọng số theo diện tích mặt, nên mặt phẳng lớn giữ phẳng còn phần vát gánh độ cong; chỗ muốn bo mượt qua góc lớn hơn thì thêm vòng đỡ. Hai: trong ảnh bóng nướng, các mảnh UV cách nhau ít nhất 4 điểm ảnh để màu mảnh này không lem sang mảnh kia, bộ món đồ chia chỗ nghiêng về món nhỏ vì chúng được soi gần (mỗi món ít nhất 14% cạnh ảnh), và ảnh bóng được làm mượt một lượt 3×3 sau khi nướng để hết hạt. Ba: bóng nướng 256 mẫu; Cycles không khử nhiễu kết quả nướng nên số mẫu là thứ duy nhất làm sạch nhiễu. Vật tròn cần đủ đoạn xoay để viền không gãy khúc, miễn còn trong mức trần tam giác của ô.

Hai mặt cùng hướng pháp tuyến, cùng phẳng hoặc cách nhau dưới 1,5 mm, mà chồng lên nhau là nguồn nhấp nháy (z-fighting; ở 10–15 m độ phân giải chiều sâu chỉ còn 0,1–0,2 mm), nên `tools/coplanar.mjs` quét mọi bộ ô đồ khi kiểm và khi xuất: gom các mặt vuông góc trục theo mặt phẳng, tính diện tích giao từng cặp, bỏ qua cặp chỉ chạm mép và cặp bị một mặt ngược chiều cùng phẳng của một khối khác che kín (hộp dán lên khối khác); mặt che thuộc chính một trong hai khối thì không được tha, vì đó là tấm mỏng bằng không như đĩa trong của vòng luồn dây trên bàn. Tấm dán mỏng vì vậy đặt cách mặt nền ít nhất 2 mm. Nó kiểm từng món rồi kiểm các cụm ghép của bộ phòng (hai tường liền, góc với hai tường, cửa và cửa sổ giữa hai tường); còn một cặp là lệnh xuất từ chối ghi dấu.

### Công thức tiệm

Mỗi tiệm là một tệp JSON trong `recipes/`, theo hợp đồng `packages/contracts/world/v1/shop-look.schema.json`: `palette` (mỗi hàng màu là một dải gồm một hay nhiều màu), `emissive` (dải phát sáng nhẹ cho hàng bề mặt, tuỳ chọn), `variants` (biến thể cho từng ô đồ), `layout` (kích thước phòng theo ô 2 m, vị trí và hướng từng máy, cửa, cửa sổ), `sign` và `lighting`. Ba tiệm mẫu khác nhau về màu, bố cục, biển và đèn: `tim-neon`, `bien-sau`, `cam-retro`; biến thể của chúng đều là `a` vì mỗi ô mới có một biến thể.

Quy ước toạ độ trong `layout`: `cells` là `[rộng, sâu]` tính bằng ô 2 m; ô `[x, z]` có x đếm từ tường `west` (0) sang `east`, z đếm từ tường `north` (0) xuống `south`; `facing` là hướng người ngồi nhìn, màn hình nằm ở phía đó của ô; `at` của cửa và cửa sổ là chỉ số ô dọc theo tường. Mỗi tiệm có đúng một cửa và ô sàn ngay trong cửa phải để trống. Cửa và cửa sổ không được đặt ở ô góc (ô đầu hay cuối của một bức tường) vì ô góc do module góc liền khối đảm nhiệm. Máy đặt ở ô sát tường không được quay lưng ghế vào bức tường đó: ghế nằm ở phía ngược với `facing`, kê sát tường thì người chơi không đi tới được. Máy sát tường vì thế quay màn hình vào tường hoặc quay ngang. Bộ kiểm công thức chạy trong `pnpm verify`, hoặc riêng bằng `pnpm --filter @netverse/game-assets check:recipes`; nó từ chối công thức trỏ tới biến thể không có, thiếu hay thừa hàng màu, dải phát sáng cho hàng không phải bề mặt, đặt máy ngoài phòng, hai máy chung một ô, máy chắn trước cửa, cửa hay cửa sổ ở ô góc, cửa và cửa sổ trùng chỗ, tệp không phải JSON, hoặc tên tệp khác `id`.

### Mã chạy

`runtime/shop-look.mjs` dựng ảnh dải màu 128×12 từ công thức (nội suy trong không gian tuyến tính rồi đưa về sRGB), đọc socket từ glTF và lập kế hoạch đặt từng món của mọi máy theo `layout`. `runtime/three-shop.mjs` biến kế hoạch đó thành `InstancedMesh` của three.js, mỗi hình khối một lần cho cả tiệm; mô-đun không kéo three.js vào, hàm nào cần three thì nhận nó làm tham số. Đo trên Chrome headless với bộ máy hiện tại: một máy 24 lời gọi vẽ, 50 máy vẫn 24 trong lúc nhân bản thường tốn 1.300; mỗi máy 12.334 tam giác (loa tính hai lần). Đo một lần trên máy phát triển với Intel Iris Xe bằng trang đo ngoài repo: 50 máy instancing mất 0,2 ms CPU mỗi khung so với 8,8 ms của nhân bản thường; thời gian GPU chưa đo. Vật liệu `display` và `decal` hiện chỉ là chỗ giữ tối màu, ảnh màn hình và logo của tiệm làm sau.

`runtime/actor-look.mjs` giữ phần vẽ mặt, logo và chất liệu của nhân vật; trang thư viện nhập mô-đun này thay vì tự vẽ, nên game dùng lại được cùng một bộ mặt và biểu cảm. Máy chủ thư viện và bản xuất bản phục vụ thêm `runtime/`, `recipes/` và `assets.config.json` bên cạnh `exported/`.

### Phòng thử tiệm

Tab "Phòng thử tiệm" của thư viện mở `library/shop.html`: trang dựng cả tiệm từ công thức bằng đúng mã chạy ở trên, gồm phòng ghép từ module theo `layout`, các máy đặt theo socket, biển hiệu trên cửa và đèn theo `lighting`. Trong trang có thể chọn một trong ba tiệm mẫu, sửa từng hàng màu và thêm mốc để thành dải chuyển màu, đổi biến thể theo ô, đổi biển và kiểu đèn, bật lớp điểm neo và hộp va chạm, rồi chép JSON ra để lưu thành công thức mới trong `recipes/` (nhớ thêm `id` vào `recipes/index.json`). Trần tắt mặc định để nhìn từ trên xuống. Nhóm thanh trượt "Ánh sáng" (phơi sáng, đèn nền, đèn điểm, phát sáng, độ mạnh và ngưỡng bloom) chỉnh trực tiếp trên cảnh để chốt mức sáng rồi ghi lại vào preset của `lighting`; mặc định hiện tại giữ bloom thấp (neon 0,35, ngưỡng 0,85) và phát sáng 1,2 để tiệm không bị loá.

### Lightmap nướng sẵn

Tiệm đổi màu theo công thức lúc chạy nên không nướng màu được như các phòng 3D tĩnh; thay vào đó mỗi bộ ô đồ mang một ảnh **AO xám** nướng trong Blender (Cycles, khoảng cách AO 0,6 m cho phòng) trên lớp UV thứ hai `lightmap`, và vật liệu bề mặt nhân màu công thức với ảnh đó. Mỗi món của cụm bàn máy nướng riêng, chỉ có mặt sàn làm vật cản và khoảng cách AO 0,3 m, vì món nào cũng có thể đứng một mình hoặc đổi chỗ theo công thức; nướng chung từng để lại vết đen của màn hình, bàn phím, loa trên mặt bàn khi xem bàn một mình. Từng module phòng nướng với sàn và tường kề làm vật cản để có bóng tiếp xúc ở chân tường và góc. Mỗi món chiếm một ô vuông trong atlas 2048², cạnh tỉ lệ với căn bậc hai diện tích bề mặt. Ảnh đóng gói dạng JPEG trong tệp `.blend` và nối vào nhóm nút "glTF Material Output" nên GLB xuất ra có `occlusionTexture` trên UV 1; three.js tự gắn thành `aoMap`. Vì three.js chỉ nhân `aoMap` vào ánh sáng gián tiếp, `shopMaterials` vá một dòng shader để lightmap nhân cả ánh sáng trực tiếp. Bộ ô đồ khai `lightmap: true` trong `assets.config.json` bị từ chối khi thiếu `TEXCOORD_1` hoặc thiếu ảnh che khuất trên UV 1. Mỗi bộ một atlas nên phòng thử và phòng lab giữ một bộ vật liệu riêng cho từng bộ ô đồ; nút "AO nướng" tắt bật để so sánh.

### Chuẩn mật độ lightmap

Mỗi bộ có `lightmap: true` khai `lightmapClass` trong `assets.config.json`, theo `lightmapStandard`:

- `small`: đồ soi gần như bàn máy, phòng, góc console, biển hiệu, quầy, xe. Giữ cách xếp cũ, mỗi món một ô vuông nghiêng về món nhỏ, không ràng px/m.
- `street`: đồ phố và mặt đường (`street-parts`, `road-parts`, `alley-parts`, `park-parts`, `traffic-parts`, `furniture-parts`), 64 px/m.
- `building`: công trình và khối lớn, khai thêm `lightmapTarget` trong khoảng 16–32 px/m. `tower-parts` và `river-parts` dùng 24 px/m.
- `backdrop`: công trình nền xa hoặc điểm nhấn có diện tích quá lớn để đạt mật độ `building` trong ảnh 2048 × 2048 px. Giữ cách nướng hiện tại, không ràng px/m nhưng vẫn giới hạn kích thước ảnh.

Với `street` và `building`, `bake_isolated` trong `pipeline/hero_kit.py` trải UV từng món, cân đều tỉ lệ các mảnh rồi xếp chung mọi mảnh của bộ vào một ảnh. Cỡ ảnh là cỡ nhỏ nhất trong 256, 512, 1024, 2048 px mà mật độ xếp được không thấp hơn mục tiêu quá dung sai. Xếp dư thì UV được thu về đúng mục tiêu và xếp lại để khe giữa các mảnh vẫn đủ 4 điểm ảnh; xếp thiếu nhưng còn trong dung sai thì giữ nguyên. Nhờ vậy mọi món của bộ có cùng mật độ và đặt cạnh bộ khác cùng cỡ không lệch tông. Bộ không vừa 2048 px ở mật độ của cỡ thì sinh lỗi, không tự hạ mật độ. Module lặp (ô đường, làn, vỉa hè, tầng, mái, module tháp) nướng một lần cùng bản sao của chính nó ở ô kề theo `grid` và `size` khai trong cấu hình, nên mép module nhận cùng bóng như phần giữa và ghép liền không lộ vệt nối.

`pnpm assets:check` đo từng món có UV `lightmap`: mật độ bằng cạnh ảnh nhân căn bậc hai của tỉ số diện tích UV trên diện tích bề mặt. Món lệch quá ±10% so với mục tiêu, ảnh lớn hơn 2048 px hoặc bộ thiếu `lightmapClass` đều làm bộ kiểm đỏ.

### Mặt đường ướt

Thông số mặt đường ướt nằm ở `roadSurface` trong `assets.config.json` và `ROAD_SURFACE` trong `runtime/road-surface.mjs`; test giữ hai chỗ khớp nhau. Độ nhám khô 0,85, ướt hẳn 0,15. Vũng nước là nhiễu theo toạ độ thế giới với ngưỡng `puddle.edge`; ngoài vũng, mặt đường chỉ ẩm một phần (`dampShare`). Chỉ mặt nằm ngang mới ướt (`horizontal`). `createWetRoadMaterial` sao vật liệu `surface` của bộ, giữ các bản vá shader sẵn có và thêm độ nhám theo vũng; `useWetRoads` thay vật liệu này cho các ô mặt đường (`isRoadSurfacePart`), còn nhà và vỉa hè giữ vật liệu chung. `applyWeatherToOutdoor(handle, weather, { roads })` đổi độ ướt theo thời tiết. Cảnh giới thiệu hẻm dùng cùng hàm vũng nước.

### Tiệm và cảnh giới thiệu

`library/showcase.html` mở các cảnh nướng sẵn khai trong mục `scenes` của `assets.config.json`:

- **Tiệm mẫu (`showcase-tim-neon`)**: một phòng hở 3×2 ô (tường bắc và tây, không trần) lắp từ đúng bộ máy và module phòng theo bố cục sinh bằng `roomPlan`/`shopPlan`, xem bằng ống kính 35 độ từ góc hở như các phòng mô hình thu nhỏ. Toàn bộ ánh sáng được nướng trong Blender Cycles với albedo trắng: ảnh `base` là ánh sáng thuần (đèn trần, nền, bóng mềm, GI) và ảnh `spill` là mặt nạ ba kênh — dải phát sáng là R, màn hình là G, điểm nhấn là B; `showcaseMaterials` nhân màu bảng với `base × nền + Σ mask × màu hàng phát sáng × cường độ`, nên cảnh không có đèn thời gian thực mà vẫn đổi màu theo công thức. Tích hợp đường bay camera mượt mà qua ba góc nhìn đặc trưng không xuyên tường (toàn cảnh diorama, cận cảnh dãy máy trạm, góc nhìn từ cửa vào) qua hàm nội suy đường cong `createCameraTrack` (`runtime/camera-track.mjs`, REQ-040). Hỗ trợ nút bật/tạm dừng "Bay quanh tiệm" và tham số URL `?fly=1`, tự động bay một vòng qua ba góc rồi trả lại quyền điều khiển OrbitControls cho người dùng.
- **Hẻm đêm mưa (`showcase-hem-mau`)** dùng chung bố cục `hem-mau.json` với trang phố. Cột và đèn đứng sát bó vỉa, bên ngoài phần nhô của mái hiên và ban công. Ánh sáng được nướng từ đèn đường và biển hiệu neon. Chỉ mặt đường có vùng ướt xen vùng khô, gợn mưa trên vũng và vệt phản chiếu theo góc camera. Nút **Bay qua hẻm** hoặc tham số `?fly=1` chạy một lượt ở tầm mắt khoảng 1,6 m bằng `createCameraTrack` rồi dừng ở cuối hẻm. Xoá phông và nhoè chuyển động chỉ bật trong lượt bay của cảnh giới thiệu.

Script xuất ghi GLB cùng hai JPEG cho mỗi cảnh; bộ kiểm từ chối cảnh thiếu `TEXCOORD_1` hoặc thiếu ảnh, và dấu xuất phủ cả ảnh lẫn tệp nguồn. Đây là cách làm học từ các phòng 3D nướng sẵn; mọi tài sản đều tự dựng.

### Phòng lab

Tab "Phòng lab" mở `library/lab.html`: xem riêng từng món của hai bộ ô đồ trên bục xoay dưới ba đèn studio trung tính, kèm số tam giác, kích thước so với khung ô và danh sách điểm neo. Bật được khung dây, điểm neo, hộp va chạm, khung ô và lưới sàn; bốn bộ ghép thử mối nối (góc tường, cửa giữa hai tường, cửa sổ giữa hai tường, trần và đèn) để soi chỗ các module gặp nhau trước khi ghép cả tiệm. Cả hai trang vẽ qua composer có khử răng cưa MSAA bốn mẫu, vì `antialias` của canvas không tác dụng khi đi qua hậu xử lý. Trang lab nhận tham số trên URL để chia sẻ đúng một góc nhìn: `part` (tên món), `view` (`front`, `back`, `side`, `top`, `iso`, `low`), `zoom` (hệ số phóng), `focus` (toạ độ x,y,z tính bằng mét làm tâm nhìn) và `spin=0` để dừng bục xoay; ví dụ `lab.html?part=chair_a&view=low&zoom=2.4&focus=0,0.1,0&spin=0` soi chân ghế.

### Danh mục món đồ

Tab "Danh mục món" mở `library/gallery.html`: lưới thẻ cho mọi biến thể của từng ô đồ trong hai bộ, mỗi thẻ là một cảnh nhỏ vẽ bằng một WebGL context duy nhất qua scissor, dưới cùng ba đèn studio và cùng bộ màu chọn ở đầu trang; thẻ viền tím là biến thể mà công thức đang dùng, nút "Mở trong lab" đưa sang deep link của phòng lab. Trang nhận `recipe=<id>` và `spin=0` trên URL. Đây là chỗ đội nắm thiết kế từng món và cũng là bản xem trước cho chủ tiệm khi chọn đồ; thêm biến thể mới chỉ cần thêm đối tượng `<ô>_<biến thể>` trong tệp gốc và thêm chữ cái vào `variants`. Bàn hiện có ba biến thể cùng mặt bàn 0,704 m và cùng bộ socket: `a` mặt bàn khoét lõm với hai vách hông có dải LED, `b` mặt bàn chữ nhật trên bốn chân thép tròn với khay cáp, `c` mặt bàn mép dày với tủ ba ngăn kéo bên phải và vách bên trái.

## Chuẩn bị

Cần Git LFS và Blender 5.2 trở lên. `pnpm bootstrap` đã bật Git LFS và tải sẵn các tệp. Blender nằm ở vị trí lạ thì đặt biến `BLENDER_PATH`.

## Sửa một tài sản

```
git lfs lock packages/game-assets/source/hair-default.blend
```

1. Tách nhánh từ `staging` theo issue, rồi khoá tệp như trên. Tệp đang bị người khác khoá thì chờ hoặc trao đổi với họ.
2. Mở tệp, sửa, lưu. Giữ nguyên tên đối tượng và tên xương. Apply mọi modifier trừ Armature, vì lệnh xuất từ chối modifier chưa apply. Tệp có `generator` thì không mở sửa tay: sửa script trong `pipeline/` rồi chạy `pnpm assets:generate <tên tệp gốc>`.
3. Chạy `pnpm assets:export`. Lệnh ghép các tệp gốc, xuất `.glb`, tạo bản nhẹ rồi tự kiểm.
4. Chạy `pnpm assets:library` và xem động tác đã sửa để nhìn tận mắt.
5. Commit cả tệp `.blend`, tệp `.glb` và `export-stamp.json` rồi mở PR như mọi việc khác.
6. PR merge xong thì mở khoá: `git lfs unlock <tệp>`.

## Hai người cùng làm

Mỗi người khoá một tệp `.blend` khác nhau, nhưng tệp `.glb` và `export-stamp.json` là kết quả chung nên vẫn xung đột khi PR thứ hai cập nhật từ `staging`. Khi đó không gộp tay. Giữ tệp `.blend` của cả hai bên, lấy tạm phiên bản bất kỳ của `exported/`, rồi chạy lại `pnpm assets:export` và commit.

Vật liệu dùng chung, như `logo_canvas`, có bản sao trong nhiều tệp gốc. Đổi vật liệu thì đổi ở mọi tệp có nó, nếu không lệnh xuất sẽ báo lỗi.

## Việc thường gặp

| Việc           | Cách làm                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| Chỉnh một clip | Mở `clips.blend`, chọn Action trong Action Editor, sửa keyframe                                                  |
| Thêm clip      | Tạo Action mới, bật Fake User để không bị mất khi lưu, thêm tên vào `clips` trong cấu hình                       |
| Nặn lại tóc    | Sửa đối tượng `hair`, giữ nhóm đỉnh `head` và lớp màu `Col`                                                      |
| Thêm đồ vật    | Tạo `props-<tên>.blend` có một đối tượng, khai vào `props` trong cấu hình                                        |
| Thêm biến thể  | Nhân đôi `<ô>_a` thành `<ô>_b` trong tệp kit, sửa hình trong `size`, gắn lại điểm neo, thêm `"b"` vào `variants` |
| Thêm module    | Dựng trên lưới 2 m trong `environment-kit.blend`, khai ô mới trong `kits` kèm `grid` và `collision_*`            |
| Đổi tên xương  | Không đổi. Mọi clip và mọi món đồ đều bám vào tên xương. Cần đổi thì hỏi người chính về 3D và ghi ADR            |

## Ngân sách

Giới hạn tam giác từng món nằm trong `assets.config.json`. Bản nhẹ dùng khi cảnh đông người, tự giảm thân và tóc còn tổng khoảng 10.000 tam giác. Bộ bàn máy mười món hiện 14.186 tam giác, bộ module phòng 3.760. Ngày 2026-11-10, sau khi người dùng soi từng món trong phòng lab, ghế được dựng lại theo ngôn ngữ ghế đua tham chiếu (vỏ lưng chữ S, cánh ôm vai, hai khe xuyên ở tựa đầu cắt bằng boolean, đệm có gờ, tay vịn trụ tròn) với ngân sách 8.000 tam giác, và chuột từ 600 lên 1.400 để dựng lại thành vỏ trên dạng lưới cao độ đặt trên đế dưới với đường ron sắc, rãnh chia nút, khe bánh xe, dải sáng và logo đều là mặt của chính vỏ thay vì ống dán rời; 50 máy vẫn dưới một triệu tam giác mỗi khung. Muốn tăng ngân sách thì nêu lý do trong PR, và kiểm lại FPS trên GPU thật.

## Bộ kiểm chặn gì

| Lỗi                                                   | Chặn ở            |
| ----------------------------------------------------- | ----------------- |
| Sửa `.blend` mà quên xuất lại                         | `pnpm verify`, CI |
| Sửa `.glb` ngoài lệnh xuất                            | `pnpm verify`, CI |
| Thêm tệp hoặc khai tệp mà chưa xuất                   | `pnpm verify`, CI |
| Tệp không lưu bằng Git LFS                            | CI                |
| Máy chưa có Git LFS                                   | Hook khi push     |
| Sai xương, thiếu clip, vượt ngân sách                 | Lệnh xuất         |
| Mesh chưa gắn xương, thiếu lớp màu bắt buộc           | Lệnh xuất         |
| Modifier chưa apply, vật liệu khác nhau giữa các tệp  | Lệnh xuất         |
| Transform chưa apply, thiếu điểm neo                  | Lệnh xuất         |
| Vật liệu ngoài bộ màu, UV lệch hàng hoặc ra ngoài ảnh | Lệnh xuất         |
| Món to hơn ô, module lệch lưới hoặc lệch tâm ô        | Lệnh xuất         |

Lệnh xuất chỉ ghi `export-stamp.json` khi mọi kiểm đều qua. Xuất lỗi thì `pnpm verify` đỏ cho tới khi sửa xong. Workflow `assets` kiểm lại nội dung thật trên PR, hiện chưa phải check bắt buộc.

Bộ kiểm chỉ thấy cấu trúc. Clip sai dáng hay tóc xấu vẫn cần người nhìn.

## Ai làm được gì

| Mức                  | Cần biết              | Làm được                                      |
| -------------------- | --------------------- | --------------------------------------------- |
| Không dùng Blender   | Web, dữ liệu          | Ghép vào game, đổi màu, thêm món vào danh mục |
| Cơ bản, học vài buổi | Di chuyển, chỉnh khớp | Chỉnh clip, làm đồ vật, biến thể đồ mặc       |
| Người chính          | Rig, sculpt           | Giữ bộ xương, nặn tóc, duyệt chất lượng       |

## Hiện trạng

- Áo, quần, giày còn chung mesh `body`. Tách thành ô đồ là việc của M1.
- Dòng bot và con hẻm chưa làm bằng Blender.
- Mỗi ô đồ mới có một biến thể `a`. Chuột còn thô hơn bảng thiết kế.
- Thư viện vẫn hiển thị bàn máy liền khối. Bộ ô đồ vào thư viện khi có phòng thử.
- Bộ màu lúc chạy và việc ghép món theo điểm neo chưa viết trong `apps/web-3d`.
- Chưa đo FPS trên GPU thật.
- `apps/web-3d` chưa dùng các tệp này. Khi dùng, bước build cần tải Git LFS.
