# Yêu cầu nghiệp vụ

[Trang chính](../README.md) · [Quyền](permissions.md) · [Kiểm thử](testing.md)

Tài liệu này là nguồn chuẩn cho hành vi nghiệp vụ và tiêu chí nghiệm thu. [Kế hoạch kiểm thử](testing.md) ánh xạ các yêu cầu sang ca kiểm thử và ghi bằng chứng thực thi. Khi phát hiện mâu thuẫn, đối chiếu yêu cầu trước và làm rõ các điểm nghiệp vụ còn mở.

## Giai đoạn tiếp theo · Biểu mẫu và quy trình theo dự án

Người quản trị cấu hình biểu mẫu theo loại công việc và quy trình chung cho từng dự án. Đổi loại công việc giữ nguyên trạng thái hiện tại. Các yêu cầu R12–R23 dưới đây chưa được xác nhận triển khai. R01–R11 mô tả hành vi hiện có và tiếp tục là cơ sở hồi quy; danh mục trạng thái và biểu mẫu cố định trong giai đoạn trước cần được chuyển sang cấu hình khi nâng cấp.

| ID | Hành vi và tiêu chí nghiệm thu |
| --- | --- |
| R12 · Loại công việc | Tạo, sửa, xóa loại công việc theo dự án, ví dụ Task, Bug, Story, Request. Mỗi loại liên kết với biểu mẫu và quy trình riêng. Hiển thị loại phù hợp khi tạo và chỉnh sửa công việc. |
| R13 · Trường tùy chỉnh | Quản lý tạo, sửa, xóa trường theo dự án. Hỗ trợ Text, Textarea, Number, Date, Checkbox, Radio, Select, Multi Select và User Picker. Cấu hình lựa chọn cho trường có danh mục và kiểm tra giá trị theo kiểu. |
| R14 · Biểu mẫu động | Thiết kế bằng kéo thả trường, sắp xếp hàng và cột, gom nhóm. Mỗi trường hỗ trợ giá trị mặc định, bắt buộc và chỉ đọc theo cấu hình. Xem trước biểu mẫu với dữ liệu mẫu trước khi áp dụng. |
| R15 · Điều kiện | Cấu hình ẩn, hiện hoặc yêu cầu nhập một trường dựa trên giá trị trường khác. Hỗ trợ kết hợp AND/OR. Giao diện và API đánh giá nhất quán; trường bị ẩn không gây lỗi bắt buộc. |
| R16 · Trạng thái | Tạo, sửa, xóa trạng thái theo dự án, tùy chỉnh tên, màu và nhóm To Do, In Progress hoặc Done. Nhóm được dùng khi tính tiến độ và báo cáo sprint. |
| R17 · Quy trình động | Dựng sơ đồ kéo thả với node là trạng thái, đường nối là chuyển tiếp có hướng. Chọn trạng thái khởi tạo và các chuyển tiếp hợp lệ cho từng loại công việc. Lưu và mở lại giữ bố cục sơ đồ. |
| R18 · Chuyển tiếp | Cấu hình điều kiện, người hoặc quyền được thực hiện và thông tin cần cập nhật khi chuyển trạng thái. API kiểm tra trạng thái nguồn, đích, điều kiện, quyền theo dự án và phạm vi cặp dự án–nhóm, cùng các trường bắt buộc trước khi ghi. |
| R19 · Công việc | Khi tạo hoặc sửa, hiển thị biểu mẫu theo loại công việc và cấu hình đang áp dụng. API kiểm tra kiểu dữ liệu, trường bắt buộc, chỉ đọc và quy tắc điều kiện. Chỉ cho chuyển trạng thái theo quy trình chung của dự án và lưu dữ liệu chuyển tiếp cùng thay đổi trạng thái. Loại công việc không giới hạn trạng thái. |
| R20 · List | Cho chọn trường tùy chỉnh làm cột. Hỗ trợ tìm kiếm, lọc và sắp xếp theo kiểu trường tại API; giữ lựa chọn và bộ lọc qua URL theo quy ước List hiện có. |
| R21 · Kanban | Hiển thị cột theo cấu hình trạng thái. Khi kéo thẻ, làm nổi bật đích hợp lệ theo quy trình của thẻ; mở biểu mẫu thu thập thông tin nếu chuyển tiếp yêu cầu. Khi lưu lỗi, chỉ hoàn tác thẻ liên quan. |
| R22 · Quản lý cấu hình | Bấm giá trị để chỉnh trực tiếp. Rời ô nhập, nhấn Enter hoặc chọn giá trị mới để tự động lưu. Hiển thị cảnh báo tác động trong lúc chỉnh trước khi lưu, gồm các công việc liên quan và các biểu mẫu dùng trường tùy chỉnh. Khi xóa hoặc sửa cấu hình đang được dùng, xử lý dữ liệu hiện có mà không làm mất giá trị hoặc lịch sử. Cấu hình không hợp lệ không được áp dụng. |
| R23 · Lịch sử | Ghi biến động giá trị trường tùy chỉnh và chuyển trạng thái, gồm tài khoản, thời điểm, giá trị cũ và mới. Lịch sử vẫn đọc được sau khi cấu hình thay đổi. |

### Ràng buộc triển khai và tương thích

- Tiếp tục stack giai đoạn 1. Fastify sở hữu quy tắc nghiệp vụ và xác thực dữ liệu. Web dùng RTK Query và Axios cho API, hỗ trợ VI/EN và bố cục desktop, mobile. Nội dung người dùng giữ nguyên.
- Thiết kế lưu trữ có phiên bản cho cấu hình đã áp dụng và bản nháp. Định danh trường, trạng thái và chuyển tiếp ổn định để giữ liên kết dữ liệu và lịch sử. Không hardcode trường tùy chỉnh, trạng thái hay quy trình của từng dự án trong logic ứng dụng.
- Trong lúc chỉnh, cho quản trị viên xem công việc và biểu mẫu bị ảnh hưởng trước khi tự động lưu. Khi cần ánh xạ trạng thái hoặc loại, yêu cầu chọn ánh xạ hợp lệ trước khi áp dụng. Giữ giá trị trường cũ để tra cứu. Từ chối áp dụng nếu còn tham chiếu chưa được xử lý. Ghi cấu hình, dữ liệu liên quan và lịch sử trong cùng lần áp dụng.
- Bảo toàn phân quyền, Sprint, Backlog và báo cáo Sprint. Báo cáo dùng nhóm trạng thái và dữ liệu lịch sử tại thời điểm ghi nhận; thay đổi cấu hình không sửa snapshot sprint đã đóng. Giữ Q29 đang mở và tiếp tục hỗ trợ mở lại trong sprint đang chạy.
- Kiểm thử hồi quy R01–R11, dữ liệu cũ và lỗi ghi; bổ sung ca kiểm thử cho từng kiểu trường, điều kiện AND/OR, chuyển tiếp hợp lệ và bị từ chối, bản nháp, áp dụng có dữ liệu, kéo thả và giao diện VI/EN trên desktop và mobile.

### Lựa chọn thư viện sơ đồ

Chọn [React Flow](https://reactflow.dev/) (`@xyflow/react`) cho trình chỉnh sửa quy trình vì ứng dụng dùng React. Thư viện có [node tùy chỉnh](https://reactflow.dev/learn/customization/custom-nodes), đường nối, thao tác kéo và [kiểm tra kết nối](https://reactflow.dev/examples/interaction/validation). Có thể biểu diễn trạng thái bằng node React và mở bảng cấu hình khi chọn đường nối. Cần tự xây logic nghiệp vụ, lưu cấu hình và thao tác thay thế trên mobile.

[maxGraph](https://maxgraph.github.io/maxGraph/) là thư viện TypeScript cho sơ đồ tương tác với nhiều hình và kiểu hiển thị. React Flow phù hợp hơn với nhu cầu ghép node và bảng cấu hình bằng component React hiện có. Quyết định này không thay đổi vai trò dnd-kit trên Kanban.

## Phạm vi và ví dụ xuyên suốt

Dự án COL có nhóm Web và nhóm Checkout. Nhóm Web còn tham gia dự án PAY. Minh tham gia COL/Web và PAY/Web, có quyền Manager ở COL và Base Member ở PAY.

- List của COL chỉ hiện task COL/Web đối với Minh. Kể cả số lượng, gợi ý tìm kiếm và danh sách người phụ trách cũng phải theo phạm vi này.
- Minh không xem được COL/Checkout qua URL trực tiếp. Quyền điều chỉnh Member của COL không áp dụng ở PAY.
- COL/Web, COL/Checkout và PAY/Web có thể đồng thời chạy ba sprint. Một task của COL/Web không thể vào sprint của hai cặp còn lại.

## Luồng chức năng

| ID | Hành vi và tiêu chí nghiệm thu |
| --- | --- |
| R01 · Phiên | Đăng nhập email và mật khẩu, giữ phiên khi reload, đăng xuất thu hồi phiên. Có tài khoản demo Admin và Member. API kiểm tra phiên và quyền hiện hành cho mỗi request. |
| R02 · Dự án | Admin tạo, sửa, lưu trữ dự án, đặt key duy nhất và chọn avatar từ 40 avatar SVG có sẵn. Một dự án có nhiều nhóm. Khóa key sau task đầu tiên. |
| R03 · Nhóm | Admin tạo và sửa nhóm chuyên môn hoặc đa chuyên môn, chọn avatar từ 40 avatar SVG có sẵn, xóa nhóm chưa gắn dự án, quản lý danh sách thành viên và chức danh, gắn nhóm vào nhiều dự án, chọn ai thực sự tham gia từng cặp. Form sửa dự án đang hoạt động hiển thị nhóm đã gắn và cho thêm nhóm chưa gắn. Thao tác thêm nhóm lưu riêng với thông tin dự án. Không hỗ trợ upload avatar. |
| R04 · Quyền | Admin tạo và quản lý tài khoản. Member nhận preset và tùy chỉnh theo từng dự án. Quyền điều chỉnh Member có giới hạn và ghi audit. |
| R05 · Task | Tạo, đọc, sửa, xóa mềm, khôi phục, gán người, bình luận và xem lịch sử đổi trạng thái. Bấm vào trường có quyền sửa trong chi tiết để chỉnh trực tiếp. Lưu khi rời trường nhập hoặc khi chọn giá trị. Chuyển giữa các nhóm cùng dự án khi đủ quyền. |
| R06 · List | Tìm theo mã hoặc tiêu đề, lọc nhóm, trạng thái, người phụ trách, sprint, phân trang tại API. URL khôi phục được bộ lọc khi reload, Back hoặc Forward. |
| R07 · Board | Chọn cặp, xem bốn cột, kéo thả đổi trạng thái ngay. Lỗi chỉ hoàn tác thẻ liên quan. List, chi tiết và Board thống nhất sau khi API trả kết quả. |
| R08 · Backlog | Mỗi task chưa xóa và chưa gắn sprint nằm trong Backlog của đúng cặp. Cho phép lên kế hoạch, thêm và gỡ task theo quyền. |
| R09 · Sprint | Admin tạo, sắp xếp, bắt đầu, kết thúc sprint. Mỗi cặp có tối đa một sprint active. Kết thúc trả task chưa Done về Backlog. |
| R10 · Báo cáo | ECharts vẽ số task Done cuối từng ngày. Thanh tiến độ hiển thị số Done trên tổng task và tỷ lệ. Giữ nguyên số liệu khi đã đóng sprint. |
| R11 · Trải nghiệm | Hỗ trợ màn hình lớn, laptop, tablet và iPhone. Tiếng Việt mặc định, hỗ trợ tiếng Anh. Lưu ngôn ngữ trong cookie để giữ lựa chọn khi tải lại. Chỉ dịch giao diện, giữ nguyên URL, nội dung người dùng và số liệu. |

Trong chi tiết người dùng, mỗi nhóm và dự án có menu thao tác cho Admin. Nhóm đa chuyên môn cho phép sửa chức danh trực tiếp và lưu khi rời ô. Gỡ thành viên mở hộp xác nhận với lựa chọn giữ người phụ trách của task Done, chuyển người phụ trách và chọn nhiều task trên sơ đồ cố định.

## Quy tắc task

- Mã `COL-1` do server cấp, tăng theo dự án qua mọi nhóm. Mã không đổi khi chuyển nhóm và không tái sử dụng sau xóa.
- Tiêu đề sau khi trim dài 1–255 ký tự. Mô tả Markdown, hạn chót, người phụ trách và sprint có thể trống. Reporter lấy từ phiên tạo task.
- Ưu tiên từ `LOWEST`, `LOW`, `MEDIUM`, `HIGH` đến `HIGHEST`. Mặc định `MEDIUM`. Trạng thái lần lượt là `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`. Khởi tạo ở `TODO`.
- Khi Admin gỡ thành viên khỏi một cặp, dự án hoặc nhóm, hiển thị số task bị ảnh hưởng. Gỡ khỏi dự án áp dụng cho các cặp trong dự án, gỡ khỏi nhóm áp dụng cho các cặp dùng nhóm đó. Trong popup gỡ thành viên, Admin có thể chuyển task cho thành viên nhóm khác thuộc cùng dự án. Admin có thể giữ người phụ trách của task Done. Với task chưa hoàn thành, Admin có thể chọn người nhận hoặc bỏ gán. Sơ đồ cho phép chọn nhiều task và nối với thành viên phù hợp. Áp dụng một lần, giữ tác giả, bình luận và lịch sử. Task Done giữ người phụ trách cũ phải được gán lại hợp lệ trước khi mở lại.
- Chuyển nhóm giữ mã, nội dung, trạng thái, bình luận và lịch sử. Kiểm tra quyền ở cả hai đầu, gỡ sprint, giữ assignee nếu còn hợp lệ. Task xuất hiện ở Backlog mới. Từ chối chuyển khác project.
- Xóa mềm ẩn task khỏi truy vấn làm việc, giữ sự kiện cũ. Khi khôi phục, kiểm tra lại assignee và sprint. Quy tắc mặc định ở [quyết định thiết kế](decisions.md). Không sửa số liệu đã chốt.
- Tạo task và mỗi lần đổi trạng thái thực sự phát sinh mốc lịch sử. Mở lại trong sprint active được tính theo trạng thái mới ngay trong ngày đó.

## Vòng đời sprint

| Trạng thái | Được phép | Khi chuyển trạng thái |
| --- | --- | --- |
| `PLANNED` | Tạo nhiều sprint, sửa thứ tự, thêm hoặc gỡ task | Admin bắt đầu khi cặp chưa có sprint active |
| `ACTIVE` | Đổi trạng thái task, thêm hoặc gỡ theo quyền | Quá hạn chỉ cảnh báo. Admin chủ động kết thúc |
| `COMPLETED` | Đọc lịch sử, tiến độ và báo cáo | Khóa cấu hình và thành phần sprint đã chốt |

Khi bắt đầu, ghi thời điểm thực tế. Khi kết thúc, trong cùng một lần ghi, chụp danh sách và trạng thái ngay trước khi trả task về Backlog, chốt biểu đồ và tiến độ, đánh dấu completed rồi gỡ task chưa Done. Task Done giữ liên kết với sprint đã đóng.

**Q29 đang chờ nghiệp vụ.** Chưa quy định đích đến hay trạng thái khi mở lại task Done thuộc sprint đã đóng. Tạm thời không cung cấp thao tác này hoặc đường vòng qua sửa, chuyển nhóm, gỡ sprint. Không hạn chế reopen trong sprint active.

## Cách đọc báo cáo

Cắt ngày theo `Asia/Ho_Chi_Minh` với mốc đầu ngày kế tiếp làm cận trên loại trừ. Chỉ xét thời gian từ lúc sprint thực sự bắt đầu. Ngày hiện tại của sprint active tính đến hiện tại và ghi rõ là tạm tính. Ngày đóng sprint dùng ảnh chụp khi đóng, kể cả đóng giữa ngày.

Với mỗi mốc, đếm mỗi task tối đa một lần nếu ở đúng sprint, chưa bị xóa và trạng thái cuối cùng là Done tại mốc đó. Task gỡ hôm nay vẫn được tính hôm qua. Ngày không có thay đổi giữ số đếm trước đó. Không cộng dồn số lần chuyển sang Done.

| Ngày | Sự kiện | Done cuối ngày |
| --- | --- | ---: |
| 01/12 | A, B, C hoàn thành | 3 |
| 02/12 | D hoàn thành, A mở lại | 3 |
| 03/12 | A hoàn thành lại | 4 |
| 04/12 | Không có thay đổi | 4 |
| 05/12 | B rời sprint trước cuối ngày | 3 |

Thanh tiến độ lấy `round(100 × done / total)`, trả 0% khi tổng bằng 0. Nếu lúc đóng có 8/12 task Done, kết quả là **67%**. Việc trả 4 task về Backlog không thay đổi mẫu số 12.
