# API — Project-specific

> Điền contract thực tế. Nếu không có giao tiếp qua boundary, ghi N/A có lý do. [Universal](../universal/api.md).

## 1. Contract overview

| Quyết định | Giá trị |
| --- | --- |
| Transport/protocol, format | TODO |
| Base path/namespace/version | TODO/N/A |
| Contract source: OpenAPI/schema/protobuf/event hoặc khác | TODO (đường dẫn) |
| Code-first / contract-first; generate/validate script | TODO |
| Consumer và compatibility policy | TODO |
| Auth method, identity, expiry/revocation | TODO |
| Request/correlation ID, logging, cache, limits | TODO |

Đối chiếu [requirements](requirements.md) (quyền và nghiệp vụ) và [architecture](architecture.md) (nơi xử lý). Không nhập secret thật.

## 2. Common contract

- ID format, timestamps, business timezone, precision/units: TODO.
- Null/absent semantics, default/enum, encoding: TODO.
- Response envelope hoặc raw payload, pagination/sort/filter và maximum: TODO.
- HTTP status hoặc protocol-specific error mapping: TODO.
- Rate limit/timeout/retry/backoff, idempotency, stale version: TODO/N/A.
- CORS/CSRF/cache policy và data exposure nếu có: TODO.
- Deprecation/breaking change policy: TODO.

### Error contract

Ví dụ minh họa, thay bằng schema dự án đã chọn:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "fields": {
      "name": "REQUIRED"
    },
    "requestId": "example-request-id"
  }
}
```

| Error code/type | Status/protocol code | Điều kiện | Client recovery / i18n |
| --- | --- | --- | --- |
| TODO | TODO | TODO | TODO |

## 3. Operation catalog

| ID | Method/route hoặc operation/event | Input → output | Permission / scope | REQ/UC | Schema reference |
| --- | --- | --- | --- | --- | --- |
| API-001 | TODO | TODO | TODO | TODO | TODO |

### API-001 — TODO

- Purpose, linked UC/AC/BR: TODO.
- Caller & auth/authorization: TODO; cách resolve identity, resource scope.
- Transport, method/path, version: TODO.
- Request: path/query/header/body hoặc message; required/optional, types, constraint, default: TODO/schema link.
- Success response: status, body, headers, example giả: TODO/schema link.
- Business rule, owner xử lý, side effects, transaction: TODO.
- Errors: invalid input, auth, scope, not found, conflict, stale/retry, server failure nếu áp dụng: TODO.
- Concurrency, idempotency/timeout, caching: TODO/N/A.
- Client behavior: invalidate cache, refresh version, retry hoặc hiển thị lỗi: TODO.
- Tests: TEST-ID.

Lặp cho operation có behavior đặc thù; không sao chép toàn schema nếu đã có nguồn máy đọc được.

## 4. Event / stream / RPC (CONDITIONAL)

| Event/operation ID | Producer → consumer | Schema/version | Delivery/order/dedup | ACK/retry/recovery |
| --- | --- | --- | --- | --- |
| TODO/N/A | TODO | TODO | TODO | TODO |

Nêu event ID, timestamp, source, correlation, retry limit và dead-letter, reconnect/resume khi phù hợp.

## Checklist contract

- [ ] Hợp đồng có source of truth và script update/check drift.
- [ ] Boundaries validate input/output và tránh lộ field nội bộ.
- [ ] Permission và scope tài nguyên được enforce.
- [ ] Success/failure contracts rõ, có ví dụ hoặc schema.
- [ ] Consumer và breaking change được xử lý.
- [ ] Contract/integration test có thể kiểm chứng.
