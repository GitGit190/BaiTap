# Colen · Hướng dẫn làm việc

Đọc [kế hoạch](docs/implementation-plan.md) và [nghiệp vụ](docs/requirements.md) trước khi thay đổi tính năng. Monorepo dùng npm workspaces theo [kiến trúc](docs/architecture.md). Kiểm tra cây thư mục và các script hiện có trước khi chạy lệnh.

Trước mỗi lượt triển khai mới, đọc lại [quy ước](docs/conventions.md), [kiến trúc](docs/architecture.md) và [yêu cầu](docs/requirements.md). Dùng yêu cầu làm nguồn chuẩn cho hành vi nghiệp vụ và đọc thêm tài liệu theo phạm vi thay đổi. Hook Codex nhắc bước này khi được bật.

Thư mục `docs/` là tài liệu hướng dẫn để agent triển khai theo yêu cầu của người dùng. Chỉ thêm hoặc sửa tài liệu trong `docs/` khi người dùng yêu cầu rõ trong prompt, chẳng hạn “Thêm vào doc” hoặc cách diễn đạt tương đương. Không tự ghi lại cách triển khai, tiến độ hay quyết định vào docs khi chưa được yêu cầu. Vẫn đọc tài liệu liên quan và cập nhật code, test theo phạm vi công việc.

- Viết code bằng tiếng Anh, bao gồm tên file, thư mục, biến, hàm, kiểu, component, API, key i18n, comment, log và test. Dùng tiếng Anh trong OpenAPI. Tài liệu Markdown và trao đổi dùng tiếng Việt.
- Giao diện mặc định là tiếng Việt (`vi`), hỗ trợ tiếng Anh (`en`). Lưu lựa chọn trong cookie `colen_locale`, giữ URL độc lập với ngôn ngữ. Lấy chuỗi hiển thị qua i18n, giữ nguyên nội dung do người dùng nhập. Tuân thủ [quy ước](docs/conventions.md) và [thiết kế UI](docs/ui-design.md).
- Đặt routing, layout và ghép trang trong `apps/web/src/app`. Giữ Axios, RTK Query, Redux store và i18n bên ngoài thư mục này. Bổ sung cả bản dịch vi và en cho mỗi chuỗi hiển thị.
- Áp dụng DRY. Dùng Radix UI cho control và danh sách chọn, Radix Icons cho icon chuẩn, SVGR cho SVG riêng. Mọi request API từ web đi qua RTK Query và Axios. State lớn hoặc dùng nhiều trang đặt trong Redux Toolkit, dữ liệu API do RTK Query quản lý.
- Dùng Fastify hooks cho middleware, đăng ký global error handler ở root. Dùng Pino cho ứng dụng và pino-http cho HTTP, tránh ghi trùng request.
- Ưu tiên 25 unit test trong [kế hoạch kiểm thử](docs/testing.md) và các luồng thường gặp. Khi hoàn tất mỗi module, kiểm tra diff, chạy kiểm thử liên quan và commit riêng module theo Conventional Commits tiếng Anh.
- Fastify sở hữu logic nghiệp vụ. Kiểm tra [quyền](docs/permissions.md) ở API cho từng tài nguyên. Project quyết định bộ quyền, cặp project–team quyết định phạm vi dữ liệu. Không dựa vào nút bị ẩn để bảo vệ dữ liệu.
- Chỉ lớp lưu trữ được đọc/ghi `db.json`. Mọi thay đổi liên quan, lịch sử và audit phải thành công cùng nhau. Xem [database](docs/database.md) trước khi thay đổi model, [API](docs/api.md) trước khi đổi contract.
- Bảo toàn dữ liệu demo của người dùng. Dùng thư mục tạm riêng cho test. Không commit dữ liệu chạy thật, cookie, mật khẩu hay backup.
- Q29 còn mở. Chưa triển khai reopen task Done của sprint đã đóng cho đến khi có quyết định. Reopen trong sprint đang chạy vẫn thuộc phạm vi bắt buộc.
- Cập nhật mã kiểm thử tương ứng khi đổi hành vi, tham khảo [kế hoạch kiểm thử](docs/testing.md). Chỉ sửa tài liệu hoặc đánh dấu hoàn thành phase khi người dùng yêu cầu cập nhật docs và đã có bằng chứng kiểm thử. Nêu lệnh đã chạy và phần chưa kiểm tra.

Giữ nguyên các khối do Next.js quản lý bên dưới.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
