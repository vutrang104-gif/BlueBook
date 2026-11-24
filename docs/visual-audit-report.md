# BlueBook — Báo cáo kiểm toán giao diện

Ngày kiểm toán: **24/11/2026**. Đối tượng: source local và website tại `http://127.0.0.1:5173`. Đây là báo cáo đánh giá để duyệt phạm vi sửa; **chưa thực hiện thay đổi giao diện**.

## 1. Executive Summary

**Chưa nên nghiệm thu giao diện hiện tại.** Trang chủ đã tái hiện khá sát bố cục desktop 1122px ở những thành phần chính, nhưng có lỗi CSS thực sự làm mất nội dung trên các màn nghiệp vụ. Không thể dùng kết quả build/test của lần triển khai trước để kết luận chất lượng thị giác.

Ba vấn đề ưu tiên cao nhất:

1. **Bìa thay thế ở chi tiết sách tràn khỏi gallery**, che cột mua hàng trên desktop và làm trang rộng **468px tại viewport 390px**, **430px tại viewport 360px**. Đây là lỗi layout, không phải chỉ thiếu dữ liệu ảnh.
2. **Modal đổi mật khẩu desktop/tablet chồng ô nhập lên nhãn**. Nhãn vẫn tồn tại trong DOM nhưng bị input phủ kín; mobile lại hiển thị bình thường.
3. **Trang sổ địa chỉ desktop bị lớp trang trí cũ che tên, số điện thoại và đầu địa chỉ**. CSS mới bỏ khoảng chừa bên trái nhưng giữ các lớp absolute của giao diện cũ.

Các sai lệch quan trọng tiếp theo: logo bị crop; nền tủ sách sai màu; thiếu ribbon hero; thẻ thể loại dùng rounded rectangle thay organic vector; tất cả book card dùng chung một backdrop tím; ô sắp ra mắt chồng chữ/ảnh ở 1024px; bốn hạng thành viên vẫn dùng bố cục/artwork cũ; trang kết quả thanh toán sắp xếp khác Figma và dùng chung nền xanh cho cả trạng thái hủy.

**Nguyên nhân hệ thống được xác nhận:** triển khai mới dựa nhiều vào override nhưng chưa thay thế đầy đủ hợp đồng CSS cũ. Hai ví dụ cụ thể là `width:100%` của placeholder còn hiệu lực khi thêm `inset`, và rule grid của form bảo mật tiếp tục áp vào markup mới trong portal. Không kết luận CSS xung đột chỉ vì có nhiều stylesheet: các lỗi bên dưới đều có rule và bằng chứng riêng.

**Phạm vi bằng chứng:** 219 lượt chụp chính, 63 lượt trạng thái bổ sung, 35 lượt chuyên sâu và 12 lượt guest/login, tổng cộng **329 trạng thái–viewport, 658 PNG gốc** (mỗi lượt có full page và viewport). Có 19 ảnh frame Figma tải mới; ảnh so sánh, contact sheet, số đo và danh mục ảnh nằm trong thư mục QA. Các ảnh quan trọng được mở riêng; các nhóm route/kích thước còn lại được xem qua contact sheet. Không tuyên bố đã soi từng pixel của toàn bộ 658 file.

Đã kiểm tra: toàn bộ route khách hàng khai báo trong router; 12 màn quản trị chính và các route chi tiết đơn/khách hàng; schema riêng cho dữ liệu đăng nhập, đơn COD, địa chỉ, voucher, hạng thành viên, thanh toán giả lập bằng bản ghi SQL. Chưa kiểm chứng giao dịch payOS thật, carrier thật, mọi modal quản trị, dark theme, tất cả nhánh review/chiến dịch có dữ liệu. Chi tiết giới hạn ở mục 10.

## 2. Source, Git và nguồn thiết kế

### 2.1. Trạng thái trước kiểm toán

| Thuộc tính | Kết quả |
|---|---|
| Workspace | `D:/dattht/BlueBook` |
| Origin | `https://github.com/umbalamana-2205/BlueBook-v2.git` |
| Remote khác | `bluebook` → `https://github.com/vutrang104-gif/BlueBook.git` |
| Branch | `nguyentrang3` |
| HEAD | `e0a0f04ec6a88a0bfbc50fd8bd21e6a43776c3a8` |
| Upstream branch | `bluebook/nguyentrang3` theo `git branch -vv` |
| Origin hiện tại | `git ls-remote origin refs/heads/nguyentrang3` trả về đúng HEAD trên |
| Chênh commit với remote tracking origin | `0 / 0` tại thời điểm đọc |
| Local | 20 file tracked đã sửa; có thêm các file untracked từ đợt trước |

Do đó remote branch và HEAD trùng nhau, nhưng **working tree local khác remote** do các thay đổi chưa commit. Báo cáo này đánh giá working tree, không dùng GitHub làm bản triển khai thay thế. Không checkout, reset, stash, commit, push hay merge.

Các thay đổi thuộc đợt Figma trước gồm:

- Ba stylesheet `approved-design.css`, `approved-detail.css`, `approved-account-commerce.css`; `ApprovedHome.tsx`, `OrderSuccessPage.tsx`; asset trong `public/figma-assets/`.
- `App.tsx`, `main.tsx`, `styles.css`; `BookDetail`, `Reviews`, `BookCard`, `SiteHeader`, `SiteLayout`; các page home/catalog/detail/cart/checkout/payment; account layout/security.
- `frontend/package.json`, lockfile, `frontend/tests/bookDetail.spec.cjs`, hai script QA Figma và `docs/figma-implementation.md`.

`integration-tests/shipping.e2e.cjs` và `docs/demo-checklist.md` đã có thay đổi từ trước, không quy chúng thành sản phẩm của đợt Figma. Danh sách nguyên trạng: [Git trước kiểm toán](../frontend/qa-artifacts/visual-audit/measurements/git-before.txt). Hash của **394 file** trong source, public asset và test được so trước/sau; kết quả phải đọc cùng [source-integrity.json](../frontend/qa-artifacts/visual-audit/measurements/source-integrity.json). Không có file trong tập này thay đổi trong kiểm toán. Ngoài ra, chữ ký blob Git của toàn bộ **20 file tracked đang sửa** giữ nguyên, gồm cả package/lockfile và integration test: [tracked-diff-integrity.json](../frontend/qa-artifacts/visual-audit/measurements/tracked-diff-integrity.json). Snapshot diff đầu được PowerShell ghi khác encoding nên không dùng so chuỗi Unicode thô để suy ra source thay đổi.

### 2.2. Figma được đọc trực tiếp

[BlueBook Reference Reconstruction](https://www.figma.com/design/ye871BLzio8g0yv1D0kyNj/BlueBook-%E2%80%94-Reference-Reconstruction?node-id=0-1), file key `ye871BLzio8g0yv1D0kyNj`, page `0:1` / `Page 1`.

Đã đọc metadata toàn page, metadata từng nhóm chính, design context cấp con cho typography, header/footer, product purchase column, card, profile, security, voucher và vector. Response cấp trang chủ quá lớn và chỉ trả metadata; không xem response đó là design context đầy đủ. Đã lấy tiếp context cấp con và screenshot. Dữ liệu lưu tại [measurements](../frontend/qa-artifacts/visual-audit/measurements/), gồm `figma-metadata.xml`, `figma-frame-index.txt`, `figma-context-*.txt`.

Group **`275:4600` — “02 · BẢN CẢI TIẾN — So sánh với bản gốc · 14.11”** có ba frame cải tiến. Các nhóm gốc vẫn tồn tại. Không trộn frame gốc cửa hàng với frame cải tiến. Tên group không tự chứng minh một workflow phê duyệt trong Figma; phạm vi frame chuẩn theo chỉ định của chủ dự án trong yêu cầu kiểm toán.

| Màn | Node đã xác minh | Kích thước frame |
|---|---|---|
| Home cải tiến | `275:4601` | 1122×1630 |
| Catalog cải tiến | `275:6021` | 1122×1584 |
| Detail cải tiến | `275:7261` | 1122×2100 |
| Header / Footer | `275:6020` / `275:6019` | 1122×64 / 1122×160 |
| Cart selected | `214:4306` | 1122×930 |
| Checkout / COD success | `18:3` / `59:454` | 1122×940 / 1122×870 |
| Payment return / cancel | `18:6` / `18:7` | 1122×1000 mỗi frame |
| Profile / edit | `93:1758` / `97:1106` | 1122×818 |
| Addresses / empty / add dialog | `103:1283` / `110:1235` / `110:1354` | desktop 1122px |
| Voucher / Security | `126:1671` / `180:3018` | 1122×818 |
| Member / Silver / Gold / Platinum | `198:3761`, `185:3545`, `189:3625`, `189:3736` | 1122×1020 |
| Orders / order detail | `135:1831` / `151:2021` | 1122×1080 / 1122×1020 |

Metadata còn có các trạng thái hủy đơn, review form, toast và dialog. Không tìm thấy bộ frame responsive mobile/tablet được chỉ định tương ứng trong dữ liệu đã đọc; các nhận xét ở kích thước này là đánh giá web thích ứng, không tự gán thành sai pixel với một thiết kế mobile chưa có.

**Lưu ý tham chiếu:** ảnh MCP được giảm kích thước, ví dụ home 705×1024 cho frame 1122×1630. Ảnh side-by-side đưa hai bên về cùng chiều rộng hiển thị 561px để xem bố cục; không dùng làm phép đo pixel tuyệt đối. Số đo chính xác lấy từ node/context và DOM. Một số nội dung text trong screenshot catalog không trùng nguyên văn metadata node `275:6030`; không dùng riêng khác biệt câu mô tả đó để kết luận lỗi.

## 3. Phương pháp và môi trường

Browser: Microsoft Edge headless / Chromium **158.0.4370.33** trên Windows. CSS viewport được đặt bằng Playwright, DPR **1**, `visualViewport.scale=1`, CSS zoom đo được **1**. Không dùng browser zoom để ép layout khớp. Đây không phải kết luận về zoom, màn hình vật lý hay Windows display scaling trên máy người dùng.

| Nhóm | Viewport CSS đã chụp |
|---|---|
| Desktop | 1920×1080, 1536×864, 1440×900, 1366×768, 1122×900 |
| Tablet | 1024×768, 768×1024 |
| Mobile | 390×844, 360×800 |
| Dialog / trạng thái bổ sung | 1122×768, 768×768, 360×800; một số admin detail 1440×900 |

Trang chủ/catalog/detail dùng dữ liệu local API đang chạy. Các màn đã đăng nhập dùng **API thật của source hiện tại trên schema PostgreSQL tạm**; không đăng nhập hoặc sửa tài khoản nghiệp vụ. Schema được tạo độc lập, migrate, seed fixture rồi xóa sau lượt kiểm tra. Không gọi thanh toán ngân hàng thật, không xác nhận rút tiền, không chạy carrier thật.

Fixture có tên dài, nhiều tác giả trong chuỗi author, sách thiếu ảnh/hết hàng, hai ảnh gallery, hai địa chỉ, ba voucher gồm expired/minimum cao, đơn ba sản phẩm, năm trạng thái đơn, bốn tier. Payment UI được kiểm tra bằng trạng thái bản ghi SQL trong schema riêng; đây là kiểm tra trình bày, không phải nghiệm thu gateway. Có thêm browser-local giả lập API 503/delay để xem empty/error/loading.

Đo sau khi fonts và layout ổn định; lưu bounding box, font, line-height, padding, gap, background, grid, chiều rộng trang, ảnh lỗi và stylesheet runtime. Full page có thể cao hơn viewport; file `*-viewport.png` mới thể hiện nội dung nhìn thấy ngay khi mở trang.

## 4. Route Audit Matrix

`D5/T2/M2` dưới đây nghĩa là đã có ảnh tại toàn bộ kích thước tương ứng trong ma trận 9 viewport; không có nghĩa là đạt nghiệm thu. Cột bằng chứng dẫn contact sheet, kèm ảnh full trong [screenshot index](../frontend/qa-artifacts/visual-audit/screenshot-index.md).

| Route / trạng thái | Figma | Desktop | Tablet | Mobile | Kết quả / issue | Bằng chứng |
|---|---|---|---|---|---|---|
| `/` | 275:4601 | D5 | T2 | M2 | VA-001, 009; VA-015 là quyết định | [Home](../frontend/qa-artifacts/visual-audit/comparisons/contact-home-live.jpg) |
| `/books` | 275:6021 | D5 | T2 | M2 | VA-005–008 | [Catalog](../frontend/qa-artifacts/visual-audit/comparisons/contact-catalog-live.jpg) |
| `/books/:id` | 275:7261 | D5 | T2 | M2 | VA-002; thiếu ảnh live 6/7 sách | [Detail](../frontend/qa-artifacts/visual-audit/comparisons/contact-detail-live.jpg) |
| `/cart` | 214:4306 + nhóm | D5 | T2 | M2 | Cấu trúc đúng hướng; selected/empty/delete đã chụp | [Cart](../frontend/qa-artifacts/visual-audit/comparisons/contact-cart.jpg) |
| `/checkout` | 18:3 | D5 | T2 | M2 | Grid/palette đúng hướng; dữ liệu dài tăng chiều cao | [Checkout](../frontend/qa-artifacts/visual-audit/comparisons/contact-checkout.jpg) |
| `/order/success` hợp lệ | 59:454 | 1122 | 768 | 360 | COD fixture đã tạo; invalid ID kiểm tra riêng D5/T2/M2 | [Success](../frontend/qa-artifacts/visual-audit/comparisons/contact-order-success.jpg) |
| `/payment/return` | 18:6 | D5 + 1122 | T2 | M2 + 360 | VA-011; paid/pending/failed/expired đã chụp | [Paid](../frontend/qa-artifacts/visual-audit/comparisons/contact-payment-paid.jpg) |
| `/payment/cancel` | 18:7 | D5 + 1122 | T2 | M2 + 360 | VA-011; cancelled và không tìm thấy đơn tách riêng | [Cancel](../frontend/qa-artifacts/visual-audit/comparisons/contact-payment-cancel.jpg) |
| `/account/profile` | 93:1758 / 97:1106 | D5 | T2 | M2 | Data fields ít hơn Figma là khác biệt API hợp lý; VA-012/016 | [Profile](../frontend/qa-artifacts/visual-audit/comparisons/contact-profile.jpg) |
| `/account/addresses` | 103:1283 + nhóm | D5 | T2 | M2 | VA-004; empty/many/add modal đã chụp | [Addresses](../frontend/qa-artifacts/visual-audit/comparisons/contact-addresses.jpg) |
| `/account/membership` | 4 frame tier | D5 + 4 tier | T2 | M2 + 4 tier | VA-010 | [Membership](../frontend/qa-artifacts/visual-audit/comparisons/contact-membership.jpg) |
| `/account/vouchers` | 126:1671 | D5 + populated | T2 + populated | M2 + populated | VA-014; long conditions modal không tràn trang | [Vouchers](../frontend/qa-artifacts/visual-audit/comparisons/contact-vouchers-filled.jpg) |
| `/account/security` | 180:3018 + nhóm | D5 + modal | T2 + modal | M2 + modal | VA-003/019 | [Security modal](../frontend/qa-artifacts/visual-audit/comparisons/contact-security-probed.jpg) |
| `/account/refunds` | Không xác lập frame chuẩn | D5 | T2 | M2 | Empty wallet/bank dialog; chưa có số dư/rút tiền populated | [Refunds](../frontend/qa-artifacts/visual-audit/comparisons/contact-refunds.jpg) |
| `/orders` list/detail | 135:1831 / 151:2021 | D5 + 5 status | T2 + 5 status | M2 + 5 status | VA-013; block vận chuyển là chức năng source bổ sung | [Order detail](../frontend/qa-artifacts/visual-audit/comparisons/contact-order-detail-approved.jpg) |
| `/notifications` | Không xác lập frame chuẩn | D5 | T2 | M2 | Empty state hiển thị; chưa kiểm chứng danh sách nhiều thông báo | [Notifications](../frontend/qa-artifacts/visual-audit/comparisons/contact-notifications.jpg) |
| `/rewards` | Không dùng frame membership thay thế | D5 | T2 | M2 | Giao diện mini game cũ; không bấm nhận thưởng/quay | [Rewards](../frontend/qa-artifacts/visual-audit/comparisons/contact-rewards.jpg) |
| `/account` index | Router redirect profile | Đọc source | Đọc source | Đọc source | Không phải màn độc lập | `App.tsx` |
| Guest cart/checkout/profile/orders | Không có frame gate chuẩn | 1122 | — | 360 | Hiển thị gate đăng nhập; login modal đã chụp | [Guest index](../frontend/qa-artifacts/visual-audit/screenshot-index.md) |
| Wildcard / admin unauthorized | Router fallback | 1122 | — | 360 | Admin guest chuyển về home; không coi đó là admin được audit | `guest-admin-*` |

Admin không có frame Figma được xác lập. Các màn sau đã chụp tại **1440×900 / 768×1024 / 360×800**, xem layout/empty/table và ảnh hưởng CSS:

| Route | Kết quả | Bằng chứng |
|---|---|---|
| `/admin` | KPI/chart/empty hiển thị; mobile hạn chế không gian VA-018 | [Dashboard](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-dashboard.jpg) |
| `/admin/books` | Table có dữ liệu dài; không thấy book card storefront tràn vào admin | [Books](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-books.jpg) |
| `/admin/authors` | Table fixture có tác giả | [Authors](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-authors.jpg) |
| `/admin/categories` | Table ba thể loại | [Categories](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-categories.jpg) |
| `/admin/inventory` | Stock-zero và nhiều dòng | [Inventory](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-inventory.jpg) |
| `/admin/promotions` | Empty; populated admin form chưa kiểm tra | [Promotions](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-promotions.jpg) |
| `/admin/campaigns` | Empty; `:id` không tồn tại được chụp riêng | [Campaigns](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-campaigns.jpg) |
| `/admin/orders` | Một đơn fixture | [Orders](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-orders.jpg) |
| `/admin/users` | Customer/admin fixture | [Users](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-users.jpg) |
| `/admin/reviews` | Empty | [Reviews](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-reviews.jpg) |
| `/admin/withdrawals` | Empty, không xử lý rút tiền | [Withdrawals](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-withdrawals.jpg) |
| `/admin/revenue` | KPI/chart zero | [Revenue](../frontend/qa-artifacts/visual-audit/comparisons/contact-admin-revenue.jpg) |
| `/admin/orders/:id`, `/admin/users/:id` | Có record tại 1440 và 360 | `contact-admin-order-detail.jpg`, `contact-admin-user-detail.jpg` |

Chưa có bằng chứng đủ mạnh để quy một regression quản trị cho redesign. Không có ảnh baseline chạy từ HEAD trước redesign trong cùng dữ liệu để kết luận tuyệt đối “không regression”. Các điểm mobile cũ được ghi đúng là hiện trạng, không gán trách nhiệm cho CSS mới.

## 5. Layout System Audit

### 5.1. Container và chiến lược responsive

Source dùng **cap chiều rộng kết hợp breakpoint**, không scale toàn website bằng transform. `.approved-home-composition` cap 1122px; shared content cap 1038px và gutter 42/24/20px. Typography hero giữ 66px desktop, giảm 60/56/50 ở các breakpoint. Artwork hero kết hợp `%` vị trí/chiều rộng với height 446px desktop; aside có cột 367px rồi 32%, sau đó xếp lại ở 900px và 600px. Không dùng `clamp()` như một chiến lược xuyên suốt ở lớp approved; các lớp cũ vẫn có `clamp()`.

| Viewport width | Home composition | Content chung | Lề ngoài composition mỗi bên |
|---|---:|---:|---:|
| 1920 | 1122 | 1038 | 399 |
| 1536 | 1122 | 1038 | 207 |
| 1440 | 1122 | 1038 | 159 |
| 1366 | 1122 | 1038 | 122 |
| 1122 | 1122 | 1038 | 0 |
| 1024 | 1024 | 940 | 0 |
| 768 | 768 | 720 | 0 |
| 390 | 390 | 350 | 0 |
| 360 | 360 | 320 | 0 |

Tại 1920, composition dùng 58,4% viewport và shared content dùng 54,1%. Đây xác nhận quan sát “tập trung giữa”, **không tự chứng minh mọi khối phải full width**. Các form/account có lý do giữ max-width đọc được. Điểm cần duyệt là background/wave trang chủ đang bị cap cùng nội dung, trong khi catalog hero/footer trải rộng viewport; nên tách hợp đồng decorative field và reading container.

Không tìm thấy bằng chứng container account bị thu hai lần: node mang đồng thời `page-container wrap account-layout` là **một phần tử**, computed width 1038px, không phải hai wrapper lồng gây nhân gutter. Khung account thực tế là 268+770px; Figma 268+768px, chênh 2px nhỏ hơn các vấn đề che nội dung. Không nên chẩn đoán chung “nested containers” cho toàn dự án.

Grid: catalog 4→3→2 cột, categories 7→4→2, home categories 6→3→2; cart chuyển một cột ở 900px; checkout giữ hai cột đến 600px. Giữ hai cột checkout ở 768px vẫn thao tác được trong ảnh, nhưng tên dài làm đơn hàng cao hơn; cần nghiệm thu mật độ riêng, không coi mọi tăng chiều cao là lỗi.

### 5.2. CSS import và cascade

Có **25 stylesheet ứng dụng** trong source, tổng **5086 rule blocks**, **99 khai báo `!important`** qua PostCSS. Đây là thống kê mã, không phải số lỗi. Ba stylesheet approved có 0 `!important`; sự rủi ro đến từ kế thừa thuộc tính chưa reset và specificity, không phải riêng `!important`.

Thứ tự runtime đầy đủ, gồm font CSS: [stylesheet-order.md](../frontend/qa-artifacts/visual-audit/measurements/stylesheet-order.md). Thứ tự stylesheet ứng dụng:

1. `admin/components/selector-controls.css`, `admin/campaigns.css`, `features/notifications/notifications.css`, `rewards.css` từ module import.
2. `styles.css`, `book-detail.css`, `cinematic-home.css`, `customer-experience.css`, `cart-page.css`, `admin-polish.css`, `account-ui.css`, `qa-fixes.css`, `book-detail-figma.css`, `home-bright.css`.
3. `site-shell.css`, `atmosphere.css`, `site-header.css`, `components/books/book-card.css`, `components/core-controls.css`, `pages/commerce.css`, `pages/account/account-contracts.css`.
4. Các font DM Sans / Playfair Display / Lora, rồi `approved-design.css`, `approved-detail.css`, `approved-account-commerce.css`.
5. **`features/shipping/shipping.css` đứng sau approved**. Import ở cuối `main.tsx` vẫn tham gia module graph; không giả định approved là lớp cuối tuyệt đối.

Các xung đột đã xác nhận: logo transform còn sót, placeholder width còn sót, form security global áp ngoài account-page sau chuyển portal, decoration địa chỉ không được dỡ khi padding mới áp. [css-matched-rules.json](../frontend/qa-artifacts/visual-audit/measurements/css-matched-rules.json) lưu rule match và computed; [css-inventory.json](../frontend/qa-artifacts/visual-audit/measurements/css-inventory.json) có selector và line cho từng file.

Ví dụ specificity: `.site-header .brand-logo` và `.site-shell .brand-logo` cùng mức class specificity; rule sau đổi width nhưng không có `transform`, nên transform cũ vẫn thắng ở thuộc tính đó. Với address, `.default-address` trong approved không match markup thực tế dùng `.default`. Đây là selector lệch, không phải vấn đề dữ liệu.

`cinematic-home.css`/`home-bright.css` còn nhiều selector cho composition cũ; router home hiện mount `ApprovedHome`. Chỉ đánh dấu **ứng viên CSS không còn dùng trong home hiện tại**; chưa đủ coverage mọi campaign/state để xóa cả file. Không đề xuất xóa stylesheet hàng loạt dựa vào tên file.

### 5.3. Design system

Điểm tái sử dụng tốt: `BookCard` dùng cho catalog/featured/related; `VoucherCard` có variant; `Action`/`data-control` có hợp đồng control; `AccountModal`, `SiteHeader`, footer và account shell được dùng chung; dữ liệu giá/stock/voucher/order vẫn từ API.

Điểm thiếu đồng bộ đã đo: storefront DM Sans nhưng portal modal Inter; nút storefront pill navy nhưng modal còn màu/token account cũ; active icon trắng trên nền peach nhạt; member artwork thuộc hệ cũ; organic categories bị thay bằng border-radius; backdrop book dùng một asset cho mọi card. Các tình trạng này cần hợp đồng component/token rõ hơn, không thêm một lớp override tổng quát nữa.

## 6. Detailed Visual Issues

Phân loại: **A** hệ thống, **B** riêng màn, **C** asset, **D** dữ liệu/trạng thái, **E** regression. `P1`: cản đọc/thao tác; `P2`: sai thiết kế rõ/cần sửa trước nghiệm thu; `P3`: đồng bộ/khả dụng phụ. `DEC`: cần quyết định thiết kế, không tự coi là lỗi. Mỗi mục ghi cả nguyên nhân đã xác nhận hoặc mức suy luận.

### VA-001 — Logo thỏ bị crop — A/C, P2

- **Màn/state/viewport:** header chung, guest và signed-in; tất cả kích thước, rõ tại 1122 và 1920.
- **Hiện tượng / kỳ vọng:** phần mặt thỏ dưới bị cắt phẳng, trông như ảnh chữ nhật; Figma header có toàn bộ logo trong slot 44×42.
- **Bằng chứng:** [crop logo](../frontend/qa-artifacts/visual-audit/issues/issue-001-logo.png), [Figma home](../frontend/qa-artifacts/visual-audit/figma-reference/home.png); context `275:6020`.
- **Source / rule hiệu lực:** `site-header.css:29–30`, `.site-header .brand-icon {overflow:hidden}` và `.brand-logo {transform:scale(1.3)}`; `approved-design.css:24–25` đặt lại kích thước nhưng không reset transform của **img**.
- **Đo / nguyên nhân:** computed transform `matrix(1.3,0,0,1.3,0,0)`; CSS size 44×42, bounding box 57,2×54,6 trong wrapper 44×42. Asset PNG gốc có toàn bộ đầu thỏ, không hỏng file.
- **Ảnh hưởng / hướng xử lý:** mọi customer route; thống nhất một owner cho logo sizing/transform và khung clip theo node. **Tin cậy cao, nguyên nhân xác nhận.**

### VA-002 — Placeholder bìa tràn gallery và viewport — B/D/E, P1

- **Màn/state/viewport:** `/books/:id`, sách không ảnh, desktop/tablet/mobile; live và fixture dài/hết hàng.
- **Hiện tượng / kỳ vọng:** bìa giả rộng gần toàn gallery nhưng bắt đầu ở 28% gallery, tràn sang cột purchase; mobile cắt tiêu đề giả và tạo horizontal overflow. Placeholder phải nằm trong vùng cover như ảnh thật, không che nội dung.
- **Bằng chứng:** [desktop](../frontend/qa-artifacts/visual-audit/issues/issue-002-detail-fallback.png), [mobile 360](../frontend/qa-artifacts/visual-audit/mobile/detail-long-360x800-isolated-viewport.png), [Figma detail](../frontend/qa-artifacts/visual-audit/figma-reference/detail.png).
- **Source / rule:** `BookDetail.tsx:44`; `book-detail-figma.css:91` đặt `width:100%`; `approved-detail.css:7,10` đổi parent `overflow:visible` và placeholder sang absolute/inset nhưng không đổi width.
- **Đo / nguyên nhân:** placeholder tại 1122 có width 525,42px, inset trái 147,11px; width+left vượt vùng chứa. Live scrollWidth 468/390 và 430/360. Có đủ số đo trong `css-matched-rules.json`, `browser.json`.
- **Ảnh hưởng / hướng xử lý:** detail của 6/7 sách live thiếu cover; thiết kế lại hợp đồng cover-slot cho cả img/fallback, loại thuộc tính width cũ hoặc xác lập sizing nội tại rõ ràng. **Tin cậy cao, nguyên nhân xác nhận.** Không thay cover thật bằng bìa mẫu Figma.

### VA-003 — Modal bảo mật chồng input lên nhãn — B/E, P1

- **Màn/state/viewport:** `/account/security` → Đổi mật khẩu, 1122×768 và 768×768; 360×800 không có lỗi chồng tương tự.
- **Hiện tượng / kỳ vọng:** ba nhãn không đọc được trên desktop; input chỉ rộng 190px và help text/nút lệch sang ô bên phải. Cần thấy nhãn và input tách biệt ở mọi breakpoint.
- **Bằng chứng:** [modal desktop](../frontend/qa-artifacts/visual-audit/issues/issue-003-security-modal.png), [so kích thước](../frontend/qa-artifacts/visual-audit/comparisons/contact-security-probed.jpg), [security Figma](../frontend/qa-artifacts/visual-audit/figma-reference/security.png); `[extra-dom.json]` là phép đo trực tiếp.
- **Source / rule:** `customer-experience.css:1554–1559`: label là grid `190px 1fr`, **mọi `label>span` cùng grid-column:1/grid-row:1**. `SecurityPage.tsx` thêm `span.password-input-wrap`; `AccountModal.tsx` portal sang body. Các reset `.account-page .security-form label` trong `account-ui.css:479` không còn match portal.
- **Đo / nguyên nhân:** label width 401,33px; text span và wrapper input cùng x=205, rộng190px, cùng cell. Nhãn có `visibility:visible`, `opacity:1`; không phải mất text/API. Mobile rule chuyển flex nên hết chồng.
- **Ảnh hưởng / hướng xử lý:** modal security, cần rà mọi form chuyển sang portal. Xác lập label/control layout riêng cho component modal, bỏ rule global phụ thuộc cấu trúc cũ. **Tin cậy cao, nguyên nhân xác nhận.**

### VA-004 — Artwork địa chỉ phủ lên nội dung — B/C/E, P1

- **Màn/state/viewport:** `/account/addresses`, default address có dữ liệu, desktop 1122/1440/1920; mobile bỏ artwork nên không cùng triệu chứng.
- **Hiện tượng / kỳ vọng:** tên chỉ còn đoạn cuối, mất số điện thoại/đầu địa chỉ; Figma `103:1283` là danh sách đọc được, không có cột trang trí phủ chữ.
- **Bằng chứng:** [crop](../frontend/qa-artifacts/visual-audit/issues/issue-004-address-overlay.png), [ảnh đầy đủ](../frontend/qa-artifacts/visual-audit/desktop/addresses-1122x900-isolated.png), [Figma](../frontend/qa-artifacts/visual-audit/figma-reference/addresses.png), [DOM](../frontend/qa-artifacts/visual-audit/measurements/address-dom.json).
- **Source / rule:** `approved-account-commerce.css:63` đặt padding `16px 0`; `account-ui.css:325` pseudo absolute bên trái, `:2685` width100px; `.address-art` vẫn absolute. Approved `:62,64` target `.default-address` nhưng markup `AddressesPage.tsx` dùng `.default`.
- **Đo / nguyên nhân:** article và header cùng x364; artwork x364–474, pseudo width100px; không còn khoảng chừa 112/124px như CSS cũ. Nội dung thực vẫn có đủ trong DOM nhưng bị lớp cũ che.
- **Ảnh hưởng / hướng xử lý:** địa chỉ mặc định và cần kiểm tra địa chỉ thường; chọn danh sách Figma rồi loại bỏ decoration cũ tại owner component, sửa đúng class contract. **Tin cậy cao, nguyên nhân xác nhận.**

### VA-005 — Nền catalog tím nhạt thay nền trắng — A/B, P2

- **Màn/state/viewport:** `/books`, mọi viewport; dưới hero và giữa các book card.
- **Hiện tượng / kỳ vọng:** toàn khu catalog mang `#f9f8ff`; screenshot frame `275:6021` có nền nội dung trắng với hero pastel và card pastel riêng.
- **Bằng chứng:** [comparison 1122](../frontend/qa-artifacts/visual-audit/comparisons/catalog-live-figma-comparison-1122.png), [ảnh crop](../frontend/qa-artifacts/visual-audit/issues/issue-006-catalog-background.png), [Figma](../frontend/qa-artifacts/visual-audit/figma-reference/catalog.png).
- **Source / rule:** `approved-design.css:3,15`, `.site-shell[data-area=catalog]{background:var(--bb-paper)}`; `site-shell.css:143` customer-page transparent. Không phải gradient cũ vô tình thắng: nền approved chính là rule đang có hiệu lực.
- **Ảnh hưởng / hướng xử lý:** catalog; detail cũng kế thừa bb-paper nhưng có thiết kế riêng, không đổi chung cả hai chỉ để sửa catalog. Đặt surface theo từng route/section. **Tin cậy cao.**

### VA-006 — Thiếu ribbon bên trái catalog hero — B/C, P2

- **Màn/state/viewport:** `/books`, rõ ở 1122.
- **Hiện tượng / kỳ vọng:** không có nét organic bên trái như node `275:6024` (x0,y120,100×160).
- **Bằng chứng:** [Figma catalog](../frontend/qa-artifacts/visual-audit/figma-reference/catalog.png), [website](../frontend/qa-artifacts/visual-audit/desktop/catalog-live-1122x900-guest-real-data.png), context `figma-context-275-6024.txt`.
- **Source / nguyên nhân:** `BooksPage.tsx` hero chỉ render field và illustration; `approved-design.css:155` chỉ dùng asset `275-6022-...`; không có slot/callsite cho ribbon `275:6024`.
- **Ảnh hưởng / hướng xử lý:** riêng catalog; dùng đúng asset node này ở slot decorative, kiểm tra clip và responsive. **Tin cậy cao, omission xác nhận.**

### VA-007 — Thẻ thể loại mất silhouette organic — B/C, P2

- **Màn/state/viewport:** `/books`, default/selected, desktop và mobile.
- **Hiện tượng / kỳ vọng:** thẻ là rounded rectangle chung; Figma `275:6033`, `6039`… có vector riêng và góc cạnh không đều. Không phải do ít category.
- **Bằng chứng:** comparison catalog, context `figma-context-275-6033.txt`; node gốc xác nhận 138×83.
- **Source / nguyên nhân:** `approved-design.css:163` `.catalog-category-grid button{border-radius:26px 34px 24px 28px;background:...}`. `BooksPage.tsx:45` không dùng organic vector cho category button.
- **Ảnh hưởng / hướng xử lý:** catalog category controls; tái sử dụng asset shape có chủ ý, giữ button semantic/focus và label động. **Tin cậy cao.**

### VA-008 — Book card mất nhịp màu pastel — A/C, P2

- **Màn/state/viewport:** catalog và related books dùng vertical BookCard; mọi kích thước.
- **Hiện tượng / kỳ vọng:** mọi cover backdrop cùng tím nhạt; Figma dùng tím/peach/mint/beige ở từng card, tách màu backdrop khỏi dữ liệu bìa.
- **Bằng chứng:** [catalog comparison](../frontend/qa-artifacts/visual-audit/comparisons/catalog-live-figma-comparison-1122.png), contexts `279:5820` và `279:5846` (hai artwork/backdrop khác nhau), ảnh Figma catalog.
- **Source / nguyên nhân:** `approved-design.css:100` `.bb-book-card .book-cover` luôn dùng `279-5820-BookOrganicPaperBackdrop.svg`; `BookCard.tsx` không nhận theme/backdrop variant. Mất nhịp màu dù bìa có ảnh hay không.
- **Ảnh hưởng / hướng xử lý:** catalog/related; thêm presentation variant ổn định vào component, không map bìa mẫu theo ID sách. **Tin cậy cao.**

### VA-009 — Aside sắp ra mắt chồng chữ/ảnh ở 1024 — B, P2

- **Màn/state/viewport:** home, fallback không campaign, 1024×768.
- **Hiện tượng / kỳ vọng:** tiêu đề “Những cuốn sách đáng mong đợi” chạy vào ảnh bìa và cây. Bố cục phải dành vùng chữ và ảnh riêng khi aside hẹp.
- **Bằng chứng:** [crop 1024](../frontend/qa-artifacts/visual-audit/issues/issue-007-hero-overlap.png), [home contact](../frontend/qa-artifacts/visual-audit/comparisons/contact-home-live.jpg), Figma home làm định hướng; không có frame1024 chuẩn.
- **Source / nguyên nhân:** `approved-design.css:181` cột aside giảm còn32%; `:73,76` heading max-width210px trong khi ảnh absolute192px; breakpoint xếp lại chưa áp đến900px. Các box heading và image giao nhau theo trục ngang/dọc.
- **Ảnh hưởng / hướng xử lý:** home1024 và vùng lân cận; đo content collision thay vì đợi overflow trang, đổi composition/breakpoint theo không gian thực. **Tin cậy cao về lỗi; phương án responsive cần duyệt.**

### VA-010 — Bốn màn membership chưa theo frame hiện tại — B/C, P2

- **Màn/state/viewport:** `/account/membership`, Member/Silver/Gold/Platinum; kiểm tra cả1122 và360 cho từng tier.
- **Hiện tượng / kỳ vọng:** website dùng banner V0–V3, pedestal và 3D icon lớn; frame `198:3761` và các tier có thẻ membership, phần mô tả bên cạnh và bố cục benefits/journey khác. Đây không phải khác biệt chỉ do mức chi tiêu.
- **Bằng chứng:** [member Figma](../frontend/qa-artifacts/visual-audit/figma-reference/member.png), [gold Figma](../frontend/qa-artifacts/visual-audit/figma-reference/gold.png), [gold thực tế](../frontend/qa-artifacts/visual-audit/desktop/membership-gold-1122x768-isolated.png), các contact `membership-member/silver/gold/platinum`.
- **Source / nguyên nhân:** `MembershipPage.tsx:63` artwork map và `:80` banner từ `/account-assets/`; `account-ui.css:2938` trở đi điều khiển composition cũ. Approved chỉ đổi shell, không chuyển nội dung membership sang frame được chỉ định.
- **Ảnh hưởng / hướng xử lý:** cả bốn tier; thiết kế một membership template có variant và dữ liệu API, sau đó đối chiếu từng frame. Không chỉ đổi màu banner. **Tin cậy cao.**

### VA-011 — Kết quả thanh toán sai composition và nền cancel — B/C, P2

- **Màn/state/viewport:** `/payment/return` và `/payment/cancel`, known record và error;1122/360 và ma trận ban đầu.
- **Hiện tượng / kỳ vọng:** website đặt illustration trên cùng rồi icon, tiêu đề, một CTA; Figma có icon phía trên, heading lớn, nhóm CTA và illustration phía dưới. Cancel frame peach nhưng website vẫn mint.
- **Bằng chứng:** [paid website](../frontend/qa-artifacts/visual-audit/comparisons/contact-payment-paid.jpg), [cancelled website](../frontend/qa-artifacts/visual-audit/comparisons/contact-payment-cancelled.jpg), [Figma return](../frontend/qa-artifacts/visual-audit/figma-reference/payment-return.png), [Figma cancel](../frontend/qa-artifacts/visual-audit/figma-reference/payment-cancel.png).
- **Source / nguyên nhân:** `PaymentReturnPage.tsx:37` render img trước icon; `approved-account-commerce.css:211` mọi `.transaction-result` dùng duy nhất `18-6-PaymentResultBackdrop.svg`, không có variant cancel. Dữ liệu trạng thái đã phân nhánh trong `paymentPresentation.ts`; lớp trình bày chưa theo đầy đủ các frame.
- **Ảnh hưởng / hướng xử lý:** tất cả payment result; map tone/composition theo trạng thái thực, giữ phân biệt payment status/order status và không thêm thao tác tài chính chỉ để giống nút Figma. Footer Figma của nhóm này khác shared footer mới: cần chủ dự án chốt dùng shared chrome nào. **Tin cậy cao cho nền và thứ tự; CTA/wording theo nghiệp vụ cần duyệt.**

### VA-012 — Active icon trắng trên peach nhạt — A/C, P2

- **Màn/state/viewport:** account sidebar, nhất là vouchers/membership/addresses;1122 và mobile.
- **Hiện tượng / kỳ vọng:** icon tab đang chọn gần như biến mất; Figma có icon navy đọc được trên pastel.
- **Bằng chứng:** [vouchers populated](../frontend/qa-artifacts/visual-audit/desktop/vouchers-filled-1122x768-isolated.png), Figma vouchers; source asset `account-assets/activeIcon3.svg` có `stroke="white"`.
- **Source / nguyên nhân:** `AccountLayout.tsx:29` đổi sang `activeIcon*.svg` khi active; `approved-account-commerce.css:15` đổi active background sang `#fff4ee` nhưng giữ bộ icon trắng vốn phục vụ nền tối.
- **Ảnh hưởng / hướng xử lý:** account nav chung; dùng icon semantic đúng màu trong active/inactive và kiểm tra focus, không chỉ chỉnh opacity. **Tin cậy cao.**

### VA-013 — Tổng tiền bị bẻ giữa chữ số — B/D, P2

- **Màn/state/viewport:** order detail ở `/orders`, fixture tiền6.000.000đ,1122×768; các cột hẹp cần rà thêm.
- **Hiện tượng / kỳ vọng:** số tiền bị xuống dòng `6.000.00` / `0 đ`; thông tin tiền nên đọc thành một đơn vị, có chiến lược font/cột hợp lý.
- **Bằng chứng:** [crop tổng tiền](../frontend/qa-artifacts/visual-audit/issues/issue-008-order-total.png), [full order detail](../frontend/qa-artifacts/visual-audit/desktop/order-detail-approved-1122x768-isolated.png); Figma order detail có summary rõ ràng.
- **Source / nguyên nhân:** `account-ui.css:3072` `.order-pricing-summary strong{overflow-wrap:anywhere}`; `:3077` total21px trong cột summary hẹp. Chưa có số đo matched rule riêng cho money cell; nguyên nhân gắn rule này là **suy luận mạnh từ source và ảnh**, không khẳng định đã thử tắt rule trực tiếp.
- **Ảnh hưởng / hướng xử lý:** order detail và cần rà các summary dùng chung; giữ amount atom, cho label xuống dòng hoặc thay tỷ lệ cột. Fixture có điều chỉnh aggregate để xét tier, không dùng làm chứng cứ đối soát tài chính. **Tin cậy cao về triệu chứng, trung bình–cao về nguyên nhân.**

### VA-014 — Voucher wallet còn khác typography/action Figma — B, P3

- **Màn/state/viewport:** `/account/vouchers`, wallet có dữ liệu,1122/768/360.
- **Hiện tượng / kỳ vọng:** wave/rabbit đã có, nhưng benefit căn giữa màu navy; Figma benefit căn trái, màu accent theo loại. Nút “Dùng ngay” filled đậm và thêm nhiều metadata/action khiến mật độ cao hơn frame.
- **Bằng chứng:** [website populated](../frontend/qa-artifacts/visual-audit/desktop/vouchers-filled-1122x768-isolated.png), [Figma](../frontend/qa-artifacts/visual-audit/figma-reference/vouchers.png), [conditions dài](../frontend/qa-artifacts/visual-audit/comparisons/contact-voucher-conditions.jpg).
- **Source / nguyên nhân:** `approved-account-commerce.css:70–73` thay stub nhưng chưa chuẩn hóa alignment/tone; `VouchersPage.tsx:190` trở đi và `VoucherCard.tsx` giữ metadata/actions nghiệp vụ cũ. Không đề xuất bỏ condition/minimum/expired state.
- **Ảnh hưởng / hướng xử lý:** wallet; phân tách compact visual summary và thông tin nghiệp vụ cần thiết trong detail, duyệt lại typography/actions. Long modal đã wrap/scroll trong giới hạn viewport. **Tin cậy cao về khác biệt, quyết định rút gọn cần duyệt.**

### VA-015 — Canvas hẹp trên desktop lớn — A, DEC/P2

- **Màn/state/viewport:** home/catalog/header,1366–1920.
- **Hiện tượng:** ở1920 có399px trống mỗi bên composition; ribbon/wave home dừng ở hai cạnh composition. Nội dung và artwork không lớn thêm so với1122.
- **Bằng chứng:** [ảnh1920](../frontend/qa-artifacts/visual-audit/issues/issue-005-wide-container.png), bảng container mục5, `approved-design.css:56,180`.
- **Nguyên nhân xác nhận:** max-width1122 cho home và1038 cho content. **Chưa có chuẩn Figma1920 để kết luận cap này tự thân là lỗi.** Cảm giác “khối trắng riêng” đến từ background/pseudo cùng nằm trong composition overflow-hidden, không phải toàn trang đang bị browser zoom.
- **Hướng duyệt:** tách decorative field theo viewport, giữ reading grid có giới hạn; có thể tăng max-width/grid chỉ cho collection. Không full-width mọi form, không scale cả website. Ảnh hưởng rộng, rủi ro cao. **Tin cậy cao về số đo/nguyên nhân; lựa chọn thẩm mỹ chưa chốt.**

### VA-016 — Mobile account nav chiếm nhiều phần đầu — A, DEC/P2

- **Màn/state/viewport:** tất cả account route,390×844 và360×800.
- **Hiện tượng:** sidebar đổi thành grid navigation cao309,5px; content bắt đầu tại y478px, phần quản lý thực nằm dưới phần lớn màn hình đầu.
- **Bằng chứng:** contacts profile/security/vouchers; `browser.json` account nav/content boxes.
- **Source:** `approved-account-commerce.css` media max600 ở cuối file; account-reader +7 navigation links vẫn render trước Outlet.
- **Hướng duyệt:** cân nhắc selected-section switcher/collapsible nav; không tự lược chức năng. Không gọi là sai Figma mobile vì chưa có frame. **Tin cậy cao về trải nghiệm/số đo; cần quyết định sản phẩm.**

### VA-017 — Menu mobile đổi nhóm giữa390 và360 — A, DEC/P3

- **Màn/state/viewport:** header chung,390 so với360.
- **Hiện tượng:** ở390, nút menu lọt hàng logo/actions, search đứng một hàng; ở360 menu lại ở cạnh search. Thứ tự visual thay đổi trong một dải nhỏ.
- **Bằng chứng:** home contact; measured search x16/w358 tại390, x62/w282 tại360; header đều112px.
- **Source / nguyên nhân:** `approved-design.css:183` flex-wrap, `.mobile-nav-trigger` order3 và header-search order4, chiều rộng phụ thuộc tổng content hàng đầu.
- **Hướng duyệt:** nhóm menu/search thành row có hợp đồng rõ nếu muốn vị trí ổn định. Chưa gây mất thao tác ở ảnh đã chụp. **Tin cậy cao về hiện tượng; mức độ thẩm mỹ cần duyệt.**

### VA-018 — Admin mobile sidebar rất hẹp — E chưa xác lập, P3 hiện trạng

- **Màn/state/viewport:** các `/admin/*`,360×800.
- **Hiện tượng:** sidebar rail vẫn chiếm chỗ, tên nhóm và utility “Xem cửa hàng/Đăng xuất” xuống nhiều dòng; bảng phải cuộn ngang nội bộ. Trang không overflow không có nghĩa mật độ tốt.
- **Bằng chứng:** 12 contact admin, nhất là dashboard/books/users.
- **Source / nguyên nhân:** `admin-polish.css` breakpoint1024 thu rail, các label/utility không ẩn đồng bộ; file này không đổi trong đợt Figma. Chưa có runtime baseline trước redesign nên **không xác nhận regression mới**.
- **Hướng xử lý:** backlog admin responsive riêng, xác nhận có cần hỗ trợ thao tác mobile đầy đủ; không tự redesign theo Figma storefront. **Tin cậy cao về hiện trạng; thấp về quy kết regression.**

### VA-019 — Portal modal giữ font/token cũ — A, P3

- **Màn/state/viewport:** account modal, desktop/tablet/mobile.
- **Hiện tượng / kỳ vọng:** page dùng DM Sans/navy mới, dialog dùng Inter và màu control account cũ; không đồng bộ trong cùng thao tác.
- **Bằng chứng:** `extra-dom.json`: modal `14px/21px Inter`, form `13px/19.5px Inter`; page `.site-shell` DM Sans. So ảnh security/address modal với frame/context DM Sans.
- **Source / nguyên nhân:** `AccountModal.tsx` tạo portal ở body; token/font mới nằm trong `.site-shell` ở `approved-design.css:2–13`, không kế thừa vào portal. Các rule `.account-modal` riêng vẫn áp.
- **Ảnh hưởng / hướng xử lý:** mọi AccountModal; cung cấp theme tại portal root hoặc token contract chung có scope phù hợp, tránh biến toàn bộ admin sang DM Sans. **Tin cậy cao.**

## 7. Đối chiếu các dấu hiệu ban đầu và Figma

| Dấu hiệu cần xác minh | Kết luận |
|---|---|
| Nội dung home tập trung giữa | Xác nhận số đo cap; VA-015 là lựa chọn desktop cần duyệt |
| Tỷ lệ title/artwork/banner chưa tự nhiên | Tại1122: h1 66px/69,3px và art429×446 khớp context; không xác nhận lỗi tỷ lệ toàn hệ. Tại1024 có collision rõ VA-009 |
| Vector có cạnh cắt thẳng | Logo là transform+clip VA-001. Home ribbon ở1920 bị giới hạn bởi composition; không có bằng chứng file SVG hỏng Bézier |
| White section như một khối riêng | Có ở desktop lớn do background nằm trong cap; không giải thích bằng nested container toàn dự án |
| Logo như ảnh chữ nhật | Xác nhận VA-001, asset nguồn còn đầy đủ |
| Header/search/icon chưa cân | Font/height cơ bản gần frame1122; search thực286,88px so context245px, nav position dịch do flex. Đây sai khác metric nhỏ hơn logo; desktop lớn cần quyết định chung, không tự phóng to header |
| Catalog nền tím thay trắng | Xác nhận VA-005 |
| Gradient/wave chưa sát | Field asset đúng node6022 có dùng; ribbon6024 thiếu. Không kết luận toàn bộ gradient sai chỉ từ cảm giác |
| Category mất organic | Xác nhận VA-007 |
| Một số category dùng icon mặc định | Có, do match name chính xác: dữ liệu live “Công nghệ”, “Kỹ năng” không có trong homeCategories. Đây fallback được code chỉ định, không phải ảnh tải lỗi; cần taxonomy/visual mapping quyết định riêng |
| Book card cùng nền | Xác nhận VA-008, độc lập việc thiếu bìa |
| Desktop spacing chưa tận dụng rộng | Số đo cap xác nhận, cần quyết định VA-015 |

Điểm đúng có bằng chứng: shared header64px; h1 home66px/69,3px; hero art x≈349,y46,w429,h446 tại1122; category/offer/author artwork đúng họ thiết kế; catalog four-column grid; account shell hai trang và backing sheets; cart checkbox/list+peach summary; checkout sky address/peach totals; success banner theo concept; gallery native modal giữ tỷ lệ ảnh thật.

Khác biệt dữ liệu hợp lý: live có7 sách và3 thể loại,6 sách chưa có ảnh; không có review không được vẽ điểm sao giả; email/name/avatar profile khác sample, API chưa có phone/gender/birthday; voucher có minimum/quota; orders có shipping block chức năng mới. Không hardcode các dữ liệu mẫu để làm ảnh giống Figma.

Những điểm không thể coi là đúng chỉ vì “không tràn”: account nav mobile rất cao; home cap trên1920; admin mobile rail; typography trong portal. Ngược lại, placeholder detail đã tạo overflow thật dù các lần kiểm tra trước từng báo không tràn.

## 8. Screenshot Index và cách xem

- [Trang duyệt ảnh HTML](../frontend/qa-artifacts/visual-audit/index.html): thumbnail viewport, mở full page.
- [Danh mục từng ảnh](../frontend/qa-artifacts/visual-audit/screenshot-index.md): route, viewport, state, đường dẫn cả hai loại ảnh.
- [Ảnh Figma tải mới](../frontend/qa-artifacts/visual-audit/figma-reference/).
- [Ảnh so sánh và contact sheets](../frontend/qa-artifacts/visual-audit/comparisons/).
- [Crop issue](../frontend/qa-artifacts/visual-audit/issues/): bản sao cắt từ ảnh gốc, không chỉnh ảnh gốc.
- [Số đo JSON và kiểm tra source](../frontend/qa-artifacts/visual-audit/measurements/).

Các so sánh chính: `home-live-figma-comparison-1122.png`, `catalog-live-figma-comparison-1122.png`, `detail-live-figma-comparison-1122.png`, `cart-figma-comparison-1122.png`, `checkout-figma-comparison-1122.png`, `profile-figma-comparison-1122.png`, `addresses-figma-comparison-1122.png`, `membership-figma-comparison-1122.png`, `vouchers-figma-comparison-1122.png`, `order-success-figma-comparison-1122.png`.

Nhóm JSON chính: `browser.json` (219), `states-browser.json` (63), `extra-browser.json` (35), `guest-browser.json` (12). `combined-summary.json` tổng hợp lượt và overflow. Một số contact chỉ dùng ảnh viewport: dùng full page khi xét footer/modal dài. Artifact QA nằm trong thư mục ignored hiện có của repository; không được đẩy lên remote trong đợt này.

## 9. Recommended Implementation Plan — chờ duyệt

| Giai đoạn | Phạm vi đề xuất | Ưu tiên / rủi ro | Điều kiện nghiệm thu |
|---|---|---|---|
| 1. Chặn mất nội dung, xác lập ownership CSS | VA-002/003/004; sửa contract placeholder, form modal, address list; lập token/portal scope VA-019 | P1, rủi ro vừa–cao do dùng chung | Không che title/CTA/address/label;390 và360 không overflow; modal desktop768 cao vẫn đọc/scroll được |
| 2. Shared chrome và quyết định desktop | VA-001/012; duyệt VA-015/016/017; header/search/footer/theme portal | P2; thay container rủi ro cao | Chốt max-width theo loại section, decorative field riêng; logo không clip; active icons đọc được |
| 3. Storefront | VA-005–009; category shape/ribbon, backdrop palette, hero intermediate; rà card data dài | P2, rủi ro vừa |1122 đối chiếu frame,1024 không collision;1366–1920 cân bằng theo quyết định đã duyệt |
| 4. Commerce/payment/orders | VA-011/013; review cart summary/checkout density/result variants | P2, rủi ro nghiệp vụ cao nếu chạm action | Chỉ presentation đổi; selected items/tổng tiền/status/payment actions đúng; không tách amount giữa chữ số |
| 5. Account | VA-010/014; membership template bốn tier, voucher density; responsive nav đã duyệt | P2/P3, rủi ro vừa | Đối chiếu cả bốn frame và dữ liệu empty/populated/long; không xóa thông tin điều kiện nghiệp vụ |
| 6. Regression và nghiệm thu | Toàn ma trận9 viewport, portal, loading/error, admin light/dark, populated review/campaign/refund | Bắt buộc trước nghiệm thu | So ảnh có người xem; thống kê issue đóng/mở; frontend/API tests bổ trợ, không thay visual sign-off |

Không nên bắt đầu bằng tăng `max-width` toàn cục hoặc thêm một stylesheet `*-fix.css` cuối chuỗi. Trước khi sửa, lập bảng owner cho shell, header, BookCard, cover slot, AccountModal, address row và membership; loại bỏ rule cũ tại component tương ứng theo từng lát cắt có ảnh kiểm chứng. Có thể dùng CSS Modules hoặc cascade layer theo quy ước repo sau khi duyệt, không cần migration toàn bộ cùng lúc.

Giữ riêng ba quyết định cần chủ dự án chốt: mức mở rộng collection/background desktop lớn; cách điều hướng account mobile; shared footer/result composition khi Figma nhóm payment còn dùng chrome khác. Việc duyệt ba điểm này không cần cản xử lý lỗi P1 đã có bằng chứng, nhưng **chưa được tự động tiến hành sửa trong giai đoạn kiểm toán**.

## 10. Limitations và kiểm tra cuối

- Chỉ dùng Edge headless trên Windows, DPR1; chưa kiểm tra Safari/Firefox, DPR2/3, Windows scaling thực, keyboard mobile, zoom125/150% hoặc accessibility audit đầy đủ.
- Không có ảnh baseline runtime cùng dữ liệu trước redesign; chỉ kết luận regression khi có cơ chế CSS/source và symptom đủ rõ. Admin mobile VA-018 không được gán là regression mới.
- Không thử thanh toán thật; payment statuses là fixture SQL, không chứng minh callback/signature/idempotency/payOS hoạt động. Không gọi rút tiền thật hay vận chuyển thật.
- Tier fixture có điều chỉnh aggregate đơn để đạt ngưỡng; ảnh order tiền lớn chỉ đánh giá trình bày, không làm báo cáo đối soát. Không sửa dữ liệu nghiệp vụ local.
- Chưa đầy đủ populated campaign, notification stream nhiều item, refund balance/history, mọi voucher usage/quota branch, đánh giá completed đủ entitlement và mọi admin dialog/dark theme. Account reviews có trong source, chưa được nghiệm thu visual toàn bộ.
- Một lượt script bổ sung ban đầu timeout vì tài khoản fixture đã chuyển admin nhưng harness còn tìm account menu customer; đã sửa harness và chạy lại phase bổ sung thành công. Đây là lỗi script kiểm toán, không dùng làm issue sản phẩm. Lượt probe độc lập sau đó không kết nối được API fixture đã dọn; đã thay bằng phép đo address trong schema mới và lưu `address-dom.json`.
- Trạng thái pageerror bằng0 trong219 capture chính không có nghĩa không lỗi network/visual. Không có broken image đã load trong các capture; ảnh lazy ở toàn trang không được mọi lượt ép load, vì vậy không coi đây là kiểm kê tuyệt đối mọi asset chưa xuất hiện.
- Không chạy lại build/tests vì không sửa source ứng dụng; kết quả100 test cũ chỉ là lịch sử. Script audit, báo cáo và ảnh là các file mới được phép tạo.
- Kiểm tra cuối bằng hash394 file source/public/test: không đổi. Git status cuối chỉ thêm các script QA/báo cáo ngoài working tree đã tồn tại. API chính3000, frontend5173 và dữ liệu preview được giữ để chủ dự án xem; API/schema kiểm toán được dọn.

**Dừng tại kiểm toán. Chưa sửa CSS/component/backend/Figma, chưa commit/push/merge.**
