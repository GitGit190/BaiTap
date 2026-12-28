# Architecture — Universal

Mục tiêu: chia hệ thống thành các trách nhiệm rõ, đáp ứng requirement và ràng buộc chất lượng với độ phức tạp vừa đủ. [Kiến trúc dự án](../project-specific/architecture.md).

## 1. Thiết kế theo rủi ro

- MUST xác định system boundary, actor/dịch vụ ngoài và trách nhiệm chính của từng thành phần.
- Chọn architecture và tech stack theo workload, kỹ năng, chi phí, thời hạn, độ tin cậy và khả năng vận hành; không mặc định microservices, monorepo, event-driven hoặc một pattern cụ thể.
- SHOULD ưu tiên thiết kế đơn giản có đường phát triển rõ; tránh speculative scalability và abstraction trước nhu cầu. Khi lựa chọn lớn, ghi alternatives, trade-off, cách xác minh, điều kiện xem lại.
- Phân biệt logical module và physical deployment; một module không bắt buộc là một service.

## 2. Artifact theo câu hỏi cần trả lời

| Artifact | Dùng khi | Nội dung cần thể hiện |
| --- | --- | --- |
| Context diagram | Cần chốt ranh giới | Actor, hệ thống ngoài, liên kết |
| Container/component/module diagram | Cần thống nhất trách nhiệm | Thành phần, dependency, hướng gọi và sở hữu |
| Sequence diagram | Luồng nhiều thành phần hoặc lỗi phức tạp | Thứ tự, I/O, nhánh lỗi, retry, auth, transaction nếu có |
| ERD/domain/class diagram | Mô hình dữ liệu/domain không hiển nhiên | Entity, relationship, cardinality, invariant, ownership |
| Activity diagram | Quy trình nhiều nhánh/vòng lặp | Điều kiện, hành động, đường kết thúc |
| State machine | Vòng đời đối tượng quan trọng | Trạng thái, điều kiện chuyển, vai trò, side effect |
| Deployment/data-flow diagram | Nhiều môi trường hoặc trust boundary | Process, storage, network, secret boundary, backup |

Không bắt buộc mọi diagram; chọn artifact giảm mơ hồ và dùng định dạng sửa được/version-control (ví dụ Mermaid hoặc PlantUML). Diagram có ID/luồng liên quan và không trái contract. Không coi diagram hợp cú pháp là nghiệp vụ đúng.

## 3. Data ownership và tính đúng

- Mỗi entity/aggregate/cấu hình có nguồn sự thật và nơi có quyền ghi. Xác định ID, constraint, uniqueness, cardinality, lifecycle, retention, version.
- Bảo vệ invariant ở lớp chịu trách nhiệm ngay trong thao tác ghi; validate ở UI chỉ hỗ trợ trải nghiệm. Thiết kế transaction hoặc cơ chế nhất quán rõ cho thao tác nhiều thay đổi.
- Nếu concurrent update: quyết định optimistic locking, lock, atomic update hoặc cơ chế khác theo rủi ro. Xác định xử lý stale version, duplicate, out-of-order, race.
- Nếu xử lý async hoặc giao tiếp phân tán: đánh giá delivery semantics, timeout, backoff, giới hạn retry, idempotency, dead-letter/recovery và outbox/inbox khi cần; không áp dụng pattern máy móc.
- Schema migration có bước tương thích, backup/restore, kiểm thử dữ liệu cũ, rollback hoặc forward recovery nếu phù hợp. Không mặc định xóa/seed đè dữ liệu.

## 4. Trust boundaries

- Xác thực danh tính và phân quyền tách biệt. Kiểm tra quyền theo hành động và tài nguyên/tenant tại server hoặc biên tin cậy, mặc định từ chối khi không đủ căn cứ. Kiểm tra cả danh sách, tổng số, metadata, file và cache.
- Input validation, truy cập dữ liệu tham số hóa, output encoding, secret management, transport bảo mật khi phù hợp. Đánh giá CSRF/XSS, injection, IDOR, SSRF, rate limit theo kiến trúc.
- Xác định thu hồi session/credential, expiry và cách lưu/rotate theo threat model. Không ghi secret vào log/payload công khai.
- Dữ liệu cá nhân: thu thập tối thiểu, retention, access, audit và xóa/xuất theo yêu cầu thích hợp.

## 5. Hiệu năng, vận hành và thay đổi

- Định lượng NFR bằng workload/mốc đo; thiết kế theo bottleneck có bằng chứng. Phân trang, index, cache, batch, pooling, async dựa trên nhu cầu.
- Cache có key gồm identity/scope và query liên quan, invalidation và TTL phù hợp; ngăn lẫn dữ liệu người dùng. Đo trước khi tối ưu.
- Tách config môi trường; health/readiness nếu dạng service; logs/metrics/traces phù hợp với khả năng hỗ trợ. Xác định failure mode, recovery, rollback/deploy và nguồn bí mật.
- Cập nhật architecture cùng thay đổi module boundary, model, contract hoặc dependency. Giữ lịch sử quyết định (ADR) và liên kết requirement/test.
