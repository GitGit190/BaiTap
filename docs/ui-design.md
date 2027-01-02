# Thiết kế giao diện

Trong chi tiết tài khoản, Admin bấm tên hoặc email để chỉnh trực tiếp. Rời ô hoặc nhấn Enter để lưu, nhấn Escape để hủy. Giá trị không hợp lệ được giữ trong ô để sửa.

## Biểu mẫu và quy trình theo dự án


Điều hướng dự án có ba mục Thành phần dự án, Biểu mẫu và Quy trình. Thành phần dự án có Loại công việc, Trường tùy chỉnh và Trạng thái. Member xem cấu hình đã áp dụng ở chế độ chỉ đọc. Admin bấm giá trị để chỉnh trực tiếp, rời ô hoặc chọn giá trị để lưu tự động.

Trong lúc chỉnh, cảnh báo hiển thị số lượng và danh sách công việc bị ảnh hưởng. Khi chỉnh trường tùy chỉnh, cảnh báo hiển thị thêm các biểu mẫu dùng trường đó. Danh sách công việc hiển thị tối đa 20 mục và loại trừ công việc thuộc sprint đã đóng. Khi cần ánh xạ dữ liệu, hiển thị bộ chọn trước khi áp dụng.

Trên desktop, kéo trường từ danh sách vào nhóm, hàng hoặc cột. Trình sửa quy trình dùng React Flow với trạng thái và đường chuyển tiếp có hướng. Chọn đường nối để sửa điều kiện và trường bắt buộc. Trên màn hình hẹp, bộ chọn và nút thêm cung cấp thao tác thay thế cho kéo thả.

Task hiển thị trường theo loại và điều kiện. Board đánh dấu cột có chuyển tiếp hợp lệ, mở biểu mẫu khi cần nhập thêm. List giữ các tham số cột, lọc và sắp xếp trường trong URL, không hiển thị khối điều khiển riêng cho các tham số này. Nhãn cấu hình do người dùng nhập được giữ nguyên ở cả VI và EN.

[Yêu cầu](requirements.md) · [Hợp đồng dữ liệu](api.md) · [Kiểm thử giao diện](testing.md)

Giao diện Colen tham khảo cách tổ chức của Jira. Ưu tiên nhận biết dự án và nhóm đang xem, chuyển nhanh giữa List, Board, Backlog và Reports, mở chi tiết tại chỗ. Dùng tên và nhận diện Colen, Tailwind CSS, Radix UI và Radix Icons. Có thể dùng thành phần shadcn/ui dựa trên Radix, thống nhất icon bằng `@radix-ui/react-icons`. Dùng Sonner cho thông báo ngắn, giữ lỗi cần xử lý cạnh trường nhập hoặc thẻ liên quan.

Bấm tên sprint để mở danh sách công việc của sprint trong drawer bên phải. Đóng drawer để trở về danh sách sprint với bộ lọc nhóm đang chọn.

Trang Sprint hiển thị avatar nhóm cạnh tên nhóm trong bộ chọn và trên thẻ sprint theo dự án.

Trong List và danh sách công việc của sprint, Admin có thể bấm tên người phụ trách để mở trang chi tiết tài khoản.

Trong User Detail, tên nhóm và chức danh nằm trong cụm cao bằng avatar 24px, căn giữa theo chiều dọc. Tên nhóm dùng chữ 12px, chức danh bên dưới dùng chữ xám 10px. Tên dài được rút gọn khi thiếu chỗ. Đường phân cách giữa các mục có khoảng cách 12px với nội dung ở mỗi bên.

Danh sách dự án trong User Detail căn giữa avatar 42px với tên và thông tin dự án. Tên dự án dùng chữ 18px. Khoảng cách từ thông tin dự án đến danh sách nhóm là 16px, giữa các nhóm là 2px. Tên dự án và nhóm dài được rút gọn khi thiếu chỗ.

Vùng nội dung chính không hiển thị tiêu đề tên trang. Tên dự án phía trên thanh điều hướng mở bộ chọn dự án khi rê chuột. Bấm tên để giữ danh sách mở và bấm ra ngoài để đóng. Admin tìm theo tên hoặc mã, Member thấy các dự án mình tham gia. Danh sách hiển thị avatar và chữ 12px, dùng dữ liệu phiên hiện tại và hiển thị thêm dòng khi cuộn.

## Design token

Bộ chọn team theo phạm vi dự án nằm trong thanh công cụ của trang, căn trái. Trên Board, Backlog và Sprint, bộ chọn nằm cùng hàng với nút tạo ở bên phải khi có quyền tạo. Trên Reports hoặc khi chưa chọn team, hiển thị bộ chọn mà không cần nút tạo. Cho phép xuống hàng nếu chiều rộng không đủ.

Colen dùng **một tầng semantic token**. Mỗi tên diễn tả mục đích sử dụng và trỏ thẳng đến giá trị. Ví dụ, nút chính và checkbox đã chọn cùng dùng `--color-action-primary`. Không tạo thêm bảng màu đánh số hay biến riêng cho từng component.

### Màu và theme

Mặc định **Light**. Công tắc Radix “Chế độ tối” bật Dark và tắt về Light, với biểu tượng mặt trăng và mặt trời tương ứng. Lựa chọn lưu thành `light` hoặc `dark` trong cookie `colen_theme`. Cookie thiếu hoặc sai dùng Light. Cookie `system` đã lưu tiếp tục theo `prefers-color-scheme` cho đến khi người dùng gạt công tắc. Đặt chế độ trên `html` từ lần render đầu, áp dụng cùng theme cho Radix Portal và cập nhật ECharts khi theme đổi.

| Semantic token                 | Light              | Dark               | Dùng cho                                                    |
| ------------------------------ | ------------------ | ------------------ | ----------------------------------------------------------- |
| `--color-surface-page`         | `#F7F8F9`          | `#111111`          | Nền trang, khoảng trống giữa các vùng                       |
| `--color-surface-raised`       | `#FFFFFF`          | `#1C1C1E`          | Card, bảng, input, menu, drawer và dialog                   |
| `--color-surface-hover`        | `#F1F2F4`          | `#2A2A2A`          | Hàng, menu item và nút phụ khi hover                        |
| `--color-surface-selected`     | `#FFE9E0`          | `#512919`          | Mục đang chọn, vùng thả hợp lệ                              |
| `--color-text-primary`         | `#000000`          | `#FFFFFF`          | Heading, tiêu đề task, giá trị đang nhập                    |
| `--color-text-secondary`       | `#374151`          | `#D1D5DB`          | Nhãn, nội dung phụ, mô tả                                   |
| `--color-text-muted`           | `#6B7280`          | `#9CA3AF`          | Metadata, ngày, placeholder, trục biểu đồ                   |
| `--color-action-primary`       | `#FF875C`          | `#FF875C`          | Nền hành động chính và dấu chọn                             |
| `--color-action-primary-hover` | `#FF4B0A`          | `#FF4B0A`          | Hành động chính khi hover hoặc nhấn                         |
| `--color-on-primary`           | `#3D1000`          | `#3D1000`          | Chữ, icon, spinner trên cả hai nền cam                      |
| `--color-accent-strong`        | `#993100`          | `#FFAE8D`          | Link có gạch chân, vạch active, đường biểu đồ, viền tiến độ |
| `--color-border-subtle`        | `#DCDFE4`          | `#343A40`          | Đường phân cách trang trí                                   |
| `--color-border-control`       | `#9CA3AF`          | `#565D66`          | Ranh giới input và lựa chọn chưa bật                        |
| `--color-focus-ring`           | `#813000`          | `#FFD2BE`          | Vòng focus bàn phím trên nền trang hoặc thẻ                 |
| `--color-surface-disabled`     | `#E5E7EB`          | `#2B3038`          | Control bị khóa, kèm chữ muted                              |
| `--color-surface-scrim`        | `rgb(0 0 0 / 40%)` | `rgb(0 0 0 / 64%)` | Lớp phủ dưới modal                                          |
| `--color-warning`              | `#FFD400`          | `#FFD400`          | Nền cảnh báo vàng, kèm chữ `--color-on-primary` và icon     |
| `--color-danger`               | `#AE2E24`          | `#FF9C8F`          | Lỗi, thao tác phá hủy, quá hạn                              |
| `--color-on-danger`            | `#FFFFFF`          | `#3D1000`          | Chữ và icon trên nền danger                                 |
| `--color-success`              | `#216E4E`          | `#7EE2B8`          | Xác nhận thành công                                         |
| `--color-info`                 | `#0055CC`          | `#85B8FF`          | Thông tin và hướng dẫn                                      |

### Khi nào dùng primary

| Vị trí          | Quy tắc                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hành động chính | Một nút cam nổi bật trong vùng thao tác hiện tại. Ví dụ Đăng nhập, Tạo task trên Board, Lưu trong drawer, Bắt đầu sprint trong dialog. Nút Hủy và Quay lại dùng nền trung tính.      |
| Điều hướng      | Tab hoặc mục sidebar hiện tại dùng nền selected, chữ primary và vạch accent-strong. Cam sáng chỉ làm điểm nhấn phụ, không dùng làm chữ trên trắng.                                   |
| Form            | Checkbox đã chọn, radio đã chọn và switch bật dùng nền cam, dấu chọn tối và viền control có tương phản. Select đang mở dùng focus-ring, mục đang chọn dùng nền selected và dấu kiểm. |
| Sprint          | Phần đã hoàn thành của thanh tiến độ dùng cam, có đường bao accent-strong và nhãn số bên ngoài như `8/12 · 67%`. Đường ECharts dùng accent-strong, tâm điểm dữ liệu dùng cam.        |
| Board           | Vùng nhận thả dùng nền selected và viền accent-strong. Thẻ bình thường dùng nền raised. Trạng thái và mức ưu tiên có màu nghiệp vụ riêng.                                            |
| Ngoại lệ        | Xóa dùng danger, cảnh báo dùng warning, thành công dùng success. Không đổi các màu này sang cam khi hover.                                                                           |

Nút chính dùng chữ trắng qua utility `text-white` ở cả Light và Dark. Tương phản với nền cam hiện tại là 2,37:1 ở trạng thái thường và 3,35:1 khi hover, thấp hơn mức 4,5:1 cho chữ thông thường. Các control khác tiếp tục dùng token `--color-on-primary`. Khi nhấn, giữ nền hover và thêm viền trong 2 px màu on-primary. Loading giữ chiều rộng nút, hiển thị spinner và ngăn gửi lặp. Focus-visible có viền ngoài 2 px, cách control 2 px bằng màu mặt nền.

### Typography và phân cấp nội dung

Root layout import CSS từ `@fontsource/inter` và `@fontsource/geist-mono` để build độc lập với Google Fonts. **Tải đủ các weight thực dùng** với `font-display: swap`, nạp subset `latin` và `vietnamese`. Áp dụng font lên body lẫn control kế thừa. Tránh để Arial trong starter ghi đè font chính.

| Token         | Font và fallback                    | Weight cần tải                        | Phạm vi                                    |
| ------------- | ----------------------------------- | ------------------------------------- | ------------------------------------------ |
| `--font-sans` | Inter, system-ui, sans-serif        | 400 Regular, 500 Medium, 600 SemiBold | Giao diện, nội dung, nhãn, trục và tooltip |
| `--font-mono` | Geist Mono, ui-monospace, monospace | 400 Regular, 500 Medium               | Mã task, ID, dữ liệu kỹ thuật              |

Dùng chung token `--text-size-*` cho cỡ chữ, `--leading-type-*` cho chiều cao dòng và `--font-weight-*` cho độ đậm. Số cuối tên token là số px quy đổi theo gốc 16 px, còn giá trị trong CSS dùng `rem`. Ví dụ chữ 14 px, dòng 20 px và độ đậm 500 dùng `--text-size-14`, `--leading-type-20` và `--font-weight-medium`. Bảng dưới đây ghi các tổ hợp theo ngữ cảnh. Khi nghiệm thu, kiểm tra font thực tế của chuỗi “Đã hoàn thành · Nguyễn Thị Ánh” ở cả ba độ đậm.

| Cấp | Vai trò      | Desktop | Mobile  | Weight | Khi dùng                                                                     |
| --- | ------------ | ------- | ------- | -----: | ---------------------------------------------------------------------------- |
| H1  | `page`       | 24 / 32 | 20 / 28 |    600 | Tiêu đề duy nhất của trang, ví dụ Board hoặc Báo cáo sprint                  |
| H2  | `section`    | 20 / 28 | 18 / 24 |    600 | Vùng lớn trực thuộc trang, ví dụ Sprint đang chạy và Backlog                 |
| H3  | `subsection` | 16 / 24 | 16 / 24 |    600 | Phần trong một vùng lớn, ví dụ Tiến độ trong báo cáo                         |
| H4  | `group`      | 14 / 20 | 14 / 20 |    600 | Nhóm trường trong một phần, ví dụ Người phụ trách và thời hạn                |
| H5  | `subgroup`   | 13 / 18 | 13 / 18 |    600 | Nhóm con có nội dung riêng, ví dụ Quyền chỉnh sửa trong Quyền task           |
| H6  | `detail`     | 12 / 16 | 12 / 16 |    600 | Tiểu mục sâu nhất của tài liệu Markdown nhiều cấp, hiếm dùng trong dashboard |

Chọn thẻ heading theo cấu trúc nội dung, rồi chọn cỡ chữ và chiều cao dòng phù hợp. Ví dụ tên cột nằm ngay dưới H1 Board dùng H2 với cỡ 14/20, độ đậm 600. Tiêu đề dialog dùng Radix Title với cỡ 20/28 trên desktop và 18/24 trên mobile, độ đậm 600. Tiêu đề task dạng liên kết trong thẻ dùng cỡ 14/20, độ đậm 500.

| Vai trò       | Cỡ / dòng | Weight | Khi dùng                                                    |
| ------------- | --------- | -----: | ----------------------------------------------------------- |
| `reading`     | 16 / 24   |    400 | Mô tả dài trong drawer và input trên mobile                 |
| `body`        | 14 / 20   |    400 | Nội dung mặc định, ô bảng, menu, bình luận và input desktop |
| `body-medium` | 14 / 20   |    500 | Tiêu đề task, nút, tab và mục điều hướng                    |
| `label`       | 13 / 18   |    500 | Nhãn form, tiêu đề cột bảng, bộ lọc                         |
| `caption`     | 12 / 16   |    400 | Thời gian, metadata, chú thích và nhãn trục                 |
| `badge`       | 12 / 16   |    600 | Trạng thái, số lượng và khoảng cách sprint                  |
| `identifier`  | 12 / 16   |    500 | Mã task ngắn như `COL-102` bằng Geist Mono                  |
| `code`        | 13 / 20   |    400 | Đoạn mã hoặc ID dài bằng Geist Mono                         |

Giữ chữ ít nhất 12 px ở tỷ lệ mặc định. Cho phép nhãn dài xuống dòng khi đổi VI/EN hoặc zoom 200%. Dùng số có chiều rộng cố định cho tiến độ và các cột số cần so sánh.

Khi hover, focus hoặc nhấn control trong thẻ đang giảm sáng, trả thẻ về độ sáng 100% ngay trước khi đổi nền control. Chỉ chuyển dần về 90% sau khi kết thúc tương tác. Không áp dụng nền primary hover đồng thời với bộ lọc giảm sáng.

### Trạng thái và mức ưu tiên

Dùng badge nền nhạt, chữ đậm và icon theo cách trình bày của Jira. Với mỗi vai trò bên dưới, dùng trực tiếp `--color-status-<role>-surface` và `--color-status-<role>-text`. Icon lấy `currentColor`. Sprint PLANNED, ACTIVE và COMPLETED lần lượt dùng kiểu todo, in-progress và done.

| Trạng thái  | Vai trò       | Nền Light | Chữ Light | Nền Dark  | Chữ Dark  |
| ----------- | ------------- | --------- | --------- | --------- | --------- |
| To Do       | `todo`        | `#DCDFE4` | `#253858` | `#353B43` | `#DEE4EA` |
| In Progress | `in-progress` | `#CCE0FF` | `#0055CC` | `#123263` | `#A3CAFF` |
| In Review   | `in-review`   | `#DFD8FD` | `#5745A4` | `#352C63` | `#D8CEFF` |
| Done        | `done`        | `#BAF3DB` | `#216E4E` | `#164332` | `#9FF3CF` |

| Token                      | Light     | Dark      | Icon ưu tiên                  |
| -------------------------- | --------- | --------- | ----------------------------- |
| `--color-priority-highest` | `#AE2E24` | `#FF9C8F` | Hai mũi tên lên, đỏ           |
| `--color-priority-high`    | `#A33D00` | `#FFAB80` | Mũi tên lên, cam đậm          |
| `--color-priority-medium`  | `#805400` | `#FFD65C` | Hai gạch ngang, vàng hổ phách |
| `--color-priority-low`     | `#0055CC` | `#85B8FF` | Mũi tên xuống, xanh           |
| `--color-priority-lowest`  | `#44546F` | `#B6C2CF` | Hai mũi tên xuống, xám        |

Dùng Radix Icons cỡ 16 px, SVG qua SVGR khi thiếu hình phù hợp. Mỗi mức có nhãn dịch được. Nếu chỉ hiện icon, cung cấp tên truy cập và tooltip. Giữ màu trạng thái độc lập với màu nút chính.

### Khoảng cách, bố cục và kích thước

Khoảng cách theo hệ 4 px. Nét viền, vòng focus và bo góc có kích thước riêng. Các giá trị dưới đây là token theo mục đích dùng chung, không tạo biến bắt đầu bằng tên component.

| Token                     | Giá trị                                | Áp dụng                                              |
| ------------------------- | -------------------------------------- | ---------------------------------------------------- |
| `--spacing-inline`        | 4 px                                   | Icon cạnh nhãn nhỏ                                   |
| `--spacing-related`       | 8 px                                   | Nhóm nút, các thẻ cùng cột                           |
| `--spacing-inset-compact` | 12 px                                  | Padding thẻ, menu                                    |
| `--spacing-content`       | 16 px                                  | Giữa trường form, giữa cột                           |
| `--spacing-inset-panel`   | 20 px                                  | Nội dung panel                                       |
| `--spacing-inset-page`    | 16 / 20 / 24 / 32 px                   | Lề trang theo bốn mức chiều rộng bên dưới            |
| `--spacing-section`       | 32 px                                  | Giữa các vùng nội dung                               |
| `--spacing-action`        | 32 px                                  | Chiều cao tối thiểu của nút desktop                  |
| `--spacing-field`         | 36 px                                  | Input desktop                                        |
| `--spacing-touch`         | 44 px                                  | Vùng chạm tối thiểu trên thiết bị cảm ứng, hàng List |
| `--spacing-navigation`    | 190 px                                 | Điều hướng bên, logo, ngôn ngữ và theme              |
| `--spacing-lane`          | 280–320 px                             | Cột Board, cuộn ngang trong vùng Board khi thiếu chỗ |
| `--spacing-detail`        | Tối đa 640 px khi mở bên cạnh nội dung | Chi tiết task chiếm toàn màn hình trên điện thoại    |

Select dùng wrapper `Choice` có chiều cao mặc định 28 px, kể cả trong toolbar lọc; thiết bị cảm ứng vẫn giữ vùng chạm tối thiểu 44 px.

### Bố cục theo kích thước màn hình

Chọn bố cục theo chiều rộng viewport tính bằng CSS px. Tên thiết bị trong bảng là ví dụ kiểm thử. Khi xoay máy, chia đôi màn hình hoặc zoom, giao diện chuyển theo chiều rộng còn lại. Tailwind dùng mobile-first với các mốc `md`, `lg` và `2xl`.

| Màn hình             | Chiều rộng   | Lề trang | Điều hướng                                               | Chi tiết task                                               |
| -------------------- | ------------ | -------: | -------------------------------------------------------- | ----------------------------------------------------------- |
| iPhone và điện thoại | Dưới 768 px  |    16 px | Menu điều hướng dưới logo, tài khoản ở góc trên bên phải | Toàn màn hình, nút lưu luôn tiếp cận được                   |
| Tablet               | 768–1023 px  |    20 px | Menu điều hướng dưới logo, tài khoản ở góc trên bên phải | Drawer tối đa 560 px                                        |
| Laptop               | 1024–1535 px |    24 px | Sidebar 190 px                                           | Drawer tối đa 640 px                                        |
| Màn hình lớn         | Từ 1536 px   |    32 px | Sidebar 190 px                                           | Hiện cạnh nội dung khi đủ chỗ, nếu thiếu dùng drawer 640 px |

Trên điện thoại và tablet, khung tài khoản bo tròn và hiển thị tên ở cỡ 12/16. Email nằm trong menu tùy chọn tài khoản.

| Khu vực           | iPhone                                                   | Tablet                                                  | Laptop                                    | Màn hình lớn                                                    |
| ----------------- | -------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------- |
| List              | Thẻ xếp dọc, ưu tiên mã, tiêu đề, trạng thái và assignee | Bảng gọn, đưa cột phụ vào chi tiết                      | Bảng đầy đủ, cuộn trong vùng bảng nếu cần | Tăng chỗ cho tiêu đề và cột phụ, giữ chiều cao hàng             |
| Board             | Một cột chính, vuốt ngang sang cột kế tiếp               | Hiện ít nhất hai cột khi đủ chỗ, cuộn ngang trong Board | Hiện ba hoặc bốn cột theo chiều rộng thực | Hiện cả bốn cột khi chưa mở chi tiết, giới hạn mỗi cột ở 320 px |
| Bộ lọc            | Sheet kèm số điều kiện đã chọn                           | Giữ tìm kiếm, gom lọc phụ vào Popover                   | Toolbar có thể xuống dòng                 | Toolbar một hàng khi đủ chỗ                                     |
| Sprint và báo cáo | Xếp dọc, giảm mật độ nhãn ngày                           | Thanh tiến độ trên biểu đồ                              | Bộ chọn và tiến độ cùng hàng nếu đủ chỗ   | Biểu đồ và bảng số liệu đặt cạnh nhau khi đủ chỗ                |

- Dùng kiểu chữ Mobile dưới 768 px và Desktop từ 768 px. Trên màn hình lớn, giới hạn chiều rộng vùng đọc bằng `--spacing-reading: 72ch` và vùng làm việc bằng `--spacing-workspace: 1600px`, căn giữa trong phần còn lại sau sidebar. Giữ cỡ chữ và icon ổn định.
- Tính số cột theo vùng Board sau khi trừ lề, sidebar và chi tiết. Bốn cột 280 px cùng ba khoảng 16 px cần ít nhất 1168 px. Khi hẹp hơn, cuộn ngang trong Board. Khi viewport chỉ rộng 320 px, giới hạn cột theo phần còn lại sau lề. Không để toàn trang tràn ngang.
- Trên iPhone dùng `100dvh` cho màn hình chi tiết và chừa vùng an toàn bằng `env(safe-area-inset-*)` ở các cạnh có điều khiển cố định. Khi bàn phím mở, cho cuộn tới trường nhập và nút lưu. Khi xoay ngang vẫn có vùng chạm 44 px và menu đổi trạng thái thay cho kéo thả.
- Áp dụng vùng chạm 44 px cho mọi thiết bị có con trỏ cảm ứng, kể cả tablet ngang dùng bố cục laptop. Không phụ thuộc hover. Đổi kích thước phải giữ task đang mở, dữ liệu form, bộ lọc và trang hiện tại. Gọi `resize()` của ECharts khi vùng biểu đồ đổi kích thước.

### Hình dạng, độ nổi và thứ tự lớp

| Token               | Giá trị                        | Dùng cho                        |
| ------------------- | ------------------------------ | ------------------------------- |
| `--radius-flat`     | 0                              | Hàng bảng                       |
| `--radius-tag`      | 2 px                           | Badge                           |
| `--radius-control`  | 4 px                           | Button, Input, Select, Checkbox |
| `--radius-surface`  | 6 px                           | Thẻ task                        |
| `--radius-floating` | 8 px                           | Menu, Popover                   |
| `--radius-overlay`  | 12 px                          | Dialog                          |
| `--radius-round`    | 50%                            | Avatar vuông, radio             |
| `--shadow-flat`     | `none`                         | Bảng, cột Board                 |
| `--shadow-raised`   | `0 1px 2px rgb(0 0 0 / 14%)`   | Thẻ nghỉ                        |
| `--shadow-floating` | `0 4px 12px rgb(0 0 0 / 18%)`  | Dropdown và Popover             |
| `--shadow-overlay`  | `0 12px 32px rgb(0 0 0 / 24%)` | Dialog và drawer                |
| `--shadow-dragging` | `0 8px 20px rgb(0 0 0 / 22%)`  | Thẻ đang kéo                    |

Dùng viền subtle kèm shadow trên Dark. Thứ tự z-index từ thấp lên cao gồm `--z-index-layer-base` 0, `--z-index-layer-sticky` 10, `--z-index-layer-drag` 20, `--z-index-layer-scrim` 30, `--z-index-layer-overlay` 40, `--z-index-layer-floating` 50 và `--z-index-layer-notice` 60. Menu trong dialog dùng portal thuộc đúng vùng focus. Đóng menu nền trước khi mở modal.

### Áp dụng cho component và chuyển động

| Thành phần       | Quy tắc                                                                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input, Select    | Nền raised, viền control, chữ primary. Lỗi có viền danger và thông báo cạnh trường. Giữ vòng focus khi lỗi.                                                                                                                                       |
| Checkbox, Radio  | Dấu chọn 16 px, vùng chạm bao gồm label. Phân biệt checked, unchecked và indeterminate bằng hình dạng.                                                                                                                                            |
| Dropdown, Select | Mục có thể chọn dùng con trỏ pointer và nền surface-hover khi rê chuột. Không thêm viền hoặc bóng khi hover. Giữ chỉ báo focus-visible cho thao tác bàn phím.                                                                                     |
| Table, List      | Tiêu đề cột dùng label, ô dùng body. Hover dùng surface-hover, chọn dùng surface-selected và dấu kiểm.                                                                                                                                            |
| Card, cột Board  | Cột dùng nền page. Thẻ dùng raised, inset-compact và shadow-raised. Khi kéo đổi sang shadow-dragging. `--brightness-deferred` bằng 0.9 cho thẻ ngoài sprint, trả về 1 khi hover hoặc focus-within. Giữ rõ focus và tương phản trong cả hai theme. |
| Dialog, drawer   | Nền raised, lớp phủ scrim, shadow-overlay và cỡ tiêu đề theo bảng typography. Trả focus về điểm mở khi đóng.                                                                                                                                      |
| Toast            | Nền raised, chữ primary, icon theo mức độ. Lỗi cần xử lý vẫn hiện cạnh trường hoặc thẻ sau khi toast biến mất.                                                                                                                                    |

Trong hộp gỡ thành viên, hai lựa chọn xử lý task Done hiển thị dạng checkbox loại trừ nhau. Nhãn giữ người phụ trách hiện tại dùng màu primary. Sơ đồ gán có vùng tương tác đường nối rộng 32 px. Bấm đường nối để bỏ gán task.

Node thành viên rộng 375 px, tăng 50% so với node 250 px ban đầu. Handle của sơ đồ rộng và cao 12 px. Tiêu đề hộp gỡ khỏi dự án hiển thị tên dự án trong ngoặc kép. Sơ đồ cho phép nối với thành viên nhóm khác trong cùng dự án.

| Token                 | Thời lượng | Dùng khi                                             |
| --------------------- | ---------: | ---------------------------------------------------- |
| `--duration-instant`  |       0 ms | Cập nhật optimistic, hiển thị focus và thông tin lỗi |
| `--duration-feedback` |     100 ms | Hover, đổi màu và độ sáng thẻ                        |
| `--duration-toggle`   |     150 ms | Bật tắt, mở dropdown, thay đổi lựa chọn              |
| `--duration-reveal`   |     200 ms | Dialog, thu mở vùng nội dung, thả thẻ                |
| `--duration-slide`    |     300 ms | Drawer và sidebar                                    |

Dùng `--ease-enter` = `ease-out` khi mở và `--ease-exit` = `ease-in` khi đóng. Chỉ chuyển động thuộc tính cần thiết. Khi kéo, dnd-kit điều khiển vị trí trực tiếp. Với `prefers-reduced-motion: reduce`, đặt chuyển động trang trí về 0 ms và tắt animation ECharts. Giữ thông báo kết quả và phản hồi trạng thái.

### Tích hợp Tailwind CSS v4 và nghiệm thu

Khai báo trực tiếp giá trị mặc định của design token trong `@theme static` ở `globals.css`, dùng namespace Tailwind tương ứng (màu, spacing, typography, radius, shadow, z-index). Ví dụ `--color-action-primary: #ff875c` tạo utility `bg-action-primary`; `--color-text-muted` tạo `text-text-muted`. Ghi đè chính token đó trong selector Dark/System hoặc media query; không tạo thêm alias màu. Các wrapper Radix dùng cùng utility. ECharts đọc token CSS đã phân giải khi khởi tạo và đổi theme.

- Kiểm tra công tắc Light/Dark trên cả bốn nhóm màn hình theo [T24](testing.md#ma-trận-viewport-cho-t24) cho cả VI/EN. Xác minh theme lưu sau reload, mặc định Light khi hệ điều hành dùng Dark và cookie `system` cũ vẫn theo hệ điều hành trước lần gạt đầu tiên.
- Kiểm tra contrast trên nền thực tế và thẻ giảm sáng. Chữ thường đạt ít nhất 4.5:1, dấu hiệu trạng thái và ranh giới control cần thiết đạt 3:1. Kiểm tra cả hover, focus, pressed và selected.
- Kiểm tra bàn phím, zoom 200%, giảm chuyển động và font tải thực tế trong trình duyệt. Không để font, trạng thái hoặc màu mặc định của starter ghi đè các quy tắc trên.

## Điều hướng

Các liên kết dự án hiển thị thành tab cuộn ngang trong vùng nội dung chính, bên dưới bộ chọn dự án; tab hiện tại có vạch accent bên dưới. Sidebar desktop và menu Điều hướng trên điện thoại giữ các liên kết toàn cục. Ở các trang ngoài dự án, sidebar hiển thị liên kết toàn cục theo vai trò. Trình duyệt ghi nhớ dự án và nhóm vừa mở gần nhất theo tài khoản để chọn phạm vi cho các liên kết dự án. Khi có nhiều nhóm hợp lệ mà chưa chọn nhóm, liên kết cấp nhóm mở bộ chọn hiện có. Phạm vi nội dung của mỗi trang vẫn lấy từ URL và hồ sơ phiên.

| Màn hình                        | Đường dẫn chung cho VI và EN       | Phạm vi                                                                                                                                                                                            |
| ------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đăng nhập                       | `/login`                           | Công khai                                                                                                                                                                                          |
| Danh sách dự án                 | `/projects`                        | Mỗi thẻ dự án hiển thị số nhóm cùng hàng với các liên kết tên nhóm dạng pill chỉ có chữ. Các pill xuống dòng khi thiếu chỗ. Liên kết quản lý có biểu tượng bánh răng và căn sát mép phải của hàng. |
| List                            | `/projects/[key]/list`             | Một dự án, nhiều nhóm được phép                                                                                                                                                                    |
| Board, Backlog, Sprint, Reports | `/projects/[key]/teams/[teamId]/…` | Một cặp dự án–nhóm                                                                                                                                                                                 |
| Thành viên, nhóm và nhật ký     | `/projects/[key]/settings/…`       | Theo quyền quản trị dự án                                                                                                                                                                          |
| Quản trị tài khoản và nhóm      | `/admin/users`, `/admin/teams`     | Admin                                                                                                                                                                                              |

Khi chuyển dự án, bỏ team hoặc sprint không thuộc đích. Nếu chỉ có một team hợp lệ, chọn sẵn. Nếu có nhiều team, hiển thị bộ chọn. Nếu chưa được gán nhóm, giải thích cách liên hệ Admin. Giữ team trong URL để có thể chia sẻ đúng Board. Chọn một task mở drawer, giữ URL bộ lọc để đóng drawer quay lại đúng trang.

Project và team dùng một trong 40 avatar SVG vuông có sẵn trong `apps/web/src/assets/avatars`. Avatar team đứng trước tên nhóm trong danh bạ, thẻ project và danh sách nhóm. Các avatar ở huy hiệu team trên thẻ project được clip theo khung tròn. Admin đổi avatar qua nút sửa xuất hiện khi hover hoặc focus; popup chỉ chọn asset hệ thống và không nhận upload.

## Board trên desktop

Biểu tượng loại công việc đứng trước mã trên thẻ Board và thẻ đang kéo. Biểu tượng dùng màu của loại theo cấu hình; công việc chưa có cấu hình dùng biểu tượng mặc định. Tên loại nằm dưới tiêu đề.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Colen     Dự án / COL / Web ▾                          + Tạo task   VI   MN │
├───────────────┬──────────────────────────────────────────────────────────────┤
│ Tổng quan     │ List   Board   Backlog   Sprints   Reports   Members         │
│               ├──────────────────────────────────────────────────────────────┤
│ Tài khoản     │ Board     Web ▾     Tất cả sprint ▾     Người phụ trách ▾   │
│ Nhóm          │ Sprint 03     ████████████░░░░░░     8/12 · 67%             │
│               │                                                              │
│               │ CẦN LÀM  3   ĐANG LÀM  2    ĐANG DUYỆT  1   ĐÃ XONG  8      │
│               │ ┌──────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐    │
│               │ │ COL-18   │ │ COL-12     │ │ COL-9      │ │ COL-4      │    │
│               │ │ Bộ lọc   │ │ Sửa form   │ │ Test API   │ │ Đăng nhập  │    │
│               │ │ +2 sprint│ │ Cao     MN │ │ Vừa     AN │ │ Thấp    TA │    │
│               │ └──────────┘ └────────────┘ └────────────┘ └────────────┘    │
└───────────────┴──────────────────────────────────────────────────────────────┘
```

- Các nhóm toàn cục trong sidebar có thể thu gọn độc lập. Tab dự án nằm ngang ở đầu vùng nội dung. Đầu trang Board hiển thị tên dự án và bộ chọn nhóm. Sidebar chứa bộ chọn ngôn ngữ, công tắc chế độ tối và menu tài khoản. Hiển thị tiến độ khi có quyền báo cáo. Con số tiến độ luôn theo toàn sprint, độc lập bộ lọc Board.
- Dùng màu theo [design token](#design-token) của theme hiện tại. Giữ tiêu đề 1–2 dòng, hiển thị mã, loại công việc, ưu tiên, avatar, hạn và badge sprint. Loại hiển thị tên và biểu tượng theo phiên bản cấu hình của công việc; công việc chưa có cấu hình dùng nhãn mặc định theo ngôn ngữ giao diện.
- Dùng bộ lọc Tất cả, Đang chạy, Backlog hoặc sprint cụ thể. Board mặc định hiển thị mọi task chưa xóa trong cặp. Thẻ ngoài sprint active giảm khoảng 10% độ sáng của nền và chữ. Khi hover hoặc focus, trả độ sáng bình thường. Không bỏ pointer events. Giữ độ tương phản chữ thường tối thiểu 4.5:1 theo [WCAG](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
- Client sắp các sprint PLANNED theo `position` tăng dần. Khi có sprint ACTIVE, nhãn của sprint kế tiếp là “Còn 1 sprint”, tiếp nữa là “Còn 2 sprint”. Tính theo thứ tự dự kiến hiện tại và cập nhật khi sắp lại. Không trừ ID. Backlog và sprint đã đóng có nhãn riêng. Nếu chưa có ACTIVE hoặc thiếu quyền xem sprint, giữ độ sáng bình thường.
- Kéo bằng dnd-kit, chỉ đổi cột khi có CHANGE_STATUS. Không đổi dữ liệu khi thả cùng cột hoặc ngoài vùng thả. Thẻ đang ghi có chỉ báo nhỏ. Khi lỗi, đưa đúng thẻ đó về vị trí phù hợp và thông báo bằng tiếng đang dùng. Có menu đổi trạng thái bằng bàn phím và cảm ứng.

## Thiết kế biểu mẫu

Trang đầu hiển thị các biểu mẫu của dự án dưới dạng thẻ có hình minh họa và tên loại. Nút Tạo biểu mẫu cho phép bắt đầu từ bố cục trống hoặc sao chép bố cục hiện có.

Khi mở biểu mẫu, bố cục nằm ở vùng chính và danh sách trường ở bên phải. Vùng thả giữa các hàng và cột xuất hiện khi kéo. Chọn trường để chỉnh giá trị mặc định, bắt buộc hoặc chỉ đọc. Trên màn hình hẹp, danh sách trường nằm phía trên bố cục và có nút thêm trường. Nút Xem trước hiển thị biểu mẫu với các điều kiện hiện trường.
