# Book Detail — refinement sau manual visual QA

Chỉ tinh chỉnh giao diện hiện có theo yêu cầu mới. Giữ cấu trúc hero/gallery/info, thông tin sách, review và related; không dựng lại trang hoặc sửa Figma.

## Chính xác các file thay đổi

1. `frontend/src/book-detail-figma.css`: chỉnh hierarchy, palette, proportion, spacing và responsive; mọi rule vẫn thuộc Book Detail.
2. `frontend/src/components/BookDetail.tsx`: bỏ dải ghi chú hệ thống và import `Check` không còn dùng. Không đổi state, data, callback hay handler.
3. `BOOK-DETAIL-VISUAL-REFINEMENT.md`: báo cáo này.

Đã đối chiếu hash với snapshot đầu task của 159 file đang modified/untracked: trước khi tạo báo cáo, chỉ hai source trên thay đổi. Các chỉnh sửa có sẵn khác giữ nguyên.

## Thay đổi thị giác

| Hạng mục | Trước → sau |
| --- | --- |
| Bìa | Khung 246×344 → rộng tối đa 295px, aspect ratio vẫn 246/344, cao khoảng 412.5px ở desktop: tăng khoảng 19.9% cả hai chiều. Giữ ảnh thật và object-fit contain; thêm shadow nhẹ 0 7px 15px, không nâng bìa cao bằng shadow nặng |
| Stage bên trái | Padding trên 33 → 24px, gap trước nhãn 26 → 18px. Nền #edf2f6 hỗ trợ bìa; không có chiều cao cố định để tạo khoảng rỗng |
| Background/product card | Nền #f7f8f6 → #f4f7fa; main card vẫn trắng. Border chính #c8d5e1 và shadow 0 6px 18px / opacity .07 tách khối sản phẩm khỏi nền |
| Chiều rộng | Container tối đa 1280 → 1200px; hero columns 438:842 → 38:62. Cột thông tin max-width 740px gồm padding 28px hai bên: nội dung hữu dụng khoảng 684px thay vì khoảng 785px |
| Title | 25 → 30px, bold 700, navy #0b2b4c, line-height 1.23; max-width 640px, bỏ min-height 50px và không line-clamp title để tên dài wrap tự nhiên |
| Author/rating | Bỏ chiều rộng author cố định 190px; gap nhóm 34 → 12px, gap stars/score 28 → 7px; thêm dấu chấm ngăn nhóm bằng CSS. Author và score/count dễ đọc hơn, vẫn secondary |
| Category | Nền blue-gray #eaf0f5, text #52697b, 11.5px; wrap theo container, không dùng emerald hoặc amber |
| Rating | Sao 11 → 14px; filled #d99a1b, empty #a8b7c4 / #f2f5f8. Màu amber cũng áp dụng đúng hover/focus của editor trong trang này |
| Stock | Available: nền #e7f5ec, text #257047, border #b9dfc8; text 12px/600, pill cao tối thiểu 30px, padding ngang 14px. Giữ out-of-stock/ngừng bán bằng soft red; không thêm phân loại low-stock hoặc đổi logic stock |
| Price | 21 → 28px, line-height 34px, navy và weight 700. Vẫn hiển thị giá hiện có; không thêm cách tính giá/VIP mới |
| Purchase box | Bỏ min-height 184px, giảm khoảng rỗng; padding 12×16px. Hàng đầu giá/stock; hàng thứ hai label quantity + counter + hai CTA thẳng hàng. Label quantity chuyển sang cùng hàng qua CSS; counter 116px, CTA cao 44px. Nội dung một dòng helper cho chiều cao danh nghĩa khoảng 163px thay vì tối thiểu 184px; đây là tính theo CSS, chưa đo browser render |
| CTA | Mua ngay dùng navy #0b2b4c, weight 700. Thêm vào giỏ giữ nền trắng, border #456583 và text navy #12395d. Có hover/focus riêng, disabled vẫn giữ nguyên |
| Giới thiệu | Preview 2 → 4 dòng, 10.5 → 13px, line-height 1.65. Bỏ khung border bao quanh, dùng separator nhẹ và heading 13px; Xem thêm/Thu gọn vẫn mở toàn bộ nội dung thật |
| Dải hệ thống | Đã xóa dải chứa “Đánh giá từ đơn hoàn tất”, “Voucher chọn ở checkout”, “Thông tin sách được lưu theo đơn” và CSS của dải. Không thêm dải thay thế |
| Các card dưới | Headings 14px navy; metadata bớt nhạt. Summary và review nhỏ dùng nền nhẹ, bỏ border riêng để không có quá nhiều hộp cùng trọng lượng với main product card |
| Header | Riêng marker `data-page-area="book-detail"`: shell 86 → 78px, pill 54 → 50px; gradient #e0e7ed → #bcc8d1 thay gradient tối trước đó. Greeting/nav dùng muted ink dễ đọc trên nền mới; login/account/cart giảm độ nổi. Handler và component header giữ nguyên |

Palette có vai trò rõ: navy cho identity/heading/price/action, amber chỉ cho rating, emerald cho availability; blue-gray và neutral hỗ trợ. Soft red chỉ giữ ngữ nghĩa unavailable có sẵn.

## Business behavior được giữ

Không đổi route `/books/:id`, API, data source, ảnh thật, stock/quantity, Add to Cart, Buy Now, cart store, VIP/member pricing, review API/quyền sửa/moderation, related navigation hoặc chống phản hồi cũ.

Không sửa `Reviews.tsx`, `BookDetailPage.tsx`, backend, StoreContext, SiteHeader/SiteLayout, Homepage/Cinematic hoặc các stylesheet global trong task này. CSS header chỉ áp dụng Book Detail; review star style chỉ nằm dưới `.book-detail-page`.

## Responsive

- Cover dùng `min(295px, 100%)` và aspect-ratio, không ép chiều cao desktop trên mobile.
- Giữ layout một cột từ 800px; từ 1000px purchase controls chuyển thành các hàng thuận tiện hơn.
- Mobile 560px giảm gutter/padding, title 26px và metadata wrap; từ 380px hai CTA xếp dọc.
- Giá/stock có flex-wrap khi không đủ chỗ. Category và title có wrap, breadcrumb có ellipsis; thumbnail rail vẫn scroll ngang.
- Không thêm fixed desktop-only width cho page; review pagination wrap trên màn hình rất nhỏ.

## Validation

- Frontend typecheck `node node_modules/typescript/bin/tsc -b`: PASS.
- Production `npm run build`, gồm typecheck: PASS.
- Existing frontend suite: **47/47 PASS**, gồm 8 test Book Detail cho ảnh/content, quantity/callback, auth/stock/admin, related navigation và review/API races. Không thêm test chỉ kiểm tra CSS.
- `git diff --check`: PASS; source/report không có trailing whitespace.
- Không chạy backend tests vì không đổi backend.
- Vite còn warning chunk JS >500kB; build thành công (552.36kB).

## QA và khác biệt còn lại

Các kích thước và màu ở trên chủ động khác lần sync Figma trước theo chỉ dẫn refinement mới. Ảnh thực tế, độ dài title/author/description, trạng thái review và viewport quyết định chiều cao/wrapping cuối cùng.

Chưa xác nhận visual QA trên browser và không tuyên bố pixel-perfect hoặc QA thị giác hoàn tất. Người dùng cần so sánh thủ công mức nhấn bìa/title/price/CTA và kiểm tra title dài, nhiều ảnh, mô tả mở, hết hàng, review và viewport nhỏ. Không dùng browser automation.

Branch cuối: **nguyentrang2**. Không switch, commit, push, merge, rebase, reset, restore, clean hoặc stash. Không sửa Figma.
