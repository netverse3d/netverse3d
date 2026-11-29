# ADR-0044: Công trình nổi tiếng nhìn là nhận ra, mô hình thành phố chờ duyệt bằng mắt

- Trạng thái: accepted
- Ngày: 2026-11-29
- Xem thêm: [ADR-0014](./ADR-0014-saigon-cyber-and-own-characters.md), [ADR-0018](./ADR-0018-script-generated-asset-sources.md), [ADR-0019](./ADR-0019-registered-parts-and-one-render-standard.md), [ADR-0036](./ADR-0036-pr-merge-policy.md)

## Bối cảnh

ADR-0014 ghi công trình nổi tiếng "chỉ gợi hình, không chép chính xác, không dùng tên hay thương hiệu của công trình tư nhân". Câu đó không nói gợi tới mức nào, nên hai tháp điểm nhấn của #253 ra đời là hai khối thuôn trơn, cao 234 m, trong khi tháp mà chúng gợi tới cao khoảng 461 m. Người ở TP.HCM nhìn vào không nhận ra.

Rà lại các bộ mô hình thành phố trên `staging` ngày 29/11 cho thấy thêm hai vấn đề:

- Toà nhà thiếu mặt tiền thật: không có lưới cửa sổ, không có ô kính, không có cửa sổ sáng về đêm.
- Toà tầm trung vượt ngân sách khu.

Các PR mô hình này đã merge theo ADR-0036 (đủ tiêu chí issue và pipeline thì merge, không bắt approval). Pipeline không thấy được cái xấu, vì CI bỏ qua các ca cần mô hình thật, và không có test nào chấm được hình.

## Quyết định

**Công trình nổi tiếng**

1. Mức đích là **nhìn là nhận ra**: người quen TP.HCM thấy bóng đen của tháp từ xa là biết tháp gợi tới công trình nào.
2. Lấy theo số liệu công khai, sai lệch không quá 5%:
   - chiều cao tổng và chiều cao các bậc lùi;
   - số tầng và nhịp tầng;
   - tỷ lệ mặt bằng;
   - các nét nhận diện như chóp, sàn đỗ trực thăng, bó ống xếp bậc, độ thuôn.
3. Chi tiết mặt tiền, vật liệu và ánh sáng theo phong cách Sài Gòn cyber về đêm của ADR-0014. Không chép hoa văn, nhịp ô kính hay chi tiết kiến trúc riêng của công trình thật.
4. Giữ tên riêng của Netverse (Vành Mây, Nhịp Trời và các tên sau). Không dùng tên thật, logo, chữ hay biển hiệu của chủ công trình, trong mô hình lẫn trong chữ hiển thị.
5. Nguồn hình theo ADR-0018: script dựng hình khối bằng số đo viết trong mã. Không đọc lưới, ảnh, texture hay tệp xuất của bất kỳ dịch vụ bản đồ 3D nào. Ảnh chụp tham chiếu để ngoài repo, chỉ dùng để nhìn.

**Duyệt mô hình thành phố**

6. Đây là ngoại lệ của ADR-0036: PR thêm hoặc sửa mô hình, bộ ghép hay cảnh thành phố chỉ merge sau khi người dẫn dắt duyệt bằng mắt. PR phải kèm:
   - ảnh trong phòng lab ở góc chéo, góc trước và góc trên, có nhân vật đứng cạnh để so tỷ lệ;
   - ảnh dưới bộ ánh sáng phố đêm;
   - bảng chấm theo từng mã của [bảng tiêu chí mỹ thuật](../wiki/product/art-criteria.md);
   - số tam giác và số lời gọi vẽ so với [ngân sách hiệu năng](../wiki/engineering/performance-budget.md).
7. Người dẫn dắt duyệt bằng comment trên PR. Chưa có comment duyệt thì không merge, kể cả khi pipeline xanh. Không bật tự merge cho PR loại này.

## Hệ quả

- Hai tháp của #253 phải dựng lại theo tỷ lệ thật. Tháp cao nhất thành phố sẽ vượt 400 m, nên bản nhẹ theo khoảng cách và sương xa trở thành bắt buộc để giữ ngân sách khu.
- Cần một hệ mặt tiền dùng chung (lưới cửa sổ, ô kính, cửa sổ sáng theo tiêu chí A7) trước khi dựng lại tháp, để mọi toà không còn là khối trơn.
- PR mô hình chậm hơn vì chờ người dẫn dắt. Đổi lại, mô hình xấu không vào `staging` rồi phải mở issue sửa.
- Bảng tiêu chí và mẫu PR được cập nhật cùng ADR này.
