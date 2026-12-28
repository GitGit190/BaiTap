# Hướng dẫn làm việc với agent

> Mẫu: merge vào AGENTS.md ở root. Các link giả định bộ template nằm tại docs/agent-guide/.

## Trước khi thực hiện

- Đọc [mục lục](docs/agent-guide/README.md), [quy ước chung](docs/agent-guide/universal/design-conventions.md) và [quy ước dự án](docs/agent-guide/project-specific/design-conventions.md).
- Khi đổi hành vi, đọc [requirements chung](docs/agent-guide/universal/requirements.md) và [requirements dự án](docs/agent-guide/project-specific/requirements.md) trước.
- Đối chiếu cây thư mục, config, phiên bản framework, script và git diff hiện có. Không giả định stack từ template hoặc dự án khác.

## Đọc theo công việc

| Công việc | Universal | Project-specific |
| --- | --- | --- |
| UI, accessibility, styling | [UI](docs/agent-guide/universal/ui-design.md) | [UI](docs/agent-guide/project-specific/ui-design.md) |
| Tổ chức module, dữ liệu, tích hợp, security | [Architecture](docs/agent-guide/universal/architecture.md) | [Architecture](docs/agent-guide/project-specific/architecture.md) |
| Endpoint, RPC, event, contract | [API](docs/agent-guide/universal/api.md) | [API](docs/agent-guide/project-specific/api.md) |
| Test và nghiệm thu | [Testing](docs/agent-guide/universal/testing.md) | [Testing](docs/agent-guide/project-specific/testing.md) |

## Ràng buộc vận hành

- Giữ thay đổi đúng phạm vi yêu cầu và bảo toàn công việc chưa commit của người dùng.
- Không tự quyết các TODO ảnh hưởng đến nghiệp vụ, quyền, dữ liệu, API công khai hoặc kiến trúc khó đảo ngược. Hỏi hoặc ghi rõ giả định cho phần ít rủi ro.
- Không đọc/ghi dữ liệu thật, secret, hoặc chạy lệnh destructive bên ngoài phạm vi được phép.
- Khi có contract, dùng cùng schema hoặc quy trình kiểm tra đồng bộ code-contract-test.
- Kiểm tra quyền tại biên tin cậy, không chỉ ở UI. Không giảm bảo mật để test pass.
- Dùng script và chuẩn đã xác định trong project-specific. Khi thay tính năng, cập nhật acceptance criteria, tài liệu và test liên quan.
- Chỉ báo hoàn thành sau khi kiểm chứng; nêu lệnh, kết quả, giới hạn và quyết định chưa được duyệt. Không xưng đã chạy nếu chỉ mới viết test.
- Tuân thủ AGENTS.md cấp dưới, các constraint của môi trường và khối cấu hình do framework quản lý.
