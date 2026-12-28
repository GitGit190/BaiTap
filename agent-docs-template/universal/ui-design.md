# UI design — Universal

Dùng khi sản phẩm có giao diện người dùng; nếu chỉ là dịch vụ, CLI hoặc thư viện, ghi N/A hoặc mô tả trải nghiệm đặc thù. [UI dự án](../project-specific/ui-design.md).

## 1. Thiết kế theo tác vụ

- Mỗi màn hình có mục tiêu rõ, phân cấp thông tin và hành động chính. Ưu tiên luồng người dùng thay vì bắt đầu bằng danh sách component.
- Chỉ hiện nội dung cần để hiểu, ra quyết định hoặc thao tác; bỏ heading lặp, nhãn trang trí, filler và thông tin không giúp ích.
- Vị trí navigation, toolbar, filter và action nhất quán. Control gần đối tượng nó tác động. Hành động phải có phản hồi, có khả năng phục hồi phù hợp.
- Cân nhắc disclosure theo nhu cầu: chi tiết trong drawer/dialog khi cần giữ ngữ cảnh, trang riêng khi tác vụ dài hoặc cần deep link. Không dùng modal cho mọi thứ.

## 2. Design system

- Quy định semantic token cho màu bề mặt, chữ, border, primary action, nguy hiểm, focus, trạng thái; spacing, typography, radius, shadow, motion, layer. Không đặt tên token dựa thuần vào màu hiện tại.
- Token là nguồn duy nhất cho giá trị dùng chung. Component primitive tái sử dụng token, có variants (size, tone, state). Dùng icon có nhất quán; chỉ icon cần accessible name khi không có chữ.
- Nếu có nhiều theme: override cùng semantic token, không sao chép toàn bộ layout/theme logic; kiểm tra tương phản riêng từng mode.
- Trạng thái nghiệp vụ không chỉ dựa trên màu; thêm nhãn hoặc tín hiệu dễ hiểu. Dùng hierarchy và khoảng cách thay vì quá nhiều màu, border, badge hay shadow.

## 3. Trạng thái tương tác và dữ liệu

Với mỗi surface có dữ liệu/thao tác, xác định các trạng thái có liên quan:

| Trạng thái | Hành vi cần thiết |
| --- | --- |
| Loading / refreshing | Chỉ rõ đang chờ, giữ layout và dữ liệu cũ an toàn khi phù hợp |
| Empty / no match | Phân biệt chưa có dữ liệu với lọc không khớp; đưa cách thoát |
| Error / offline | Lỗi dễ hiểu, giữ input nếu an toàn, retry nếu có ích |
| Disabled / unavailable | Lý do nếu không hiển nhiên, không chỉ thay màu |
| Submitting / pending | Chặn thao tác trùng nếu ảnh hưởng tính đúng; hiển thị progress phù hợp |
| Success / partial success | Phản hồi kết quả, chỉ rõ phần thất bại; không báo thành công toàn bộ nếu chỉ thành công một phần |
| Access denied / expired session | Không hiển thị dữ liệu cũ khác scope; hướng người dùng đến bước phù hợp |

Xóa, thay đổi không thể đảo ngược hoặc rủi ro cao cần xác nhận/cơ chế phục hồi phù hợp; không hỏi xác nhận cho mọi thao tác nhỏ.

## 4. Accessibility và responsive

- Dùng semantic heading, label, input, button, link và role/aria phù hợp. Tab order hợp lý, focus rõ; dialog giữ và trả focus, có cách đóng phù hợp.
- Kiểm tra thao tác keyboard/touch, zoom, chữ dài, cuộn, viewport hẹp; không ép layout desktop thu nhỏ nguyên xi.
- SHOULD hướng đến WCAG AA nếu chưa có tiêu chuẩn khác; kiểm tra tương phản chữ và control, reduced motion, thông báo lỗi có thể nhận biết. Ghi rõ phạm vi/tiêu chuẩn áp dụng.
- Không dùng kích thước màn hình làm đại diện cho quyền hay quy trình nghiệp vụ. Với nội dung có hướng đọc khác nhau, kiểm tra LTR/RTL nếu nằm trong phạm vi.
- Hiệu năng UI: tránh render lại/tải thừa; virtualization, lazy loading hoặc phân trang khi có bằng chứng cần. Motion không cản tương tác.

## 5. Artifact và nghiệm thu

- Mỗi luồng quan trọng có wireframe/reference, giao diện và đặc tả trạng thái. Dùng user flow khi khó hiểu điều hướng, state diagram khi màn hình có nhiều trạng thái.
- Ghi rõ viewport, layout, action, input, validation, keyboard, i18n và dữ liệu giả của mẫu. Đề xuất hình minh họa khi có mục đích, không dùng hình không liên quan.
- Review bằng trình duyệt/thiết bị mục tiêu khi có thể, không chỉ xem screenshot hoặc typecheck. So sánh UI với requirement, design token và usability. Không tuyên bố đã kiểm chứng thiết bị chưa dùng.
