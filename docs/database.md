# Database JSON và Repository

[Kiến trúc](architecture.md) · [Quy tắc nghiệp vụ](requirements.md) · [Kiểm thử](testing.md)

## Cấu hình động

Schema phiên bản 1 chấp nhận hai collection tùy chọn để đọc nguyên dữ liệu cũ.

- Cấu hình có một `workflow` chung ở cấp dự án. Các loại chỉ lưu thông tin và biểu mẫu.
- `projectConfigurations` lưu projectId, version, activeRevision, draft và các revisions bất biến gồm cấu hình, người áp dụng và thời điểm.
- `tasks.configured` lưu typeId, statusId, revision và values theo ID trường. Trường đã bỏ khỏi bố cục vẫn được giữ trong dữ liệu phiên bản và giá trị task.
- `configurationEvents` ghi thay đổi trường, trạng thái, loại và phiên bản cùng taskId, actorId, thời điểm và revision của lần ghi. Mỗi bản ghi có `change` gồm `attribute`, `before` và `after`. Ví dụ `{"attribute":"type","before":"task","after":"bug"}`.

Khi đọc dữ liệu cũ, lớp lưu trữ hợp nhất workflow của các loại vào cấu hình dự án trong bộ nhớ. Lệnh migrate ghi cả thay đổi này vào file khi có --confirm. Các bản sao lưu cũ vẫn đọc được.

Khi đọc dữ liệu cũ, schema chuyển `key`, `before`, `after` thành `change` trong bộ nhớ. Lần ghi tiếp theo lưu cấu trúc mới. Có thể chạy `npm run db -w @colen/api -- migrate` để xem số bản ghi cần chuyển. Dừng API và chạy thêm `--confirm` để ghi ngay, có bản sao lưu trước khi ghi. Bản sao lưu cũ vẫn đọc được.

Khi áp dụng lần đầu, lưu thêm phiên bản tương thích với trạng thái cũ. Task thuộc sprint đã đóng giữ phiên bản cũ. Task khác được ánh xạ sang phiên bản mới trong cùng lần ghi. Trạng thái nhóm được ánh xạ về trạng thái tương thích để báo cáo cũ tiếp tục tính đúng Done. Snapshot đã đóng giữ nguyên. Xem [thiết kế cấu hình](dynamic-configuration.md).

## Phạm vi lưu trữ

Fastify chạy một tiến trình ghi, dùng một file `db.json` trong `DATA_DIR`. File chứa trạng thái hiện tại và lịch sử. Mỗi repository chỉ làm việc trên snapshot hoặc bản nháp được cấp. Service gọi nhiều repository trong cùng một lần ghi khi chuyển nhóm, xóa thành viên hoặc đóng sprint.

| Dữ liệu | Vị trí | Quy tắc |
| --- | --- | --- |
| Dữ liệu hoạt động | `DATA_DIR/db.json` | Chỉ API truy cập. Web chỉ đọc dữ liệu qua REST API |
| Ghi đang thực hiện | `DATA_DIR/db.<uuid>.tmp` | Cùng filesystem với file chính. Không đọc như bản đã commit |
| Bản dự phòng | `DATA_DIR/backups/<revision>-<uuid>.json` | Giữ bản đã kiểm tra. Quyền truy cập như database |
| Dữ liệu mẫu | `apps/api/src/database/seed/seed.json` | Dữ liệu giả có version. Tạo hash mật khẩu khi seed |
| Test | Thư mục tạm riêng cho từng test | Không dùng lại dữ liệu dev |

## Mô hình quan hệ

```mermaid
erDiagram
    USER ||--o{ SESSION : owns
    USER ||--o{ TEAM_MEMBER : joins
    TEAM ||--o{ TEAM_MEMBER : contains
    PROJECT ||--o{ PROJECT_TEAM : includes
    TEAM ||--o{ PROJECT_TEAM : participates
    PROJECT ||--o{ PROJECT_MEMBER : grants
    USER ||--o{ PROJECT_MEMBER : receives
    PROJECT_TEAM ||--o{ PROJECT_TEAM_MEMBER : selects
    TEAM_MEMBER ||--o{ PROJECT_TEAM_MEMBER : supplies
    PROJECT_MEMBER ||--o{ PROJECT_TEAM_MEMBER : authorizes
    PROJECT_TEAM ||--o{ TASK : owns
    PROJECT_TEAM ||--o{ SPRINT : plans
    SPRINT o|--o{ TASK : groups
    USER o|--o{ TASK : assigned
    TASK ||--o{ COMMENT : receives
    TASK ||--|{ TASK_EVENT : records
    SPRINT ||--o| SPRINT_SNAPSHOT : freezes
    USER ||--o{ AUDIT_LOG : acts
```

`projectTeamId` xác định duy nhất cả project và team. Task và sprint chỉ cần tham chiếu khóa này để tránh ba ID mâu thuẫn. Các liên kết trong ERD là ràng buộc logic do ứng dụng kiểm tra.

## Hình dạng file rỗng

```json
{
  "schemaVersion": 1,
  "revision": 0,
  "users": [],
  "sessions": [],
  "projects": [],
  "teams": [],
  "teamMembers": [],
  "projectMembers": [],
  "projectTeams": [],
  "projectTeamMembers": [],
  "tasks": [],
  "comments": [],
  "sprints": [],
  "taskEvents": [],
  "sprintSnapshots": [],
  "auditLogs": []
}
```

## Từ điển dữ liệu

ID thực thể là UUID. Bản ghi chính có `id`, `createdAt`, `updatedAt`. Ký hiệu `?` biểu thị giá trị có thể null. Các bảng nối dùng khóa ghép ghi dưới đây. Thời gian do server tạo theo UTC. `revision` tăng một lần cho mỗi lần ghi file thành công, `version` tăng riêng theo tài nguyên.

| Collection | Các trường và ràng buộc |
| --- | --- |
| `users` | `email` chuẩn hóa duy nhất, `displayName`, `passwordHash`, `role` ADMIN hoặc MEMBER, `disabledAt?`. Không xóa tác giả khỏi lịch sử. |
| `sessions` | `userId`, `tokenHash` duy nhất, `expiresAt`, `revokedAt?`. Cookie giữ token ngẫu nhiên, server chỉ lưu digest. |
| `projects` | `key` chữ hoa duy nhất, `name`, `avatarId` thuộc 40 ID avatar hệ thống, `description?`, `nextTaskNumber` bắt đầu 1, `archivedAt?`. Dữ liệu cũ được gán `avatar-01` khi parse. Cấp số trong cùng lần ghi task. |
| `teams` | `name`, `type` FUNCTIONAL hoặc CROSS_FUNCTIONAL, `avatarId` thuộc 40 ID avatar hệ thống, `description` tùy chọn, tối đa 500 ký tự hoặc `null`. Dữ liệu cũ được gán `avatar-01` khi parse; bản ghi cũ cũng có thể thiếu mô tả. |
| `teamMembers` | Khóa `(teamId,userId)`, `jobTitle?`. Danh sách thành viên có thể chọn vào dự án. |
| `projectMembers` | Khóa `(projectId,userId)`, `preset` MANAGER hoặc BASE_MEMBER, `permissions[]`, `version`. Lưu tập quyền hiệu lực sau tùy chỉnh. |
| `projectTeams` | `id` ánh xạ một cặp duy nhất `(projectId,teamId)`. |
| `projectTeamMembers` | Khóa `(projectTeamId,userId)`. User phải có mặt trong teamMembers và projectMembers tương ứng. |
| `tasks` | `projectTeamId`, `code` duy nhất, `title`, `description?`, `reporterId`, `assigneeId?`, `priority`, `dueDate?`, `status`, `sprintId?`, `version`, `deletedAt?`, `deletedBy?`. |

Task có thể giữ `assigneeId` của thành viên nhóm khác trong cùng dự án khi được gán từ popup gỡ thành viên. Task Done có thể giữ người phụ trách sau khi người đó rời dự án. Khi mở lại, người phụ trách phải thuộc dự án hoặc task cần được bỏ gán.
| `comments` | `taskId`, `authorId`, `body`, `deletedAt?`, `deletedBy?`. Lưu theo ID task khi chuyển nhóm. |
| `sprints` | `projectTeamId`, `name`, `position`, `state`, `plannedStart`, `plannedEnd`, `startedAt?`, `completedAt?`, `version`. Thời gian dự kiến tách khỏi thời gian thực tế. |
| `taskEvents` | `taskId`, `actorId`, `kind`, `at`, `revision`, `seq`, `before?`, `after`. Mỗi trạng thái chứa `projectTeamId, sprintId, status, deleted`. Chỉ thêm mới. |
| `sprintSnapshots` | `sprintId` duy nhất, `closedAt`, `closedBy`, `tasks[]` gồm id, code và status khi đóng, `total`, `done`, `daily[]` gồm date và done. Bất biến. |
| `auditLogs` | `actorId`, `projectId?`, `projectTeamId?`, `entityType`, `entityId`, `action`, `before?`, `after?`, `at`, `requestId`. Chỉ lưu các trường thay đổi được phép. |

Mô tả nhóm được ghi cùng thông tin nhóm và audit. Dữ liệu thiếu trường này vẫn hợp lệ ở cùng phiên bản schema.

### Ràng buộc phải kiểm tra ngay trước khi ghi

1. Mọi khóa ngoại tồn tại. Assignee của task đang hiển thị phải thuộc đúng cặp. Xóa membership cần cập nhật các task bị ảnh hưởng đồng thời. Reporter và tác giả cũ vẫn có thể tra cứu theo ID.
2. Một task thuộc đúng một cặp. `sprintId = null` nghĩa là Backlog nếu chưa xóa. Sprint gắn vào task phải thuộc cùng cặp. Task không thể đồng thời tham gia hai sprint.
3. Mỗi cặp tối đa một ACTIVE. Thứ tự PLANNED duy nhất trong cặp. Sprint đã đóng có đúng một snapshot. `done ≤ total`. Không gán task mới vào sprint đã đóng.
4. Mã task là key dự án cộng số thứ tự. Không giảm bộ đếm khi xóa. Chuyển cặp chỉ được phép trong cùng project. Task đổi cặp phải rời sprint cũ.
5. Kiểm tra dữ liệu đầu vào, khóa duy nhất, enum, quan hệ và version. Bảo vệ cùng quy tắc khi seed, migrate hoặc phục hồi. Dữ liệu hỏng phải được báo lỗi, không tự reset.

## Đọc, ghi và khôi phục

```mermaid
sequenceDiagram
    participant S as Service
    participant Q as JsonStore
    participant D as File system
    S->>Q: Xếp thao tác ghi
    Q->>Q: Lấy bản mới nhất, kiểm tra quyền và version
    Q->>Q: Tạo draft, cập nhật dữ liệu, event, audit
    Q->>Q: Kiểm tra schema và quan hệ
    Q->>D: Ghi file tạm, sync, đóng
    Q->>D: Thay db.json bằng rename cùng thư mục
    D-->>Q: Thay file thành công
    Q->>Q: Công bố snapshot mới
    Q-->>S: Trả dữ liệu đã lưu
```

- Khởi động với dữ liệu hợp lệ thì nạp một lần. Chỉ seed khi khởi tạo mới có chủ đích. Nếu file lỗi, có version lạ hoặc thiếu trong thư mục dữ liệu đã dùng, dừng ghi, báo lỗi và giữ nguyên file để kiểm tra.
- Truy vấn đọc nhận snapshot đã công bố gần nhất. Hàng đợi bao trọn đọc–sửa–ghi. Hai request cùng version phải có tối đa một request thành công trên cùng task. Lỗi một thao tác không được làm kẹt hàng đợi.
- Lỗi trước khi rename thành công thì bỏ draft, giữ snapshot cũ, dọn đúng file tạm và trả lỗi. Không xóa file chính trước khi thay. Sau rename, nếu phản hồi bị mất, lần đọc lại dùng dữ liệu đã lưu. Kiểm tra rename trên hệ thống file local.
- Trước migration hoặc reset có chủ đích, sao lưu bản hợp lệ. Phục hồi khi API đã dừng, bảo toàn file lỗi, kiểm tra schema và quan hệ của backup trước khi thay. Khởi động lại và đối chiếu revision cùng số lượng bản ghi. Ghi rõ revision có thể mất khi dùng backup cũ.
- Phù hợp demo local với file nhỏ. Chi phí sao chép và ghi tăng theo kích thước file. Hàng đợi trong bộ nhớ không điều phối được nhiều tiến trình và rename không bảo đảm chống mọi sự cố mất điện.

## Dựng lịch sử và chốt sprint

Dùng cùng `taskEvents` cho lịch sử trạng thái và tư cách tham gia sprint. Ghi khi tạo, đổi trạng thái, gán/gỡ sprint, chuyển nhóm, xóa hoặc khôi phục. Lịch sử trạng thái hiển thị mốc tạo và các event có status thay đổi. Audit của người quản trị tách riêng.

Với sprint đang chạy, xét cả task từng thuộc sprint, kể cả task đã chuyển đi. Sắp event theo `(at, revision, seq)`. Khởi tạo trạng thái trước mốc bắt đầu, quét các event đến từng mốc ngày. Trừ đóng góp trước event và cộng đóng góp sau event khi trạng thái thỏa `sprintId = S && status = DONE && !deleted`. Không lọc bỏ event rời sprint. Mốc đúng 00:00 giờ Việt Nam thuộc ngày mới.

Khi đóng, lấy số liệu **trước** event trả task về Backlog. Ghi snapshot, đánh dấu completed, gỡ sprint của từng task chưa Done, tăng version, ghi event và audit trong một draft. Chỉ bỏ liên kết sprint, giữ trạng thái task dở dang. Báo cáo sprint đã đóng đọc snapshot, kể cả khi dữ liệu hiện tại thay đổi sau đó.

Seed tạo 500 tài khoản và 100 nhóm. Các nhóm bổ sung thuộc danh bạ chung, có thể gắn vào dự án khi cần. Để bổ sung vào database hiện có, dừng API rồi chạy `npm run db -w @colen/api -- expand-directory` từ root. Lệnh sao lưu trước khi thêm và bảo toàn các bản ghi hiện có.

Để phân bổ lại avatar cho toàn bộ project và team trong database hiện có, dừng API rồi chạy `npm run db -w @colen/api -- assign-avatars`. Lệnh gán tuần tự 40 avatar hệ thống, dùng mỗi ID một lần trước khi quay vòng, sao lưu trước khi ghi và thêm audit cùng transaction.

Danh bạ seed mới dùng tên hư cấu và chức danh theo nhóm, ví dụ Frontend Developer ở Web và Site Reliability Engineer ở Platform. Chức danh thuộc membership của nhóm. Role tài khoản và preset quyền theo dự án được lưu riêng. Tên và chức danh đã lưu trong database hiện có được giữ nguyên.

Để cập nhật tên và chức danh demo cũ, xem trước số bản ghi bằng `npm run db -w @colen/api -- refresh-demo-people`. Dừng API rồi chạy lại với `--apply` để sao lưu và ghi thay đổi. Lệnh nhận diện dữ liệu demo cũ, giữ nguyên ID, email, quyền, phiên và task.

Seed tạo năm dự án, gồm Atlas Customer Portal, Pulse Operations và Orbit Partner Hub. Mỗi cặp dự án–nhóm đang hoạt động có ít nhất năm task, với dữ liệu hạn chót, người phụ trách, sprint, Backlog và lịch sử trạng thái. Mỗi Member mẫu thuộc hai nhóm. Để bổ sung cho dữ liệu hiện có, dừng API và chạy `npm run db -w @colen/api -- enrich-demo` ở root. Lệnh sao lưu trước khi ghi và giữ nguyên các membership đã có.

Tài khoản Minh Nguyễn có ba luồng demo bổ sung để thử bàn giao tài khoản ở Atlas, xử lý sự cố ở Pulse và xuất dữ liệu đối tác ở Orbit. Seed dùng các team Minh đã tham gia, tạo thêm liên kết dự án–nhóm nếu thiếu và bổ sung task, sprint, bình luận, lịch sử trạng thái và audit. Task mẫu có ID ổn định theo cặp dự án–nhóm để chạy lại `enrich-demo` không tạo bản sao.

## Thuộc tính hiển thị loại công việc

Cấu hình loại có thể chứa `icon` và `color`. Hai trường là tùy chọn để
các bản cấu hình cũ tiếp tục đọc được. Xem [thiết kế cấu hình](dynamic-configuration.md).
