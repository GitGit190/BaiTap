# Design conventions — Project-specific

> Điền các lựa chọn kỹ thuật thực tế, không sao chép stack dự án khác. [Universal](../universal/design-conventions.md).

## 1. Ngôn ngữ, naming và formatting

| Mục | Quy ước dự án |
| --- | --- |
| Code, tên file/biến/hàm/type/enum | TODO |
| Comment, log, test, API | TODO |
| Markdown và giao tiếp | TODO |
| Format, lint, type policy | TODO |
| Git branch, commit, review | TODO |

Kèm ví dụ tốt/xấu nếu convention đặc thù. Nếu nhiều ngôn ngữ, phân biệt theo ecosystem.

## 2. Tech stack và quyết định

| Lớp / mục đích | Công nghệ + version | Lý do / ADR | Không dùng / giới hạn |
| --- | --- | --- | --- |
| Runtime/package manager | TODO | TODO | TODO |
| Frontend/client | TODO/N/A | TODO | TODO |
| UI/styles/icons | TODO/N/A | TODO | TODO |
| State/form/i18n | TODO/N/A | TODO | TODO |
| Backend | TODO/N/A | TODO | TODO |
| Storage/migration | TODO/N/A | TODO | TODO |
| API/schema/validation | TODO/N/A | TODO | TODO |
| Logging/observability | TODO/N/A | TODO | TODO |
| Testing/CI | TODO | TODO | TODO |

Version lấy từ lockfile/config hoặc quyết định đã duyệt; đọc hướng dẫn đúng phiên bản. Cách thêm package/phê duyệt dependency: TODO.

## 3. Cấu trúc và ranh giới

Cây module và trách nhiệm: [Architecture](architecture.md). Quy định riêng:

- Routing/layout, feature/domain, shared primitive: TODO/N/A.
- Nơi đặt business rules, types/schema, adapters, repositories: TODO.
- Import alias, public exports và dependency direction: TODO.
- Naming file/model/API routes: TODO.
- Source of truth config; runtime env và ví dụ không bí mật: TODO.
- Quy tắc liên kết docs, ID và schema: TODO.

## 4. Cách triển khai theo stack

| Concern | Pattern bắt buộc / đường dẫn mẫu | Ngoại lệ |
| --- | --- | --- |
| Transport/client và error handling | TODO/N/A | TODO |
| Server/UI/form/URL state, cache | TODO/N/A | TODO |
| Validation và domain logic | TODO | TODO |
| Authorization và data ownership | TODO/N/A | TODO |
| Styling, token source, primitive | TODO/N/A | TODO |
| Locale/translation keys, formatting | TODO/N/A | TODO |
| Logs, request ID, audit | TODO/N/A | TODO |
| Side effect, transaction, async jobs | TODO/N/A | TODO |

Ví dụ: nếu chọn Tailwind v4, ghi file chứa `@theme static`, namespace token và quy tắc `@reference`; tên utility theo [UI Design](ui-design.md). Nếu chọn framework khác, chọn cơ chế token tương ứng. Không để agent tự đổi pattern giữa các feature.

## 5. Scripts và môi trường

| Nhiệm vụ | Lệnh chính xác / cwd | Điều kiện |
| --- | --- | --- |
| Install | TODO | TODO |
| Dev | TODO | TODO |
| Lint/format | TODO | TODO |
| Type/static check | TODO/N/A | TODO |
| Test / integration / E2E | TODO | TODO |
| Build / deploy / smoke | TODO | TODO |
| Generate/check contract | TODO/N/A | TODO |

Hạn chế: filesystem, môi trường có dữ liệu demo, lệnh destructive, secret, quota: TODO.

## 6. Definition of done và ngoại lệ

- Quy ước kiểm tra và review: TODO, link [testing](testing.md).
- Commit policy và phần việc cần xin duyệt: TODO.
- Waiver cụ thể (rule, phạm vi, lý do, người duyệt, expiry): TODO/N/A.
- Không rewrite code ngoài phạm vi chỉ để áp convention mới; định nghĩa migration riêng nếu cần.
