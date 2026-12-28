# API — Universal

Áp dụng cho giao tiếp qua ranh giới (HTTP, RPC, GraphQL, event, public SDK...). Nếu không có API công khai, vẫn có thể dùng phần contract cho interface nội bộ hoặc ghi N/A. [API dự án](../project-specific/api.md).

## 1. Hợp đồng trước hoặc đồng thời với code

- Contract nêu operation, transport, auth, input/output schema, semantics, lỗi, side effect và tương thích. Ghi rõ đâu là source of truth, code-first hay contract-first, quy trình sinh/kiểm tra drift.
- Khi có chuẩn máy đọc phù hợp, dùng nó (OpenAPI cho HTTP REST, schema GraphQL, protobuf cho gRPC, AsyncAPI/event schema khi cần). Không duy trì nhiều bản hợp đồng thủ công giống nhau.
- Validate untrusted input ở biên; domain/service kiểm tra business rule và quyền. Chỉ trả dữ liệu cho phép; response schema hoặc contract tests phát hiện drift.
- Public DTO khác persistence model nếu có field riêng tư, metadata nội bộ hoặc nhu cầu version hóa. Không serialize nguyên model mù quáng.

## 2. HTTP REST — CONDITIONAL

- Chọn danh từ/resource, method và status nhất quán với semantics. GET không gây mutation nghiệp vụ. PUT thay thế theo hợp đồng; PATCH cập nhật một phần; DELETE xóa theo semantics đã chốt; POST tạo hoặc thực thi command.
- HTTP status dùng đúng tình huống; quy ước 400/422 cần được chốt thống nhất, không phân loại dựa riêng vào việc có truy vấn DB hay không.

| Status | Ngữ nghĩa thường dùng |
| --- | --- |
| 200 / 201 / 204 | Thành công có nội dung / tạo mới / thành công không body |
| 400 | Request không hợp lệ |
| 401 / 403 | Thiếu hoặc sai xác thực / đã nhận diện nhưng không được phép |
| 404 | Không tồn tại hoặc policy không tiết lộ tài nguyên |
| 409 | Xung đột với trạng thái hiện tại |
| 412 / 428 | Precondition không thỏa / thiếu precondition bắt buộc |
| 422 | Nội dung hợp lệ về cú pháp nhưng không xử lý được theo semantics |
| 429 | Rate limit |
| 500 / 503 | Lỗi bất ngờ / dịch vụ tạm không sẵn sàng |

- Danh sách: quy định phân trang/cursor, sort ổn định, filter, giới hạn page size, tổng nếu có và scope trước khi đếm. Cache/CDN phù hợp privacy.
- Versioning và deprecation theo consumer. Breaking change có kế hoạch tương thích/migration, không bẻ contract tùy tiện.

## 3. Lỗi, thời gian, retry

- Lỗi ổn định cho máy đọc (code/type), thông tin đủ cho người dùng/dev, field errors nếu có, correlation ID nếu hỗ trợ. Không trả stack trace, password/token, path file nội bộ hay dữ liệu người dùng khác.
- Mô tả timezone/format, đơn vị, null vs absent, enum, precision và ID. Validation schema không thay business rule.
- Timeout và retry có giới hạn; không retry thao tác gây side effect một cách mù quáng. Với mutation có thể được gửi lại, cân nhắc idempotency key/unique constraint; nêu phạm vi và thời hạn khi dùng.
- Concurrent writes: nếu có nguy cơ ghi đè, xác định version, ETag/If-Match hoặc cơ chế tương đương. Nêu hành vi stale update và client recovery.
- Event/stream/RPC: mô tả event ID, ordering, delivery, duplicate, backpressure, disconnect/resume, compatibility khi áp dụng.

## 4. Security và kiểm chứng

- Xác thực khác phân quyền. Mỗi operation cần policy và resource scope; đừng tin vào ID do caller cung cấp hoặc nút bị ẩn. Dùng deny-by-default khi có dữ liệu bảo vệ.
- Thiết lập credential lifecycle, expiry/revocation, CORS/CSRF hoặc transport security theo threat model. Rate limit và size limit khi cần.
- Log method/operation, status, duration, request ID không lộ secret. Dùng contract/integration tests cho success, failure và authorization. Cập nhật hợp đồng cùng thay đổi code.
