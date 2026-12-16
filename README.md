# Colen

Ứng dụng quản lý công việc theo dự án và nhóm. List tổng hợp các nhóm được phép trong một dự án. Board, Backlog, Sprint và báo cáo thuộc **một cặp dự án–nhóm**.

**Trạng thái hiện tại** · Đã lập kế hoạch và đặc tả. Source hiện là Next.js starter. API, tài khoản mẫu, Docker và các bài test trong kế hoạch chưa được triển khai.

## Bắt đầu đọc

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

## Chạy starter hiện tại

Tại thư mục gốc, với Node.js và npm, chạy lần lượt các lệnh sau.

```sh
npm ci
npm run dev
```

Mở [localhost:3000](http://localhost:3000). Các lệnh hiện có gồm `npm run lint`, `npm run build` và `npm start` sau khi build. Khi hoàn tất monorepo, README sẽ bổ sung cách khởi động hai ứng dụng, cấu hình môi trường, tài khoản demo và cách giữ dữ liệu qua các lần chạy.

**Nghiệp vụ đang chờ** · Q29 chỉ liên quan đến việc mở lại task Done sau khi đóng sprint. Báo cáo lịch sử của sprint đã đóng phải giữ nguyên dù quyết định sau này là gì.
