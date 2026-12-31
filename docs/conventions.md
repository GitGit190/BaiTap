# Quy ước phát triển

[Kiến trúc](architecture.md) · [API](api.md) · [Kiểm thử](testing.md)

## Ngôn ngữ

Viết toàn bộ code bằng tiếng Anh cho cả frontend, backend, package dùng chung, script và test. Áp dụng cho tên file, thư mục, biến, hàm, class, type, component, hook, route, trường dữ liệu, enum, mã lỗi và key i18n. Comment, JSDoc, log kỹ thuật, mô tả test và đặc tả OpenAPI cũng dùng tiếng Anh. Tài liệu Markdown và trao đổi dự án dùng tiếng Việt.

Giao diện mặc định dùng tiếng Việt qua i18n. Mỗi chuỗi hiển thị có bản dịch `vi` và `en`, kể cả lỗi form, tooltip và nhãn trợ năng. Backend trả mã lỗi ổn định để frontend dịch. Không hardcode chuỗi hiển thị trong component và không tự dịch nội dung người dùng nhập.

| Trong code                         | Giao diện mặc định · vi              | Giao diện · en                         |
| ---------------------------------- | ------------------------------------ | -------------------------------------- |
| `tasks.create`                     | Tạo công việc                        | Create task                            |
| `tasks.status.inProgress`          | Đang thực hiện                       | In progress                            |
| `tasks.errors.assigneeOutsideTeam` | Người phụ trách phải thuộc nhóm này. | The assignee must belong to this team. |

Ví dụ, `features/tasks/components/CreateTaskDialog.tsx` gọi `createTask` và lấy nhãn nút bằng `t("tasks.create")`. Khi đổi ngôn ngữ, giá trị gửi đến API vẫn là `IN_PROGRESS`.

## Code và module

### Nguyên tắc chọn cách triển khai

Ưu tiên cách triển khai đơn giản, đáp ứng yêu cầu hiện tại và dễ kiểm thử. Khi có nhiều phương án cùng đáp ứng nghiệp vụ, chọn phương án ít thành phần và ít chi phí bảo trì hơn.

- **KISS** · Ưu tiên hàm và luồng xử lý rõ ràng. Dùng cấu trúc dữ liệu và công cụ sẵn có trước khi thêm tầng trung gian.
- **SOLID** · Giữ mỗi module có một lý do thay đổi. Mở rộng qua điểm mở rộng khi có nhu cầu thực tế. Giữ hợp đồng thay thế nhất quán, chia interface theo nhu cầu của bên dùng và đặt phụ thuộc vào hợp đồng khi cần thay thế hoặc kiểm thử.
- **DRY** · Gom quy tắc nghiệp vụ trùng nhau về một nơi. Chỉ trích xuất phần dùng chung khi các trường hợp thực sự có cùng ý nghĩa và thay đổi cùng nhau.
- **YAGNI** · Chỉ triển khai chức năng và khả năng mở rộng đã có trong yêu cầu. Tránh thêm interface, lớp hoặc mẫu thiết kế cho tình huống giả định.

Áp dụng cho cả web và API. Khi review, đối chiếu với [yêu cầu](requirements.md) và [kiến trúc](architecture.md), giữ ranh giới module hiện có và kiểm thử hành vi được thay đổi.

### Nhắc đọc tài liệu trong Codex

Hook `UserPromptSubmit` trong `.codex/hooks.json` nhắc đọc quy ước, kiến trúc, yêu cầu và kế hoạch trước khi triển khai. Mở Codex tại thư mục gốc và xem xét, tin cậy hook bằng `/hooks` nếu ứng dụng yêu cầu. Script `scripts/codex-doc-reminder.mjs` kiểm tra các file tồn tại và trả lời nhắc ngắn để hạn chế tăng ngữ cảnh.

Hook nhắc việc đọc tài liệu, chưa xác nhận mô hình đã đọc hoặc hiểu nội dung. Khi triển khai vẫn phải đọc tài liệu liên quan và đối chiếu diff, kiểm thử theo yêu cầu.

- **DRY** · Mỗi quy tắc nghiệp vụ có một nơi định nghĩa. List và Board dùng chung logic đổi trạng thái, kiểm tra quyền và cập nhật cache. Đặt schema, enum và mã lỗi dùng chung ở `@colen/shared`. Backend luôn kiểm tra lại quyền và dữ liệu khi ghi.
- Mỗi hàm có một trách nhiệm, ưu tiên điều kiện trả về sớm. Đặt tên cho hằng số nghiệp vụ như `DEFAULT_PAGE_SIZE` và `SESSION_TTL_DAYS`. Dùng enum hoặc union cho tập giá trị hữu hạn. Tránh số và chuỗi khó hiểu rải rác trong code.
- Comment giải thích lý do hoặc ràng buộc khó thấy. Dùng JSDoc cho API dùng chung có tác dụng phụ, lỗi hoặc điều kiện đặc biệt, ví dụ thời điểm chốt số liệu sprint. Tránh lặp lại chữ ký hàm.
- TypeScript strict, dùng `unknown` tại biên I/O và thu hẹp bằng schema. Ưu tiên suy kiểu DTO từ Zod. Phân biệt DTO trả về, dữ liệu ghi và bản ghi nội bộ.
- Tên file React và component dùng PascalCase, hook dùng `useXxx`, biến và hàm dùng camelCase. Enum truyền qua API dùng `UPPER_SNAKE_CASE`. Tên file đặc biệt của Next.js theo App Router.
- Alias `@/` của web trỏ tới `apps/web/src/` sau khi chuyển workspace. Import DTO bằng package workspace `@colen/shared`. Hai app không import source nội bộ của nhau.
- Một module Fastify có thể bắt đầu bằng `tasks.routes.ts`, `tasks.service.ts`, `tasks.repository.ts` và `tasks.test.ts`. Tách controller khi phần chuyển đổi HTTP đủ phức tạp. Không tạo tầng trống.
- Tên hàm thể hiện nghiệp vụ như `completeSprint`, `moveTask`. Update chỉ nhận trường trong allowlist. Chuyển trạng thái, chuyển nhóm và gán sprint đi qua thao tác cụ thể để kiểm tra quyền.
- Dùng ESLint và Prettier thống nhất theo workspace. Cập nhật một lockfile npm tại root. Tránh thay đổi định dạng ngoài phạm vi công việc.

## Web và dữ liệu

- `app/` chứa routing, layout và ghép UI. UI chỉ một tính năng nằm tại `features/<domain>`. Chỉ chuyển thành phần tái sử dụng sang `components/shared`, primitive Radix sang `components/ui`.
- **Mọi request API từ web** đi theo luồng `RTK Query endpoint → axiosBaseQuery → Axios instance → /api/v1`, kể cả login, kiểm tra phiên, upload và mutation. Từng module dùng `injectEndpoints` trên một `baseApi`. Cấm gọi trực tiếp `fetch`, `fetchBaseQuery` hoặc Axios từ component, hook, page và slice. Base query phụ trách hủy request, chuẩn hóa lỗi và dùng chung cấu hình HTTP.
- **State lớn hoặc dùng chung nhiều trang** đặt trong Redux Toolkit. Dữ liệu API thuộc cache RTK Query. Dùng `createSlice` và selector có kiểu cho state phía client như thao tác kéo thả đang chờ. Không sao chép danh sách API sang slice. State nhỏ cục bộ dùng hook, form dùng React Hook Form, bộ lọc dùng URL, RTK Query quản lý các trang tải thêm khi cuộn.
- Form dùng React Hook Form với resolver Zod. Hiển thị lỗi cạnh trường, giữ dữ liệu nhập khi lỗi, khóa submit lặp. Server luôn kiểm tra lại. Render Markdown với HTML thô bị tắt hoặc được làm sạch.
- Cache key chứa đầy đủ project, team và tham số liên quan. Tag theo tài nguyên và phạm vi. Không để dữ liệu nhóm cũ xuất hiện trong lúc chuyển team. Test thao tác song song trước khi thay thuật toán rollback.
- Mốc thời gian truyền dạng ISO 8601 UTC. Hạn chỉ có ngày giữ dạng `YYYY-MM-DD`. Ngày nghiệp vụ luôn tính theo `Asia/Ho_Chi_Minh`, độc lập ngôn ngữ.

## UI, SVG và CSS

- Tạo wrapper Radix UI dùng chung trong `components/ui` cho Select, Checkbox, RadioGroup, Switch, DropdownMenu, Dialog, Popover, Tabs, Tooltip và ScrollArea. Danh sách chọn dùng [Radix Select](https://www.radix-ui.com/primitives/docs/components/select), danh sách hành động dùng DropdownMenu, chọn nhiều dùng Checkbox hoặc CheckboxItem. Danh sách dữ liệu dùng HTML ngữ nghĩa hoặc TanStack Table theo [thiết kế List](ui-design.md).
- Ghép component nhỏ bằng props và children. Tách logic tái sử dụng có state thành custom hook, phép tính thuần thành hàm riêng. Giữ label, focus, phím điều hướng và aria-label của primitive khi bọc component.
- Dùng Radix Icons cho icon chuẩn. SVG riêng trong `src/assets/icons/` dùng SVGR (`@svgr/webpack` với Turbopack) để import thành React component như `ProjectIcon`. SVG trang trí dùng `aria-hidden`, nút chỉ có icon cần tên truy cập qua i18n. Giữ SVG tĩnh dùng bằng URL trong `public/`.
- Tailwind theo hướng mobile-first. Dùng design token chung cho màu, khoảng cách, bo góc và typography. Đặt biến thể trong wrapper. Kiểm tra bàn phím, cảm ứng và chuỗi dài trên [bốn nhóm màn hình](ui-design.md#bố-cục-theo-kích-thước-màn-hình). Chọn layout theo chiều rộng khả dụng, không dò tên thiết bị.

## i18n theo tính năng

Giữ cấu trúc [i18n của repo tham khảo](https://github.com/GitGit190/week3-2/tree/fcc931bfe60bd68e968c198c4e8656630eb53775/src/i18n). Mỗi file JSON chứa một namespace. Ví dụ dưới đây là hai phiên bản của key `board.sprintsAway`, dùng cú pháp ICU của next-intl.

| File                           | Giá trị key `sprintsAway`                                     |
| ------------------------------ | ------------------------------------------------------------- |
| `public/locales/vi/board.json` | `Còn {count} sprint`                                          |
| `public/locales/en/board.json` | `{count, plural, one {# sprint away} other {# sprints away}}` |

- `locales.ts` khai báo hai giá trị hợp lệ `vi` và `en`. Đọc `colen_locale` theo từng request bằng `await cookies()`. Nếu cookie thiếu hoặc không hợp lệ, dùng `vi`. Dùng cùng giá trị cho `html lang` và next-intl. Không chia sẻ cache chứa lựa chọn giữa người dùng.
- `useLocale.ts` dùng `setLocale.ts` để kiểm tra giá trị và ghi cookie tùy chọn `colen_locale` với `Path=/` ngay trên trình duyệt. Làm mới giao diện tại chỗ, giữ nguyên đường dẫn, query, hash và dữ liệu form. Cookie phiên `colen_session` vẫn là HttpOnly và do backend quản lý.
- `index.ts` ghép namespace bằng danh sách import xác định trước. `formatters.ts` bọc Intl để định dạng ngày và số.
- Script `check-locales.mjs` so sánh tên file, cây key và tập biến nội suy giữa hai ngôn ngữ. Khi thiếu key, CI hoặc lệnh kiểm tra phải báo đúng file và đường dẫn key.
- Dịch nhãn, tooltip, aria-label, lỗi theo mã và tên trạng thái hiển thị. Giữ nguyên key project, mã task, dữ liệu người dùng, enum, ngày cắt báo cáo và giá trị số. Không lưu bí mật trong `public/`.

## Fastify, API và database

- `plugins/` đăng ký tiện ích Fastify. `hooks/` đảm nhiệm middleware theo vòng đời request. `onRequest` gắn HTTP logger và kiểm tra phiên cho route được bảo vệ. `preHandler` kiểm tra quyền sau validation. Service kiểm tra quyền trên tài nguyên và kiểm tra lại trong lần ghi.
- REST dùng danh từ số nhiều, đường dẫn chữ thường dạng kebab-case và tham số camelCase. GET đọc, POST tạo hoặc thực hiện lệnh nghiệp vụ, PUT thay thế, PATCH cập nhật một phần, DELETE xóa. Trả 200, 201, 204 theo [API](api.md). Dùng 401 cho phiên sai, 403 khi thiếu quyền, 404 ngoài phạm vi, 409 cho xung đột nghiệp vụ, 412 cho version cũ. Đồng bộ [OpenAPI](openapi.json) khi đổi contract.
- Service ném `AppError` cho lỗi đã biết. Tại root trong `app.ts`, đăng ký `setErrorHandler(errorHandler)` và `setNotFoundHandler(notFoundHandler)`. Chuẩn hóa lỗi validation, nghiệp vụ và route không tồn tại thành `error.code`, `error.requestId`, `error.fields` nếu có. Lỗi bất ngờ trả 500, ẩn stack và chi tiết nội bộ.
- Collection JSON dùng danh từ số nhiều camelCase, khóa chính `id` dạng UUID, khóa ngoại `<entity>Id`, bảng nối dùng khóa duy nhất theo [database](database.md). Task xóa mềm bằng `deletedAt`, `deletedBy`. Repository mặc định loại bản ghi đã xóa. Chỉ JsonStore ghi file.

## Cấu hình và log

- Biến môi trường dùng `UPPER_SNAKE_CASE`. Khai báo mẫu trong `.env.example`, kiểm tra bằng Zod khi khởi động. Chỉ dùng `NEXT_PUBLIC_` cho giá trị công khai. Giữ bí mật và dữ liệu chạy thật ngoài Git.
- Pino ghi log ứng dụng. [pino-http](https://github.com/pinojs/pino-http) ghi HTTP từ `request.raw` và `reply.raw`, dùng cùng request ID của Fastify. Tắt log request mặc định bằng [logController của Fastify](https://fastify.dev/docs/latest/Reference/Server/#logcontroller) để mỗi request có một bản ghi kết quả.
- Ghi method, route mẫu, status, thời gian và request ID. Chỉ cho phép trường cần thiết, loại query nhạy cảm, cookie, Set-Cookie, Authorization, token, mật khẩu và body. Audit log lưu riêng các thay đổi nghiệp vụ cần truy vết.

## Test, review và Git

- Ưu tiên [15 unit test](testing.md) với Vitest cho luồng thường dùng. Đặt `<module>.test.ts` cạnh logic, mô tả bằng tiếng Anh theo hành vi, tổ chức Arrange–Act–Assert. Cố định thời gian và dữ liệu. Test tích hợp và E2E tập trung vào hành vi xuyên lớp và rủi ro mất dữ liệu hoặc vượt quyền.
- Nhánh dùng `codex/<module>-<change>` như `codex/tasks-list`. Khi hoàn tất từng module, chạy kiểm tra, xem diff, stage đúng file thuộc module và **commit ngay** kèm test và tài liệu liên quan. Dùng Conventional Commits tiếng Anh như `feat(tasks): add paginated task list`. Tách thay đổi không liên quan khỏi commit.

Trước khi kết thúc một thay đổi, chạy lint, typecheck và test có liên quan khi các script đã tồn tại. Với thay đổi schema, kiểm tra đọc dữ liệu cũ và phục hồi. Với UI, kiểm tra cả hai locale và thiết bị. Nếu đổi contract hoặc hành vi, đồng bộ docs và test tương ứng.

Mỗi select cần nhãn hiển thị phía trên và tên truy cập tương ứng. Dùng `Choice` để hiện nhãn chung, hoặc `externalLabel` khi form đã có nhãn phía trên. Placeholder hoặc giá trị lọc “Tất cả” có nội dung riêng.

`Choice` và `ToggleSwitch` nhận prop tùy chọn `className` để thêm utility Tailwind trực tiếp lên nút của từng control. Giữ CSS mặc định của các nút này trong `@layer components` để utility như `className="p-10"` có thể ghi đè padding của riêng nút đó.

Trên toolbar List, nhãn bộ lọc dùng định vị tuyệt đối và toolbar chừa khoảng trống phía trên. Các ô tìm kiếm, select và nút thao tác cùng thẳng hàng. Bộ lọc trong dialog mobile giữ nhãn theo luồng form.

Nạp Tailwind v4 bằng `@import "tailwindcss"` trong `apps/web/src/app/globals.css`. Các stylesheet tính năng dùng `@reference` trỏ về file này để dùng chung token và viết `@apply` mà không lặp base styles. Giữ CSS thường cho biến runtime, selector của Radix và các khai báo phức hợp.

Mọi design token toàn cục phải khai báo trong `@theme static` với namespace Tailwind phù hợp và dùng utility có tên, ví dụ `text-text-muted`, `bg-surface-page`, `gap-related` và `rounded-control`, thay vì cú pháp tham chiếu biến tùy ý. Chỉ dùng `var()` cho khai báo CSS phức hợp, giá trị runtime (ví dụ biến do Radix cung cấp) hoặc tích hợp chart. Override theme/responsive dùng chính token gốc; không tạo alias trùng lặp.

Để thêm mục điều hướng tới một trang đã có, sửa `apps/web/src/layouts/sidebar.config.ts`. Mỗi nhóm khai báo nhãn, phạm vi hiển thị, thứ tự và các mục. Mỗi mục khai báo key i18n, icon, URL hoặc hàm dựng URL và quyền hiển thị. Nhóm dự án được `ProjectNavigator` hiển thị thành tab ngang trong vùng nội dung chính; các nhóm toàn cục dùng sidebar desktop và menu thu gọn. Backend vẫn kiểm tra quyền của từng API.


## Chỉnh sửa trực tiếp và biểu tượng

Ưu tiên cho phép bấm trực tiếp vào giá trị để chỉnh sửa tại chỗ. Dùng ô nhập,
bộ chọn hoặc bảng bật lên phù hợp với giá trị. Chỉ mở phần thuộc tính khi cần
chỉnh nhiều thiết lập liên quan.

Biểu tượng có thể đổi cần mở bộ chọn khi bấm. Khi rê chuột hoặc focus bàn phím,
hiển thị biểu tượng bút để gợi ý thao tác. Các nút và liên kết chỉ có biểu tượng
cần tooltip và tên truy cập được qua `aria-label`. Dùng SVG riêng qua SVGR
khi Radix chưa có biểu tượng phù hợp.

### Trạng thái chỉnh sửa tại chỗ

Tham khảo [ProfileField](../apps/web/src/features/users/ProfileField.tsx) và
[InlineName](../apps/web/src/features/configuration/InlineName.tsx). Dùng cách
chuyển giữa giá trị hiển thị và control chỉnh sửa cho các trường có thể bấm.

1. Khởi tạo `editing` bằng `false`. Ở chế độ hiển thị, render giá trị bằng nút
   văn bản, có tên truy cập gồm nhãn và giá trị. Chỉ gạch chân khi hover hoặc
   focus. Giữ nguyên nội dung người dùng nhập.
2. Khi bấm, chép giá trị hiện tại vào `draft`, xóa lỗi và cờ hủy, bật `editing`.
   Render control với `autoFocus`, nhãn truy cập và giá trị `draft`. Mỗi lần
   nhập chỉ cập nhật `draft`.
3. Khi blur, trim và kiểm tra dữ liệu theo schema của trường. Nếu giá trị không
   đổi, đóng ô nhập. Nếu không hợp lệ, giữ ô nhập và hiển thị lỗi qua
   `aria-invalid` cùng thông báo `role="alert"`. Xóa lỗi khi người dùng nhập lại.
4. Enter ngăn hành vi mặc định rồi gọi `blur()` để dùng chung luồng lưu.
   Escape đặt cờ hủy trước khi đóng ô nhập để blur không lưu giá trị. Lần mở
   tiếp theo luôn lấy giá trị hiện tại.
5. Khi hợp lệ và có thay đổi, cập nhật bản nháp của màn hình hoặc gọi mutation
   theo nghiệp vụ. Với mutation, khóa ô nhập khi đang lưu, tránh gửi lặp và
   chỉ đóng khi thành công. Nếu lỗi, giữ nội dung để người dùng thử lại. Trang
   cấu hình hiển thị cảnh báo tác động khi mở ô hoặc bộ chọn. Rời ô hoặc
   chọn giá trị sẽ tự lưu cấu hình hợp lệ qua API. Xử lý ánh xạ còn thiếu
   trước khi áp dụng và hiển thị lỗi nếu lưu thất bại.

Không hiển thị ô nhập thường trực cho tên có thể chỉnh tại chỗ. Với icon hoặc
màu, bấm giá trị để mở bộ chọn; giữ icon chỉnh sửa khi hover hoặc focus và
cung cấp tooltip. Kiểm tra Enter, Escape, blur, dữ liệu rỗng và lỗi lưu trong
các test liên quan.
