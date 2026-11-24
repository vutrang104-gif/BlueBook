# BlueBook — Triển khai giao diện giai đoạn 1

Ngày kiểm tra: 24/11/2026. Phạm vi: VA-001, VA-002, VA-003, VA-004, VA-012, VA-019.

Đã xử lý cả sáu phát hiện trong phạm vi. Đã xem ảnh trước/sau và ảnh các trạng thái liên quan; kết quả test không được dùng thay cho kiểm tra hình ảnh. Dừng tại giai đoạn 1 để chủ dự án nghiệm thu.

## Working tree và giới hạn

- Branch trước sửa: `nguyentrang3`; HEAD: `e0a0f04ec6a88a0bfbc50fd8bd21e6a43776c3a8`.
- Tiếp tục working tree có sẵn; không reset, commit, push hoặc merge. [Git trước](../frontend/qa-artifacts/visual-phase-1/measurements/git-before.txt), [Git sau](../frontend/qa-artifacts/visual-phase-1/measurements/git-after.txt).
- So sánh SHA256 với thời điểm bắt đầu: chỉ 10 file ứng dụng thay đổi trong giai đoạn này. Backend, test, public assets và báo cáo audit giữ nguyên. [Kết quả kiểm tra](../frontend/qa-artifacts/visual-phase-1/measurements/integrity.json).
- Không thay container desktop, trang chủ, tủ sách, membership layout, API hoặc nghiệp vụ. Không sửa Figma. Không thêm stylesheet override tổng hợp, `!important` hoặc overflow toàn trang để che lỗi.
- Fixture có ghi dữ liệu chạy trong schema PostgreSQL tạm trên database preview local, dùng API riêng; schema đã được xóa. Lượt đối chiếu guest dùng dữ liệu live local chỉ đọc. Không thay database thật.

## Bằng chứng đối chiếu

[Mở bộ ảnh trước/sau](../frontend/qa-artifacts/visual-phase-1/index.html) · [Danh mục tất cả ảnh](../frontend/qa-artifacts/visual-phase-1/screenshot-index.md) · [Computed styles và bounding boxes](../frontend/qa-artifacts/visual-phase-1/measurements/browser.json).

Ảnh trước được sao chép từ audit, kiểm tra SHA256 khớp bản gốc. Ảnh ghép thu nhỏ mỗi bên về 561 px để xem song song; ảnh đầy đủ giữ nguyên kích thước. Các cặp dùng cùng viewport; modal password bổ sung đúng chiều cao 768 của audit. Fixture account được dựng lại với cùng tên, điện thoại và địa chỉ dài; ID/thời gian phát sinh có thể khác.

| Phát hiện | Trạng thái | Trước | Sau | So sánh | Figma |
|---|---|---|---|---|---|
| VA-001 | Đã xử lý | [Ảnh](../frontend/qa-artifacts/visual-phase-1/before/VA-001-home-live-1122x900-guest-real-data.png) | [Ảnh](../frontend/qa-artifacts/visual-phase-1/after/home-guest-1122x900-signed-out.png) | [Ghép](../frontend/qa-artifacts/visual-phase-1/comparisons/VA-001-before-after.png) | [Frame](../frontend/qa-artifacts/visual-phase-1/figma-reference/header.png) |
| VA-002 | Đã xử lý | [Ảnh](../frontend/qa-artifacts/visual-phase-1/before/VA-002-detail-live-1122x900-guest-real-data.png) | [Ảnh](../frontend/qa-artifacts/visual-phase-1/after/detail-live-1122x900-guest-real-data.png) | [Ghép](../frontend/qa-artifacts/visual-phase-1/comparisons/VA-002-before-after.png) | [Frame](../frontend/qa-artifacts/visual-phase-1/figma-reference/detail.png) |
| VA-003 | Đã xử lý | [Ảnh](../frontend/qa-artifacts/visual-phase-1/before/VA-003-security-modal-1122x768-open.png) | [Ảnh](../frontend/qa-artifacts/visual-phase-1/after/security-modal-1122x768-audit-height.png) | [Ghép](../frontend/qa-artifacts/visual-phase-1/comparisons/VA-003-before-after.png) | [Frame](../frontend/qa-artifacts/visual-phase-1/figma-reference/password-form.png) |
| VA-004 | Đã xử lý | [Ảnh](../frontend/qa-artifacts/visual-phase-1/before/VA-004-addresses-1122x900-isolated.png) | [Ảnh](../frontend/qa-artifacts/visual-phase-1/after/addresses-1122x900-default.png) | [Ghép](../frontend/qa-artifacts/visual-phase-1/comparisons/VA-004-before-after.png) | [Frame](../frontend/qa-artifacts/visual-phase-1/figma-reference/addresses.png) |
| VA-012 | Đã xử lý | [Ảnh](../frontend/qa-artifacts/visual-phase-1/before/VA-012-vouchers-1122x900-isolated.png) | [Ảnh](../frontend/qa-artifacts/visual-phase-1/after/vouchers-1122x900-default.png) | [Ghép](../frontend/qa-artifacts/visual-phase-1/comparisons/VA-012-before-after.png) | [Frame](../frontend/qa-artifacts/visual-phase-1/figma-reference/vouchers.png) |
| VA-019 | Đã xử lý | [Ảnh](../frontend/qa-artifacts/visual-phase-1/before/VA-019-address-modal-360x800-open.png) | [Ảnh](../frontend/qa-artifacts/visual-phase-1/after/address-modal-360x800-open.png) | [Ghép](../frontend/qa-artifacts/visual-phase-1/comparisons/VA-019-before-after.png) | [Frame](../frontend/qa-artifacts/visual-phase-1/figma-reference/address-modal.png) |

Nguồn Figma: [BlueBook chính thức](https://www.figma.com/design/ye871BLzio8g0yv1D0kyNj/BlueBook--Reference-Reconstruction?node-id=0-1). Frame đã đọc: header `275:6020`, detail `275:7261`, addresses `103:1283` (right page `103:1322`), security `180:3018` (right page `180:3057`), password form `180:3164`, address modal `110:1354`; vouchers `126:1671` đối chiếu bản tham chiếu audit. Không thay đổi Figma.

## Nguyên nhân, CSS ownership và kết quả

### VA-002 — Cover slot

Nguyên nhân: placeholder kế thừa kích thước/absolute placement cũ khác với ảnh thật. `.detail-placeholder` cũ tạo cover lớn vượt gallery, đè tên, giá và CTA.

`BookDetail.tsx` đặt cả ảnh thật và fallback vào `.detail-cover-slot`. `approved-detail.css` sở hữu contract: absolute inset `18% 25% 15%`, cả ảnh và fallback chiếm 100% slot. Fallback dùng class riêng `.detail-cover-fallback`, không nhận legacy `.detail-placeholder`. Tên dài wrap và cuộn cục bộ trong cover khi cần; không che overflow trang. Sân khấu minh họa và bố cục giữ nguyên.

Số đo sau sửa: ở 1122 px slot rộng 262.73, cao 335 px; ở 360 px rộng 160, cao 234.5 px, nằm từ x=100 đến 260. `scrollWidth` ở 360 là 360 (audit 430), ở 390 là 390 (audit 468). Ảnh thật và fallback dùng cùng slot. Giá, số lượng, CTA hiển thị trong luồng riêng.

Đã kiểm tra không ảnh, một ảnh, nhiều ảnh, tên dài và hết hàng ở cả tám viewport; mở/đóng gallery và chuyển ảnh ở desktop/tablet/mobile. BookCard trên home, catalog và sách liên quan được kiểm tra regression, không sửa CSS BookCard.

### VA-003 — Password modal

Nguyên nhân: `.security-form` cũ áp dụng grid placement cho label trong portal, khiến label và input chiếm cùng vùng. `customer-experience.css` giới hạn toàn bộ rule legacy này vào `.account-page`. `approved-account-commerce.css` sở hữu form portal: label flex column, gap 6 px, action flex; không còn placement kế thừa từ trang account.

Ở 1122×900, label đầu có x=205, rộng 401.33, đáy y=346.75; input bắt đầu y=352.75, cao 44 px: khoảng cách thực 6 px, không giao nhau. Đã tái hiện thêm 1122×768 và 768×768 đúng audit, kiểm tra mobile 360/390. Validation mismatch, nút hiện mật khẩu, focus trap, Escape và scroll lock đều hoạt động.

### VA-004 — Address list

Nguyên nhân: `.address-list`/`.address-row` cũ mang artwork và pseudo elements vào danh sách mới; override còn nhắm `.default-address` không khớp class thực tế `is-default`.

`AddressesPage.tsx` dùng `.saved-address-list`/`.saved-address-row`, bỏ DOM artwork cũ và aside trang trí trùng lặp. `approved-account-commerce.css` sở hữu layout hàng địa chỉ mới: tên/điện thoại wrap, badge mặc định, nội dung địa chỉ và ghi chú, footer thao tác wrap; icon footer 16 px. Loại bỏ override address-list mâu thuẫn, không xóa stylesheet legacy toàn bộ.

Ở 1122 px header hàng bắt đầu x=364, rộng 676 px; pseudo artwork không còn. Tên, điện thoại, địa chỉ dài và các thao tác đều đọc được. Kiểm tra một/nhiều địa chỉ, edit modal, hủy xóa ở 1122/768/360; không thay API hoặc cơ chế mặc định.

### VA-001 — Header logo

Nguyên nhân: asset gốc bị `scale(1.3)` trong vùng clip. `site-header.css` sở hữu `.brand-icon` và `.brand-logo`: transform none, object-fit contain, vùng logo overflow visible. Không thay asset.

Desktop bounding box trở về 44×42 px thay vì 57.2×54.6 px sau scale; mobile 38×38 px. Đã xem đủ tai và toàn bộ hình thỏ trên guest/account header ở home, catalog, detail và các trang account, cùng giỏ hàng/checkout. Không thay kích thước container desktop.

### VA-012 — Account navigation

Nguyên nhân: active state đổi sang SVG trắng trên nền pastel sáng. `AccountLayout.tsx` giữ NavLink và aria-current, render icon bằng mask SVG gốc kế thừa currentColor. `approved-account-commerce.css` sở hữu mask 16×16 và focus-visible outline navy 2 px.

Màu icon active/inactive là `rgb(17,21,65)` thay cho trắng; active trên nền `#fff4ee`. Đã kiểm tra bảy link navigation, active state và focus ở 1122/768/360, cùng account routes ở tám viewport; cấu trúc và chức năng điều hướng giữ nguyên.

### VA-019 — Customer portal theme

Nguyên nhân: portal nằm ngoài `.site-shell`, mất biến và font được scope trong shell; native label/control còn nhận font toàn cục.

`AccountModal.tsx` đặt `.customer-modal-theme` trên overlay. `approved-design.css` chia sẻ primitive/semantic tokens giữa shell và customer portal; biến kích thước layout/container vẫn chỉ ở shell. Font DM Sans áp dụng cả native label/control. `account-ui.css` sở hữu modal aliases và cấu trúc: màu chữ, border, muted text, focus/action dùng token; loại `.account-modal` khỏi selector account-page legacy. Không mở rộng theme sang admin.

Computed customer modal: DM Sans cho label/input/button; `--bb-ink`/`--account-ink` = `#111541`, action/focus = `#262e67`, control border = `#ddd9ed`. Modal quản trị vẫn Inter, màu `#162033`, không có ancestor customer theme hoặc biến account/bluebook. Đã xem modal admin desktop/mobile sau sửa.

## File và rule thay đổi

| File trong frontend/src | Ownership / thay đổi |
|---|---|
| components/BookDetail.tsx | DOM chung detail-cover-slot, fallback riêng |
| approved-detail.css | Slot, ảnh, fallback và typography trong cover |
| site-header.css | brand-icon overflow; brand-logo transform |
| pages/account/AccountLayout.tsx | Icon mask dùng currentColor, giữ NavLink |
| pages/account/AccountModal.tsx | Customer portal theme marker |
| pages/account/AddressesPage.tsx | Saved address class và bỏ artwork legacy |
| approved-account-commerce.css | Nav mask/focus; portal security labels; saved address rows |
| customer-experience.css | Scope security-form legacy vào account-page |
| approved-design.css | Customer semantic theme và native control font; giữ layout vars ở shell |
| account-ui.css | Portal aliases/controls; loại modal khỏi account-page legacy selector |

Các script QA mới: `frontend/qa-visual-phase-1.cjs`, `frontend/qa-visual-phase-1-refresh.cjs`, `frontend/qa-visual-phase-1-live.cjs`. Không thay test suite hiện có hoặc dependency.

## Ma trận kiểm tra thực tế

Browser: Playwright + Microsoft Edge headless, DPR 1, CSS viewport; 216 lượt chụp duy nhất, 432 PNG sau sửa (full page và viewport). Số đo nằm cạnh ảnh trong `measurements/browser.json`; raw main/refresh/live được giữ riêng. Contact sheets trong thư mục `comparisons/` dùng rà toàn bộ trạng thái.

| Viewport | 5 cover fixtures | Address + customer modals | Header + account routes | Focus/Escape/scroll lock |
|---|---|---|---|---|
| 1920×1080 | Qua | Qua | Qua | Qua |
| 1440×900 | Qua | Qua | Qua | Qua |
| 1366×768 | Qua | Qua | Qua | Qua |
| 1122×900 | Qua | Qua | Qua | Qua |
| 1024×768 | Qua | Qua | Qua | Qua |
| 768×1024 | Qua | Qua | Qua | Qua |
| 390×844 | Qua | Qua | Qua | Qua |
| 360×800 | Qua | Qua | Qua | Qua |

Các route dùng chung đã kiểm tra: home, catalog, book detail/related books, profile, addresses, vouchers, membership, orders, security; giỏ có hàng và checkout ở ba kích thước. Modal account bổ sung gồm bank/profile/address/security, xác nhận xóa giỏ/hủy đơn (hủy thao tác không đổi đơn), gallery ảnh. 12 route quản trị ở 1440/360 và modal thêm sách được kiểm tra để phát hiện theme rò rỉ. Không có pageerror, ảnh đã load bị lỗi hoặc horizontal document overflow trong các capture.

- `node --test frontend/tests/*.spec.cjs`: **100 pass, 0 fail**. [Log](../frontend/qa-artifacts/visual-phase-1/measurements/frontend-tests.log).
- `npm run build`: **backend Nest và frontend TypeScript/Vite thành công**. [Log](../frontend/qa-artifacts/visual-phase-1/measurements/build.log). Vite còn cảnh báo chunk lớn sẵn có, không chặn build.
- `git diff --check`: qua; chỉ có thông báo chuẩn hóa LF/CRLF của Git.
- Không chạy thêm backend unit/integration suite: không thay backend hoặc hợp đồng API; browser đã dùng API thật trong schema fixture riêng. Đây không phải chứng nhận toàn bộ backend test pass.
- Sau kiểm tra, schema fixture còn lại: 0; frontend 5173 và API 3000 trả HTTP 200. [Tổng kết máy đọc được](../frontend/qa-artifacts/visual-phase-1/measurements/final-summary.json).

## Ngoài phạm vi và giới hạn nghiệm thu

Không đánh dấu các phát hiện audit khác là đã xử lý. Fixture tên rất dài còn làm card featured trên home chật; typography/layout mobile hiện hữu có thể đẩy CTA xuống sâu dưới fold. Bố cục admin mobile hiện hữu vẫn hẹp. Ghi nhận để chủ dự án cân nhắc giai đoạn sau, không sửa trong giai đoạn này.

Ảnh Figma là tham chiếu bố cục/thành phần, không phải kết quả so khớp pixel tự động. Kết quả này xác nhận sáu nguyên nhân được phê duyệt và regression đã liệt kê; không tuyên bố toàn bộ website khớp Figma. Chờ chủ dự án nghiệm thu trước giai đoạn 2.
