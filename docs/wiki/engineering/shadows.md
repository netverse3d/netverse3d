# Phân tích bóng đổ cho nhân vật, xe và đồ rời (#234)

Trạng thái: **đã áp bóng tiếp đất theo quyết định ưu tiên hiệu năng**; Bảo nghiệm thu trên iPhone ngày 02 và 03/12/2026. [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md) yêu cầu game và thư viện dùng chung chuẩn ánh sáng; [REQ-004](../../requirements/registry.yaml) yêu cầu đo trên GPU thật và điện thoại. Phòng thử ánh sáng của #238 đã có công tắc bật bản đồ bóng của một đèn, nhưng game chưa bật bóng thời gian thực.

## Hiện trạng đã kiểm tra

- `runtime/actor-look.mjs` đặt `castShadow`/`receiveShadow` cho mesh nhân vật. Cờ này chưa tạo bóng nếu renderer và đèn của cảnh chưa bật bản đồ bóng.
- `runtime/lighting-bench.mjs` dùng một đèn trực tiếp, bản đồ bóng 1.024 × 1.024, `PCFSoftShadowMap`. Đây là **chế độ thử trong thư viện**, chưa phải thiết lập cho game.
- Tiệm dùng AO xám nướng trên UV thứ hai của từng món; AO giữ được chỗ tiếp xúc của đồ tĩnh nhưng không đi theo nhân vật, ghế kéo ra hoặc xe. Cảnh mẫu dựng sẵn dùng ảnh ánh sáng nướng riêng.
- `apps/web-3d/src/scene/quality.ts` chọn bóng tiếp đất cho cả ba mức trong khi chờ đo đạt shadow map; công tắc trong tiệm cho phép tắt riêng bóng tiếp đất.

## So sánh phương án

| Đối tượng      | Phương án                                         | Điểm mạnh                                                          | Giới hạn cần kiểm trên thiết bị                                                                                                                                                  |
| -------------- | ------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Di chuyển      | Đĩa bóng mềm dưới chân                            | Không cần render cảnh thêm một lượt; giữ bóng tiếp đất ở mức thấp  | Không thể hiện đúng tay, xe hay hướng đèn; cần thử độ nổi và cách bóng đi qua mép sàn. Nếu là mesh/decal nhìn thấy trong thế giới, phải đăng ký theo ADR-0019.                   |
| Di chuyển      | Ảnh chiều sâu nhìn từ trên cho từng vật hoặc nhóm | Bám đường bao nhân vật tốt hơn đĩa bóng; không phụ thuộc đèn chính | Cần pass chiều sâu, texture/atlas và shader chiếu lên mặt nhận; phải đo khi có nhiều nhân vật, xe và đồ rời.                                                                     |
| Di chuyển      | Bản đồ bóng của một đèn chính                     | Đúng tương quan đèn, vật và bề mặt; phòng thử đã có mẫu để nhìn    | Render lại vật đổ bóng; point light trong tiệm đắt hơn directional ngoài phố. Kích thước map, vùng nhìn và số vật ảnh hưởng FPS/bộ nhớ.                                          |
| Tĩnh ngoài phố | Lightmap/AO nướng theo khối phố                   | Không cần pass bóng mỗi khung; hợp với khối phố cố định            | AO từng món hiện có không chứa bóng nhà đổ sang đường hoặc món khác. Nướng theo khối sẽ lỗi thời khi người chơi thay đổi bố cục; phải kiểm quy trình sinh, lưu và màu công thức. |
| Tĩnh ngoài phố | Bản đồ bóng chia tầng theo khoảng cách            | Bóng nhà thay đổi theo bố cục và giữ chi tiết gần camera           | Nhiều map/pass và bộ nhớ; phải đo trên iPhone thật và GPU tích hợp, đặc biệt ở phố đêm có bloom/sương.                                                                           |

## Phép đo tái lập đã làm

Chạy `pnpm assets:library`, rồi `node packages/game-assets/tools/measure-shadow-lab.mjs street-night swiftshader` hoặc `node packages/game-assets/tools/measure-shadow-lab.mjs shop-daylight d3d11`. Tham số thứ ba tùy chọn chọn asset, ví dụ `showcase-hem-mau.glb:`. Bảng dưới được đo bằng bản đầu của script: mở phòng thử ở 1.024 × 768, tắt bloom và sương, chờ 2 giây rồi đếm `requestAnimationFrame` trong 5 giây, theo thứ tự tắt, bật, tắt, bật bản đồ bóng. Bản hiện tại đo bốn trạng thái, xem mục Nguyên mẫu ảnh chiều sâu. Đây là **FPS vòng lặp trình duyệt**, chưa phải thời gian GPU; số chỉ so sánh cùng một môi trường. Trên macOS đặt `CHROME_PATH` tới Chrome.

| Preset / asset                           |    Tắt bản đồ bóng |    Bật bản đồ bóng | Môi trường                                                  |
| ---------------------------------------- | -----------------: | -----------------: | ----------------------------------------------------------- |
| `street-night`                           |   13,12; 13,47 FPS |   10,11; 10,97 FPS | Chrome headless, SwiftShader, 1.024 × 768                   |
| `shop-daylight`                          |   13,14; 14,29 FPS |     6,92; 6,88 FPS | Chrome headless, SwiftShader, 1.024 × 768                   |
| `shop-daylight` / nhân vật               | 165,01; 165,02 FPS | 165,01; 165,01 FPS | Chrome headless, AMD Radeon Graphics qua D3D11, 1.024 × 768 |
| `street-night` / nhân vật                | 165,01; 165,02 FPS | 165,01; 165,02 FPS | Chrome headless, AMD Radeon Graphics qua D3D11, 1.024 × 768 |
| `street-night` / cảnh `showcase-hem-mau` | 165,01; 165,01 FPS | 165,02; 165,02 FPS | Chrome headless, AMD Radeon Graphics qua D3D11, 1.024 × 768 |

Renderer được đọc từ `WEBGL_debug_renderer_info`: lượt SwiftShader hiện `ANGLE ... SwiftShader Device`; lượt D3D11 hiện `ANGLE (AMD, AMD Radeon(TM) Graphics ..., D3D11)`. Số D3D11 chạm trần khoảng 165 FPS ở cả hai trạng thái, nên phép đo này **chưa phân biệt được chi phí GPU** của bóng đổ; cần đo thời gian GPU hoặc cảnh tải nặng hơn. Số SwiftShader chỉ là dữ liệu so sánh phần mềm, không đại diện điện thoại.

Trên iPhone 14 Pro, iOS 27 theo thông tin người đo, trang đo qua trình duyệt iOS ghi mỗi cửa sổ 10 giây: cảnh nhân vật trong tiệm sáng đạt 60 FPS, trung vị 17 ms, p95 18 ms khi tắt bóng và 60 FPS, 17 ms, p95 17 ms khi bật bóng. Với `showcase-hem-mau` ở phố đêm, bloom và sương tắt, ảnh chụp ghi 60 FPS, trung vị 17 ms, p95 17 ms khi tắt bóng và 52 FPS, 17 ms, p95 17 ms khi bật bóng. Góc nhìn giữa hai ảnh khác nhau; đây là kết quả thăm dò, chưa đủ để quy toàn bộ chênh lệch cho bóng. Thời gian ổn định trước mỗi ảnh chưa được xác nhận; người đo cho biết số FPS không đổi khi xoay góc nhìn. Với cả bóng, bloom và sương bật, một cửa sổ khác ghi 51 FPS, 17 ms, p95 17 ms; không so trực tiếp với hai trường hợp trước. Số FPS là trung bình theo cửa sổ, còn trung vị và p95 là phân vị khoảng cách giữa các khung, không phải thời gian GPU.

Ngày 03/12/2026, người dùng gửi cặp ảnh mới ở cùng góc nhìn, cùng thành phần nhân vật và preset `shop-daylight`, tắt bloom và sương, mỗi trạng thái đo 30,0 giây trên iPhone qua trình duyệt trong Messenger: [tắt bóng](shadows/iphone-messenger-shop-daylight-shadow-map-off.jpg) đạt **60 FPS, trung vị 17,0 ms, p95 18,0 ms, 1.799 khung**; [bật bản đồ bóng thử nghiệm](shadows/iphone-messenger-shop-daylight-shadow-map-on.jpg) đạt **58 FPS, trung vị 17,0 ms, p95 18,0 ms, 1.746 khung**. Ảnh bật cho thấy bóng dưới chân nhân vật và hai cầu tham chiếu rõ hơn. Chênh lệch trung bình là 2 FPS trong phép đo này, còn p95 hiển thị bằng nhau; đây là bản đồ bóng của phòng thử, không phải bóng tiếp đất trong game. Ảnh không ghi độ phân giải render hay thời gian GPU; cần kiểm thêm trên Safari và cảnh game trước khi áp kỹ thuật bóng thời gian thực.

Ảnh cùng góc nhìn của phòng thử: [phố đêm tắt bóng](shadows/street-night-swiftshader-shadow-map-off.png), [phố đêm bật bóng](shadows/street-night-swiftshader-shadow-map-on.png), [tiệm sáng tắt bóng](shadows/shop-daylight-swiftshader-shadow-map-off.png), [tiệm sáng bật bóng](shadows/shop-daylight-swiftshader-shadow-map-on.png), [cảnh hẻm tắt bóng trên AMD](shadows/street-night-d3d11-scene-shadow-map-off.png), [cảnh hẻm bật bóng trên AMD](shadows/street-night-d3d11-scene-shadow-map-on.png). Ở phố đêm, vùng sàn rất tối nên khó duyệt bằng mắt; ảnh tiệm sáng cho thấy rõ bóng tiếp đất nhưng cũng có bóng mạnh của cầu tham chiếu. Phòng thử có mẫu quầng tiếp đất và ảnh chiều sâu cho nhân vật hoặc một món riêng; chưa hỗ trợ so trên toàn cảnh hẻm. Hai cách cho nhà tĩnh chưa được dựng thử.

Trong bản xem tĩnh của tiệm Tím Neon trên iPhone 14 Pro, iOS 27, mức thấp, ảnh người dùng gửi khi bật bóng tiếp đất cho thấy 60 FPS và 69 lời gọi vẽ; người dùng báo 60 FPS và 62 lời gọi vẽ khi tắt bóng ở cùng mức. Đây là số FPS cập nhật trên HUD, không phải mẫu phân vị hay thời gian GPU; màn hình có thể giới hạn 60 FPS nên chưa suy ra chính xác chi phí GPU. Ảnh mức vừa và cao đều báo 60 FPS khi bóng tiếp đất tắt, không dùng để so với ảnh mức thấp. Người dùng nhận xét quầng dưới chân và ghế rất khó thấy trên nền tối ở độ mờ 0,35; bản đang thử tăng lên 0,60; người dùng xác nhận nhìn rõ hơn. Phép đo tự động trong hai cửa sổ 30 giây, giữ cùng góc nhìn trên bản xem tĩnh, ghi khi bật bóng: 60 FPS, trung vị 17 ms, p95 18 ms và 68 lời gọi vẽ; khi tắt bóng: 60 FPS, trung vị 17 ms, p95 18 ms và 62 lời gọi vẽ. Đây là một cặp đo ở cảnh tiệm, chưa đại diện cảnh hẻm hoặc phép chạy kéo dài. Đây là thời gian giữa khung hình, không phải thời gian GPU. Cần nghiệm thu thêm ghế di chuyển và nhân vật ngồi.

## Nguyên mẫu ảnh chiều sâu

`runtime/depth-contact.mjs` đặt một camera trực giao ở mặt đất, nhìn lên, vùng nhìn bằng 1,4 lần khung bao của vật, độ sâu tối đa 0,6 m. Mỗi khung, nó ẩn mọi mesh khác rồi dựng riêng vật đó bằng vật liệu chiều sâu vào texture 256 × 256. Tấm `contact_shadow_a` đọc texture đó: điểm càng gần đất bóng càng đậm, phần cao hơn 0,6 m không để lại bóng, rồi làm mờ 5 × 5. Camera nhìn từ dưới để ghi mặt dưới của vật; nếu nhìn từ trên, ảnh chỉ thấy đỉnh đầu nên bóng mất hết. Test đối chiếu từng góc của tấm bóng thật với điểm ảnh nằm ngay dưới nó, vì sai hướng camera sẽ xoay ảnh 180° mà mắt khó thấy ở vật gần đối xứng như xe máy.

So bằng mắt trong phòng thử ánh sáng, tiệm sáng: dưới xe máy, quầng tiếp đất gần như không thấy; ảnh chiều sâu bám theo hai bánh và thân xe. Dưới ghế, ảnh chiều sâu hiện theo chân sao. Dưới nhân vật đứng, bóng chỉ quanh bàn chân và còn nhạt. Ảnh: [tắt](shadows/shop-daylight-metal-vehicle-parts-motorbike_a-shadow-off.png), [quầng tiếp đất](shadows/shop-daylight-metal-vehicle-parts-motorbike_a-contact-disc.png), [ảnh chiều sâu](shadows/shop-daylight-metal-vehicle-parts-motorbike_a-contact-depth.png), [shadow map](shadows/shop-daylight-metal-vehicle-parts-motorbike_a-shadow-map.png).

Chạy `CHROME_PATH=<đường dẫn Chrome> node packages/game-assets/tools/measure-shadow-lab.mjs shop-daylight metal vehicle-parts.glb:motorbike_a` khi thư viện đang mở ở cổng 4173. Công cụ đo bốn trạng thái, mỗi trạng thái hai lượt 10 giây sau 2 giây chờ, ghi FPS, trung vị và p95 khoảng cách khung.

| Trạng thái         | FPS (lượt 1; 2) | Trung vị | p95 (lượt 1; 2) |
| ------------------ | --------------: | -------: | --------------: |
| Tắt bóng           |          60; 60 |  16,7 ms |   16,7; 16,7 ms |
| Quầng tiếp đất     |          60; 60 |  16,7 ms |   16,7; 16,8 ms |
| Ảnh chiều sâu      |          60; 60 |  16,7 ms |   16,7; 16,7 ms |
| Shadow map một đèn |          60; 60 |  16,7 ms |   16,8; 16,8 ms |

Môi trường: Chrome headless trên macOS, `ANGLE Metal Renderer: Apple M6`, 1.024 × 768, một xe máy. Cả bốn trạng thái chạm trần 60 FPS nên phép đo này **chưa tách được chi phí GPU**. Ảnh chiều sâu dựng thêm một lượt cho mỗi vật, nên chi phí tăng theo số vật; cần đo với nhiều nhân vật và xe cùng lúc, và trên iPhone, trước khi chọn.

## Bản triển khai đang nghiệm thu

Bộ `contact-shadow.glb` được sinh từ `pipeline/make_contact_shadow.py`: một mặt phẳng hai tam giác, được đăng ký trong thư viện. `runtime/contact-shadow.mjs` dùng mặt phẳng đó và vật liệu trong suốt tạo quầng mềm; mỗi bản sao sở hữu hình học và vật liệu riêng. Tiệm gắn bóng vào nhân vật và ghế, cập nhật vị trí bóng khi kéo ghế; trang hẻm gắn bóng vào xe đứng, xe chạy và nhân vật tham chiếu bản nhẹ trên vỉa hè; vị trí tránh đồ vật và khung xe đậu theo kích thước đã đăng ký. Các cảnh có công tắc tắt bóng tiếp đất. Hiện cả ba mức chất lượng dùng bóng tiếp đất, shadow map của game vẫn tắt. Các trang catalog, lab và phòng ánh sáng hiển thị cùng vật liệu bóng trên nền sáng để dễ quan sát.

Bảo đã đo trên iPhone ngày 02 và 03/12/2026 và chấp nhận bản này để đóng #234. Ảnh chiều sâu có nguyên mẫu trong phòng thử nhưng chưa có số đo phân biệt được chi phí; các phương án bóng nhà chưa được dựng thử. Hai việc này là việc tiếp theo, không thuộc phần đã nghiệm thu.

## Đề xuất để chốt và phần còn thiếu

1. Bảo chọn ngày 02/12/2026 ưu tiên hiệu năng: dùng đĩa bóng mềm cho **mức thấp** làm mốc rẻ; tiếp tục giữ AO nướng của món tĩnh. Asset đã đăng ký theo ADR-0019; cần nghiệm thu và đo lại hiệu năng trong game.
2. Thử ảnh chiều sâu từ trên và một bản đồ bóng của đèn chính với cùng số nhân vật, xe và đồ rời. Shadow map chỉ bật ở **mức cao** sau khi đo đạt; mức trung bình chưa được chốt. Chỉ chọn sau khi có FPS và ảnh trên GPU thật cùng iPhone; số SwiftShader trên không đủ để chốt.
3. Với nhà tĩnh, ưu tiên thử lightmap theo khối **chỉ khi bố cục không đổi**; dùng bản đồ bóng chia tầng nếu bóng phải thay đổi theo bố cục. Cần chốt cách xử lý khối phố do người chơi sửa.
4. Đo tối thiểu ở tiệm và hẻm mẫu: nhân vật đứng/ngồi, ghế kéo ra, xe; cùng góc camera, độ phân giải, preset, số vật và 30 giây sau khi tải. Ghi thiết bị, Safari/Chrome, độ phân giải thực, trung vị và p95 thời gian khung hình, FPS và ảnh ở từng mức chất lượng. Máy Windows có RTX 3060 Laptop và AMD Radeon Graphics; phép đo GPU ở trên dùng AMD. Người dùng có iPhone và cần mở bài đo trên Safari để thu số điện thoại thật.

**Việc tiếp theo sau #234:** kỹ thuật cho mức trung bình, bóng nhà tĩnh có phải cập nhật khi thay bố cục không, và ngưỡng FPS/p95 chấp nhận được trên iPhone. Sau khi có đủ số đo, hoàn thiện test mức chất lượng và áp vào `runtime`, rồi chạy `pnpm verify`.

## Thu số cảnh tiệm trên thiết bị thật

Mở bản thử tiệm với `?quality=low&measure=1`. Bảng HUD hiện FPS trung bình, trung vị và p95 thời gian giữa hai khung sau một cửa sổ 30 giây. Giữ ứng dụng ở phía trước và không xoay, phóng hoặc di chuyển nhân vật; các thao tác đó, thay chất lượng, đổi tiệm, bật tắt bóng, đổi tab hoặc mất WebGL đều bắt đầu lại cửa sổ đo. Ghi kết quả khi bật bóng tiếp đất, sau đó tắt bằng công tắc cùng tên và chờ một cửa sổ mới. Giữ cùng thiết bị, cảnh, mức chất lượng và góc nhìn. Đây là khoảng cách giữa các khung trên trình duyệt, không phải thời gian GPU.

## Thu số trên iPhone Safari

Máy tính và iPhone cần cùng mạng Wi-Fi. Chạy `$env:LIBRARY_HOST='0.0.0.0'; pnpm assets:library` trên PowerShell, rồi mở `http://<IP-LAN-của-máy-tính>:4173/library/lighting.html?measure=1&preset=shop-daylight&bloom=0&fog=0` trên Safari. Dòng FPS, trung vị và p95 cập nhật sau mỗi 30 giây; URL giữ `measure=1` khi đổi tùy chọn. Đổi tùy chọn hoặc chuyển khỏi trang sẽ bắt đầu lại phép đo. Chờ sau khi tải, giữ trang ở phía trước và chụp kết quả khi **tắt** bóng, rồi bật “Bóng đổ thử nghiệm”, chờ chu kỳ 30 giây mới và chụp lần nữa. Lặp lại với `preset=street-night` và cảnh `showcase-hem-mau.glb:`. Ghi tên iPhone, phiên bản iOS, độ phân giải màn hình và mức pin/nhiệt nếu thấy máy giảm hiệu năng. Số này là thời gian giữa các khung hình Safari, không phải GPU timer; phải so cùng máy, cùng cảnh và cùng góc nhìn.
