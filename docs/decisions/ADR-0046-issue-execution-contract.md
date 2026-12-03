# ADR-0046: Issue là hợp đồng thi hành

- Trạng thái: accepted
- Ngày: 2026-12-03
- Xem thêm: [ADR-0009](./ADR-0009-traceability-and-drift.md), [ADR-0036](./ADR-0036-pr-merge-policy.md), [ADR-0044](./ADR-0044-recognizable-landmarks-and-city-art-review.md)

## Bối cảnh

Người và agent AI nhận việc từ issue. Ngày 03/12/2026 có 136 issue mở. Chỉ 18 issue, thuộc lộ trình #376, có tiêu chí đánh mã, có cách kiểm cho từng tiêu chí, có ca âm, lệnh kiểm và điều cấm. Phần còn lại ghi mục "Xong khi nào" kiểu "bot qua lại tự nhiên; pnpm verify xanh". Với những issue đó, mỗi agent tự quyết phạm vi, chỗ sửa, hằng số nghiệp vụ và cách kiểm, nên cùng một issue cho ra kết quả khác nhau. 32 issue sinh từ sổ yêu cầu vẫn còn dòng chờ bổ sung, và nhiều issue gộp nghiên cứu, chốt phương án và triển khai làm một.

Gate hiện tại chỉ kiểm metadata của issue. Mẫu PR chỉ có một ô tự tick "đã đáp ứng Xong khi nào".

## Hướng đã được chọn

Issue sẵn sàng làm là một hợp đồng khép kín. Người hay agent chỉ cần đọc issue và các tài liệu được dẫn là làm được, không phải đoán. Hai người làm cùng issue có thể viết mã khác nhau nhưng phải cho cùng kết quả quan sát được.

## Quyết định

1. Mục "Xong khi nào" giữ tên theo REQ-049. Mỗi tiêu chí viết theo ngữ pháp:

   ```
   - [ ] AC-<n> <điều kiện → hành động → kết quả quan sát được>
         Kiểm: <lệnh và kết quả mong đợi, tên ca test, bước thao tác, hoặc mã tiêu chí cùng người duyệt>
   ```

   - Không có cách kiểm thì không phải tiêu chí.
   - Issue đổi hành vi có ít nhất một tiêu chí ca âm.
   - `pnpm verify` xanh là điều kiện của mọi PR, không phải tiêu chí.
   - Từ cảm tính như đẹp, tự nhiên, mượt chỉ dùng khi cùng dòng có ngưỡng số hoặc mã tiêu chí.
   - Không đánh lại số AC khi xoá một tiêu chí.

2. Hằng số nghiệp vụ như ngưỡng, giá, quyền, ngân sách phải dẫn nguồn là REQ, ADR hoặc tệp cấu hình. Không có nguồn thì ghi vào mục Câu hỏi mở.
3. Issue chỉ sẵn sàng khi mục Câu hỏi mở trống hoặc mọi câu đã có câu trả lời kèm liên kết. Câu hỏi cần chốt lớn tách thành issue quyết định riêng và khai quan hệ chặn.
4. Một issue một loại việc: nghiên cứu, chốt quyết định, triển khai, nghiệm thu. Nghiên cứu kết thúc bằng báo cáo và đề xuất, không đưa vào production.
5. Issue dùng mẫu Công việc nêu vùng chạm và vùng không chạm, lệnh kiểm, điều không được làm. Issue lỗi nêu các bước tái hiện; ca test tái hiện là AC đầu tiên.
6. Việc mỹ thuật kiểm bằng mã trong [bảng tiêu chí mỹ thuật](../wiki/product/art-criteria.md) cùng người duyệt theo ADR-0044, kèm ảnh và số đo mà ADR-0044 yêu cầu.
7. Người sở hữu khu vực hoặc người dẫn dắt chuyển issue sang `Ready`. Agent được viết nháp nhưng không tự chuyển issue mà chính nó sẽ làm.
8. Người hay agent làm issue không sửa thân issue để khớp với mã đã viết. Thấy đặc tả sai thì bình luận vào issue và chờ người sở hữu sửa. Thân issue là hợp đồng hiện hành: bình luận giải thích được, nhưng đổi phạm vi hoặc AC chỉ có hiệu lực khi người sở hữu đưa vào thân issue.
9. Mô tả PR có bảng đối chiếu, mỗi AC một dòng kèm kết quả và bằng chứng. Người merge đối chiếu bảng này theo ADR-0036.

Issue mẫu: #383.

## Hệ quả

- Viết issue tốn công hơn, đổi lại agent yếu vẫn làm đúng việc và người merge có căn cứ đối chiếu.
- Issue cũ không bị sửa hàng loạt. Issue được làm rõ dần khi kéo vào kế hoạch. Issue đang làm hoặc đã có PR theo đặc tả cũ thì làm tiếp; PR chép từng dòng Xong khi nào vào bảng đối chiếu.
- Issue sinh từ sổ yêu cầu bằng `scripts/github/backlog.mjs` chưa theo ngữ pháp này, kể cả tiêu chí "mọi issue con đã đóng" của issue cha. Người sở hữu viết lại trước khi chuyển sang `Ready` cho tới khi bộ sinh được sửa.
- Kiểm tự động mới thấy được hình thức: thiếu AC, thiếu cách kiểm, còn câu hỏi mở. Đúng nghiệp vụ vẫn do người làm rõ issue và người merge chịu trách nhiệm.

## Kiểm chứng

- `scripts/github/standards.test.mjs` giữ mẫu PR, hướng dẫn đóng góp và quy tắc làm việc của repo nhất quán với quyết định này.
