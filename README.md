# Colen

Colen quản lý công việc theo dự án và nhóm. List tổng hợp các nhóm được phép trong dự án. Board, Backlog, sprint và báo cáo luôn theo đúng một cặp dự án–nhóm.

## Chạy local

Dùng Node.js 24 và npm tại thư mục gốc. Lần đầu cài dependency có thể cần tải các gói native cho Argon2 và Next.js.

```sh
npm ci
npm run dev
```

Mở [localhost:3000](http://localhost:3000) và kiểm tra [health](http://localhost:3000/api/v1/health). Dùng đúng hostname vì Fastify kiểm tra Origin khi ghi. Web chuyển tiếp `/api/v1` đến Fastify. Để thử production, dừng dev rồi chạy `npm run build` và `npm start`.

Nếu `localhost:3000` trỏ tới tiến trình IPv6 cũ, dùng hai cửa sổ PowerShell tại root cho bản IPv4. Chỉ chạy khi các cổng IPv4 tương ứng trống. Mở [127.0.0.1:3000](http://127.0.0.1:3000/login).

```powershell
# Terminal 1
$env:WEB_ORIGIN = "http://127.0.0.1:3000"
npm run dev -w @colen/api
```

```powershell
# Terminal 2
npm run dev -w @colen/web -- --hostname 127.0.0.1
```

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

## Docker Compose

```sh
docker compose up --build -d
docker compose ps
docker compose logs api
```

Mở cùng địa chỉ web. API dùng `/data/db.json` trên volume `colen-data`. Chỉ web công bố cổng trên loopback. Tạo task và thêm bình luận, ghi mã task, chạy `docker compose down` rồi `docker compose up -d` và mở lại task để kiểm tra lịch sử. Tránh tùy chọn `-v` nếu cần giữ dữ liệu.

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

Chạy lại check, đối chiếu revision và số task trước khi bật API. Với Docker, dừng service api và dùng `docker compose run --rm --no-deps api node apps/api/dist/database/cli.js check`. Thay check bằng thao tác tương ứng, dùng đường dẫn dưới `/data/backups`.

## Kiểm thử

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run build
```

Sau build, chạy `node scripts/smoke.mjs` để thử đăng nhập và lưu dữ liệu qua hai lần khởi động production local. Lệnh `node scripts/smoke.mjs --docker` chạy kịch bản tương tự qua Compose, dùng tên project ngẫu nhiên và dọn volume thử nghiệm sau khi xong. Hai lệnh cần cổng 3000 và 4000 đang trống.

Dừng dev trước khi chạy E2E. Playwright dùng cổng 3100 và 4100, seed riêng trong thư mục tạm. Vitest kiểm tra quyền, giao dịch JSON, phân trang, snapshot và mốc ngày UTC+7. Xem [kịch bản và mức xác minh](docs/testing.md).

## Giới hạn

- Demo local dùng kho JSON trong bộ nhớ và ghi nguyên file. Không chạy nhiều replica API cùng volume.
- Q29 còn chờ nghiệp vụ. Task Done của sprint đã đóng giữ nguyên liên kết và không thể mở lại. Sprint đang chạy cho phép mở lại.
- Giao diện mặc định tiếng Việt, theme sáng. Ngôn ngữ và theme lưu bằng cookie. Nội dung người dùng nhập giữ nguyên khi đổi ngôn ngữ.

## Tài liệu

| Tài liệu | Dùng khi cần |
| --- | --- |
| [Kế hoạch triển khai](docs/implementation-plan.md) | Xem thứ tự làm, điều kiện nghiệm thu và phạm vi từng phase |
| [Yêu cầu](docs/requirements.md) | Tra quy tắc nghiệp vụ và ví dụ tính tiến độ |
| [Kiến trúc](docs/architecture.md) | Xem cấu trúc monorepo, luồng request và Docker |
| [Quyết định thiết kế](docs/decisions.md) | Xem lý do chọn Fastify, JSON và các giả định còn mở |
| [Phân quyền](docs/permissions.md) | Tra quyền mặc định và giới hạn ủy quyền |
| [Database](docs/database.md) | Xem ERD, định dạng JSON, quy trình ghi và khôi phục |
| [REST API](docs/api.md) | Tra endpoint, payload, lỗi và phân trang |
| [OpenAPI 3.0.3](docs/openapi.json) | Nhập hợp đồng API vào Swagger Editor hoặc Postman |
| [UI](docs/ui-design.md) | Xem luồng desktop, mobile, Board và báo cáo |
| [Quy ước](docs/conventions.md) | Thống nhất TypeScript, API, i18n và tổ chức code |
| [Kiểm thử](docs/testing.md) | Chuẩn bị dữ liệu, test tích hợp và kịch bản demo |
| [AGENTS.md](AGENTS.md) | Hướng dẫn cho coding agent |
