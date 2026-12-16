# Colen

Colen quản lý công việc theo dự án và nhóm. List tổng hợp các nhóm được phép trong dự án. Board, Backlog, sprint và báo cáo luôn theo đúng một cặp dự án–nhóm.

## Chạy local

Dùng Node.js 24 và npm tại thư mục gốc. Khi cài lần đầu hoặc sau khi đổi lockfile, dừng các tiến trình Colen bằng `Ctrl+C` rồi chạy `npm ci`. Chờ lệnh hoàn tất trước khi bật ứng dụng.

Mở hai terminal tại thư mục gốc `colen/`. Mỗi terminal chạy một lệnh để xem log và khởi động lại từng dịch vụ độc lập.

**Terminal 1 — Backend Fastify (cổng 4000)**

```sh
npm run dev:api
```

**Terminal 2 — Frontend Next.js (cổng 3000)**

```sh
npm run dev:web
```

Mở [trang đăng nhập](http://localhost:3000/login) và kiểm tra [health](http://localhost:3000/api/v1/health). Next.js chuyển tiếp `/api/v1/*` đến Fastify. Giữ đúng hostname đã khai báo trong `WEB_ORIGIN` khi đăng nhập.

Xem log HTTP của Fastify ở terminal 1 và lỗi biên dịch hoặc render phía server của Next.js ở terminal 2. Với lỗi phía trình duyệt, mở F12 → Console hoặc Network.

Nhấn `Ctrl+C` trong terminal tương ứng để dừng từng dịch vụ. Để thử production, dừng cả hai rồi chạy `npm run build` và `npm start`.

### Xử lý lỗi khi chạy local trên Windows

- Nếu `localhost:3000` trả 500 còn `127.0.0.1:3000` hoạt động, kiểm tra tiến trình nghe trên từng địa chỉ bằng `Get-NetTCPConnection -LocalPort 3000 -State Listen | Select-Object LocalAddress,OwningProcess`. Dừng các phiên web cũ trong terminal đã mở chúng rồi chạy lại `npm run dev:web` một lần từ root.
- Nếu `npm ci` báo `EPERM` với `next-swc.win32-x64-msvc.node`, dừng các phiên dev và test đang dùng thư mục dự án trước khi chạy lại `npm ci`. Lần cài bị ngắt có thể để lại `node_modules` thiếu gói.

### Tài khoản demo

Mật khẩu chung `ColenDemo!24`. Chỉ sử dụng dữ liệu giả trong môi trường local. Hai nút Admin và Member trên trang đăng nhập điền sẵn thông tin.

| Email | Phạm vi ban đầu |
| --- | --- |
| admin@colen.test | Quản trị toàn hệ thống |
| minh@colen.test | Manager của COL/Web, Base Member của PAY/Web |
| an@colen.test | Base Member của COL/Web |
| linh@colen.test | COL/Checkout |
| viewer@colen.test | Xem task, sprint, báo cáo và bình luận ở COL/Web |

Đăng nhập bằng Minh, mở Colen Workspace rồi lọc Danh sách hoặc chọn Web trên thẻ dự án. Kéo bằng tay nắm ở góc thẻ hoặc đổi trạng thái từ menu. Dùng Admin để quản lý sprint. Khi kết thúc, kiểm tra lại số Done, số task về Backlog và biểu đồ. Để thêm người vào cặp, thêm tài khoản vào danh mục nhóm và dự án, sau đó chọn người trong phần Nhóm của dự án.

### Biến môi trường

Các giá trị mặc định cho phép chạy ngay. Xem [mẫu](.env.example). Đặt biến trong shell trước khi chạy npm. Fastify đọc biến môi trường của process.

| Biến | Mặc định local | Mục đích |
| --- | --- | --- |
| PORT | 3000 | Cổng Next.js |
| HOST, API_PORT | 127.0.0.1, 4000 | Địa chỉ lắng nghe Fastify |
| WEB_ORIGIN | http://localhost:3000 | Origin được ghi |
| API_INTERNAL_URL | http://127.0.0.1:4000 | Đích rewrite, cấu hình trước khi build |
| DATA_DIR | data | Thư mục dưới apps/api khi chạy qua npm workspace. Ưu tiên đường dẫn tuyệt đối nếu thay đổi |
| LOG_LEVEL | info | Mức Pino. Dùng silent khi chạy test |

## Quản lý JSON

Mỗi thư mục dữ liệu chỉ được có **một API ghi**. Khi thư mục trống, API khởi tạo seed. Nếu file hiện có sai cấu trúc hoặc thư mục có dữ liệu nhưng thiếu db.json, API dừng để tránh ghi đè.

Dừng API trước khi bảo trì. Chạy từ root, với cùng DATA_DIR. Lệnh backup trả về đường dẫn bản sao. Giữ file này riêng tư vì chứa hash và dữ liệu tài khoản.

```sh
npm run db -w @colen/api -- check
npm run db -w @colen/api -- backup
npm run db -w @colen/api -- migrate
```

Phiên bản schema đầu tiên là 1. Lệnh migrate hiện kiểm tra v1, từ chối phiên bản lạ. Khi thay schema, bổ sung chuyển đổi theo phiên bản, tạo backup và kiểm thử trước khi thay file.

Hai lệnh dưới là **hai lựa chọn ghi đè**. Thay đường dẫn ví dụ bằng bản sao đã chọn. Restore bảo toàn file cũ kể cả khi hỏng, kiểm tra bản sao và xóa phiên đăng nhập. Mọi thay đổi sau revision khôi phục sẽ không có trong dữ liệu hoạt động. Reset sao lưu DB hợp lệ rồi tạo lại dữ liệu mẫu.

```sh
npm run db -w @colen/api -- restore data/backups/REVISION-UUID.json --confirm
npm run db -w @colen/api -- reset --confirm
```

Chạy lại check, đối chiếu revision và số task trước khi bật API.

## Kiểm thử

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run build
```

Sau build, dừng các máy chủ dev và chạy `node scripts/smoke.mjs --browser` để kiểm tra hai lần khởi động production local với cùng thư mục JSON tạm. Script kiểm tra phiên, task, bình luận và lịch sử qua API, rồi mở lại task bằng Chromium. Bỏ `--browser` nếu chỉ cần kiểm tra API. Mặc định dùng cổng 3000 và 4000. Nếu đổi API_PORT, đặt API_INTERNAL_URL trỏ đến cổng đó trước khi build.

Dừng dev trước khi chạy E2E. Playwright dùng cổng 3100 và 4100, seed riêng trong thư mục tạm. Vitest kiểm tra quyền, giao dịch JSON, phân trang, snapshot và mốc ngày UTC+7. Xem [kịch bản và mức xác minh](docs/testing.md).

## Giới hạn

- Demo local dùng kho JSON trong bộ nhớ và ghi nguyên file. Mỗi thư mục dữ liệu chỉ dùng một tiến trình API.
- Q29 còn chờ nghiệp vụ. Task Done của sprint đã đóng giữ nguyên liên kết và không thể mở lại. Sprint đang chạy cho phép mở lại.
- Giao diện mặc định tiếng Việt, theme sáng. Ngôn ngữ và theme lưu bằng cookie. Nội dung người dùng nhập giữ nguyên khi đổi ngôn ngữ.

## Tài liệu

| Tài liệu | Dùng khi cần |
| --- | --- |
| [Kế hoạch triển khai](docs/implementation-plan.md) | Xem thứ tự làm, điều kiện nghiệm thu và phạm vi từng phase |
| [Yêu cầu](docs/requirements.md) | Tra quy tắc nghiệp vụ và ví dụ tính tiến độ |
| [Kiến trúc](docs/architecture.md) | Xem cấu trúc monorepo, luồng request và cách chạy local |
| [Quyết định thiết kế](docs/decisions.md) | Xem lý do chọn Fastify, JSON và các giả định còn mở |
| [Phân quyền](docs/permissions.md) | Tra quyền mặc định và giới hạn ủy quyền |
| [Database](docs/database.md) | Xem ERD, định dạng JSON, quy trình ghi và khôi phục |
| [REST API](docs/api.md) | Tra endpoint, payload, lỗi và phân trang |
| [OpenAPI 3.0.3](docs/openapi.json) | Nhập hợp đồng API vào Swagger Editor hoặc Postman |
| [UI](docs/ui-design.md) | Xem luồng desktop, mobile, Board và báo cáo |
| [Quy ước](docs/conventions.md) | Thống nhất TypeScript, API, i18n và tổ chức code |
| [Kiểm thử](docs/testing.md) | Chuẩn bị dữ liệu, test tích hợp và kịch bản demo |
| [AGENTS.md](AGENTS.md) | Hướng dẫn cho coding agent |
