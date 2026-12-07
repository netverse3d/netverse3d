# Danh mục nhân vật M1 — #100

REQ-003/ADR-0048 và quyết định #530: tóc, áo, quần, giày và một ô phụ kiện; mỗi ô có năm mẫu cộng không dùng. Danh mục tài sản nằm ở `packages/game-assets/avatar-catalog.json`, version 1. Không đưa cốc/thùng thành phụ kiện chọn được, không gộp mở khoá REQ-057.

## Nguồn và lớp cơ bản

Tái dùng nhân vật do nhóm dựng trong `character-base.blend`, tóc trong `hair-default.blend`, kính/tai nghe/ba lô trong `accessories.blend`. Giữ nguyên ba tệp gốc này, `clips.blend`, player và player-lod. Script mới `pipeline/make_avatar_wardrobe.py` tách vật liệu và tạo biến thể, giữ UV/nhóm trọng số; tệp trung gian là `source/avatar-wardrobe.blend`, bản xuất là `exported/avatar-wardrobe.glb`. Nguồn mới được khai là sinh từ script, nguồn nhân vật cũ vẫn dựng tay theo ADR-0015/0018.

Đề xuất lớp cơ bản dùng lại hoodie kín tay, quần dài và sneaker của nhân vật hiện có. `base_skin` giữ da/mặt; `base_upper`, `base_lower`, `base_footwear` giữ trang phục cơ bản. Khi chọn mẫu, consumer thay đúng lớp cơ bản của ô đó; khi không dùng, giữ lớp cơ bản. Tóc/phụ kiện không có lớp thay thế: không dùng thì ẩn. Không xoá toàn bộ áo/quần/giày để làm lựa chọn không dùng.

![Lớp cơ bản không dùng đồ tuỳ chỉnh](../../../packages/game-assets/library/avatar-wardrobe/basic.png)

Năm mẫu áo là các biến thể hoodie dựa trên dáng có sẵn: nguyên bản, nửa khoá kéo, nhiều túi, thể thao và dáng dài. Đây là năm mẫu có khác hình học, không phải năm bộ màu. Các nhóm còn lại tái dùng và thay hình/chi tiết theo inventory dưới đây. Không đổi consumer game, màn tạo nhân vật hoặc API trong #100.

## Inventory

Mỗi dòng khai ID, ô, mesh, source trung gian, source đầu vào, rig, vật liệu đổi màu, bảng màu, trạng thái và ảnh trong JSON. Tất cả dùng rig `rig`/31 xương của assets config, clip lấy từ `player.glb`/`clips.blend`. Các ảnh là kết xuất GLB thật, ba hướng trước/hông/sau, dưới bộ đèn studio dùng chung.

| ID                   | Mẫu                 | Nguồn tái dùng         | Phần đổi màu                       | Tam giác | Ảnh                                                                                    |
| -------------------- | ------------------- | ---------------------- | ---------------------------------- | -------: | -------------------------------------------------------------------------------------- |
| `hair_side_swept`    | Tóc mái lệch        | `hair-default.blend`   | `hair`                             |    8.000 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/hair_side_swept.png)    |
| `hair_crop`          | Tóc ngắn dựng       | `hair-default.blend`   | `hair`                             |    8.000 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/hair_crop.png)          |
| `hair_bob`           | Tóc bob             | `hair-default.blend`   | `hair`                             |    8.000 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/hair_bob.png)           |
| `hair_ponytail`      | Tóc buộc sau        | `hair-default.blend`   | `hair`                             |    8.448 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/hair_ponytail.png)      |
| `hair_topknot`       | Tóc búi cao         | `hair-default.blend`   | `hair`                             |    8.224 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/hair_topknot.png)       |
| `upper_hoodie`       | Áo hoodie           | `character-base.blend` | `hoodie`, `rib`                    |    8.200 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/upper_hoodie.png)       |
| `upper_zip`          | Hoodie nửa khoá kéo | `character-base.blend` | `hoodie`, `rib`                    |    8.416 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/upper_zip.png)          |
| `upper_pockets`      | Hoodie nhiều túi    | `character-base.blend` | `hoodie`, `rib`, `wardrobe_cloth`  |    8.632 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/upper_pockets.png)      |
| `upper_track`        | Hoodie thể thao     | `character-base.blend` | `hoodie`, `rib`, `wardrobe_cloth`  |    8.416 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/upper_track.png)        |
| `upper_shell`        | Hoodie dáng dài     | `character-base.blend` | `hoodie`, `rib`, `wardrobe_cloth`  |    8.632 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/upper_shell.png)        |
| `lower_jeans`        | Quần jeans          | `character-base.blend` | `jeans`, `denim`                   |    3.936 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/lower_jeans.png)        |
| `lower_cargo`        | Quần túi hộp        | `character-base.blend` | `jeans`, `denim`, `wardrobe_cloth` |    4.368 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/lower_cargo.png)        |
| `lower_joggers`      | Quần jogger         | `character-base.blend` | `jeans`, `denim`                   |    3.936 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/lower_joggers.png)      |
| `lower_track`        | Quần thể thao       | `character-base.blend` | `jeans`, `denim`, `wardrobe_cloth` |    4.584 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/lower_track.png)        |
| `lower_work`         | Quần bảo hộ         | `character-base.blend` | `jeans`, `denim`, `wardrobe_cloth` |    4.152 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/lower_work.png)         |
| `footwear_sneakers`  | Giày sneaker        | `character-base.blend` | `shoe`                             |    3.976 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/footwear_sneakers.png)  |
| `footwear_high_tops` | Giày cổ cao         | `character-base.blend` | `shoe`, `wardrobe_cloth`           |    4.192 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/footwear_high_tops.png) |
| `footwear_slip_ons`  | Giày đai ngang      | `character-base.blend` | `shoe`, `wardrobe_cloth`           |    4.192 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/footwear_slip_ons.png)  |
| `footwear_boots`     | Giày boot           | `character-base.blend` | `shoe`, `wardrobe_cloth`           |    4.408 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/footwear_boots.png)     |
| `footwear_runners`   | Giày chạy bộ        | `character-base.blend` | `shoe`, `wardrobe_cloth`           |    4.192 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/footwear_runners.png)   |
| `accessory_glasses`  | Kính gọng           | `accessories.blend`    | `frame`                            |      984 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/accessory_glasses.png)  |
| `accessory_headset`  | Tai nghe            | `accessories.blend`    | `cupshell`, `band`                 |    2.496 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/accessory_headset.png)  |
| `accessory_backpack` | Ba lô               | `accessories.blend`    | `bag`, `bag2`                      |    1.364 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/accessory_backpack.png) |
| `accessory_beanie`   | Mũ len              | `character-base.blend` | `wardrobe_cloth`                   |      960 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/accessory_beanie.png)   |
| `accessory_scarf`    | Khăn quàng          | `character-base.blend` | `wardrobe_cloth`                   |      620 | [Ba góc](../../../packages/game-assets/library/avatar-wardrobe/accessory_scarf.png)    |

Mức trần mỗi mẫu kế thừa `budgetSource` từ `assets.config.json:character.meshes`: tóc 9.000; các phần trang phục/thân dùng trần body 28.000; kính/mũ/khăn 1.200; tai nghe 2.800; ba lô 1.600. Không đặt trần mới hoặc nới các trần này. Các giới hạn từng phần không phải kết luận hiệu năng cả nhân vật hoặc cảnh.

## Màu và lựa chọn

Bảng cố định đề xuất trong catalog: Mực `#282533`, Tím `#6C568C`, Xanh ngọc `#326A6C`, Đất nung `#985848`, Kem `#D2C8AE`, Xám xanh `#596878`. Chỉ đổi `colorMaterials` của mẫu đã chọn; giữ da, mặt, đế giày, khoá và chi tiết cố định. Màu tóc còn chịu màu đỉnh/sắc độ gốc để giữ phân lớp tóc.

Ví dụ lựa chọn tài sản, chưa phải contract API Identity:

```json
{
  "version": 1,
  "items": {
    "hair": {
      "id": "hair_side_swept",
      "color": "ink"
    },
    "upper": {
      "id": null,
      "color": null
    },
    "lower": {
      "id": null,
      "color": null
    },
    "footwear": {
      "id": null,
      "color": null
    },
    "accessory": {
      "id": null,
      "color": null
    }
  }
}
```

`null` là không dùng, không tính vào năm mẫu. Mỗi ô có đúng một cặp ID/màu; phụ kiện là một ô đơn. Validator mẫu tại `tools/avatar-catalog.mjs` từ chối danh sách hai phụ kiện, ô phụ, ID thuộc ô khác, màu lạ, version không hỗ trợ và màu gắn vào ô không dùng. #101 vẫn phải định nghĩa contract API và kiểm phía server; không lấy công cụ Node này làm nguồn lưu tài khoản.

## Bàn giao cho #101 và #41

- Catalog và file nằm trong assets config, được kiểm/nối dấu xuất và được copy cùng thư viện. Resolver/renderer avatar và API/persistence thuộc #101; UI chọn và fallback thuộc #41. Bản này chưa đưa bộ đồ vào game hoặc màn tạo nhân vật.
- Bundle là kho mẫu, không phải một actor đã phối đồ: cần áp lựa chọn trước khi gắn vào cảnh, chỉ hiện `base_skin` và một mẫu hoặc lớp cơ bản cho mỗi ô, không hiện đồng thời tất cả 29 mesh.
- Giữ đúng xương/inverse bind và clip chung. Khi tạo nhiều actor, sao bộ xương; clone vật liệu cần đổi màu và dọn tài nguyên riêng, giữ geometry/nguồn được chia sẻ. Công cụ ảnh dùng SkeletonUtils, createActorLook và studioLights hiện có để kiểm, không thêm một renderer avatar production khác.
- Mũ len khai `coveredSlots: ["hair"]`: che mesh tóc khi đang đội, giữ ID/màu tóc đã chọn để hiện lại khi tháo mũ. Không đổi lựa chọn hoặc coi tổ hợp tóc/mũ là recipe lỗi. Các mẫu còn lại không che ô khác.
- Ảnh ngồi kiểm skin trong không gian trống, chưa kiểm va chạm với mọi ghế. Khi tích hợp, giữ quy tắc `wearsBackpack` hiện hành để bỏ ba lô ở các hành động ngồi; phần gắn vào ghế/game thuộc consumer, không sửa trong #100.
- Phiên bản không hỗ trợ, mẫu không khả dụng và fallback do #101 bàn giao cho #41 theo ADR-0048; không tự xác nhận lưu thành công từ ảnh xem trước hoặc dữ liệu local.

## Sinh, xuất và kiểm

```sh
pnpm assets:generate avatar-wardrobe
pnpm assets:export --wardrobe-only
pnpm assets:check --require-content
node packages/game-assets/tools/render-avatar-preview.mjs
pnpm --filter @netverse/game-assets test
pnpm verify
```

Lựa chọn xuất chỉ wardrobe giữ nguyên các GLB cũ; không có lựa chọn vẫn xuất toàn bộ như trước. Dấu xuất tính cả catalog để phát hiện thay đổi dữ liệu khi chưa kiểm lại. Công cụ ảnh dùng Chrome/CDP có sẵn của repo và cổng HTTP tạm, không cần thêm dependency; đóng browser/server sau khi xong. Ghi phần đỏ/bỏ qua theo từng lượt trong PR.

Kiểm rig/skin trên GLB thật; so ma trận 31 xương với player gốc ở đứng/đi/ngồi, ba thời điểm mỗi clip, kiểm mọi đỉnh skin hữu hạn. 25 mẫu có ảnh ba góc; năm tổ hợp đại diện có ảnh ở cả ba tư thế. Đây là kiểm 5 tổ hợp đầy đủ và từng mẫu, không phải toàn bộ 6⁵ tổ hợp kể cả không dùng, và không chứng minh tích hợp/persistence/gameplay.

| Tổ hợp | Đứng                                                                           | Đi                                                                             | Ngồi                                                                               |
| ------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 1      | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-1-idle.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-1-walk.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-1-sit_idle.png) |
| 2      | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-2-idle.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-2-walk.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-2-sit_idle.png) |
| 3      | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-3-idle.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-3-walk.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-3-sit_idle.png) |
| 4      | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-4-idle.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-4-walk.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-4-sit_idle.png) |
| 5      | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-5-idle.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-5-walk.png) | [Ảnh](../../../packages/game-assets/library/avatar-wardrobe/outfit-5-sit_idle.png) |

Các ảnh và `library/avatar-wardrobe/inspection.json` ghi phần đang hiện, clip và số đo của khung kết xuất. Mỗi ảnh gồm ba bản sao nhân vật; không dùng bộ đếm đó làm số tam giác riêng một actor hoặc bằng chứng FPS thiết bị thật. Màu Tím được dùng khi chụp mẫu để so cấu tạo; lớp cơ bản giữ màu nguồn.
