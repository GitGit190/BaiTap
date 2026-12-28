# Requirements — Project-specific

> Template. Thay TODO bằng quyết định đã duyệt hoặc N/A có lý do. Nguyên tắc: [Universal](../universal/requirements.md).

| Metadata | Giá trị |
| --- | --- |
| Tên sản phẩm / domain | TODO |
| Owner / người duyệt nghiệp vụ | TODO |
| Trạng thái, revision | Draft / TODO |
| Mốc release/MVP | TODO |

## 1. Vấn đề và mục tiêu

- Người dùng mục tiêu, vấn đề hiện tại: TODO.
- Giá trị sản phẩm và tiêu chí thành công: TODO.
- In-scope: TODO.
- Out-of-scope và phần phát triển sau: TODO.
- Constraint (thời hạn, nguồn lực, pháp lý, nền tảng) và giả định: TODO.

## 2. Glossary và actor

| Thuật ngữ | Định nghĩa | Ví dụ / phản ví dụ |
| --- | --- | --- |
| TODO | TODO | TODO |

| ID | Actor (người hoặc hệ thống) | Mục tiêu | Phạm vi / dữ liệu được phép |
| --- | --- | --- | --- |
| ACT-001 | TODO | TODO | TODO |

Thêm use-case diagram hoặc user journey nếu nhiều actor. Đặt sơ đồ, mã nguồn sơ đồ hoặc link ở đây; chỉ mô tả quan hệ thực sự có trong yêu cầu.

## 3. Danh mục yêu cầu

| ID | Hành vi cần đạt / nguồn | Ưu tiên | Acceptance criteria | Trạng thái |
| --- | --- | --- | --- | --- |
| REQ-001 | TODO | Must/Should/Could | AC-001-01 | Draft |

### Use case template (nhân bản cho mỗi luồng quan trọng)

**UC-001 — TODO**

- Liên kết: REQ-001, ACT-001.
- Mục tiêu / trigger: TODO.
- Precondition: TODO.
- Main flow:
  1. TODO.
  2. TODO.
- Alternative / exception flow: TODO (input sai, thiếu quyền, lỗi hoặc điều kiện business nếu có).
- Postcondition: TODO; mô tả dữ liệu nào thay đổi hoặc giữ nguyên.
- Side effects, notification, audit: TODO/N/A.
- Acceptance criteria:
  - AC-001-01 — Given TODO, When TODO, Then TODO (kết quả quan sát được).
  - AC-001-02 — Given TODO, When TODO, Then TODO (trường hợp ngoại lệ).

## 4. Business rules và state machine

| ID | Invariant / ràng buộc | Ví dụ đúng/sai | Áp dụng cho |
| --- | --- | --- | --- |
| BR-001 | TODO | TODO | UC-001 |

| Trạng thái hiện tại | Action | Actor | Guard | Trạng thái mới | Side effect / failure |
| --- | --- | --- | --- | --- | --- |
| TODO | TODO | TODO | TODO | TODO | TODO |

Ghi diagram lifecycle nếu có. Chuyển trạng thái không có trong bảng: TODO (policy cấm hoặc policy khác). Quy tắc về duplicate, đồng thời, cancel, delete/restore, retention, thời gian, làm tròn, đơn vị, lịch sử: TODO/N/A theo domain.

## 5. Permission matrix (nếu có)

| Action / resource | Actor A | Actor B | Phạm vi dữ liệu và ngoại lệ |
| --- | --- | --- | --- |
| TODO | Allow/Deny/TODO | Allow/Deny/TODO | TODO |

Định nghĩa rõ owner, membership/tenant, quyền kế thừa, thu hồi, quyền đối với list/count/metadata. Link ràng buộc thực thi tại [Architecture](architecture.md) và [API](api.md). Không coi bảng chưa điền là cấp quyền.

## 6. Non-functional requirements

| ID | Chất lượng | Mục tiêu đo được | Điều kiện đo | Cách nghiệm thu |
| --- | --- | --- | --- | --- |
| NFR-001 | TODO (latency, reliability, accessibility, security...) | TODO | TODO | TEST-ID |

Mục tiêu phải có workload, thiết bị/môi trường và percentile nếu thích hợp. Không bịa số liệu khi chưa có yêu cầu.

## 7. Questions / decisions

| ID | Câu hỏi / lựa chọn | Ảnh hưởng | Owner | Trạng thái / quyết định |
| --- | --- | --- | --- | --- |
| Q-001 | TODO | REQ-ID | TODO | OPEN |

## Checklist trước triển khai

- [ ] Phạm vi, actor, mục tiêu và acceptance criteria của tính năng đã chốt.
- [ ] Main flow, ngoại lệ và dữ liệu phù hợp với business rules.
- [ ] Quyền và scope đã rõ hoặc N/A.
- [ ] Questions ảnh hưởng đến module được giải quyết; các giả định còn lại có ghi chú.
- [ ] Yêu cầu truy vết được đến thiết kế/contract và [test](testing.md).
