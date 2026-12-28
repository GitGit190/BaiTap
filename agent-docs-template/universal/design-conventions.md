# Design conventions — Universal

Áp dụng cho code, thiết kế kỹ thuật và cách triển khai. [Quy ước dự án](../project-specific/design-conventions.md).

## 1. Tính nhất quán và khả năng đọc

- MUST tuân thủ chuẩn dự án và convention của ngôn ngữ/framework. Không tổ chức lại repo chỉ để theo thói quen cá nhân.
- SHOULD dùng tên diễn tả ý nghĩa nghiệp vụ; boolean thể hiện mệnh đề, hàm thao tác thể hiện hành động. Tránh viết tắt khó hiểu và tên chung chung.
- SHOULD mỗi đơn vị code có trách nhiệm rõ; hàm nhỏ khi có thể, không tách file/hàm một cách máy móc. Comment giải thích vì sao hoặc invariant, không diễn lại code.
- MUST giữ một nguồn sự thật cho cùng quy tắc nghiệp vụ. DRY với logic có cùng lý do thay đổi; không ép hai đoạn giống cú pháp nhưng khác nghiệp vụ dùng chung abstraction.
- Tránh hardcode giá trị nghiệp vụ nhiều nơi. Đặt tên và chọn vị trí sở hữu phù hợp. Dùng kiểu dữ liệu biểu diễn tập giá trị hợp lệ, hạn chế trạng thái bất khả thi.
- Validate dữ liệu không đáng tin ở biên I/O; không cho phép type assertion/hàm ép kiểu thay thế validation. Phân biệt bản ghi lưu trữ, input, output khi chúng khác trách nhiệm.

## 2. Tổ chức code

- Phân theo domain/feature hoặc layer như kiến trúc đã chọn. Chỉ đưa code sang shared khi có nhu cầu tái sử dụng thực, không tạo lớp rỗng vì sơ đồ.
- Không để dependency vòng, import private giữa module, hoặc truy cập dữ liệu bỏ qua ranh giới được thiết kế.
- Tách domain logic khỏi presentation và adapter hạ tầng khi việc tách giúp kiểm thử hoặc bảo toàn invariant.
- Xem chính config, package scripts, framework documentation đúng phiên bản trước khi chọn API. Không thêm dependency hoặc đổi toolchain nếu khả năng hiện tại đã đủ; đánh giá bảo trì, license, kích thước, bảo mật khi thêm.
- Config theo môi trường; secret ngoài source và build output công khai. Validate config trước khi chạy, cung cấp mẫu không chứa bí mật.

## 3. Web/UI — CONDITIONAL

- Routing/layout ghép màn hình; logic feature và component tái dùng có ranh giới rõ. Không đặt nghiệp vụ server-side duy nhất trong browser.
- Phân biệt server state, UI state, form state, URL state. Tránh sao chép cùng dữ liệu qua nhiều kho; xác định cache key, invalidate, rollback theo scope.
- Dùng chung cơ chế gọi API, xác thực, hủy request, chuẩn hóa lỗi, retry phù hợp; tránh tạo một đường gọi song song trái với convention.
- Control dùng primitive truy cập được, giữ label/focus/keyboard khi bọc. Dùng chung semantic design token, không phát sinh màu/kích thước ngẫu nhiên.
- Nếu dùng Tailwind CSS v4: MUST đưa token toàn cục vào `@theme static` với namespace phù hợp (`--color-*`, `--spacing-*`, `--radius-*`...), ưu tiên named utility như `text-text-muted`. Override theme/responsive trên cùng token; tránh alias trùng. CSS phức hợp, biến runtime do thư viện cung cấp hoặc tích hợp chart có thể dùng `var()` hoặc arbitrary value. Với Tailwind phiên bản khác, dùng cơ chế theme tương ứng.
- Nếu có i18n: chuỗi UI, aria-label, tooltip và lỗi có key dịch đủ locale; nội dung nhập và mã nghiệp vụ giữ nguyên. Format ngày/số theo locale, timezone nghiệp vụ tách biệt. Không ép mọi dự án có localization nếu không yêu cầu.

## 4. Error và logging

- Lỗi domain dự kiến có dạng phân biệt được để caller xử lý; lỗi bất ngờ giữ nguyên ngữ cảnh cần chẩn đoán nhưng không lộ stack/secret ra ngoài.
- Log sự kiện hữu ích, correlation ID nếu có request/job, thời gian và kết quả. Không log password, token, thông tin nhạy cảm hay body nguyên trạng; tránh log trùng.
- Không nuốt lỗi hoặc trả thành công giả. Nếu tác vụ có retry, phân loại lỗi retryable và giới hạn retry.

## 5. Workflow với agent

1. Xác định mục tiêu, requirement/contract và đường code liên quan.
2. Kiểm tra trạng thái repo; bảo toàn thay đổi có sẵn, dữ liệu và config của người dùng.
3. Đề xuất thay đổi nhỏ nhất đáp ứng mục tiêu; ghi trade-off khi cần.
4. Triển khai, cập nhật doc/test cho hành vi thay đổi, chạy lệnh đã định nghĩa.
5. Review diff: scope, ranh giới, lỗi, security, hiệu năng, trường hợp ngoại lệ.
6. Báo kết quả thực tế và phần chưa kiểm tra. Commit nhỏ theo chuẩn dự án nếu được phép.

Không coi việc code compile là đủ cho nghiệp vụ đúng; xem [Testing](testing.md).
