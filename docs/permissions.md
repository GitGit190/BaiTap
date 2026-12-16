# Quyền và phạm vi dữ liệu

[Quay lại yêu cầu](requirements.md) · [Đối chiếu API](api.md)

Hệ thống có hai role `ADMIN` và `MEMBER`. Admin quản trị toàn hệ thống. Manager và Base Member là hai **bộ quyền mẫu theo dự án** của Member. Khi áp dụng preset, sao chép danh sách quyền rồi cho phép điều chỉnh từng mục. Kiểm tra quyền thực tế khi xử lý request.

## Ma trận mặc định

| Quyền | Admin | Manager | Base Member |
| --- | :---: | :---: | :---: |
| Quản lý project, team, tài khoản, danh sách tham gia | Có | — | — |
| Tạo, sắp thứ tự, bắt đầu, kết thúc sprint | Có | — | — |
| `MANAGE_PERMISSIONS` · điều chỉnh quyền Member | Có | Có | — |
| `VIEW_TASK` · xem List, Board, Backlog, chi tiết và lịch sử | Có | Có | Có |
| `CREATE_TASK` · tạo công việc | Có | Có | Có |
| `EDIT_TASK` · sửa tiêu đề, mô tả, hạn, ưu tiên | Có | Có | Có |
| `CHANGE_STATUS` · đổi trạng thái | Có | Có | Có |
| `ASSIGN_TASK` · đổi người phụ trách | Có | Có | Có |
| `MOVE_TASK` · chuyển nhóm trong dự án | Có | Có | — |
| `DELETE_TASK` và `RESTORE_TASK` · hai quyền riêng | Có | Có | — |
| `ADD_COMMENT` · bình luận | Có | Có | Có |
| `DELETE_OTHER_COMMENT` · xóa bình luận của người khác | Có | Có | — |
| `VIEW_SPRINT` · xem sprint | Có | Có | Có |
| `MANAGE_SPRINT_TASKS` · đưa task vào, chuyển hoặc gỡ khỏi sprint | Có | Có | — |
| `VIEW_REPORT` · xem báo cáo và tiến độ | Có | Có | Có |
| `VIEW_AUDIT` · xem audit theo dự án | Có | Có | — |

Các dòng quản trị đầu bảng là quyền dành riêng cho Admin. Mọi Member, kể cả Manager, vẫn bị giới hạn bởi các cặp được tham gia. Ví dụ một Member chỉ đọc và phản hồi nhận `VIEW_TASK`, `ADD_COMMENT`, `VIEW_SPRINT` và `VIEW_REPORT`.

## Thuật toán kiểm tra ở backend

1. Đọc phiên, trạng thái tài khoản và role. Phiên thiếu, hết hạn hoặc đã thu hồi trả `401`.
2. Xác định project, team và sprint từ tài nguyên trong DB. Nếu URL và tài nguyên không khớp, hoặc đối tượng nằm ngoài phạm vi người gọi, trả `404`. Không tin các ID trong body.
3. Với Member, kiểm tra cả bản ghi quyền dự án và tư cách thành viên của cặp. List dùng tập cặp được phép trước khi tìm kiếm, tính tổng và phân trang. Audit chỉ trả sự kiện trong phạm vi, che chi tiết nhóm ngoài quyền. Với thao tác cấp dự án, yêu cầu còn ít nhất một cặp tham gia trong dự án.
4. Kiểm tra từng hành động. Thiếu quyền trên tài nguyên nhìn thấy trả `403`. Các thao tác task yêu cầu `VIEW_TASK`. Báo cáo và quản lý task trong sprint yêu cầu thêm `VIEW_SPRINT`. Không nhận quyền chưa biết hoặc quyền phụ thuộc thiếu điều kiện.
5. Kiểm tra ràng buộc nghiệp vụ, kể cả với Admin. Khi ghi, kiểm tra lại quyền, trạng thái và phiên bản **bên trong hàng đợi ghi** để tránh sử dụng quyền đã bị thu hồi.
6. Chỉ trả dữ liệu nằm trong phạm vi. Khi chuyển nhóm, người thuộc nhóm mới nhận lịch sử nghiệp vụ của task, không nhận thông tin quản trị riêng của nhóm cũ.

## Chống vượt quyền

- Chỉ Admin được cấp hoặc thu hồi `MANAGE_PERMISSIONS`, gán preset Manager, thay role hệ thống và quản lý danh sách tham gia.
- Member có `MANAGE_PERMISSIONS` chỉ chỉnh Base Member trong cùng dự án, không tự sửa, không chỉnh Admin hay người có quyền quản lý. Kiểm tra cả preset và tập quyền hiện hành của đích.
- Chỉ cho phép thay đổi những quyền mà người thao tác sở hữu. So sánh cả quyền thêm và quyền bỏ, kể cả khi client gửi nguyên preset. Không cho sửa trường ngoài danh sách cho phép.
- `EDIT_TASK` không tự cho phép đổi status, assignee, sprint, project hoặc team. Tạo task kèm assignee hay sprint cũng phải có quyền tương ứng. Chuyển nhóm yêu cầu `MOVE_TASK` và quyền truy cập hai cặp. Nếu task đang gắn sprint, yêu cầu quyền gỡ sprint.
- Ghi audit kèm actor, người bị tác động, project, thay đổi trước/sau và thời điểm. Không đưa thông tin xác thực vào audit. Thu hồi quyền có hiệu lực từ request tiếp theo.
- Sau logout, đổi tài khoản hoặc mất quyền, loại bỏ cache nhạy cảm. UI chỉ dùng tập quyền để điều khiển hiển thị. Các ca gọi API trực tiếp có trong [kiểm thử](testing.md).

Tham khảo [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) về kiểm tra từng request và từ chối mặc định.
