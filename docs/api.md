# REST API

[Phân quyền](permissions.md) · [Database](database.md) · [Ca kiểm thử](testing.md)

Mở [openapi.json](openapi.json) trong Swagger Editor hoặc nhập vào Postman để tra cứu các thao tác. Hợp đồng dùng OpenAPI 3.0.3. Tên cookie phiên là `colen_session`. Khi thay đổi endpoint, cập nhật cả hai file.

Base path `/api/v1`. Web gọi cùng origin qua Next rewrite. Payload JSON, ID dạng UUID. Ví dụ rút gọn ID cho dễ đọc. `P` viết tắt cho `/projects/:projectId`, `C` cho `/projects/:projectId/teams/:teamId` và `T` cho `/tasks/:taskId`. Backend tra cặp từ hai ID. URL UI dùng project key và đổi sang ID từ danh sách dự án được phép.

## Cấu hình biểu mẫu và quy trình

| Method và route | Hành vi |
| --- | --- |
| `GET P/configuration` | Phiên bản và cấu hình đang áp dụng, hoặc `null` khi dùng luồng cũ. Cần VIEW_TASK. |
| `GET P/configuration/draft` | Admin đọc bản nháp, phiên bản, cờ hasDraft, `usedTypeIds` và `usedFieldIds`. Trường được dùng trong biểu mẫu, quy trình hoặc có giá trị trên công việc đều được bảo vệ, kể cả công việc đã xóa mềm hoặc thuộc sprint đóng. Chưa có bản nháp thì trả cấu hình hiện hành hoặc mẫu tương thích. |
| `PUT P/configuration/draft` | Admin lưu cấu hình nháp với If-Match, dùng version 0 khi chưa có bản ghi. Trả 409 với mã FIELD_IN_USE nếu xóa trường đang dùng. Không đổi hành vi đang chạy. |
| `GET P/configuration/impact` | Admin xem số công việc và ID loại, trạng thái cần ánh xạ, cùng lỗi tham chiếu của bản nháp. |
| `GET P/configuration/impact/target?kind=field&id=...` | Admin xem số lượng, tối đa 20 công việc và các biểu mẫu liên quan đến loại, trường hoặc trạng thái đang chỉnh. Loại trừ sprint đã đóng. |
| `POST P/configuration/publish` | Admin áp dụng bản nháp với If-Match. Body gồm hai bảng ánh xạ ID `types` và `statuses`. Ghi cấu hình, task và lịch sử cùng lần lưu. |
| `POST C/tasks` | Khi có cấu hình, nhận thêm `typeId` và `values` theo ID trường. Trạng thái đầu lấy từ workflow. |
| `GET T/configuration` | Cấu hình và loại theo phiên bản của task, hoặc null cho task cũ. |
| `PATCH T/configured-values` | Nhận map giá trị trường, dùng If-Match và EDIT_TASK. |
| `PATCH T/task-type` | Nhận `typeId` và `values`, dùng If-Match và EDIT_TASK. Loại mới phải chứa trạng thái hiện tại. Giữ giá trị trường cũ. |
| `PATCH T/transition` | Nhận `statusId`, `values` tùy chọn, dùng If-Match và CHANGE_STATUS. Kiểm tra chuyển tiếp, điều kiện và trường bắt buộc. |
| `GET T/configuration-history` | Lịch sử giá trị, trạng thái, loại và phiên bản, kèm người và thời điểm. `change` chứa `attribute`, `before`, `after`. |

List nhận `statusId`, `customFieldId`, `customOperator` (eq, contains, gt, lt), `customValue` dạng JSON, `sortFieldId` và `sortDirection` (asc, desc). Tìm kiếm gồm mã, tiêu đề và giá trị tùy chỉnh khi dự án đã áp dụng cấu hình. Các tham số được xử lý trước phân trang.

Cấu hình trả về có `workflow` chung ở cấp dự án. Đổi loại qua `T/task-type` giữ nguyên trạng thái và không kiểm tra loại theo trạng thái. Task đã có cấu hình dùng `T/transition`; route `T/status` dành cho task theo luồng cũ. Xem [thiết kế](dynamic-configuration.md) và [OpenAPI](openapi.json).

## Quy ước chung

- `200` trả đối tượng hoặc danh sách, `201` khi tạo, `204` khi xóa hoặc logout thành công không có body. Mọi route cần phiên trừ login và healthcheck.
- Với task, sprint và quyền Member, trả `version` trong tài nguyên và nhận `If-Match: "7"` khi sửa hoặc xóa bản version 7. Kiểm tra lại khi đến lượt ghi. Thiếu điều kiện trả `428`, sai version trả `412` và client tải bản mới. Xung đột nghiệp vụ trả `409`.
- `400` sai schema, `401` phiên không hợp lệ, `403` thiếu quyền, `404` ngoài phạm vi hoặc không tồn tại, `422` vi phạm quan hệ đầu vào, `500` lỗi nội bộ, `503` kho dữ liệu chưa sẵn sàng. Không trả stack trace, token hoặc đường dẫn file.
- Lỗi gồm mã cố định, requestId và chi tiết trường nếu có. UI dịch theo mã. Ví dụ khi gán sai nhóm, với người dùng được thấy cả hai tài nguyên:

```json
{
  "error": {
    "code": "ASSIGNEE_OUTSIDE_TEAM",
    "fields": { "assigneeId": "NOT_A_MEMBER" },
    "requestId": "req-19"
  }
}
```

## Phiên và quản trị

| Method và route | Đầu vào hoặc phản hồi | Quyền |
| --- | --- | --- |
| `GET /health` | Trạng thái sẵn sàng, không có thông tin nhạy cảm | Công khai |
| `POST /auth/login` | email, password → user công khai và Set-Cookie | Công khai |
| `GET /auth/me` | Hồ sơ, role và dự án được phép, gồm cả dự án đã lưu trữ để tra cứu ở chế độ chỉ đọc | Đã đăng nhập |
| `POST /auth/logout` | Thu hồi phiên, xóa cookie, 204 | Chủ phiên |
| `GET /users`, `POST /users` | Danh sách hoặc tạo tài khoản với email, displayName, password, role | Admin |
| `GET /users/:userId` | Hồ sơ công khai, nhóm và chức danh, dự án và preset, lịch sử task phân trang bằng `page` và `pageSize` | Admin |
| `GET /users/:userId/completion-report` | `period=year\|month\|week`, mặc định `year`; `date` tùy chọn theo `YYYY-MM-DD`. Trả điểm theo tháng hoặc theo ngày | Admin |
| `PATCH /users/:userId` | displayName, trạng thái tài khoản. Vô hiệu hóa thu hồi các phiên | Admin |
| `GET /projects`, `GET P` | Danh sách hoặc chi tiết, key, `avatarId`, quyền hiệu lực và các cặp được xem | Theo phạm vi |
| `POST /projects`, `PATCH P` | key, name, description và `avatarId` trong 40 avatar hệ thống. Khóa key sau khi đã cấp mã | Admin |
| `POST P/archive` | Lưu trữ dự án | Admin |
| `GET /teams`, `POST /teams`, `PATCH /teams/:teamId` | Danh mục nhóm với `name`, `type`, `avatarId` trong 40 avatar hệ thống và `description` tùy chọn | Admin |
| `DELETE /teams/:teamId` | Xóa nhóm cùng danh sách thành viên chung. Trả 409 nếu nhóm đã gắn với bất kỳ dự án nào | Admin |
| `GET /teams/:teamId/members` | Danh sách userId, teamId và jobTitle trong danh mục nhóm | Admin |
| `POST /teams/:teamId/members` | `action` nhận `add` hoặc `remove`, kèm mảng `userIds`. Mọi thay đổi và audit được lưu trong cùng một lần ghi. Gỡ người còn tham gia dự án qua nhóm này trả 409 và hủy cả lượt | Admin |
| `PUT /teams/:teamId/members/:userId`, `DELETE /teams/:teamId/members/:userId` | Gán jobTitle hoặc gỡ thành viên. Nếu còn tham gia cặp thì trả 409 để xử lý từng cặp trước | Admin |
| `GET P/teams` | Các nhóm được phép trong dự án | Theo phạm vi |
| `POST P/teams` | teamId → projectTeam | Admin |
| `GET P/members` | User hiển thị, preset, permissions, version và `teamIds` thuộc các cặp project–team mà người gọi được xem | Admin hoặc MANAGE_PERMISSIONS |
| `POST P/members` | userId, preset, permissions tùy chỉnh | Admin |
| `PUT P/members/:userId/permissions` | preset, permissions và If-Match | Theo giới hạn ủy quyền |
| `GET C/members` | id và displayName của ứng viên có thể gán task | Thành viên có VIEW_TASK hoặc Admin |
| `PUT C/members/:userId` | Chọn người đã thuộc team và project | Admin |
| `GET C/members/:userId/impact` | Số task đang phụ trách trong cặp | Admin |
| `POST C/members/:userId/remove` | replacementId hoặc null, kiểm tra lại trong lần ghi | Admin |
| `GET P/audit-logs` | actorId, action, page, pageSize. Lọc sự kiện theo phạm vi | VIEW_AUDIT |

Phiên dùng token ngẫu nhiên, cookie HttpOnly, SameSite=Lax, Path=/, bật Secure trên HTTPS. TTL tuyệt đối 7 ngày. Kiểm tra Origin theo WEB_ORIGIN với request thay đổi dữ liệu, kể cả login. Chỉ nhận JSON cho thao tác có body. Giới hạn thử đăng nhập, trả lỗi chung cho email hoặc password sai. Lưu mật khẩu bằng Argon2id với salt riêng. Không gửi passwordHash hay tokenHash cho client.

## Task và List

Chi tiết tài khoản chỉ trả thông tin hồ sơ công khai. Lịch sử có một dòng cho mỗi task liên quan qua việc được giao, tạo task hoặc tham gia sự kiện đã ghi. Các mốc được sắp từ mới đến cũ. Task đã xóa mềm vẫn có thể xuất hiện trong lịch sử.

Báo cáo hoàn thành tính lần chuyển sang Done đầu tiên của mỗi task, cho assignee tại thời điểm đó. Sự kiện mới lưu assignee trực tiếp. Sự kiện cũ chỉ được tính khi audit trước đó xác minh được assignee. Việc mở lại và chuyển Done lần nữa không tạo thêm lượt. Mốc dùng múi giờ `Asia/Ho_Chi_Minh`, tuần bắt đầu thứ Hai, ngày kết thúc kỳ không thuộc kỳ. Nếu không truyền `date`, báo cáo dùng ngày hiện tại tại Việt Nam.

| Method và route | Đầu vào hoặc phản hồi | Quyền Member |
| --- | --- | --- |
| `GET P/tasks` | Danh sách phân trang theo bộ lọc bên dưới | VIEW_TASK |
| `POST C/tasks` | title, description?, dueDate?, priority?, assigneeId?, sprintId? → Task | CREATE_TASK và quyền cho trường kèm theo |
| `GET T` | Task, reporter, assignee, sprint, version | VIEW_TASK |
| `PATCH T` | Chỉ title, description, priority, dueDate | EDIT_TASK |
| `PATCH T/status` | status → Task và version mới | CHANGE_STATUS |
| `PATCH T/assignee` | assigneeId hoặc null | ASSIGN_TASK |
| `PATCH T/sprint` | sprintId hoặc null. Cùng cặp, đích PLANNED hoặc ACTIVE | MANAGE_SPRINT_TASKS |
| `POST T/move` | targetTeamId trong dự án hiện tại | MOVE_TASK và các điều kiện chuyển |
| `DELETE T`, `POST T/restore` | Xóa mềm hoặc khôi phục | DELETE_TASK hoặc RESTORE_TASK tương ứng |
| `GET T/comments`, `POST T/comments` | Danh sách hoặc tạo với body | VIEW_TASK hoặc ADD_COMMENT tương ứng |
| `DELETE T/comments/:commentId` | Xóa bình luận của người khác, kiểm tra comment thuộc task | DELETE_OTHER_COMMENT |
| `GET T/history` | Mốc tạo và chuyển trạng thái, actor, thời điểm | VIEW_TASK |
| `GET C/board` | Toàn bộ thẻ của cặp và sprint có thể hiển thị, lọc sprint tùy chọn | VIEW_TASK |
| `GET C/backlog` | Task chưa vào sprint của cặp | VIEW_TASK |

Các quyền ghi còn yêu cầu quyền đọc tương ứng. Task đã xóa chỉ xuất hiện trong `GET P/tasks?deleted=true` với RESTORE_TASK. API trả version để phục hồi. Khi cần đặt task vào sprint ngay lúc tạo, kiểm tra cả quyền, cặp và trạng thái sprint.

**Ví dụ đổi trạng thái từ Board**

```http
PATCH /api/v1/tasks/k1/status
Content-Type: application/json
If-Match: "7"

{"status":"IN_PROGRESS"}
```

Nếu thành công, API trả task có `version: 8`. Request khác vẫn dùng version 7 nhận `412 VERSION_CONFLICT`. Nếu sprint đã đóng, yêu cầu mở lại task bị chặn theo Q29 với `409 SPRINT_CLOSED` trong thời gian chờ xác nhận. Một request bị từ chối không tạo mốc đổi trạng thái.

**Ví dụ List**

```http
GET /api/v1/projects/p1/tasks?q=COL&teamId=t1&status=TODO&assigneeId=u1&sprintId=s2&page=1&pageSize=20
```

```json
{
  "items": [
    {
      "id": "k1", "code": "COL-7", "title": "Fix task filters",
      "projectTeamId": "pt1", "teamId": "t1", "assigneeId": "u1",
      "status": "TODO", "priority": "MEDIUM", "sprintId": "s2",
      "dueDate": null, "version": 7
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

`q` tìm chuỗi con theo mã hoặc tiêu đề, bỏ khoảng trắng hai đầu và không phân biệt hoa thường. Kết hợp các bộ lọc bằng AND. `assigneeId=unassigned`, `sprintId=backlog` là hai giá trị đặc biệt. Trang bắt đầu từ 1, mặc định 20, tối đa 100 mục. Sau khi lọc quyền và điều kiện, sắp `updatedAt` giảm dần rồi `id` tăng dần, đếm và cắt trang. Trang vượt tổng trả items rỗng. Thay bộ lọc đặt lại trang 1.

## Sprint và báo cáo

| Method và route | Nội dung | Quyền |
| --- | --- | --- |
| `GET C/sprints` | Danh sách theo trạng thái và position, có thời điểm thực tế, version | VIEW_SPRINT |
| `GET P/sprints` | Sprint của tất cả nhóm trong dự án, có `projectTeamId` | Admin |
| `GET C/sprints/:sprintId/tasks` | Sprint, `items` và `meta`. Nhận `page`, `pageSize`. Sprint đang mở trả task và `assigneeName`. Sprint đã đóng trả `id`, `code`, `status` từ snapshot. | VIEW_TASK và VIEW_SPRINT trên đúng cặp |
| `POST C/sprints` | name, plannedStart, plannedEnd → PLANNED | Admin |
| `PATCH C/sprints/:sprintId` | name, plannedStart, plannedEnd hoặc position của sprint PLANNED. Cập nhật vị trí liên quan trong cùng lần ghi | Admin |
| `POST C/sprints/:sprintId/start` | Bắt đầu hoặc 409 ACTIVE_SPRINT_EXISTS | Admin |
| `POST C/sprints/:sprintId/complete` | Chốt snapshot, trả số task Done, tổng, số trả về Backlog | Admin |
| `GET C/sprints/:sprintId/report` | Số liệu đang chạy hoặc snapshot đã đóng. Sprint PLANNED chưa có dữ liệu thực tế | VIEW_SPRINT và VIEW_REPORT |

Khi thiếu VIEW_SPRINT, bỏ thông tin sprint khỏi card, bộ lọc và dữ liệu chi tiết trả về. Xác minh sprint thuộc cặp trong URL cho mọi thao tác. Không mở endpoint reopen sau khi đóng khi Q29 chưa được quyết định.

```json
{
  "sprintId": "s2",
  "state": "COMPLETED",
  "timeZone": "Asia/Ho_Chi_Minh",
  "asOf": "2026-12-03T09:00:00Z",
  "progress": { "done": 8, "total": 12, "percent": 67 },
  "daily": [
    { "date": "2026-12-01", "done": 3 },
    { "date": "2026-12-02", "done": 3 },
    { "date": "2026-12-03", "done": 8 }
  ]
}
```

Các nguồn cho thiết kế xác thực gồm [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) và [CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

Hai endpoint dành cho Admin, `GET /directory/users` và `GET /directory/teams`, nhận `page` và `pageSize`, trả `items` và `meta`. Trang team chứa luôn thành viên và chức danh. Giao diện tải thêm 40 dòng mỗi lượt cuộn.

`GET /directory/teams` nhận `teamId` tùy chọn để lọc theo nhóm trước khi phân trang. Bộ chọn nhóm lấy danh mục từ `GET /teams`, vì vậy có thể lọc nhóm ở bất kỳ trang nào. Mô tả nhóm chấp nhận chuỗi tối đa 500 ký tự hoặc `null`. Với PATCH, bỏ qua trường để giữ mô tả hiện tại hoặc gửi `null` để xóa.

Danh bạ người dùng nhận thêm `q` để tìm trong tên hoặc email, không phân biệt hoa thường, và `role` để lọc `ADMIN` hoặc `MEMBER`. API áp dụng cả hai trước khi phân trang.

Admin có thể sửa `displayName`, `email`, `role` và trạng thái `disabled` qua `PATCH /users/{userId}`. Email được chuẩn hóa chữ thường và kiểm tra trùng. API từ chối hạ vai trò của Admin đang hoạt động cuối cùng và từ chối tự vô hiệu hóa.

`GET /me/tasks` trả task chưa xóa được giao cho tài khoản hiện tại trong phạm vi `VIEW_TASK`, kèm hồ sơ `assignee` (`id`, `displayName`) và cờ `canChangeStatus`. `GET /me/teams` trả các nhóm có tài khoản hiện tại trong roster.

Các phản hồi `TaskCard` có thể kèm `configurationType` gồm `id`, `name`, `icon` và `color` của loại theo phiên bản cấu hình đã lưu trên công việc. `icon` và `color` là tùy chọn.

### Gỡ thành viên từ chi tiết người dùng

Admin dùng `GET /users/{userId}/team-memberships/{teamId}/impact` hoặc `GET /users/{userId}/project-memberships/{projectId}/impact` để lấy task bị ảnh hưởng và các thành viên có thể nhận trong cùng dự án, kèm nhóm của họ.

Gửi `POST` tới cùng đường dẫn với hậu tố `/remove` thay cho `/impact`. Body gồm `keepCompleted`, `reassignOpen` và `assignments` là danh sách `{ taskId, userId }`. Mỗi kết nối phải có người nhận trong cùng dự án, có thể thuộc nhóm khác. Task cần chuyển mà không có kết nối sẽ được bỏ gán. Task Done giữ nguyên assignee khi `keepCompleted` là true. API tính lại tác động và lưu thay đổi cùng lịch sử trong một lần ghi. Thành công trả 204.
