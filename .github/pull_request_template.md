## Vấn đề

<!-- Điều gì đang sai hoặc còn thiếu, nói bằng lời thường. -->

## Thay đổi

<!-- Người dùng hoặc nhóm sẽ thấy khác gì. -->

## Truy vết

Closes #
REQ hoặc ADR:

## Cách kiểm

<!-- Đã kiểm gì và thấy gì, cả phần chưa kiểm được. -->

## Ảnh hưởng

<!-- Thứ tự triển khai, cấu hình mới, việc cần người khác làm. -->

## Đối chiếu Xong khi nào

<!-- Mỗi AC của issue một dòng. Kết quả: Đạt (kèm bằng chứng), Không áp dụng — lý do, hoặc Sau merge — lý do. AC chưa đạt thì PR chưa xong. Bằng chứng: lệnh và kết quả rút gọn, tên ca test, ảnh, liên kết lần chạy. Issue cũ chưa đánh mã AC thì chép từng dòng của mục Xong khi nào. -->

| AC   | Kết quả | Bằng chứng |
| ---- | ------- | ---------- |
| AC-1 |         |            |

## Tiêu chí và cách kiểm

- [ ] `pnpm verify` xanh ở local
- [ ] Việc này không lệch với REQ hoặc ADR đã chốt; nếu lệch, đã hỏi và ghi lại quyết định
- [ ] Đã cập nhật wiki, hợp đồng, trạng thái REQ nếu cần
- [ ] Việc chưa xong nằm sau cờ tính năng đã khai trong `docs/flags.yaml`; thay đổi schema và hợp đồng chạy được với bản liền trước
- [ ] Không có secret, mã số sinh viên, dữ liệu thật, hoặc mã chưa rõ nguồn gốc
- [ ] PR mô hình hoặc cảnh thành phố: kèm ảnh lab ba góc có nhân vật, ảnh dưới ánh sáng phố đêm, bảng chấm theo mã tiêu chí mỹ thuật, số tam giác và lời gọi vẽ; chờ người dẫn dắt duyệt bằng mắt, không bật tự merge (ADR-0044)

Review là tùy chọn và không cần approval để merge. Góp ý review dùng `COMMENT`. Nếu `CHANGES_REQUESTED` chặn PR, người merge kiểm tra issue cùng pipeline rồi dismiss trạng thái đó khi đủ điều kiện.
