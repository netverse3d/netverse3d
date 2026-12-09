# ADR-0073: Màn nhập môn hỏi tên hiển thị và username trước khi vào game

- Trạng thái: accepted
- Ngày: 2026-12-07
- Bổ sung: [ADR-0069](./ADR-0069-username-as-player-id.md) mục 4
- Xem thêm: [ADR-0048](./ADR-0048-avatar-recipe-identity.md), [REQ-070](../requirements/registry.yaml), [REQ-001](../requirements/registry.yaml), [REQ-003](../requirements/registry.yaml)

## Bối cảnh

ADR-0069 thêm username duy nhất và một bước chọn username trước khi vào game. Tài khoản vẫn có tên hiển thị không duy nhất: đăng nhập bằng Google, Apple, Facebook, Zalo, GitHub thì identity chép tên từ nhà cung cấp; đăng ký bằng email thì người chơi tự gõ vào ô "Tên hiển thị (không bắt buộc)" trong form đăng ký, bỏ trống thì không có tên. Khi chạy thử, chủ dự án nhầm ô tên hiển thị với username duy nhất. Chủ dự án chốt ngày 2026-12-07: giữ cả hai tên, hiện tên hiển thị ở trên và @username ở dưới, và gom việc đặt tên vào một màn nhập môn.

## Các phương án

1. Bỏ tên hiển thị, chỉ còn username. Gọn nhưng mất tên thật mà đăng nhập mạng xã hội đã có, hồ sơ chỉ còn một chuỗi kỹ thuật.
2. Giữ ô tên hiển thị trong form đăng ký, màn nhập môn chỉ hỏi lại khi bỏ trống. Hai nơi cùng hỏi một việc, dễ nhầm như lần chạy thử.
3. Form đăng ký chỉ còn email và mật khẩu; một màn nhập môn hỏi cả tên hiển thị và username, có xem trước hai dòng.

## Quyết định

Chọn phương án 3.

1. Form đăng ký trên web chỉ có email và mật khẩu. API đăng ký của REQ-001 giữ nguyên, kể cả trường `displayName` không bắt buộc.
2. Tài khoản thiếu tên hiển thị hoặc username phải qua màn nhập môn trước khi vào game. Màn này là một màn, gồm ô tên hiển thị, ô username và thẻ xem trước: tên hiển thị ở trên, @username ở dưới.
3. Tên hiển thị bắt buộc, không duy nhất, dài tối đa 120 ký tự như giới hạn đang có; không được để trống hoặc chỉ có khoảng trắng.
4. Đăng nhập bằng nhà cung cấp có tên thì ô tên hiển thị được điền sẵn tên đó; người chơi sửa được. Đăng ký bằng email thì ô để trống, không gợi ý từ phần trước @ của email để tránh lộ email.
5. Ô username được gợi ý từ tên hiển thị: bỏ dấu, viết thường, nối các từ bằng dấu chấm, cắt theo quy tắc của ADR-0069, kiểm còn trống, trùng thì thêm số. Người chơi sửa được; người chơi đã tự sửa thì không ghi đè.
6. Nơi hiện người chơi (thanh tài khoản, hồ sơ công khai, danh sách trong tiệm) hiện tên hiển thị ở trên, @username ở dưới.

## Hệ quả

- ADR-0069 mục 4 đổi nghĩa ở chỗ "luồng đăng ký không đổi": API không đổi, form đăng ký trên web bỏ ô tên hiển thị.
- Identity từ chối tên hiển thị trống khi sửa hồ sơ. Tài khoản cũ chưa có tên hiển thị được hỏi ở lần đăng nhập tới, cùng lúc với username.
- Gợi ý username chạy ở client bằng API kiểm tên còn trống; không thêm API mới.
