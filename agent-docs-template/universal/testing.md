# Testing — Universal

Mục tiêu kiểm thử là giảm rủi ro và cung cấp bằng chứng hành vi, không tối đa số test một cách cơ học. [Kế hoạch dự án](../project-specific/testing.md).

## 1. Chiến lược

- Trace test tới acceptance criteria, invariant, contract hoặc rủi ro. Đánh giá khả năng xảy ra và mức thiệt hại; ưu tiên luồng dùng thường xuyên và thất bại nghiêm trọng.
- Chọn lớp test nhỏ nhất có thể chứng minh điều cần kiểm tra:
  - Unit: business rule, hàm thuần, tính toán, mapping và edge case.
  - Component: tương tác UI cô lập, state, form, keyboard.
  - Integration: repository, transaction, API, auth, migration, module boundary.
  - Contract: schema/request/response/event, compatibility, consumer-provider agreement.
  - E2E: hành trình trọng yếu xuyên hệ thống, không lặp từng unit test.
  - Manual/exploratory và NFR: UX, viewport/thiết bị thật, performance, recovery, bảo mật phù hợp.
- Không giả định test pyramid hay tỷ lệ cố định cho mọi sản phẩm; chọn theo kiến trúc, chi phí và độ quan trọng.

## 2. Thiết kế test

- Tên mô tả hành vi và kết quả. Arrange–Act–Assert hoặc Given–When–Then. Assert observable outcome/invariant, không khóa implementation detail không cần thiết.
- Positive và negative: bình thường, biên, thiếu/không hợp lệ, không có quyền, sai scope, resource không tồn tại, duplicate/concurrent, timeout, partial failure khi liên quan.
- Reproduce bug bằng case tối giản trước khi sửa nếu khả thi; thêm regression test thích hợp. Thay đổi test kỳ vọng chỉ khi requirement thực sự đổi, không nới test cho pass.
- Cố định clock, randomness, locale/timezone nếu ảnh hưởng. Dùng fixtures nhỏ riêng cho test, mock ở boundary hữu ích; không mock hết logic cần chứng minh.
- Test độc lập, repeatable, có cleanup, không dùng chung dữ liệu mutable nếu không cần. Không dùng production DB/secret/account; thử thao tác gây lỗi chỉ trong môi trường test.

## 3. Test qua biên và UI

- API test kiểm tra status/schema, quyền theo resource, side effect, atomicity và idempotency khi áp dụng. List/filter/count phải không lộ scope khác.
- UI test tương tác qua role/label và kết quả; không phụ thuộc class nội bộ trừ trường hợp kiểm thử trực tiếp style/layout. Chờ state thực thay cho sleep tùy tiện.
- Khi hỗ trợ nhiều locale/theme/device, kiểm tra ma trận mục tiêu với chuỗi dài, empty/loading/error, focus/touch và CSS computed nếu cần. Mô phỏng không thay thế hoàn toàn thiết bị thật.
- Với migration, backup/restore và release: thử đọc dữ liệu phiên bản trước, recovery, health/smoke trên build thực nếu thuộc phạm vi.

## 4. Quality gate và báo cáo

Trước khi hoàn thành thay đổi, xác định lệnh lint, typecheck, build, test liên quan đã có trong dự án. Chạy kiểm tra phù hợp, phân biệt lỗi baseline và lỗi mới. Không tự tuyên bố pass nếu lệnh chưa chạy hoặc bị chặn.

| Trạng thái | Ý nghĩa |
| --- | --- |
| PASS | Đã chạy, tiêu chí đạt |
| FAIL | Đã chạy, tiêu chí không đạt |
| BLOCKED | Không chạy được hoặc thiếu điều kiện; nêu lý do |
| NOT RUN | Chưa thực thi |
| N/A | Không áp dụng, có lý do |

Lưu command, phạm vi, môi trường, kết quả, liên kết test/log đã loại secret, phần chưa kiểm tra. Coverage là tín hiệu phụ; không chứng minh đúng toàn bộ. Review diff và yêu cầu trước bàn giao.
