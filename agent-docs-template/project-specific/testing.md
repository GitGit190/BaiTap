# Testing — Project-specific

> Điền test strategy và bằng chứng thực tế, không đánh dấu pass khi chưa chạy. [Universal](../universal/testing.md).

## 1. Strategy và môi trường

- Phạm vi test và rủi ro quan trọng: TODO.
- Framework/tools: TODO; [scripts](design-conventions.md).
- Test environment và DB/storage/fixture riêng: TODO.
- Clock, deterministic seed, timezone, test identity/scope: TODO.
- Worker/parallel policy, cleanup, retry/flaky tracking: TODO.
- Mock boundaries, external system sandbox, test data privacy: TODO.

## 2. Test plan theo mức độ rủi ro

| ID | Mức test | REQ/AC/BR/API/NFR | Scenario | Expected outcome | Priority |
| --- | --- | --- | --- | --- | --- |
| TEST-001 | Unit/Integration/E2E/... | AC-001-01 | TODO | TODO | High |

Chọn test theo risk. Bao gồm luồng thường gặp và case có thể gây hậu quả lớn, không đặt số lượng cứng nếu chưa có lý do.

### Test case template

**TEST-001 — TODO**

- Mục tiêu, layer và source link: TODO.
- Liên kết requirement/contract: TODO.
- Fixture/precondition: TODO.
- Arrange/Given: TODO.
- Act/When: TODO.
- Assert/Then: TODO (bao gồm dữ liệu còn nguyên hoặc side effect nếu thích hợp).
- Cleanup, clock, dependency, scope: TODO.
- Automation/manual: TODO.

## 3. Ma trận các rủi ro áp dụng

| Risk | Áp dụng? | Scenario / test IDs | Kỳ vọng |
| --- | --- | --- | --- |
| Input invalid/boundary | TODO | TODO | TODO |
| Identity/access/cross-scope | TODO | TODO | TODO |
| Duplicate, retry, concurrency | TODO | TODO | TODO |
| Failure, timeout, partial success | TODO | TODO | TODO |
| Persistence, migration/rollback | TODO | TODO | TODO |
| Contract compatibility | TODO | TODO | TODO |
| Localization, theme, viewport | TODO | TODO | TODO |
| Accessibility / keyboard / touch | TODO | TODO | TODO |
| Performance/load/recovery | TODO | TODO | TODO |

N/A kèm lý do. Không lấy checklist thay cho test đã chạy.

## 4. Ma trận thiết bị và cấu hình (nếu có UI)

| Viewport / thiết bị | Browser / phiên bản | Locale/theme | Case | Expected result |
| --- | --- | --- | --- | --- |
| TODO | TODO | TODO | TEST-ID | TODO |

Thêm test trên thiết bị thật nếu mô phỏng không đủ chứng minh, ghi rõ phần chưa kiểm tra. Đối chiếu [UI](ui-design.md).

## 5. Commands / gate

| Gate | Lệnh, cwd | Phạm vi | Bắt buộc khi nào |
| --- | --- | --- | --- |
| Lint/typecheck | TODO | TODO | TODO |
| Unit/integration | TODO | TODO | TODO |
| Contract check | TODO/N/A | TODO | TODO |
| E2E | TODO/N/A | TODO | TODO |
| Build/smoke | TODO | TODO | TODO |
| Migration/recovery | TODO/N/A | TODO | TODO |

## 6. Evidence log — điền sau khi chạy

| Ngày / revision / môi trường | Command / test IDs | Kết quả thực tế | Trạng thái | Giới hạn / log reference |
| --- | --- | --- | --- | --- |
| TODO | TODO | Chưa chạy | NOT RUN | TODO |

Lỗi baseline: TODO; lỗi mới: TODO. Nếu blocked, ghi vì sao và cách kiểm tra lại. Không tính test mock bị nới kỳ vọng là bằng chứng requirement đúng.

## 7. Release / nghiệm thu

- [ ] Requirements/AC và test mapping không thiếu phần quan trọng.
- [ ] Chạy gate tương ứng revision hiện tại; đã review diff.
- [ ] Demo/kiểm thử thủ công các journey trọng yếu.
- [ ] Production build và smoke/recovery nếu thuộc phạm vi.
- [ ] Không dùng dữ liệu thật trong test; có ghi chú giới hạn và issue mở.
- [ ] Người chịu trách nhiệm review/acceptance: TODO.
