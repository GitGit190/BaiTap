# Bộ tài liệu điều khiển AI agent phát triển phần mềm

Bộ template này dùng cho dự án mới hoặc bổ sung vào codebase hiện có. Mục đích là biến ý định của người phát triển thành các ràng buộc, hợp đồng và bằng chứng mà cả người lẫn agent có thể kiểm tra được.

## Cấu trúc

| Tài liệu | Universal: nguyên tắc dùng lại | Project-specific: quyết định phải điền |
| --- | --- | --- |
| Design conventions | [Quy ước](universal/design-conventions.md) | [Quy ước dự án](project-specific/design-conventions.md) |
| UI design | [Nguyên tắc UI](universal/ui-design.md) | [Thiết kế UI dự án](project-specific/ui-design.md) |
| Architecture | [Nguyên tắc kiến trúc](universal/architecture.md) | [Kiến trúc dự án](project-specific/architecture.md) |
| Testing | [Chiến lược kiểm thử](universal/testing.md) | [Kế hoạch kiểm thử dự án](project-specific/testing.md) |
| Requirements | [Phân tích yêu cầu](universal/requirements.md) | [Yêu cầu dự án](project-specific/requirements.md) |
| API | [Nguyên tắc API](universal/api.md) | [Hợp đồng API dự án](project-specific/api.md) |

[AGENTS.template.md](AGENTS.template.md) là mẫu chỉ dẫn ngắn cho agent ở root repository.

## Cách áp dụng

1. Copy cả thư mục này vào repository mới, chẳng hạn `docs/agent-guide/`. Giữ hai thư mục con cùng cấp.
2. Copy nội dung AGENTS.template.md vào AGENTS.md ở root, điều chỉnh các đường dẫn theo vị trí thực tế và **merge** với các chỉ dẫn có sẵn. Không ghi đè mù quáng.
3. Điền project-specific theo thứ tự:
   - Requirements: mục tiêu, phạm vi, actor, nghiệp vụ, acceptance criteria.
   - Architecture: ranh giới, giải pháp kỹ thuật, dữ liệu và rủi ro.
   - UI Design và API: trải nghiệm và hợp đồng giao tiếp. Có thể thiết kế song song sau khi thống nhất nghiệp vụ.
   - Design conventions: chốt stack, quy tắc code, tooling, cách tổ chức file.
   - Testing: chọn test và kết quả kỳ vọng từ requirements, contract và risk.
4. Review các điểm TODO/BLOCKED. Chốt quyết định ảnh hưởng tới nghiệp vụ, quyền, cấu trúc dữ liệu hoặc contract trước khi code phần liên quan.
5. Cho agent thực hiện từng lát cắt chức năng từ yêu cầu đến test; kiểm tra diff và kết quả thực tế rồi cập nhật docs.

## Quy ước về mức độ ràng buộc

- **MUST**: phải tuân thủ nếu điều kiện áp dụng thỏa mãn. Ví dụ xác minh quyền bên tin cậy khi ứng dụng có dữ liệu riêng.
- **SHOULD**: mặc định ưu tiên; có thể khác nếu có lý do được ghi lại.
- **CONDITIONAL**: chỉ áp dụng khi dự án có đặc điểm hoặc stack được mô tả.
- **TODO**: chưa có thông tin, không phải mặc định của dự án.
- **N/A**: không áp dụng, phải có lý do ngắn nếu bỏ mục có rủi ro đáng kể.

Universal không ép dự án dùng REST, microservices, Redux, Next.js, một ngôn ngữ, một design system hay một số lượng test nhất định. Project-specific cụ thể hóa stack, nghiệp vụ và tiêu chí; ngoại lệ có lý do được ghi tại đó. Không bỏ quy tắc an toàn hay ràng buộc bất biến chỉ vì template chưa điền đủ.

## Nguồn sự thật

| Câu hỏi | Nguồn ưu tiên |
| --- | --- |
| Cần làm gì, ai được làm, kết quả đúng là gì? | project-specific/requirements.md |
| Màn hình và hành vi UI ra sao? | project-specific/ui-design.md |
| Thành phần nào chịu trách nhiệm, lưu dữ liệu ở đâu? | project-specific/architecture.md |
| Code và công cụ được tổ chức thế nào? | project-specific/design-conventions.md |
| Giao tiếp với hệ thống khác ra sao? | project-specific/api.md và contract máy đọc được nếu có |
| Chứng minh kết quả thế nào? | project-specific/testing.md và test thực thi |

Không lặp toàn bộ schema, màu, nghiệp vụ, permission matrix hoặc endpoint ở nhiều nơi. Dùng ID ổn định và liên kết. Ví dụ:

`REQ-001 → UC-001 → AC-001-01 → ARCH-002 / UI-003 / API-004 → TEST-005`

Đây là liên kết truy vết, không bắt buộc mỗi yêu cầu phải có tất cả artifact. Diagram và test bổ sung cho yêu cầu; chúng không tự động thay thế yêu cầu.

## Chống context quá tải

- AGENTS.md là mục lục vận hành và các ràng buộc quan trọng nhất, không phải bản sao 12 file.
- Agent đọc universal của loại công việc liên quan và project-specific tương ứng, cùng những phần phụ thuộc.
- Tài liệu nào dài thì chia theo domain và liên kết; chỉ mở phần cần thiết.
- Khi thêm feature, cập nhật phần bị ảnh hưởng thay vì viết lại toàn bộ tài liệu.
- Với repo cũ, code và docs có thể lệch nhau. Ghi nhận sự lệch, xác minh hành vi và hỏi/đề xuất cách hòa giải; không âm thầm lấy một bên làm đúng.

## Tiêu chí sẵn sàng

Một module sẵn sàng triển khai khi có phạm vi, hành vi, nguồn dữ liệu, quyền nếu có, hợp đồng I/O và tiêu chí nghiệm thu đủ rõ. Một module hoàn thành khi code, docs, test và kết quả kiểm chứng phù hợp với các quyết định đã duyệt. Dùng quy mô tài liệu tương xứng với rủi ro, không xem số trang hoặc số diagram là thước đo chất lượng.
