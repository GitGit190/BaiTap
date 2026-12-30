# Kế hoạch triển khai Colen

[Phạm vi](requirements.md) · [Kiến trúc](architecture.md) · [Kiểm thử](testing.md) · [Quyết định](decisions.md)

**Mốc hiện tại** · Đã triển khai P1–P6. Đã kiểm tra production local, Chromium và WebKit mô phỏng. Chưa đối chiếu trên iPhone thật. Xem [kết quả kiểm thử](testing.md).

| Phase | Phụ thuộc | Kết quả nhìn thấy được | Kiểm tra |
| --- | --- | --- | --- |
| P1 | Starter | Web gọi healthcheck qua proxy, đổi VI/EN | T01 |
| P2 | P1 | Đăng nhập, giữ và thu hồi phiên trên JSON | T02–T04 |
| P3 | P2 | Quản trị project, team, membership, quyền | T05–T08 |
| P4 | P3 | Task, chi tiết, bình luận, List theo URL | T09–T13 |
| P5 | P4 | Sprint và Backlog độc lập, chốt snapshot | T14–T17 |
| P6 | P4, P5 | Board kéo thả, đồng bộ và báo cáo | T18–T23 |
| P7 | P1–P6 | Kiểm tra bản production local, nghiệm thu và bàn giao | T24–T26 |

Mỗi module hoàn thành cần có test liên quan và một commit riêng theo [quy ước Git](conventions.md). Triển khai dần 25 unit test U01–U25 trong P1–P6. T01–T26 là kịch bản nghiệm thu, ưu tiên luồng thường dùng và các lỗi có tác động lớn.

## P1 · Khung monorepo và kết nối

- [x] Ghi nhận baseline của starter. Chuyển Next.js vào `apps/web`, đưa App Router vào `src/app`, chỉnh alias, giữ cấu hình Turbopack và dùng render động theo cookie và kiểm tra tài liệu local đúng phiên bản trước khi sửa code.
- [x] Tạo npm workspaces cho web, api và shared. Tách TypeScript config cho web và Node. Dùng một lockfile, scripts root cho dev, lint, typecheck, build và test.
- [x] Tạo Fastify buildApp, kiểm tra env, cấu hình Pino và pino-http, middleware qua hooks, global error handler, healthcheck và proxy `/api/v1`. Kiểm tra mỗi request có một log kết quả đã che dữ liệu nhạy cảm.
- [x] Thiết lập Redux Provider và RTK Query dùng chung axiosBaseQuery. Cấu hình SVGR, kiểm tra import SVG khi dev và build, tạo wrapper Radix UI cho form và danh sách chọn.
- [x] Dựng khung dashboard, Radix UI và Icons, Tailwind, file dịch theo namespace và kiểm tra key. Đọc và ghi cookie `colen_locale` trong web.

**Nghiệm thu** · Một lệnh dev chạy hai app. Healthcheck hoạt động qua web. Đổi ngôn ngữ giữ nguyên URL và lựa chọn vẫn có hiệu lực sau khi tải lại. Build và typecheck thành công từ root.

## P2 · Lưu trữ và đăng nhập

- [x] Tạo schema DB, kiểm tra khóa ngoại, seed, hàng đợi ghi và thay file an toàn. Tách clock và đường dẫn dữ liệu để test.
- [x] Dựng repository user và session, hash mật khẩu, login, me, logout, kiểm tra Origin, thu hồi phiên, giới hạn thử login. Tạo tài khoản mẫu qua seed local.
- [x] Làm form đăng nhập, kiểm tra phiên khi reload, chặn hiển thị trước xác thực, xóa cache khi logout hoặc mất phiên.

**Nghiệm thu** · Khởi động lại vẫn còn dữ liệu. Logout khiến cookie cũ mất hiệu lực. Mô phỏng lỗi ghi không tạo phiên nửa chừng hoặc phá file.

- [x] Kiểm thử sao lưu, khôi phục, reset và quy trình migration trước khi đổi schema.

## P3 · Dự án, team và quyền

- [x] Admin tạo tài khoản, tạo/sửa/lưu trữ dự án, quản lý nhóm chuyên môn và đa chuyên môn, chức danh, gắn nhóm và chọn thành viên theo cặp.
- [x] Áp dụng preset và quyền tùy chỉnh, kiểm tra giới hạn Manager ở service. Ghi audit trong cùng lần lưu. Xây màn hình cài đặt và lọc nhật ký.
- [x] Tạo bộ chọn dự án, team, phạm vi List và kiểm tra ID chéo trực tiếp qua API. Triển khai gỡ membership và nối xử lý task ở P4.

**Nghiệm thu** · Một người có quyền khác nhau ở hai project. Biết ID của nhóm kế bên vẫn không đọc được dữ liệu. Không cấp quyền quản lý vòng qua preset.

## P4 · Task và List

- [x] Cấp code theo project, CRUD, soft delete, restore, thay assignee, chuyển nhóm, bình luận, status event, version và audit. Gắn xử lý đổi assignee khi gỡ membership.
- [x] Hoàn thiện drawer task, React Hook Form + Zod, Markdown an toàn, ưu tiên, hạn chót và lịch sử. Dùng chung drawer cho List và Board.
- [x] Xây List phân trang server, giữ query trên URL, scope trước khi tính total. Kiểm thử bằng nhiều hơn một trang dữ liệu. Chuẩn bị filter sprint, kết nối danh sách sprint thật ở P5.

**Nghiệm thu** · Tạo đồng thời không trùng mã. Hai người sửa một task có xử lý version cũ. Bộ lọc giữ nguyên sau reload. Chuyển nhóm giữ đúng thông tin và quyền.

## P5 · Sprint, Backlog và dữ liệu báo cáo

- [x] Tạo và sắp lịch sprint, kiểm tra duy nhất một ACTIVE cho từng cặp ngay trong hàng đợi. Thêm, gỡ và đổi sprint cho task, ghi event.
- [x] Xây Backlog, nhóm task theo sprint, filter sprint trên List và xác nhận đóng sprint. Hiển thị cảnh báo quá hạn. Kiểm tra thao tác chuyển nhóm khi task có sprint.
- [x] Tính chuỗi Done theo UTC+7, lưu snapshot trước khi trả task dở dang về Backlog. Đóng sprint và audit cùng lần ghi. Thử lỗi giữa thao tác.

**Nghiệm thu** · Hai cặp chạy song song, cùng cặp không thể khởi động hai sprint. Thử đóng sprint có 8/12 Done, kết quả giữ 67% sau khi mở lại ứng dụng.

## P6 · Board và trực quan hóa

- [x] Dựng bốn cột, quick filter, badge khoảng cách sprint, độ sáng 90% cho thẻ ngoài sprint, dnd-kit và menu thay thế trên mobile.
- [x] Dùng trạng thái chờ riêng từng task trong Board, List, drawer. Xử lý thành công, lỗi một phần, timeout, version cũ và query lọc thay đổi.
- [x] Tích hợp ECharts và thanh tiến độ, tooltip theo locale, dữ liệu không có task, snapshot đã đóng và ngày đang diễn ra.

**Nghiệm thu** · Kéo A, B, C liên tiếp, ép B lỗi và đảo thứ tự phản hồi. Chỉ B trở về. Biểu đồ tái hiện đúng ngày 3 Done rồi thêm 1 và mở lại 1 vẫn là 3.

## P7 · Bàn giao

- [x] Kiểm thử quyền với DB tạm và T24 trên Chromium cùng WebKit mô phỏng iPhone. Đã kiểm tra kích thước màn hình lớn, laptop, tablet và điện thoại, thao tác cảm ứng, xoay ngang, bàn phím, lỗi mạng, VI/EN và đổi tài khoản.
- [ ] Khi có iPhone thật, đối chiếu bàn phím ảo và vùng an toàn của Safari.
- [x] Build từ bản sao sạch, chạy web và API bằng Node.js, kiểm tra health và xác nhận dữ liệu JSON sau khi khởi động lại.
- [x] Hoàn thiện README với biến môi trường, lệnh chạy npm, tài khoản demo local, seed/reset có xác nhận, khôi phục backup, giới hạn và kịch bản trình diễn.
- [x] Ghi kết quả lint, typecheck, test, E2E và production build. So sánh hành vi với R01–R11. Ghi rõ những bước chưa chạy.

**Nghiệm thu** · Người khác có thể dựng ứng dụng bằng tài liệu, chạy demo với Admin và Member, kiểm tra dữ liệu sau restart. Không đưa file DB cá nhân vào Git.

## Việc để riêng theo yêu cầu

- [ ] **Q29** · Sau khi có câu trả lời nghiệp vụ về reopen task Done của sprint đã đóng, cập nhật các tài liệu liên quan và thêm test riêng. Không dùng việc này để trì hoãn P1–P7.

## Giai đoạn 2 · Biểu mẫu và quy trình động

[R12–R23](requirements.md) là nguồn chuẩn. [Thiết kế cấu hình](dynamic-configuration.md) ghi mô hình và giới hạn tương thích. Các mục dưới đây chỉ được đánh dấu khi có bằng chứng kiểm thử.

| Phase | Phạm vi | Nghiệm thu |
| --- | --- | --- |
| P8 | Hợp đồng và lưu trữ cấu hình theo dự án | Đọc được DB cũ, bản nháp và bản áp dụng độc lập, kiểm thử quan hệ |
| P9 | Quy tắc biểu mẫu, chuyển tiếp và lịch sử | Kiểm thử kiểu trường, AND/OR, quyền và ghi cùng giao dịch |
| P10 | Trang quản trị cấu hình và trình sửa sơ đồ | Kéo thả, chỉnh thuộc tính, xem trước, áp dụng có kiểm tra tác động |
| P11 | Task, List và Board theo cấu hình | Tạo sửa theo loại, chuyển đúng luồng, lọc và sắp xếp trường |
| P12 | Tương thích và nghiệm thu | Hồi quy Sprint, Backlog, báo cáo, VI/EN và mobile |

Ưu tiên thêm module độc lập và chỉ tích hợp tại các điểm cần thiết. Dự án chưa áp dụng cấu hình tiếp tục dùng hành vi hiện tại. Dùng DB tạm cho test, giữ nguyên dữ liệu demo và snapshot sprint đã đóng.
