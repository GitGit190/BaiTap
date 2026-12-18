# Đối chiếu phạm vi List và assignee

## Kết quả ngày 18/12/2026

Không tìm thấy filter team mặc định ở List. `TaskList` chỉ gửi các filter có trên URL. API lấy các cặp được phép trong project trước khi tìm kiếm, tính tổng và phân trang. Team đang chọn ở Board không được đưa ngầm vào truy vấn List.

Admin đọc mọi cặp của project. Member chỉ đọc các cặp có bản ghi tham gia và có quyền `VIEW_TASK` theo project. Vì vậy Minh không thấy COL/Checkout dù bỏ filter team. Đây là hành vi ghi rõ ở `requirements.md`, mục “Phạm vi và ví dụ xuyên suốt”, và bước 3 của thuật toán trong `permissions.md`. Muốn Member đọc mọi team trong project cần quyết định thay đổi chính sách đọc; không thể chỉ bỏ điều kiện team của UI. Quyền thao tác vẫn phải kiểm tra theo cặp.

Task lưu duy nhất một `projectTeamId`. API tạo task tra cặp từ cả project và team; chuyển team chỉ tìm đích trong cùng project. Tạo và đổi assignee kiểm tra thành viên của chính cặp đó, đồng thời tài khoản phải đang hoạt động. Chuyển team bỏ assignee nếu không còn hợp lệ. Form tạo tải ứng viên theo team đang chọn và xóa lựa chọn cũ khi đổi team; drawer tải ứng viên theo team của task.

## Bằng chứng kiểm thử

- `npx --no-install vitest run apps/api/tests/task-assignment.test.ts apps/api/tests/tasks.test.ts apps/api/tests/boundaries.test.ts`: 3 test đạt. Kiểm tra tạo/đổi assignee khác team cùng project trả 422, team ngoài project trả 404, chuyển team xử lý assignee hợp lệ, không vượt quyền đọc/ghi.
- `npx --no-install vitest run apps/api/tests/list-scope.test.ts`: 1 test đạt. Admin và Minh: hợp các truy vấn từng team bằng toàn bộ các trang List không lọc; team ngoài phạm vi của Minh trả 404.
- `npx --no-install playwright test e2e/list-scope.spec.ts --reporter=line`: hai ca Admin/Member chạy với DB tạm, mỗi tài khoản chọn project có ít nhất hai team được phép và có task. So sánh mã task sau khi cuộn với mọi trang API, xác minh không có `teamId` ngầm, kiểm tra URL lọc team. Playwright ghi `.last-run.json` là `passed`, không có test lỗi; tiến trình chưa thoát ở bước dọn server nên đã được dừng thủ công. Không coi đây là bằng chứng exit code 0 của cả lệnh.
- ESLint cho ba file kiểm thử mới đạt. `git diff --check` phát hiện khoảng trắng ở các thay đổi sẵn có trong Preferences và store, ngoài phạm vi lần kiểm tra này.

Chưa tái hiện trên phiên và DB local đang dùng của người báo lỗi. Những ca trên dùng dữ liệu seed trong thư mục tạm để bảo toàn dữ liệu người dùng. Không thay đổi code nghiệp vụ hay contract API.
