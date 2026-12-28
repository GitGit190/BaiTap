# Requirements — Universal

Mục tiêu: mô tả sản phẩm cần làm gì và điều kiện nào là đúng, trước khi quyết định framework/implementation. [Yêu cầu dự án](../project-specific/requirements.md).

## 1. Bắt đầu từ vấn đề

- Xác định người dùng/stakeholder, mục tiêu, vấn đề, giá trị và giới hạn nguồn lực; ghi giả định riêng với dữ kiện.
- Mô tả phạm vi in-scope, out-of-scope, MVP và phần sau; không để agent tự mở rộng feature.
- Xây glossary: từ nghiệp vụ, ý nghĩa, ví dụ phản ví dụ; thống nhất tên entity và từ chỉ trạng thái.
- Mỗi requirement có ID ổn định, nguồn, priority, trạng thái và acceptance criteria quan sát/đo được.
- Tách functional requirements, business rule, non-functional requirements và constraint. Tránh câu mơ hồ như "nhanh", "đẹp", "bảo mật" không có thước đo/điều kiện.

## 2. Actor, Use Case và luồng

Use case mô tả mục tiêu của actor, trigger, precondition, happy path, alternative/exception, postcondition. Kèm permission, dữ liệu, side effect, tiêu chí nghiệm thu và ID liên quan.

- Dùng use-case diagram nếu nhiều actor/ranh giới khó hình dung; diagram thể hiện mục tiêu và quan hệ, không thay prose hay acceptance criteria.
- Dùng activity/user flow nếu quy trình có nhiều nhánh; sequence nếu cần làm rõ giao tiếp giữa thành phần (chi tiết kỹ thuật để ở architecture).
- Dùng state machine cho vòng đời có ràng buộc; ghi transition được phép/cấm, actor, guard, side effect. Không bịa transition chưa được quyết định.
- Mỗi hành động quan trọng phải xác định ai có quyền, tài nguyên/phạm vi nào, khi nào được thực hiện, kết quả và lỗi. Nếu không có permission model, ghi N/A.

## 3. Quy tắc nghiệp vụ và dữ liệu

- Ghi invariant, constraint và định nghĩa tính toán bằng ví dụ cụ thể: đơn vị, làm tròn, timezone, null/empty, uniqueness, min/max, thứ tự.
- Nêu nguồn sở hữu và yêu cầu dữ liệu từ góc nghiệp vụ: lifecycle, retention, delete/restore, lịch sử, export, audit nếu có.
- Quy định hành vi khi đồng thời, submit trùng, thao tác một phần, hủy, mất kết nối, backend bên thứ ba lỗi nếu có ảnh hưởng.
- Không để rule chỉ nằm trong UI hoặc tên endpoint. Liên kết permission matrix và contract, không lặp định nghĩa trái nhau.

## 4. Acceptance criteria

Viết Given–When–Then hoặc checklist định lượng. Ví dụ minh họa:

- Given người dùng được phép và tài nguyên hợp lệ, When gửi thao tác tạo, Then lưu đúng một tài nguyên và hiển thị kết quả đúng scope.
- Given người dùng không có quyền, When gọi trực tiếp thao tác, Then bị từ chối và dữ liệu không đổi.

Ví dụ phải tùy chỉnh theo domain; không giả định mọi project có user, thao tác tạo hoặc API.

## 5. Câu hỏi và thay đổi

- Điểm chưa rõ ghi Q-ID, ảnh hưởng, lựa chọn và trạng thái. Hỏi stakeholder khi ảnh hưởng scope, quyền, dữ liệu, contract, quy trình khó đảo ngược. Không tự biến đề xuất thành quyết định đã duyệt.
- Với giả định ít rủi ro, ghi rõ giả định và cách đảo ngược. Một requirement không cần đầy đủ mọi chi tiết từ đầu, nhưng phần sắp implement phải đủ rõ.
- Khi requirement đổi, xác định use case, schema/API, UI, architecture, test, migration và release cần đổi. Đánh dấu version/trạng thái; không âm thầm sửa tiêu chí sau khi test thất bại.
