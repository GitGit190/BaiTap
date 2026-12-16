# Quyết định thiết kế

[Trang chính](../README.md) · [Kế hoạch](implementation-plan.md)

## Đã thống nhất

### D01 · Fastify cho REST API local

[Express](https://expressjs.com/en/guide/using-middleware/) linh hoạt với chuỗi middleware. Chọn Fastify vì có [schema cho request và response](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/), [hook](https://fastify.dev/docs/latest/Reference/Hooks/) cho phiên và quyền, [Pino](https://fastify.dev/docs/latest/Reference/Logging/) khi bật logger và [inject](https://fastify.dev/docs/latest/Guides/Testing/) để test route không cần mở cổng. Các tính năng này phục vụ trực tiếp việc kiểm thử nhiều nhánh phân quyền. Chưa có benchmark riêng cho Colen. Chi phí ghi lại toàn bộ JSON cần được đo trước khi tối ưu.

### D02 · JSON và Repository

Đề yêu cầu file JSON là nơi lưu dữ liệu thực tế. [Prisma](https://www.prisma.io/docs/orm/reference/supported-databases) không có provider trực tiếp cho file này. Dùng Zod để kiểm tra dữ liệu lúc chạy, TypeScript để suy kiểu, repository để tách nghiệp vụ khỏi I/O. Một file cho phép chốt sprint, trả task và lưu audit cùng lần thay file. Giới hạn triển khai là một tiến trình ghi. Xem [cơ chế phục hồi](database.md).

### D03 · Monorepo và ứng dụng web

Tách web Next.js và API Fastify trong npm workspaces, chia sẻ DTO qua một package. [Next.js cho phép đặt code dùng chung ngoài app](https://nextjs.org/docs/app/getting-started/project-structure). Mượn cách tách [services](https://github.com/GitGit190/week3-2/tree/main/src/services) và [i18n](https://github.com/GitGit190/week3-2/tree/main/src/i18n) của week3-2. Dùng [Axios qua RTK Query](https://redux-toolkit.js.org/rtk-query/usage/customizing-queries#axios-basequery). Store không lưu thêm một bản sao dữ liệu API. [Docker volume](https://docs.docker.com/engine/storage/volumes/) giữ DB qua các lần thay container.

### D04 · Quyền theo dự án và thành viên theo cặp

Cùng một team có thể tham gia nhiều dự án với thành viên khác nhau. Tách danh mục thành viên team, quyền từng người trong project và danh sách tham gia cặp. Giữ hai role hệ thống, hai preset Member. Manager không cấp quyền quản lý cho người khác. Mọi thay đổi có audit. [Ma trận](permissions.md) là nơi tra quyền mặc định.

### D05 · Trạng thái hiện tại và lịch sử

Lưu trạng thái hiện tại để List và Board đọc nhanh. Event lưu thay đổi trạng thái cùng việc vào, rời sprint. Snapshot khóa số liệu trước khi trả task dở dang về Backlog. UI dùng một thanh tiến độ và biểu đồ Done cuối ngày. Mốc ngày theo Việt Nam cho cả hai ngôn ngữ.

### D06 · Ngôn ngữ theo cookie

Giữ cây thư mục App Router gọn bằng cách lưu lựa chọn ngôn ngữ trong cookie `colen_locale`. Cả hai ngôn ngữ dùng cùng đường dẫn, ví dụ `/projects/COL/list`. Người nhận liên kết thấy giao diện theo lựa chọn trên trình duyệt của họ, mặc định là tiếng Việt. File dịch vẫn chia theo ngôn ngữ và namespace.

## Mặc định đề xuất để triển khai

Các lựa chọn dưới đây có thể thay đổi khi review. Chúng bổ sung chi tiết chưa được đề bài chỉ định.

| Hạng mục | Mặc định và lý do |
| --- | --- |
| Phân trang | 20 mục, tối đa 100. Thứ tự có ID làm điều kiện phụ để lặp lại được. |
| Thư viện i18n | Dùng next-intl với file JSON theo namespace như repo tham khảo. |
| Chuyển nhóm | Admin và Manager có MOVE_TASK mặc định. Nếu đang trong sprint cần cả quyền gỡ task. Base Member có thể được cấp thêm. |
| Lưu trữ dự án | Khi đang có sprint active, yêu cầu Admin đóng trước. Dự án đã lưu trữ chỉ đọc, ẩn khỏi danh sách mặc định, vẫn tra cứu được lịch sử theo quyền. |
| Khôi phục task | Giữ cặp gốc và trạng thái trước xóa. Nếu sprint đóng trong lúc task bị xóa, đưa task về Backlog. Task Done đã nằm trong snapshot trước khi bị xóa vẫn giữ liên kết khi khôi phục, không mở lại qua thao tác này. Bỏ gán khi assignee không còn hợp lệ. Snapshot cũ giữ nguyên. |
| Lịch sprint | Khoảng cách tính theo vị trí trong danh sách PLANNED của cặp. Nếu Admin chạy sprint khác trước, client tính lại nhãn theo thứ tự mới. |
| Chống ghi đè | Version kèm If-Match, trả 412 khi cũ. Mỗi thẻ có thao tác chờ riêng. Cấu trúc overlay theo ID tránh hoàn tác nhầm thẻ. |
| Tài liệu | Dùng AGENTS.md hiện có để tập trung chỉ dẫn, bảo toàn khối do Next.js sinh. |

## Đang chờ nghiệp vụ · Q29

**Có thể mở lại task Done sau khi sprint kết thúc không?** Nếu được, cần xác định ai có quyền, task trở về đâu và trạng thái mới là gì. Chưa chọn phương án. Tạm thời chặn thao tác thay đổi trạng thái hoặc thành phần của sprint đã đóng. Có thể tiếp tục các phase khác, kể cả reopen trong sprint active.

Sau khi có câu trả lời, đồng bộ [yêu cầu](requirements.md), [quyền](permissions.md), [API](api.md), [database](database.md), [giao diện](ui-design.md) và [kiểm thử](testing.md). Giữ kết quả lịch sử bất biến trong mọi phương án.
