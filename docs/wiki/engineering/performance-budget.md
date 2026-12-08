# Ngân sách hiệu năng thành phố

Trang này đề xuất mức khởi đầu cho REQ-042, REQ-004 và REQ-019. Các mức cần được chốt lại sau khi đo trên điện thoại thật và GPU tích hợp. Cảnh là dữ liệu, chỉ đặt part đã đăng ký theo [ADR-0019](../../decisions/ADR-0019-registered-parts-and-one-render-standard.md).

## Phép đo hẻm mẫu

Hẻm mẫu trên `staging` vốn đã gộp bản sao bằng `InstancedMesh` trong `buildShop`; bảng dưới so cách lắp đó với cách nhân bản từng món (`?assembly=clones`) để thấy phần lời gọi vẽ mà instancing tiết kiệm. Trước thay đổi này, bộ đếm của `library/street.html` đọc `renderer.info` sau pass bloom nên chỉ hiện 1 lời gọi vẽ; nay bộ đếm lấy số của pass cảnh.

Chạy `node packages/game-assets/tools/measure-street.mjs` để đọc GLB đã xuất và kế hoạch của `blocks/hem-mau.json` (12 ô, 31 lần đặt part phố, bốn xe, một cụm `signal`/`walk`). Số lời gọi vẽ ở bảng đầu là số primitive phải gửi cho cảnh, không gồm các pass hậu xử lý, lưới phụ và hạt thời tiết. Chạy `node packages/game-assets/tools/measure-street-renderer.mjs` để mở đúng trang bằng Chrome headless và đọc `renderer.info` của pass cảnh sau khi tải xong.

| Chỉ số                                           |                   Nhân bản từng món |                      Gộp instancing |
| ------------------------------------------------ | ----------------------------------: | ----------------------------------: |
| Lời gọi vẽ phố                                   |                                  49 |                                  22 |
| Lời gọi vẽ xe                                    |                                  25 |                                  25 |
| Lời gọi vẽ đèn giao thông                        |                                   9 |                                   9 |
| Tổng lời gọi vẽ                                  |                                  83 |                                  56 |
| Tam giác phố                                     |                              12.960 |                              12.960 |
| Tam giác xe                                      |                               7.948 |                               7.948 |
| Tam giác đèn giao thông                          |                               1.992 |                               1.992 |
| Tổng tam giác                                    |                              23.012 |                              23.012 |
| Bộ nhớ ảnh phố, xe và đèn, RGBA × 1,33 mip       |         66.941.091 byte (63,84 MiB) |         66.941.091 byte (63,84 MiB) |
| Lời gọi vẽ đo bằng `renderer.info` của pass cảnh |                                  84 |                                  59 |
| Tam giác đo bằng `renderer.info` của pass cảnh   |                              22.550 |                              23.914 |
| Khung hình mỗi giây, Chrome headless SwiftShader |                     Chưa đo tự động |                     Chưa đo tự động |
| FPS điện thoại                                   | Chưa đo, cần đo tay trên điện thoại | Chưa đo, cần đo tay trên điện thoại |

Các số lượt vẽ ở bảng trên được đo trước khi phòng thử thêm nhân vật tham chiếu và bóng tiếp đất. Với nhân vật bản nhẹ, xe và bóng tiếp đất trong Chrome headless 1.280 × 800, preset phố đêm, một lượt quan sát ghi 86 lời gọi vẽ khi bật bóng và 81 khi tắt; số này phụ thuộc góc nhìn và không thay cho đo FPS trên thiết bị thật.

Ba ảnh JPEG nhúng trong `street-parts.glb`, `vehicle-parts.glb` và `traffic-parts.glb` đều 2.048 × 2.048. Công thức bộ nhớ chỉ tính ba ảnh này, chưa gồm palette sinh lúc chạy, framebuffer, bóng, bloom và ảnh của các bộ khác. Số `renderer.info` được script Chrome headless đọc qua DevTools ở 1.400 × 850 với SwiftShader. Số tam giác của cách nhân bản thấp hơn vì từng bản sao bị cắt theo khung nhìn riêng, còn `InstancedMesh` cắt theo cả nhóm. Số đo lệch vài lời gọi so với phép đếm vì cảnh có thêm vật ngoài kế hoạch đặt part, như lưới mưa và lưới hỗ trợ, và vì phần bị cắt theo khung nhìn. SwiftShader dựng bằng CPU nên số khung hình chỉ để so tương đối, không đại diện thiết bị thật; cần đo lại trên máy có GPU và trên điện thoại.

## Mức đề xuất

| Phạm vi hiển thị                 | Tam giác |       Lời gọi vẽ |            Ảnh resident |              Đèn động |
| -------------------------------- | -------: | ---------------: | ----------------------: | --------------------: |
| Một khu quanh người chơi         |  250.000 |              300 |                  64 MiB | Tối đa 6 mỗi khối phố |
| Một ô 4 m, phần hình học phân bổ |   12.000 | 12 trước khi gộp | Ảnh dùng chung theo khu |         Theo khối phố |

Hẻm mẫu dùng trung bình 1.742 tam giác và 3,9 lời gọi vẽ sau gộp trên một ô; đây chỉ là trung bình của cảnh mẫu, không phải trần cho một ô đông vật. 12 ô ở trần tam giác chiếm 144.000, để lại 106.000 cho người, xe và hiệu ứng trong khu. Bộ ảnh hiện chiếm 42,56 MiB, nên 64 MiB để lại khoảng 21,44 MiB cho ảnh khác. Các trần này là mục tiêu lập kế hoạch, chưa là ngưỡng tự động chặn asset.

| Loại part                 | Số phân bổ mỗi ô tham chiếu | Trần mỗi món | Đóng góp vào ô |
| ------------------------- | --------------------------: | -----------: | -------------: |
| `road`                    |                           1 |          600 |            600 |
| `sidewalk`                |                           2 |          300 |            600 |
| `shopfront`               |                           1 |          600 |            600 |
| `storey`                  |                           3 |        1.000 |          3.000 |
| `roof`                    |                           1 |          700 |            700 |
| `pole`                    |                         0,5 |          900 |            450 |
| `wires`                   |                         0,5 |          500 |            250 |
| `lamp`                    |                         0,5 |          700 |            350 |
| `bin`                     |                           1 |          300 |            300 |
| `board`                   |                           1 |          300 |            300 |
| `planter`                 |                           1 |        1.500 |          1.500 |
| `motorbike`               |                         0,5 |        1.800 |            900 |
| `car`                     |                        0,25 |        3.000 |            750 |
| `roadsign`                |                        0,25 |          800 |            200 |
| `streetlight`             |                        0,25 |        1.200 |            300 |
| `camera`                  |                        0,25 |        1.200 |            300 |
| `cart`                    |                         0,1 |        3.500 |            350 |
| `landmark`                |                         0,1 |        2.500 |            250 |
| `signal`                  |                         0,1 |        1.500 |            150 |
| `walk`                    |                         0,1 |        1.000 |            100 |
| `tower`                   |                        0,03 |        1.600 |             48 |
| **Tổng một ô tham chiếu** |                             |              |     **11.998** |

Phép tính là `Σ(số phân bổ × trần mỗi món) = 11.998 ≤ 12.000` tam giác mỗi ô. Với khu tham chiếu 20 ô và 10.000 tam giác dự phòng cho người, hiệu ứng và phần chung: `11.998 × 20 + 10.000 = 249.960 ≤ 250.000` tam giác mỗi khu. Các trần này bằng `maxTriangles` đã đăng ký, nhưng tổng ngân sách khu vẫn phải kiểm theo số lần đặt và số khu đang resident trước khi tải thêm.

## Instancing và LOD

`runtime/street-instancing.mjs` gộp mỗi primitive tĩnh của cùng part thành một `InstancedMesh`, giữ vị trí và góc quay riêng. Thân xe cần sơn theo xe, bánh, đèn xe, bóng `*_bulb_*` và hình `walk_a_stop/go` là đối tượng riêng để điều khiển khi chạy. Xe hiện được dựng riêng qua `createVehicle`. Trang hẻm dùng chế độ gộp mặc định; `?assembly=clones` nhân bản từng món để so sánh.

Một ô trong `assets.config.json` có thể khai `"lod": { "suffix": "low", "distance": 32 }` bên cạnh `variants`. Tên part nhẹ của `storey_a` là `storey_a_low` trong cùng bộ đã đăng ký; khoảng cách tính bằng mét từ camera tới part, chuyển sang bản nhẹ khi `distance >= 32`. `validateKitLod` kiểm hậu tố, khoảng cách dương và tên không trùng biến thể; không khai `lod` thì luôn dùng part gốc. `selectStreetLod` chỉ chọn tên, chưa tạo mesh nhẹ hay tự chuyển LOD trong trang hẻm. Khi có mesh nhẹ, phải đăng ký và xuất theo quy trình tài sản hiện hành.

Ở chất lượng thấp, tắt A5 (quầng mềm và tia sáng qua khe nhà), M1 (phản chiếu mặt đường ướt) và T1 (hạt mưa xiên nhìn thấy; trạng thái thời tiết vẫn đổi). Giữ trạng thái thời tiết và tín hiệu giao thông để người cùng khu vẫn thấy cùng logic.

## Tòa tầm trung (#480)

`runtime/tower-assembly.mjs` lắp ba công thức `MIDRISE_EXAMPLES` từ các module của `tower-parts.glb`. Tầng, góc, ban công và cửa sổ lặp đi theo primitive của module thành `InstancedMesh`; phần đế và mái được gộp theo vật liệu trong từng tòa. Ba tòa giữ ba bộ màu riêng. Hình học gộp có chủ sở hữu riêng, được hủy khi đổi bộ ghép; hình học nguồn, AO và vật liệu dùng chung được giữ lại.

Script sinh chỉ tạo mặt hướng ra ngoài cho các lớp mặt tiền, giữ vát mép ở bản gần và bỏ mặt lưng áp tường, mặt dưới sàn. Bản xa bỏ chi tiết lồng phơi và bề dày khuất; giữ vị trí, nhịp tầng, ban công và đường bao mái. Hình học vẫn sinh từ `pipeline/`, qua `.blend` và lệnh xuất hiện có.

Mốc sau #480 (`06382df`), trước khi thay mặt tiền ở #478. Đếm primitive trong GLB và kế hoạch ghép bằng `node packages/game-assets/tools/measure-towers.mjs`:

| Tòa     | Gần trước | Gần sau | Xa trước | Xa sau | Lần vẽ trước | Lần vẽ sau |
| ------- | --------: | ------: | -------: | -----: | -----------: | ---------: |
| 6 tầng  |    26.076 |  10.752 |   11.352 |  1.726 |           67 |          6 |
| 9 tầng  |    42.464 |  17.184 |   17.952 |  2.490 |          132 |          9 |
| 12 tầng |    60.176 |  24.000 |   27.936 |  4.050 |          159 |          9 |
| Tổng    |   128.716 |  51.936 |   57.240 |  8.266 |          358 |         24 |

Các cột tam giác chỉ tính ba tòa, không tính nhân vật, lưới sàn, pass hậu xử lý hoặc LOD ẩn. Đây là chi phí bộ ghép trước khi cắt theo khung nhìn; số đo pass cảnh có thể thấp hơn khi camera chỉ thấy một phần bộ ghép. Bộ đếm lab cũ hiện 225.816 vì cộng cả hai LOD và cả các món nhân vật đã ẩn. Ở bản gần, số tam giác thực của ba tòa giảm khoảng 59,6%, số lần vẽ giảm 93,3%. Các số này không phải phép đo FPS; chưa đo hiệu năng trên điện thoại thật.

Trang `library/lab.html?set=Ba%20to%C3%A0%20nh%C3%A0%20t%E1%BA%A7m%20trung&spin=0` dùng bộ lắp mới. Thêm `lod=near` hoặc `lod=far` để cố định mức khi đối chiếu ảnh; mặc định tự chuyển theo khoảng cách 48 m đã khai trong registry. Khoảng cách được tính tới hộp bao của tòa để camera gần mái vẫn thấy bản gần; khi tiến lại, bản xa được giữ đến 45,6 m để tránh nhấp nháy ở ngưỡng. Mỗi module vẫn dùng bản `*_low` đã đăng ký. Thêm `lighting=street-night` để xem dưới preset phố đêm dùng chung.

Bộ đếm góc dưới chỉ lấy pass cảnh, không cộng hậu xử lý. Dòng **ba tòa** tách riêng chi phí của bộ ghép; bảng **Tam giác** chỉ cộng mesh đang hiện và nhân số bản sao của `InstancedMesh`. `runtime/tower-budget.test.mjs` chặn trên GLB thật khi một tòa vượt 25.000 tam giác gần, 5.000 tam giác xa hoặc 12 lần vẽ. Workflow `assets` tải Git LFS thật và chạy ca này; job test không có nội dung LFS chỉ bỏ qua ca hình học đó.

## Sau khi áp mặt tiền #478

[Hệ mặt tiền dùng chung](./facades.md) thêm cửa lõm, kính nhận môi trường và atlas cho bản xa. Các tầng kỹ thuật xuất hiện ít được gộp vào phần cố định theo vật liệu, thay vì thêm một nhóm instance ít phần tử cho mỗi biến thể. Các module lặp chính vẫn dùng instancing.

| Tòa     | Tam giác gần | Tam giác xa | Lần vẽ |
| ------- | -----------: | ----------: | -----: |
| 6 tầng  |        9.672 |       1.030 |      9 |
| 9 tầng  |       16.848 |         942 |      9 |
| 12 tầng |       22.788 |       2.442 |      9 |
| Tổng    |       49.308 |       4.414 |     27 |

Các số vẫn chỉ tính bộ ghép trước cắt theo khung nhìn, không phải số FPS. Cả hai LOD tiếp tục nằm dưới trần của #480; công cụ đo hiện tại trả về bảng này. Atlas chỉ số dùng chung 512×1024, không mip, chiếm 2 MiB RGBA; mật độ nướng tạm và việc chuyển sang chuẩn #237 được ghi trong trang mặt tiền.

## Tải khu theo vị trí người chơi cho #242

Chia bản đồ theo hợp đồng `city-map.v1` thành khu và khối phố có hộp giới hạn; `mapBounds(map, { blocks })` tính giới hạn từ dữ liệu bản đồ và kích thước khối. Client nạp trước khu đang đứng cùng các khối tiếp giáp trong bán kính nhìn; khi người chơi tiến gần rìa, nạp khu kế trước khi qua ranh. Giữ vùng đệm khi rời khu để tránh tải lại liên tục. Khi khu ra ngoài vùng đệm, huỷ instance, vật liệu riêng của xe và tài nguyên không còn tham chiếu; ảnh và hình học dùng chung chỉ huỷ khi không khu nào dùng. Tính ngân sách theo tổng khu đang resident, ưu tiên giảm LOD và hiệu ứng trước khi hoãn nạp khối xa. Cần đo thời gian nạp, bộ nhớ và giật khung trên điện thoại trong #242.
