# Kế hoạch kiểm thử và demo

## Nguồn chuẩn và truy vết yêu cầu

[requirements.md](requirements.md) là nguồn chuẩn cho hành vi nghiệp vụ và tiêu chí nghiệm thu. Kế hoạch kiểm thử diễn giải yêu cầu thành ca kiểm thử. Khi có mâu thuẫn, đối chiếu yêu cầu và cập nhật ca kiểm thử; nếu yêu cầu chưa rõ, ghi câu hỏi nghiệp vụ trước khi chọn kết quả kỳ vọng. Không dùng kết quả test hiện tại để thay đổi yêu cầu một cách ngầm định.

Mỗi ca mới cần ghi ID yêu cầu, dữ liệu đầu vào, thao tác và kết quả kỳ vọng. Chỉ ghi nhận đạt khi đã chạy và có bằng chứng. R01–R11 tiếp tục là bộ hồi quy; R12–R23 là phạm vi mới, chưa xác nhận triển khai hoặc kiểm thử.

### Ca nghiệm thu dự kiến cho R12–R23

| Yêu cầu | Tình huống cần kiểm tra | Kết quả kỳ vọng |
| --- | --- | --- |
| R12 | Tạo hai loại ở một dự án, sửa hoặc xóa loại đang được dùng | Mỗi loại dùng đúng biểu mẫu và quy trình; dữ liệu đang dùng được xử lý theo R22 |
| R13 | Nhập giá trị hợp lệ và sai kiểu cho cả chín kiểu trường | Lưu đúng kiểu, báo lỗi cho giá trị sai và giữ lựa chọn hợp lệ |
| R14 | Kéo trường qua hàng, cột và nhóm; đặt mặc định, bắt buộc, chỉ đọc | Xem trước và biểu mẫu sau khi áp dụng phản ánh bố cục, thuộc tính đã lưu |
| R15 | Thử các tổ hợp AND/OR, thay đổi trường điều khiển | Ẩn, hiện và yêu cầu nhập nhất quán giữa giao diện và API |
| R16 | Đổi tên, màu và nhóm trạng thái đang dùng | Hiển thị đúng cấu hình; báo cáo đã chốt giữ nguyên |
| R17 | Tạo sơ đồ, chọn trạng thái đầu, lưu và mở lại | Giữ node, đường nối có hướng và vị trí; cấu hình không hợp lệ không được áp dụng |
| R18 | Thử chuyển đúng và sai luồng, điều kiện, quyền và thông tin bắt buộc | Chỉ chuyển khi mọi điều kiện thỏa mãn; dữ liệu và trạng thái lưu cùng nhau |
| R19 | Tạo, sửa công việc theo hai loại; gửi giá trị trái cấu hình | Hiển thị đúng biểu mẫu, API từ chối dữ liệu không hợp lệ |
| R20 | Chọn cột và phối hợp tìm kiếm, lọc, sắp xếp theo kiểu trường | Kết quả đúng kiểu, phân trang đúng và URL khôi phục được bộ lọc |
| R21 | Kéo thẻ đến cột hợp lệ hoặc không hợp lệ, chuyển tiếp cần nhập thêm, mô phỏng lỗi lưu | Làm nổi bật đích hợp lệ, mở biểu mẫu khi cần và chỉ hoàn tác thẻ lỗi |
| R22 | Lưu nháp, xem trước, áp dụng thay đổi có dữ liệu và mô phỏng lỗi ghi | Bản nháp không ảnh hưởng công việc đang dùng; áp dụng giữ dữ liệu, lỗi không tạo thay đổi dở dang |
| R23 | Sửa trường và chuyển trạng thái, sau đó đổi cấu hình | Lịch sử giữ người thao tác, thời điểm, giá trị cũ và mới |

Chạy thêm hồi quy phân quyền, Sprint, Backlog và báo cáo Sprint trên dữ liệu cũ và mới. Kiểm tra VI/EN, bàn phím và thao tác thay thế cho kéo thả trên desktop, mobile. Giữ Q29 ở trạng thái chờ quyết định theo yêu cầu nghiệp vụ.

## Bộ chọn trên tên dự án

Hai ca trong `e2e/project-heading-selector.spec.ts` đã đạt trên Chrome với bản production và dữ liệu tạm. Các ca kiểm tra hover, giữ mở, đóng khi bấm ra ngoài và danh sách theo vai trò.

[Kế hoạch](implementation-plan.md) · [Nghiệp vụ](requirements.md) · [API](api.md)

## Kết quả kiểm tra local · 16/12/2026

| Phạm vi | Bằng chứng | Kết quả |
| --- | --- | --- |
| Kiểu dữ liệu, ESLint, locale | `npm run typecheck` và `npm run lint` | Đạt trên monorepo, key và placeholder VI/EN khớp |
| U01–U25 và tích hợp | `npm test` | 35 test Vitest đạt, gồm 25 unit test ưu tiên và 10 test khác |
| R01–R04 | Fastify inject và Playwright | Giữ phiên, logout, quyền khác nhau giữa COL và PAY, giới hạn Manager, từ chối truy cập chéo, gắn nhóm và lưu trữ qua UI |
| R05–R08 | Test API, List, Board | CRUD, bình luận, xóa mềm, lọc và phân trang, URL sau reload và Back, ba thẻ chờ ghi với một lỗi, xung đột version và mất phản hồi |
| R09–R10 | Test API và biểu đồ | Một sprint active, lỗi lưu lúc đóng, snapshot 8/12, mốc nửa đêm UTC+7, Done cuối ngày 3, 3, 3, 2 và biểu đồ SVG |
| R11 | `npm run test:e2e` | 12 ca Playwright đạt. Chromium kiểm tra Board ở 16 độ rộng từ 375 đến 2560 px, font tiếng Việt, đổi ngôn ngữ, biểu đồ co giãn, thu hồi quyền, đổi tài khoản và trả focus sau lỗi mạng. WebKit mô phỏng iPhone 13, kiểm tra vùng chạm 44 px, đổi trạng thái và giữ nội dung khi xoay ngang |
| T25 Production local | `npm ci`, `npm run build` trong bản sao sạch, `node scripts/smoke.mjs --browser` | Sau khi cả hai tiến trình khởi động lại với cùng thư mục JSON, API vẫn đọc được phiên, task, bình luận và lịch sử. Chromium đăng nhập và tìm lại task theo mã để kiểm tra bình luận |

Ma trận dưới đây mô tả cả các tình huống cần kiểm tra thủ công. Chưa xác nhận Safari trên iPhone thật, bàn phím ảo và safe area thực tế. Các test tự động chỉ chứng minh các thao tác đã chạy. Danh sách chi tiết nằm trong [test tích hợp](../apps/api/tests) và [Playwright](../e2e).

## Dữ liệu thử

Ở Công việc của tôi, đối chiếu toàn bộ thẻ với `GET /me/tasks`, rồi chọn nhóm dùng chung giữa các dự án, lọc thêm dự án và chuyển sang dự án không có nhóm đó. Nhóm hợp lệ được giữ, nhóm không hợp lệ trở về Tất cả. Các bộ lọc áp dụng trên toàn bộ phản hồi vì endpoint này không phân trang.

- Dự án COL có Web và Checkout. PAY cũng có Web. Tạo Web kiểu FUNCTIONAL, Checkout kiểu CROSS_FUNCTIONAL. Có tối thiểu 25 task trong COL/Web và vài task riêng ở hai cặp còn lại.
- Admin toàn quyền. Minh là Manager của COL và Base Member của PAY, tham gia hai nhóm Web. An chỉ tham gia COL/Web với Base Member. Linh tham gia COL/Checkout. Thêm một Member chỉ xem, bình luận và đọc báo cáo. Dùng tài khoản giả dành cho local.
- Chuẩn bị hai sprint PLANNED và một ACTIVE trong COL/Web, một ACTIVE trong PAY/Web. Tách fixture cho các ca cần cặp chưa có sprint chạy. Dùng đồng hồ giả và thư mục dữ liệu riêng cho từng test.
- Unit dùng Vitest cho quyền, bộ lọc, sự kiện, ngày và tiến độ. Test tích hợp dùng Fastify inject, cookie và file thật trong thư mục tạm. E2E dùng Playwright cho URL, kéo thả và viewport. Chỉ làm chậm hoặc ép lỗi request trong môi trường test.

## 25 unit test ưu tiên

Mỗi dòng là một test Vitest độc lập, viết cùng module tương ứng. Thứ tự ưu tiên dựa trên tần suất dự kiến của luồng sử dụng và tác động khi sai, chưa có số liệu sử dụng thực tế.

| ID | Phase | Đầu vào hoặc thao tác | Kết quả kỳ vọng |
| --- | --- | --- | --- |
| U01 | P1 | Đọc cookie ngôn ngữ khi chưa có lựa chọn | Chọn vi |
| U02 | P2 | Kiểm tra phiên còn hạn sau reload | Nhận đúng user |
| U03 | P2 | Kiểm tra phiên đã thu hồi | Từ chối phiên |
| U04 | P3 | Áp dụng Base Member khi thêm người vào dự án | Có quyền sửa task, thiếu quyền xóa |
| U05 | P3 | Kiểm tra user thuộc team nhưng chưa được chọn vào cặp | Từ chối truy cập |
| U06 | P3 | Manager thử cấp MANAGE_PERMISSIONS | Từ chối thay đổi |
| U07 | P4 | Tạo task với tiêu đề chỉ có khoảng trắng | Trả lỗi trường title |
| U08 | P4 | Tạo task chỉ có tiêu đề hợp lệ | TODO, MEDIUM, chưa có sprint và assignee |
| U09 | P4 | Cấp mã tiếp theo cho nhóm khác trong COL | Dùng cùng bộ đếm dự án |
| U10 | P4 | Gán người ngoài cặp | Trả ASSIGNEE_OUTSIDE_TEAM |
| U11 | P4 | Chuyển TODO sang IN_PROGRESS | Tăng version và thêm một mốc trạng thái |
| U12 | P4 | Tìm kiếm theo tiêu đề khác hoa thường và dư khoảng trắng | Trả task khớp |
| U13 | P4 | Lọc đồng thời nhóm, trạng thái, assignee và sprint | Chỉ giữ task khớp cả bốn điều kiện |
| U14 | P4 | Phân trang 25 task được phép và 3 task ngoài quyền | Trang 2 có 5 mục, total 25 với pageSize 20 |
| U15 | P4 | Đọc danh sách sau khi xóa mềm | Loại task đã xóa khỏi cả items và total |
| U16 | P5 | Lấy Backlog khi có task thuộc nhiều cặp | Chỉ giữ task chưa gắn sprint của đúng cặp |
| U17 | P5 | Đưa task vào sprint cùng team nhưng khác dự án | Từ chối gán |
| U18 | P5 | Bắt đầu sprint thứ hai trong cùng cặp | Trả ACTIVE_SPRINT_EXISTS |
| U19 | P5 | Đóng sprint có task Done và task đang làm | Giữ liên kết Done, trả task dở dang về Backlog |
| U20 | P5 | Chốt sprint có 8 trong 12 task Done | Snapshot giữ tổng 12 và tiến độ 67% |
| U21 | P5 | Hôm qua 3 Done, hôm nay thêm 1 và mở lại 1 | Chuỗi Done cuối ngày là 3, 3 |
| U22 | P6 | Kéo một thẻ sang cột mới khi request đang chờ | Selector Board và List trả cùng trạng thái tạm |
| U23 | P6 | Ba thẻ đang lưu, thẻ thứ hai lỗi | Chỉ hoàn tác thẻ thứ hai |
| U24 | P6 | Hai sprint PLANNED có position 10 và 30 sau sprint active | Thẻ ở sprint thứ hai hiện còn 2 sprint |
| U25 | P6 | Tính tiến độ khi chưa có task | Trả 0%, không chia cho 0 |

## Ma trận nghiệm thu

Ở mục Quản lý nhóm, kiểm tra Admin tạo, sửa và xóa nhóm chưa gắn dự án. API từ chối Member xóa nhóm và trả 409 khi Admin thử xóa nhóm đã gắn dự án.

Tạo nhóm có mô tả, sửa rồi xóa riêng phần mô tả và tải lại để kiểm tra giá trị lưu. Nhóm cũ thiếu mô tả vẫn phải đọc được. Chọn nhóm ở ngoài trang đầu, tìm người theo tên và email, tải trang kết quả tiếp theo rồi thêm, sửa chức danh và gỡ đúng người. Mở và thu gọn nhóm đông người, kiểm tra thẻ kế tiếp và các nút vẫn thao tác được. Đối chiếu avatar chữ cái, danh sách hai cột trên desktop và một cột trên điện thoại.

Trong chi tiết task, bấm trực tiếp vào tiêu đề, nhập giá trị rồi bấm ra ngoài để lưu. Chọn assignee khác trong cùng nhóm và tải lại để xác minh hai giá trị được lưu. Kiểm tra nút Xóa công việc với tài khoản có quyền.

T01–T26 là checklist kiểm thử luồng hoàn chỉnh, tách khỏi 25 unit test. Khi chạy nhanh, ưu tiên đăng nhập, tạo và sửa task, lọc List, kéo thả, đóng sprint và xem báo cáo (T02, T09, T10, T13, T18, T16, T21). Kiểm tra riêng các rủi ro vượt quyền và mất dữ liệu trước khi bàn giao.

| ID | Yêu cầu | Thao tác | Kết quả cần quan sát |
| --- | --- | --- | --- |
| T01 | R11 | Mở `/projects/COL/list?page=2#filters` với phiên hợp lệ. Thử thiếu hoặc sai cookie ngôn ngữ, chuyển sang EN rồi tải lại. Bật chế độ tối bằng Space, tải lại, tắt bằng chuột rồi tải lại. Thử thêm với cookie theme `system` cũ. Gọi health qua proxy và thử thiếu key dịch | Mặc định VI và Light. Sau khi đổi, `colen_locale=en`, giao diện và `html lang` giữ EN qua reload. Theme giữ sau reload. Cookie `system` theo hệ điều hành đến lần gạt đầu tiên. URL, phiên và bộ lọc giữ nguyên. Healthcheck thành công. Phát hiện đúng key thiếu |
| T02 | R01 | Thử mật khẩu đúng và sai, tải lại trang, khởi động lại API, logout rồi dùng lại cookie. Giả lập hết 7 ngày | Phiên còn hiệu lực sau khi tải lại trang và khởi động lại API. Cookie cũ trả 401 sau logout hoặc hết hạn. Không lộ hash |
| T03 | R01 | Thử request ghi từ Origin khác, đọc API không cookie, đổi tài khoản trên cùng trình duyệt | Từ chối request không hợp lệ. Dữ liệu tài khoản cũ biến mất, Pino không có bí mật |
| T04 | R01, R09 | Thử DB hỏng, lỗi ghi tạm, lỗi rename và restart | Không tự seed đè file. Không công bố draft lỗi. Khi hết lỗi, lượt ghi mới chạy được. Khôi phục backup hợp lệ |
| T05 | R02, R03 | Gắn Web vào COL và PAY, chọn thành viên khác nhau, thử gắn trùng và chọn người ngoài danh mục; đổi avatar project/team, gửi ID ngoài bộ 40 avatar, kiểm tra huy hiệu avatar team bị clip tròn | Chỉ một bản ghi mỗi cặp. Danh sách đúng theo cặp. Từ chối liên kết sai và avatar ID không thuộc hệ thống; UI chỉ hiển thị 40 lựa chọn có sẵn và badge giữ ảnh trong đường tròn |
| T06 | R04 | Minh truy cập COL/Checkout bằng ID biết trước qua task, comment, board, sprint và report | 404, không rò dữ liệu trong nội dung, bộ lọc hoặc tổng số. Quyền COL không áp dụng cho PAY |
| T07 | R04 | Manager tự tăng quyền, sửa Manager khác, cấp MANAGE_PERMISSIONS, gửi preset trái phép, sau đó sửa quyền hợp lệ của An | Từ chối các yêu cầu sai. Thay đổi hợp lệ có audit trước/sau, hiệu lực ngay cả với phiên đang mở |
| T08 | R02, R04 | Thử đổi role qua body, lưu trữ khi còn sprint active rồi thử lại sau khi đóng | Từ chối vượt quyền. Theo mặc định đề xuất, phải đóng sprint trước, dữ liệu archive chỉ đọc |
| T09 | R05 | Tạo song song ở hai team của COL. Thử title rỗng, assignee ngoài nhóm, giả reporter và sửa key | Code khác nhau, đúng reporter, chặn dữ liệu sai, không tái sử dụng mã |
| T10 | R05 | Sửa ưu tiên, bình luận, đổi status, gửi lại cùng trạng thái, xóa mềm và khôi phục | Lịch sử chỉ có thay đổi thực, giữ bình luận, danh sách loại task đã xóa. Kiểm tra lại liên kết khi restore |
| T11 | R03, R05 | Gỡ người đang phụ trách nhiều task, thử người thay ngoài nhóm rồi chọn bỏ gán | Lỗi không gỡ dở dang. Thành công cập nhật đúng task và quyền trong cặp, giữ lịch sử và cặp khác |
| T12 | R05, R08 | Chuyển COL/Web sang COL/Checkout, thử chuyển qua PAY hoặc thiếu quyền đích | Cùng project giữ mã và lịch sử, rời sprint, bỏ gán nếu cần. Sai phạm vi không ghi dữ liệu |
| T13 | R06 | Tìm theo mã rồi tiêu đề, phối hợp bốn filter, chuyển trang, copy URL, reload, Back và xóa lọc | API lọc trước phân trang. 25 task với pageSize 20 cho 20 rồi 5 trên tập tương ứng. Không tính task ngoài quyền |
| T14 | R08, R09 | Gán task vào sprint khác team cùng project, cùng team khác project, sprint đóng, rồi sprint hợp lệ | Ba lần đầu không thay đổi dữ liệu. Gán hợp lệ rời Backlog, gỡ trở lại đúng cặp |
| T15 | R09 | Gửi đồng thời hai lệnh start khác sprint cùng cặp. Start thêm ở cặp khác | Một thành công và một 409 trong cặp đầu. Cặp khác độc lập. Quá hạn không tự đóng |
| T16 | R09, R10 | Đóng sprint có 8 Done và 4 chưa Done. Gọi đóng lại và restart | 4 về Backlog, 8 giữ liên kết, đúng một snapshot 8/12, 67%. Không ghi audit đóng trùng |
| T17 | R09 | Ép lỗi ghi ngay trước thay file lúc complete | Sprint vẫn active, chưa trả task, không tạo snapshot hoặc audit đóng. Retry hợp lệ thành công một lần |
| T18 | R07 | Kéo A, B, C. Trả C thành công, B lỗi, A thành công. Mở List và chi tiết | Cả ba cập nhật ngay. Chỉ B hoàn tác. Thẻ khác giữ đúng trạng thái, bộ lọc và total được cập nhật |
| T19 | R07 | Kéo cùng thẻ hai lần, hai tab cùng version, giả mất phản hồi sau khi server ghi | Lần kéo lặp đang chờ bị khóa. Tab cũ nhận 412, tải bản mới. Sau timeout đồng bộ lại server |
| T20 | R07, R11 | Xếp lại PLANNED có vị trí không liên tiếp, thử thiếu sprint active và hover/focus | Badge còn 1 hoặc 2 sprint tính theo thứ tự. Thẻ tối vẫn mở/kéo được theo quyền. Không active thì độ sáng bình thường |
| T21 | R10 | Ngày đầu 3 Done, hôm sau thêm 1 mở lại 1, hôm kế không đổi, sau đó gỡ một Done | Chuỗi 3, 3, 3, 2. Ngày cũ giữ nguyên. Xóa mềm hôm nay không xóa kết quả ngày trước |
| T22 | R10 | Kiểm tra mốc thời gian bên dưới, thêm một task đã Done giữa sprint và đổi trạng thái nhiều lần cùng ngày | Mỗi task tối đa một lần ở cuối ngày, chỉ tính từ khi thuộc sprint. Ngày đóng dùng snapshot |
| T23 | R10, R11 | Sprint rỗng, đang chạy, đóng giữa ngày và đổi ngôn ngữ | Không chia cho 0. Tooltip và nhãn được dịch, số liệu giữ nguyên. Không vẽ ngày tương lai |
| T24 | R11 | Thử bốn nhóm viewport bên dưới, bàn phím, cảm ứng, dialog, lỗi mạng và quyền bị thu hồi | Không tràn ngang toàn trang, có menu đổi trạng thái, focus trở về đúng chỗ, bỏ dữ liệu vừa mất quyền |
| T25 | R01–R11 | Cài từ lockfile, build production, lưu task và bình luận, khởi động lại cả hai tiến trình với cùng DATA_DIR | Healthcheck qua web đạt, phiên còn hiệu lực, task, bình luận và lịch sử vẫn đọc được |
| T26 | R04, R05 | Chỉ cấp xem và bình luận. Gọi thẳng PATCH, DELETE, đổi assignee và gán sprint qua body tạo/sửa | Không thể thay đổi trái phép. Comment hợp lệ thành công. Không lưu bản ghi thiếu quyền |

### Ma trận viewport cho T24

| Thiết bị đại diện | Viewport mẫu (CSS px) | Kiểm tra trọng tâm |
| --- | --- | --- |
| Màn hình lớn | 1920×1080, 2560×1440 | Bốn cột Board, giới hạn chiều rộng nội dung, biểu đồ co giãn khi mở chi tiết |
| Laptop | 1366×768, 1440×900 | Thu gọn sidebar, toolbar không che nút tạo, cuộn cục bộ nếu không đủ bốn cột |
| Tablet | 768×1024, 820×1180 và chiều ngang tương ứng | Điều hướng gọn, mở drawer, xoay khi đang sửa task, thao tác cảm ứng không cần hover |
| iPhone | 375×812, 390×844, 430×932 và chiều ngang tương ứng | List dạng thẻ khi dọc, vuốt Board, safe area, bàn phím ảo, nút lưu và menu đổi trạng thái |

Kiểm tra hai phía mỗi mốc 767/768, 1023/1024, 1279/1280 và 1535/1536 px. Dùng Playwright cho kiểm tra kích thước và WebKit cho luồng iPhone. Đối chiếu bàn phím ảo và vùng an toàn trên Safari iPhone thật khi có thiết bị. Ghi rõ kết quả mô phỏng và kết quả trên thiết bị thật.

### Mốc kiểm tra ngày cho T22

| UTC | Giờ Việt Nam | Kỳ vọng |
| --- | --- | --- |
| `2026-12-01T16:59:59.999Z` | 23:59:59.999 ngày 01/12 | Task vào Done được tính ngày 01 |
| `2026-12-01T17:00:00.000Z` | 00:00 ngày 02/12 | Mở lại thuộc ngày 02. Kết quả ngày 01 vẫn giữ |
| `2026-12-02T04:00:00.000Z` | 11:00 ngày 02/12 | Đóng sprint chốt ngay. Thay đổi sau đó không tính ngược |

Q29 chờ nghiệp vụ. T21 và T22 kiểm tra reopen khi sprint đang chạy. Sau khi có quyết định mới, thêm ca riêng cho task ở sprint đã đóng.

## Giai đoạn 2 · Cấu hình động

Kiểm tra chỉnh trực tiếp và lưu khi rời ô hoặc chọn giá trị. Khi mở ô tên
trường, cảnh báo phải liệt kê biểu mẫu dùng trường trước khi lưu. Escape hủy
thay đổi. Kiểm tra danh sách công việc, giới hạn 20 mục và loại trừ sprint đã
đóng trong `apps/api/tests/configuration.test.ts` và
`e2e/configuration.spec.ts`.

R12–R23 là nguồn chuẩn cho các ca sau. Khi thay đổi hành vi, cập nhật kỳ vọng theo yêu cầu nghiệp vụ.

| Ca | Phạm vi | Kỳ vọng | Bằng chứng |
| --- | --- | --- | --- |
| T27 | Loại, trường, bố cục, điều kiện | Kiểu dữ liệu và nhóm AND/OR được kiểm tra. Trường ẩn, bắt buộc và chỉ đọc tuân theo quy tắc | `packages/shared/src/task-configuration.test.ts` |
| T28 | Bản nháp, áp dụng, chuyển tiếp và lịch sử | Bản nháp chưa tác động task. API chặn chuyển sai, kiểm tra trường bắt buộc, lưu lịch sử và lọc theo trường | `apps/api/tests/configuration.test.ts` |
| T29 | Sơ đồ, Task và Board | Quản trị viên xem được sơ đồ React Flow trên desktop và mobile. Tạo task theo biểu mẫu và chuyển theo luồng | `e2e/configuration.spec.ts` |
| T30 | Thay đổi cấu hình đã áp dụng | Yêu cầu ánh xạ loại còn được dùng, giữ phiên bản task thuộc sprint đã đóng và cho đổi loại tương thích | `apps/api/tests/configuration.test.ts` |

Chạy `npx vitest run packages/shared/src/task-configuration.test.ts apps/api/tests/configuration.test.ts` cho T27–T28. Chạy `npx playwright test e2e/configuration.spec.ts` với trình duyệt Chromium đã cài cho T29. Dùng thư mục dữ liệu tạm như cấu hình Playwright.

## Kịch bản demo ngắn

Luồng gỡ thành viên từ chi tiết người dùng có kiểm thử tại `apps/api/tests/membership.test.ts`. Kiểm tra giữ assignee của task Done, chuyển task cho thành viên nhóm khác trong cùng dự án và bỏ gán khi không có kết nối.

Ca [T01 về theme](../e2e/preferences.spec.ts) kiểm tra thêm màu nền và màu chữ thực tế được sinh từ utility Tailwind trong Light, Dark và chế độ System; không chỉ kiểm tra thuộc tính `data-theme`.

Ca [bố cục bộ chọn team](../e2e/team-toolbar.spec.ts) kiểm tra Board, Backlog, Sprint, Reports và danh sách sprint cấp dự án ở 1440 px và 375 px với VI/EN. Bộ chọn phải nằm bên trái dưới H1, cùng hàng và thẳng đáy với nút tạo nếu có; kiểm tra cả luồng chọn team trước khi vào Board.

1. Admin tạo hai cặp cùng dùng một team, thiết lập quyền khác nhau cho Minh. Cho thấy hai sprint chạy độc lập.
2. Minh đăng nhập, lọc List, reload, mở task, thêm bình luận và chuyển trạng thái trên Board. Đổi tiếng Anh rồi trở lại tiếng Việt.
3. Dùng môi trường test trình diễn ba thao tác kéo với một request lỗi. Kiểm tra List và lịch sử.
4. Admin đóng sprint, đối chiếu Backlog và báo cáo 8/12. Đăng nhập tài khoản giới hạn, minh họa quyền UI và kết quả API.
5. Khởi động lại với cùng thư mục dữ liệu JSON và mở lại báo cáo. Đối chiếu kết quả với snapshot.

Danh bạ demo có 500 người dùng và 100 nhóm. Kiểm tra bằng tài khoản Admin, cuộn tới bản ghi cuối ở từng danh bạ và đối chiếu tổng API với số hàng đang nằm trong DOM.

Với danh bạ Users, thử tìm theo tên và email viết hoa, kết hợp vai trò, rồi đối chiếu tổng kết quả API trước khi cuộn tải thêm.

Kiểm tra Admin sửa tên, email, vai trò và trạng thái tài khoản. Xác minh email trùng bị từ chối, không thể hạ quyền Admin hoạt động cuối cùng và Member không gọi được API sửa user.

Kiểm tra sidebar Admin và Member trên desktop và menu Điều hướng dưới logo trên tablet và điện thoại. Kiểm tra menu tài khoản cùng hàng với logo, đổi ngôn ngữ, bật chế độ tối, đăng xuất và chuyển qua lại mốc 1024 px khi menu đang mở. Kiểm tra nhóm điều hướng thu gọn riêng trên desktop, lọc đúng task cá nhân và mở Board từ trang Nhóm của tôi.

[Kiểm thử sidebar dự án](../e2e/sidebar-project.spec.ts) mở hai dự án qua thẻ và URL trực tiếp, chọn nhóm, chuyển sang trang cá nhân và quản trị, tải lại trên desktop và điện thoại mô phỏng, rồi đổi tài khoản. Hồ sơ mô phỏng kiểm tra dự án lưu trữ, quyền bị thu hồi và nhóm không còn được phép. Khi trình duyệt chặn storage, sidebar tiếp tục hoạt động trong lần mở ứng dụng hiện tại.

Fixture demo kiểm tra năm dự án, tối thiểu năm task mỗi cặp dự án–nhóm và đúng hai nhóm mỗi Member. Chạy lại hàm bổ sung trên fixture đã đủ dữ liệu để xác minh không nhân đôi bản ghi.

Với Minh Nguyễn, mở Atlas, Pulse và Orbit. Kiểm tra hai nhóm ở Atlas, task của mình và task của đồng đội, báo cáo có hoàn thành và mở lại, task ở sprint kế hoạch và Backlog.

Ở trang Dự án của Minh, đối chiếu số theo từng trạng thái và bảng đang làm trên từng thẻ với `GET /me/tasks`. Chỉ tính cặp thuộc dự án đang xem, kiểm tra nhãn phạm vi cá nhân, biểu đồ và bảng trên desktop và điện thoại. Ở trang My Tasks, kiểm tra từng thẻ hiển thị avatar cùng tên lấy từ hồ sơ assignee của API.

Đối chiếu danh sách nhóm trong popup trên thẻ dự án với các nhóm API trả về trong phiên. Kiểm tra popup giữ mở khi rê từ cụm badge sang danh sách, mở bằng bàn phím, đóng bằng Escape và mở hoặc đóng bằng thao tác chạm ở viewport 375 px.

Chi tiết tài khoản có ca API cho quyền Admin, dữ liệu hồ sơ công khai, kỳ năm/tháng/tuần theo giờ Việt Nam và việc chỉ tính lần Done đầu tiên cho assignee. Ca Playwright mở hồ sơ Minh từ danh sách, xác minh drawer bên phải và scrim, chuyển sang tuần, chọn tuần trước, rồi reload để xác minh URL trực tiếp vẫn hiển thị trang hồ sơ độc lập.

### Điều hướng cấu hình dự án

Kiểm tra Overview không hiển thị bộ chọn ánh xạ dữ liệu. Khi bản nháp bỏ loại hoặc trạng thái còn được task sử dụng, trang phải báo chưa thể áp dụng và giữ bản nháp.

`e2e/configuration.spec.ts` kiểm tra thêm loại và trường trên trang tổng quan,
chuyển sang quy trình rồi quay lại để đối chiếu bản nháp. Test cũng kiểm tra
lưu vị trí sơ đồ và sử dụng biểu mẫu trên Board.

Kiểm tra thẻ Board hiển thị tên loại công việc sau khi tạo từ biểu mẫu. Test API cấu hình đối chiếu loại trả về trên chi tiết công việc.

Ca cấu hình trên Board cũng kiểm tra selector Loại công việc trong chi tiết,
việc bỏ nút Edit cho giá trị tùy chỉnh và lưu khi đổi qua lại giữa hai loại
tương thích.

### Thông báo và xóa loại công việc

`apps/api/tests/configuration-impact.test.ts` kiểm tra danh sách loại đã dùng theo dự án, kể cả công việc đã xóa mềm và thuộc sprint đóng. `e2e/configuration.spec.ts` kiểm tra thông báo đổi màu, nút xóa bị khóa và hộp thoại xác nhận xóa loại chưa dùng.

### Bố cục bảng List

`e2e/task-list-layout.spec.ts` kiểm tra cột Sprint được ẩn, biểu tượng loại, kích thước avatar nhóm, chữ 12 px và hiệu ứng cuộn khi tiêu đề bị cắt. Kiểm tra thêm chế độ giảm chuyển động để xác nhận hiệu ứng được tắt.

## Quy trình chung của dự án

Kiểm tra API đổi loại khi task đang thực hiện, giữ nguyên trạng thái và chuyển tiếp theo workflow chung. Test nằm trong `apps/api/tests/configuration.test.ts`.

## Bố cục biểu mẫu

`apps/web/src/features/configuration/form-layout.test.ts` kiểm tra di chuyển trường trong hàng, giữa nhóm, tạo hàng, xóa trường và giới hạn bốn cột.

