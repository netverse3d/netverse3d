# ADR-0047: Metadata quản trị của issue chỉ ở thanh bên GitHub

- Trạng thái: accepted
- Ngày: 2026-12-03
- Xem thêm: [ADR-0046](./ADR-0046-issue-execution-contract.md), [ADR-0009](./ADR-0009-traceability-and-drift.md)

## Bối cảnh

Form issue có bốn dropdown Khu vực, Milestone, Priority, Effort. Workflow `issue-quality` đọc bốn heading đó trong thân issue ở mỗi lần tạo hoặc sửa rồi ghi nhãn `area:*`, Milestone, Priority, Effort lên issue. Hệ quả:

- Mỗi issue có hai bản metadata: một trong thân, một ở thanh bên. Thân issue dài thêm năm khối không phải đặc tả.
- Người quản lý đổi Priority ở thanh bên, sau đó ai sửa thân issue thì giá trị cũ trong thân ghi đè lại.
- Thiếu heading trong thân thì issue bị gắn `needs-triage` dù thanh bên đã đủ.

GitHub cho đặt nhãn, Milestone và Issue Fields ở thanh bên ngay lúc tạo issue. Issue form không đặt được Milestone và Issue Fields, nên chép qua thân là cách vòng duy nhất, và chính nó sinh ra hai nguồn.

## Quyết định

1. Type, nhãn `area:*`, Milestone, Priority, Effort, Assignees, Start date, Target date chỉ có một nguồn là metadata native của GitHub. Người tạo issue đặt chúng ở thanh bên.
2. Form issue không có ô cho các metadata trên. Thân issue chỉ chứa đặc tả theo ADR-0046.
3. Workflow `issue-quality` chỉ đọc metadata native và tính lại nhãn `needs-triage`: thiếu thì gắn, đủ thì gỡ. Workflow không ghi nhãn area, Milestone hay field nào. Workflow chạy khi issue được tạo, sửa, và khi nhãn, Milestone, Type hoặc field đổi.
4. Cổng PR giữ nguyên: PR đóng issue thiếu metadata native hoặc còn `needs-triage` vẫn bị chặn.
5. Thân issue cũ còn khối metadata thì khối đó bị bỏ qua. Xoá khối đó khỏi issue cũ là một việc riêng, có chạy thử và canary.

## Hệ quả

- Sửa thân issue không bao giờ đổi metadata.
- Người tạo issue phải đặt metadata ở thanh bên; quên thì nhận `needs-triage` ngay và PR bị chặn cho tới khi đặt.
- Revert thay đổi này khôi phục việc đọc thân issue; issue tạo trong thời gian này không có khối metadata nên sẽ bị gắn `needs-triage`.
