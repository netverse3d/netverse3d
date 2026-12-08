# Runbook chất lượng issue

## Tạo và sửa issue

1. Chọn mẫu phù hợp: Feature, Task, Bug hoặc mẫu chuyên biệt.
2. Ở thanh bên, đặt một nhãn `area:*`, Milestone, Priority; đặt Effort với Task và Bug. Feature không cần Effort. Không ghi các giá trị này vào thân issue.
3. Hoàn thành các ô đặc tả trong thân issue.
4. Workflow `issue-quality` chạy khi issue được tạo, sửa, đổi nhãn, Milestone, Type hoặc field. Nó đọc metadata native, gắn `needs-triage` khi thiếu và gỡ khi đủ. Nó không ghi nhãn area, Milestone hay field nào (ADR-0047).

Workflow dùng `GITHUB_TOKEN` với `contents: read` và `issues: write`. Workflow kiểm tra PR chỉ cần `contents: read` và `issues: read`. Không cấp thêm quyền cho hai workflow này.

Token của Actions không đọc được danh sách Issue Fields ở cấp tổ chức. ID field và option chuẩn được lưu trong `scripts/github/backlog.mjs`; khi đổi field hoặc lựa chọn trên GitHub, cập nhật danh mục này và chạy bộ test script.

## Kiểm hình thức đặc tả

Sau bước metadata, workflow `issue-quality` chạy `node scripts/github/issue-quality.mjs --spec <issue>` để kiểm thân issue theo [ADR-0046](../decisions/ADR-0046-issue-execution-contract.md). Có lỗi hoặc cảnh báo thì workflow đăng một bình luận bắt đầu bằng `<!-- issue-spec-lint -->`; lần sau sửa đúng bình luận đó, hết lỗi thì xoá. Workflow chỉ chạm bình luận do `github-actions[bot]` viết; bình luận của người khác không bị sửa hay xoá dù có dấu này. Bước này không sửa thân issue, không đổi metadata, không thêm nhãn và không làm hỏng job.

| Mã        | Mức       | Nghĩa                                                                                                                      |
| --------- | --------- | -------------------------------------------------------------------------------------------------------------------------- |
| `SPEC-00` | thông tin | Issue tạo trước khi ADR-0046 merge (`2026-12-03T09:53:11Z`) và không có mục Câu hỏi mở; không đăng bình luận               |
| `SPEC-01` | lỗi       | Thiếu mục bắt buộc của mẫu                                                                                                 |
| `SPEC-02` | lỗi       | Mục bắt buộc trống, `_No response_`, `...` hoặc dòng chờ bổ sung của bộ sinh                                               |
| `SPEC-03` | lỗi       | Mục Xong khi nào chưa có tiêu chí `AC-n`                                                                                   |
| `SPEC-04` | lỗi       | Trùng mã AC                                                                                                                |
| `SPEC-05` | lỗi       | AC chưa có dòng `Kiểm:` hoặc dòng đó chỉ là `...`                                                                          |
| `SPEC-06` | cảnh báo  | Công việc, Lỗi hoặc Tính năng chưa có AC ca âm                                                                             |
| `SPEC-07` | lỗi       | Mục Câu hỏi mở còn câu chưa trả lời: không bắt đầu bằng "Không", hoặc còn dấu `?`, gạch đầu dòng                           |
| `SPEC-08` | lỗi       | AC không có điều kiện và kết quả, hoặc chỉ là `...`                                                                        |
| `SPEC-09` | lỗi       | Một heading xuất hiện nhiều lần                                                                                            |
| `SPEC-10` | lỗi       | Issue tạo từ `2026-12-03T10:35:59Z` có mục Khu vực, Milestone, Priority hoặc Effort trong thân; đặt ở thanh bên (ADR-0047) |

Heading nằm trong khối code không được tính. Mẫu nhận theo Type và heading: Lỗi, Tính năng, Nghiên cứu (có "Câu hỏi nghiên cứu"), Câu hỏi cần chốt (có "Các lựa chọn và hệ quả"), còn lại là Công việc. Kiểm hình thức sạch không có nghĩa issue đúng nghiệp vụ hay đủ điều kiện Ready.

Chạy tay để xem kết quả một issue: `node scripts/github/issue-quality.mjs --spec <issue>`. Ngoài Actions lệnh chỉ in kết quả, không đăng hay sửa bình luận.

## Xử lý `needs-triage`

Nhãn này nghĩa là metadata ở thanh bên còn thiếu hoặc sai. Xem lỗi của lần chạy `issue-quality` trong tab Actions, đặt giá trị còn thiếu ở thanh bên; sự kiện đổi nhãn, Milestone hoặc field chạy lại workflow và gỡ `needs-triage`. Sửa thân issue không thay được thanh bên. Không tự đoán hoặc tự điền Priority, Effort thay người tạo issue.

PR có `Closes #<issue>` bị kiểm tra metadata. CI chặn PR nếu issue thiếu Type, một nhãn area, Milestone, Priority hoặc Effort bắt buộc, hoặc còn `needs-triage`. Assignees, Start date và Target date cũng phải có để issue sẵn sàng đóng qua PR.

## Audit issue đang mở

Chạy tại thư mục gốc với `GH_TOKEN` có quyền đọc issue và giá trị field của repo:

```sh
pnpm issues:audit
```

Lệnh mặc định chỉ đọc. Báo cáo liệt kê lỗi từng issue đang mở, số issue lỗi và preview các thay đổi nhãn `needs-triage`. Nó không điền hoặc sửa Type, Milestone, Priority, Effort, Assignee hay ngày.

Đọc preview và xử lý nội dung issue trước. Chỉ sau khi người phụ trách đã duyệt các thay đổi nhãn mới chạy chế độ ghi:

```sh
pnpm issues:audit --apply
```

Chế độ này áp dụng đúng các thay đổi nhãn trong preview: thêm `needs-triage` cho issue thiếu metadata, hoặc gỡ nhãn đó khi metadata hiện đã đủ. Nó không tự sửa các giá trị metadata. Sau đó chạy lại `pnpm issues:audit` để xác nhận báo cáo; sửa nội dung issue cần xử lý theo hướng dẫn ở phần trên.
