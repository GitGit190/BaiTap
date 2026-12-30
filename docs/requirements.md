# Yêu cầu nghiệp vụ

[Trang chính](../README.md) · [Quyền](permissions.md) · [Kiểm thử](testing.md)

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

## Quy tắc task

- Mã `COL-1` do server cấp, tăng theo dự án qua mọi nhóm. Mã không đổi khi chuyển nhóm và không tái sử dụng sau xóa.
- Tiêu đề sau khi trim dài 1–255 ký tự. Mô tả Markdown, hạn chót, người phụ trách và sprint có thể trống. Reporter lấy từ phiên tạo task.
- Ưu tiên từ `LOWEST`, `LOW`, `MEDIUM`, `HIGH` đến `HIGHEST`. Mặc định `MEDIUM`. Trạng thái lần lượt là `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`. Khởi tạo ở `TODO`.
- Người phụ trách phải đang tham gia đúng cặp. Khi Admin gỡ thành viên, hiển thị số task bị ảnh hưởng và cho chọn người thay thế hợp lệ hoặc bỏ gán. Áp dụng một lần, giữ tác giả, bình luận và lịch sử. Gỡ trên một cặp không thay đổi cặp khác.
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
