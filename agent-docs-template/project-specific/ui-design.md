# UI design — Project-specific

> Template dành cho sản phẩm có UI. Nếu không có UI, ghi N/A và link interface thích hợp. [Universal](../universal/ui-design.md).

## 1. UX và nhận diện

- Người dùng, thiết bị, mục tiêu chính: TODO (ACT/UC-ID).
- Style/brand, reference được phép sử dụng, assets và license: TODO.
- Mức ưu tiên accessibility, locale, timezone hiển thị, hướng chữ: TODO.
- Theme (light/dark/system/khác): TODO. Cơ chế lưu/khôi phục lựa chọn: TODO.
- Không tự phát minh nội dung/branding khi chưa có quyết định.

## 2. Design tokens

Source of truth (file/design library): TODO. Tên token, cách mapping CSS/framework và override ở [Conventions](design-conventions.md).

| Nhóm semantic | Token | Default | Mode khác / responsive | Dùng cho |
| --- | --- | --- | --- | --- |
| Surface/text/action/border/focus | TODO | TODO | TODO | TODO |
| Status/feedback | TODO | TODO | TODO | TODO |
| Spacing/size/radius | TODO | TODO | TODO | TODO |
| Typography | TODO | TODO | TODO | TODO |
| Shadow/layer/motion | TODO | TODO | TODO | TODO |

Chọn cỡ chữ, line-height, weight và font fallback cho heading, body, label, metadata. Quy định contrast, icon, hover, focus, disabled, active, selected, error. Không tạo token dư chỉ để phục vụ một lần dùng.

## 3. Navigation và responsive

| ID | Màn hình / route | Actor / quyền | Mục tiêu | Entry → exit | REQ/UC |
| --- | --- | --- | --- | --- | --- |
| UI-001 | TODO | TODO | TODO | TODO | TODO |

Navigation tree/user flow: TODO. Policy deep link, URL state, reload/back/forward, modal/drawer: TODO/N/A.

| Điều kiện viewport / input | Layout và thay đổi | Verify |
| --- | --- | --- |
| TODO (hẹp) | TODO | TEST-ID |
| TODO (rộng) | TODO | TEST-ID |
| Keyboard / touch / zoom nếu có | TODO | TEST-ID |

Không tự suy ra breakpoint chỉ từ tên thiết bị. Xác định chiều rộng, vùng cuộn, bảng/list, overflow và thứ tự control.

## 4. Component convention

| Component / primitive | Variants / size | State/interaction | Accessibility | Source |
| --- | --- | --- | --- | --- |
| TODO | TODO | hover/focus/error/disabled... | TODO | TODO |

Quy tắc dùng control: button/link, select/menu, input, checkbox, table, drag/drop nếu liên quan. Cách đặt label, vị trí CTA, filter/toolbar, action theo hàng, thông báo và lỗi form: TODO.

## 5. Page specification (nhân bản)

### UI-001 — TODO

- REQ/UC/AC: TODO.
- Route, layout, nơi vào/ra: TODO.
- Reference/wireframe/link thiết kế đã duyệt: TODO.
- Thứ tự nội dung: TODO từ heading đến action và dữ liệu.
- Dữ liệu, filters, sorting, pagination: TODO/N/A; API-ID liên quan.
- Hành động chính/phụ, permission, confirmation, optimistic/pending: TODO.
- Form: field, default, validation, lỗi, giữ input khi thất bại, accessible label: TODO.
- States:

| Trạng thái | Hiển thị và action | AC/TEST |
| --- | --- | --- |
| Loading | TODO | TODO |
| Empty / no match | TODO/N/A | TODO |
| Error / retry | TODO | TODO |
| Success / pending / partial success | TODO/N/A | TODO |
| No access / expired | TODO/N/A | TODO |

- Mobile & keyboard: TODO.
- Nội dung UI và i18n: TODO; giữ nguyên dữ liệu người dùng.
- Acceptance criteria về bố cục/interaction: TODO, link test tương ứng.

## 6. Checklist review

- [ ] Wireframe/hiện trạng đã review theo task của user.
- [ ] Màu, token, hierarchy, focus và state nhất quán.
- [ ] Không overflow/clipping khi dữ liệu dài và viewport mục tiêu.
- [ ] Accessibility/locale/theme được xác minh theo phạm vi.
- [ ] Permission ở UI phù hợp requirement, API vẫn enforce.
- [ ] Có ảnh hoặc test thực tế nếu cần; ghi rõ thiết bị chưa kiểm tra.
