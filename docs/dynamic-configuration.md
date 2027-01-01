# Thiết kế cấu hình động

[Yêu cầu](requirements.md) · [Kế hoạch](implementation-plan.md) · [Kiểm thử](testing.md)

R12–R23 quyết định hành vi. Các quyết định dưới đây hướng dẫn triển khai theo từng phase và cần được đối chiếu với kết quả kiểm thử.

## Tham khảo

- [Jira](https://support.atlassian.com/jira-cloud-administration/docs/work-with-issue-workflows/) gắn workflow với loại công việc và dự án. [Chuyển tiếp](https://support.atlassian.com/jira-cloud-administration/docs/create-workflow-transitions/) có hướng và có thể được chỉnh trong sơ đồ.
- [ClickUp](https://help.clickup.com/hc/en-us/articles/30974227164311-Create-Custom-Fields-by-task-type) tổ chức trường theo loại task. [Biểu mẫu](https://help.clickup.com/hc/en-us/articles/30720189184791-Use-conditional-logic-in-Forms) hỗ trợ quy tắc có nhiều điều kiện.
- Colen dùng React Flow cho sơ đồ, giữ dnd-kit cho Board hiện có. Thiết kế giao diện riêng theo stack và quy ước Colen.

## Mô hình dự kiến

- Mỗi dự án có bản nháp và các phiên bản cấu hình đã áp dụng. Bản đã áp dụng được giữ để đọc lịch sử. Dự án chưa áp dụng tiếp tục dùng luồng cũ.
- Cấu hình chứa danh mục loại, trường, trạng thái, biểu mẫu và quy trình. Mỗi loại tham chiếu biểu mẫu. Quy trình dùng chung cho mọi loại trong dự án. ID ổn định khi đổi tên. Trạng thái có nhóm To Do, In Progress hoặc Done để tương thích báo cáo.
- Bố cục biểu mẫu gồm nhóm, hàng, cột và ID trường. Khi chỉnh trường, người dùng thay đổi trực tiếp tên và kiểu. Hành vi nhập và kiểm tra giá trị theo kiểu trường. Các thuộc tính hành vi cũ được giữ để đọc phiên bản trước và không áp dụng cho biểu mẫu hiện tại.
- Đổi loại task giữ nguyên trạng thái hiện tại. Quy trình dự án có trạng thái đầu, các node có vị trí và chuyển tiếp có hướng. Mỗi chuyển tiếp có điều kiện, phạm vi người thực hiện và các trường cần nhập.
- Bộ chọn loại trong chi tiết lấy danh sách từ cấu hình đang áp dụng của dự án. Bản nháp chỉ có hiệu lực sau khi áp dụng. Khi bỏ loại hoặc trạng thái đang được dùng, quản trị viên chọn mục thay thế trước khi áp dụng toàn bộ bản nháp.
- Task tham chiếu loại, trạng thái và phiên bản cấu hình, lưu giá trị theo ID trường. Dữ liệu trường cũ được giữ trong lịch sử khi trường bị bỏ khỏi biểu mẫu. Không sửa snapshot sprint đã đóng.
- Áp dụng cấu hình cần xem tác động và giải quyết tham chiếu không còn hợp lệ. Cấu hình, ánh xạ task, lịch sử và audit ghi trong một lần ghi của JsonStore. Không tự xóa giá trị khi đổi kiểu.

## Tích hợp

Fastify xác thực cấu hình và giá trị khi ghi. Web lấy cấu hình qua RTK Query và Axios, dùng cùng quy tắc đánh giá điều kiện. Trang quản trị hiển thị tác động khi chỉnh và tự lưu khi rời ô hoặc chọn giá trị. Web lưu bản nháp qua API rồi áp dụng khi cấu hình hợp lệ và các task còn tham chiếu đến loại, trạng thái hợp lệ. Khi còn tham chiếu bị thiếu, trang hiển thị thông báo và giữ bản nháp. Task, List và Board dùng cấu hình theo dự án đã áp dụng. Các dự án cũ giữ hành vi hiện tại cho đến khi áp dụng.

Việc ánh xạ nhóm trạng thái sang trạng thái tương thích của hệ thống hiện tại giúp giữ cách tính Done. Khi đọc lịch sử, dùng trạng thái tại thời điểm sự kiện. Q29 vẫn chờ quyết định nghiệp vụ.


## Biểu tượng loại công việc

Mỗi loại có thể lưu `icon` và `color` dạng `#RRGGBB`. Hai thuộc tính là
tùy chọn để đọc cấu hình đã lưu trước đây. Bộ chọn dùng SVG Radix và SVG
riêng cho biểu tượng lỗi. Các giá trị cũ `task`, `story` và `epic` vẫn được
ánh xạ khi hiển thị. Giá trị `bug` dùng biểu tượng lỗi trong bộ chọn.

Loại mới có biểu mẫu trống và sử dụng quy trình chung của dự án. Màu áp dụng cho tên loại và biểu tượng trên trang tổng quan,
đồng thời hiển thị trên tên trong các bộ chọn loại.

Khi chuyển cấu hình cũ, quy trình của các loại được hợp nhất theo cặp trạng thái nguồn và đích. Nếu cùng cặp có quy tắc khác nhau, dùng quy tắc của loại xuất hiện đầu tiên. Trạng thái đầu lấy từ loại đầu tiên. Bản sao lưu giữ cấu hình trước khi chuyển.

## Danh sách và trình thiết kế biểu mẫu

Trang Biểu mẫu liệt kê bố cục theo loại công việc của dự án. Tạo biểu mẫu đồng thời tạo loại công việc cùng tên. Có thể bắt đầu với bố cục trống hoặc sao chép bố cục của loại khác. Các loại hiện có luôn xuất hiện trong danh sách, kể cả khi chưa đặt trường.

Trình thiết kế lưu nhóm, hàng và tối đa bốn cột mỗi hàng qua cấu hình hiện có. Kéo trường từ danh sách vào vị trí giữa các hàng hoặc cột. Có thể dùng nút thêm trường để đặt trường vào biểu mẫu. Tên và kiểu thuộc trường dùng chung của dự án, nên thay đổi có hiệu lực với mọi biểu mẫu dùng trường đó.

Trường Radio, Select và Multi Select đã có danh sách lựa chọn tiếp tục dùng danh sách đã lưu. Khi chưa có lựa chọn, người nhập có thể nhập giá trị trực tiếp. Trường bắt buộc theo chuyển tiếp và điều kiện chuyển tiếp vẫn được cấu hình trong quy trình dự án.

Biểu tượng kiểu mở hộp chọn kiểu trường. Chỉ cho xóa trường khi không còn trong biểu mẫu, quy trình hoặc có giá trị trên công việc của dự án. API kiểm tra lại khi lưu và áp dụng.

Kiểm thử hành vi trường và yêu cầu của chuyển tiếp nằm trong `packages/shared/src/task-configuration.test.ts` và `apps/api/tests/configuration.test.ts`.
