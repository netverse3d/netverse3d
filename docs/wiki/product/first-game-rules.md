# Luật game đầu tiên trên máy

Game chơi trên màn hình máy trong tiệm, theo REQ-033. Tên tạm: Đấu lõi. Luật viết bằng Go trong `packages/game-sim` theo ADR-0067; bản TypeScript hiện có trong `packages/game-shared` được gỡ khi bản WASM thay được. Đây là bộ luật v0; các số máu, sát thương, tầm và giới hạn lượt sẽ được chỉnh sau khi chơi thử, bằng PR sửa trang này.

## Tóm tắt

Hai bên đấu theo lượt trên bàn 7 × 7. Mỗi bên có một lõi cố định và năm quân. Bên nào phá lõi đối phương trước thì thắng.

## Bàn và vị trí đầu

- Bàn 7 × 7. Cột `a` đến `g` từ trái sang phải, hàng `1` đến `7` từ dưới lên.
- Bên A ở phía hàng 1, bên B ở phía hàng 7.
- Mỗi ô chứa tối đa một quân hoặc một lõi.

| Bên | Lõi  | Cận chiến  | Cơ động | Tầm xa     |
| --- | ---- | ---------- | ------- | ---------- |
| A   | `d1` | `c2`, `e2` | `d2`    | `b1`, `f1` |
| B   | `d7` | `c6`, `e6` | `d6`    | `b7`, `f7` |

## Lõi và quân

| Loại      | Máu | Đi tối đa | Đánh được                                               | Sát thương |
| --------- | --- | --------- | ------------------------------------------------------- | ---------- |
| Lõi       | 8   | không đi  | không đánh                                              | —          |
| Cận chiến | 4   | 1 ô       | ô kề theo hàng hoặc cột                                 | 2          |
| Cơ động   | 3   | 3 ô       | ô kề theo hàng hoặc cột                                 | 1          |
| Tầm xa    | 2   | 1 ô       | ô cách đúng 2 ô theo hàng hoặc cột, ô ở giữa phải trống | 2          |

## Một lượt

1. Chọn một quân của mình.
2. Đi từ 0 ô tới tối đa số ô của quân đó. Mỗi bước sang một ô kề theo hàng hoặc cột, ô đó phải trống. Không đi qua quân hay lõi.
3. Sau khi đi, có thể đánh một mục tiêu trong tầm: quân hoặc lõi của đối phương. Không đánh quân mình.

Thay cho bước 1–3, người chơi có thể nghỉ lượt.

Mục tiêu bị trừ máu bằng sát thương của quân đánh. Quân về 0 máu bị gỡ khỏi bàn.

## Thứ tự và kết thúc

- Seed của ván quyết định bên đi trước; sau đó hai bên luân phiên. Ngoài việc này, luật không có yếu tố ngẫu nhiên.
- Lõi về 0 máu: bên kia thắng ngay.
- Một bên không còn quân nào: bên kia thắng ngay.
- Mỗi bên tối đa 40 lượt. Hết lượt mà chưa phân thắng thua: bên còn nhiều máu lõi hơn thắng; bằng nhau thì bên còn tổng máu quân nhiều hơn thắng; vẫn bằng thì hoà.

## Tất định

Cùng seed và cùng chuỗi nước đi luôn cho cùng diễn biến và cùng kết quả. Trạng thái và nước đi tuần tự hoá được thành JSON. Giao diện, bot và huấn luyện dùng chung bộ luật này, theo ADR-0067.

## Bot luật ở M2

Ở M2 người chơi đấu với bot dùng luật cố định dưới đây. Bot chọn nước đi đầu tiên thoả điều kiện, xét theo thứ tự:

1. Nước đi đánh được lõi đối phương.
2. Nước đi hạ được một quân đối phương.
3. Nước đi đánh một quân đối phương, ưu tiên mục tiêu còn ít máu nhất.
4. Nước đi đưa một quân tới gần lõi đối phương nhất, tính theo tổng số ô chênh theo hàng và theo cột.
5. Nghỉ lượt.

Khi nhiều nước đi ngang nhau, bot xét quân theo thứ tự cận chiến bên trái, cận chiến bên phải, cơ động, tầm xa bên trái, tầm xa bên phải; trong cùng một quân, xét ô đích theo cột rồi theo hàng, mục tiêu theo cột rồi theo hàng. Nhờ vậy bot cũng tất định.
