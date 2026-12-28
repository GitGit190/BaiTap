# Architecture — Project-specific

> Template. Thay TODO theo bằng chứng hoặc quyết định đã review. [Universal](../universal/architecture.md).

## 1. Context và constraint

- System boundary, sản phẩm và actor: [Requirements](requirements.md).
- Workload, user count, data volume, peak, SLA/SLO: TODO.
- Constraint về nền tảng, chi phí, team, tích hợp, bảo mật: TODO.
- Architecture style và lý do: TODO (modular monolith, service, client-only... tùy dự án).
- Link repo, version stack, deployment model: TODO; chi tiết tooling ở [Conventions](design-conventions.md).

### System Context Diagram — thay sơ đồ khung dưới đây

```mermaid
flowchart LR
  A["Actor / TODO"] --> S["System / TODO"]
  S --> E["External dependency / TODO"]
```

Nếu không có dependency ngoài, xóa node tương ứng.

## 2. Thành phần, module và dependency

| ID | Thành phần | Trách nhiệm | Public interface | Sở hữu dữ liệu | Dependencies |
| --- | --- | --- | --- | --- | --- |
| ARCH-001 | TODO | TODO | TODO | TODO/N/A | TODO |

Container/component diagram: TODO. Ghi hướng dependency, nơi thực thi nghiệp vụ, biên giữa process và module, cách xử lý shared schema, adapter hoặc thư viện. Chỉ rõ đường import/gọi nào bị cấm.

### Cây thư mục dự kiến hoặc hiện có

```text
<repository>/
  <module-or-app>/
    <source>
    <tests>
  <shared-if-needed>/
  <docs>/
```

Thay bằng đường dẫn thật, kèm responsibility (không tự tạo lớp trống). Luồng triển khai phải phù hợp với [conventions](design-conventions.md).

## 3. Data model

| Entity / aggregate | Field chính, ID | Quan hệ / cardinality | Constraint | Owner ghi | Retention / sensitive |
| --- | --- | --- | --- | --- | --- |
| TODO | TODO | TODO | BR-ID | ARCH-ID | TODO |

- Database/storage, lý do chọn: TODO.
- ERD/domain/class diagram: TODO nếu mô hình không hiển nhiên.
- Mapping DTO/storage, source of truth, index/query pattern: TODO.
- Transaction boundary và invariant: TODO.
- Concurrent write, duplicate, recovery: TODO/N/A.
- Migration, compatibility, backup/restore, rollback/forward recovery: TODO.
- Data lifecycle, audit và privacy theo REQ/BR: TODO.

## 4. Luồng thiết kế

### SEQ-001 — TODO

Liên kết UC/REQ/API: TODO.

```mermaid
sequenceDiagram
  participant A as Caller
  participant B as Boundary
  participant C as Owner
  A->>B: Request / TODO
  B->>C: Validate and execute / TODO
  alt Success
    C-->>B: Result
    B-->>A: Response
  else Failure
    C-->>B: Error
    B-->>A: Error contract
  end
```

Thay participant và message bằng luồng thật. Nêu auth, guard, transaction, timeout, retry, async event và failure mode nếu thực sự có. Đặt link activity/state machine tại [Requirements](requirements.md) nếu mô tả nghiệp vụ.

## 5. Security và isolation

| Trust boundary / tài nguyên | Identity | Authority / scope | Kiểm tra ở đâu | Rủi ro / mitigation |
| --- | --- | --- | --- | --- |
| TODO | TODO | REQ/BR-ID | ARCH/API-ID | TODO |

- Session/credential issuance, expiry, revoke/rotate: TODO.
- Secret, config, transport, validation, rate limit: TODO.
- Cache scope và invalidation; khi logout hoặc đổi identity: TODO/N/A.
- Không log dữ liệu nhạy cảm. Audit và chính sách truy cập: TODO.

## 6. Deployment và vận hành

| Môi trường | Process / URL | Storage | Config (tên, không chứa giá trị bí mật) | Deploy/recovery |
| --- | --- | --- | --- | --- |
| Local | TODO | TODO | TODO | TODO |
| Test/CI | TODO | Isolated/TODO | TODO | TODO |
| Production | TODO/N/A | TODO | TODO | TODO |

Health/readiness, logs/metrics/traces, alert, runbook: TODO/N/A. Nêu giới hạn scale, failure mode, rollback, khôi phục dữ liệu. Link tiêu chí NFR/test.

## 7. Architecture Decision Records

| ADR | Quyết định / trạng thái | Alternatives | Lý do và trade-off | Khi nào xem lại |
| --- | --- | --- | --- | --- |
| ADR-001 | TODO / Proposed | TODO | TODO | TODO |

## 8. Kế hoạch thực hiện (có thể tách file khi lớn)

| Phase / slice | REQ/AC | Phụ thuộc | Module/API/UI | Bằng chứng cần có | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| P-001 | TODO | TODO | TODO | TEST-ID | Planned |

Không đánh dấu Done nếu chưa đủ bằng chứng. Nêu phạm vi chờ quyết định và migration ảnh hưởng người dùng; không để agent tự hoàn tất phần bị block.
