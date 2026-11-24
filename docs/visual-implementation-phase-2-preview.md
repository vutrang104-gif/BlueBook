# BlueBook — Giai đoạn 2: preview layout desktop

Ngày thực hiện: 24/11/2026. **Đề xuất chọn B — Balanced. Chưa áp dụng vào production.**

Đã dựng A/B/C trên website thật bằng Playwright CSS injection, dùng cùng dữ liệu API động cho từng cặp so sánh. Source production giữ nguyên trạng thái giai đoạn 1; toàn bộ browser context chứa injection đã đóng. Các file CSS `.txt` trong bằng chứng chỉ để tái hiện thử nghiệm, không được import vào ứng dụng.

## 1. Điểm bắt đầu và tính toàn vẹn

- Branch `nguyentrang3`, HEAD `e0a0f04ec6a88a0bfbc50fd8bd21e6a43776c3a8`, trước và sau giữ nguyên.
- Đã đọc báo cáo audit, báo cáo giai đoạn 1, SiteLayout/Header, ApprovedHome, catalog, detail, cart/checkout, payment/success, AccountLayout/portal và các CSS container liên quan.
- Working tree vốn có nhiều thay đổi chưa commit; không reset hoặc ghi đè. [Git trước](../frontend/qa-artifacts/visual-phase-2/measurements/git-before.txt), [Git sau](../frontend/qa-artifacts/visual-phase-2/measurements/git-after.txt).
- SHA256 kiểm tra **1732 file** ứng dụng, assets, test, bằng chứng audit/giai đoạn 1 và báo cáo cũ: **0 file thay đổi**. [Baseline hashes](../frontend/qa-artifacts/visual-phase-2/measurements/baseline-hashes.json), [kết quả](../frontend/qa-artifacts/visual-phase-2/measurements/final-summary.json).
- Chỉ bổ sung báo cáo và bằng chứng giai đoạn 2. Không commit/push/merge, không sửa Figma, backend, API, nghiệp vụ hoặc database thật. Fixture regression dùng schema tạm riêng trên preview local, đã xóa; preview A/B/C đọc dữ liệu live local, không thay dữ liệu thành hardcode.

## 2. Layout audit: nguyên nhân và CSS có hiệu lực

VA-015 là vấn đề phân lớp layout, không phải browser zoom. Tại 1920 px, home cap 1122 để lại 399 px mỗi bên; shared content cap 1038 chỉ chiếm 54.1% viewport. Đổi riêng `--page-max-width` chưa đủ vì header/home/media query còn hardcode cap.

| Vai trò | Rule hiện có thực sự chi phối | Hệ quả |
|---|---|---|
| Page shell | `.site-shell` trong `approved-design.css`: page max 1038, gutter 42; `.wrap`/`.page-container` trong `site-shell.css` | Nhiều nhóm trang dùng cùng trần dù nhu cầu khác nhau |
| Header | `.site-shell .site-header .header-inner`: width/max-width 1122 | Header đứng yên từ 1122 đến 1920 |
| Home composition | `.approved-home-composition`: max-width 1122, overflow hidden | Nội dung và decorative field cùng bị giới hạn |
| Shared media | `@media(min-width:1200px)` trong `approved-design.css`: width min(1038, 100% − 84px) | Thắng thay đổi biến đơn lẻ ở các wrapper liên quan |
| Decorative field | `.hero-ribbon`, `.approved-categories::before` nằm trong composition; `.store-main` còn có clipping legacy | Wave/ribbon không thể trải ra viewport nếu chỉ tăng content cap |
| Catalog grid | `.site-shell .approved-catalog .book-grid`: 4 cột, breakpoint 900/600 | Grid và cover cần contract riêng khi tăng chiều rộng |
| Commerce/account | Các selector page-scoped trong `approved-account-commerce.css` | Có thể chuyển container riêng, không nên kéo toàn bộ form theo catalog |
| Portal | AccountModal dùng createPortal bên ngoài site shell; có customer-modal-theme riêng | Layout token không được lan vào theme portal |
| Footer | `.approved-footer` đã full-width; chỉ inner page-container hẹp | Giữ field full-width, đổi inner content theo phương án; không coi footer field là lỗi mới |

[Matched rules theo CSSOM, source path, media và computed result](../frontend/qa-artifacts/visual-phase-2/measurements/effective-rules.json). [Danh mục source rules](../frontend/qa-artifacts/visual-phase-2/measurements/source-layout-rules.txt). Mỗi capture còn có matched rules qua CDP và số đo thực; không suy luận chỉ từ tên stylesheet. Cascade hiện import `approved-design.css` sau site-shell/header/book-card; tiếp theo là approved-detail và approved-account-commerce.

Cần tách: page shell full viewport; decorative field full viewport có chủ đích; reading container; product grid; commerce columns; account sidebar/content. Ribbon và wave dùng asset SVG gốc làm background trong field riêng; không thay bằng screenshot Figma. Preview B/C gỡ clipping legacy trên main home; ở desktop composition không clip field. Horizontal featured carousel tiếp tục tự quản lý overflow của nó.

Không kéo giãn: wordmark/thỏ, icon, button/control, chân dung, sách minh họa, độ dài dòng văn bản, chiều rộng modal. Hero/catalog art dùng contain; placeholder catalog được giới hạn 156 px ở desktop B/C để tránh bìa giả bè theo card. Tỷ lệ category home vẫn `245:183:165:153:154:164`, không ép sáu card bằng nhau.

## 3. Proposal và CSS ownership

Các con số sau là đề xuất để duyệt. Chỉ Home/Catalog/header/footer tương ứng đã được render B/C; nhóm còn lại là nghiên cứu tác động, chưa đổi layout.

| Nhóm | Hiện tại trên desktop rộng | B đề xuất | C thử nghiệm | Trạng thái |
|---|---|---|---|---|
| Page shell | Full viewport | Full viewport | Full viewport | Giữ nguyên |
| Header | 1122 | 1440 | 1536 | Render trên Home/Catalog |
| Home composition | 1122 | 1440 | 1536 | Render |
| Catalog | 1038 | 1360, 4 cột | 1440, 5 cột; về 4 ở 1123–1280 | Render |
| Book Detail | 1038, gallery/content 510:482, gap36 | 1320; gallery có trần riêng, không scale cover-slot | Chưa chọn | Nghiên cứu; chưa đổi |
| Cart | 1038, list/summary 666:320, gap24 | 1200; summary khoảng320–360 | Chưa chọn | Nghiên cứu; chưa đổi |
| Checkout | 1038, 594:416, gap28 | 1200; form giới hạn dòng, totals khoảng416 | Chưa chọn | Nghiên cứu; chưa đổi |
| Payment Result | Card max760 | Giữ card760; shell commerce1200 | Chưa chọn | Nghiên cứu; chưa đổi |
| Order Success | 1038, 622:388, gap28 | 1200; banner field riêng | Chưa chọn | Nghiên cứu; chưa đổi |
| Account / Orders | 1038, sidebar268 | 1200; sidebar268, reading nội dung riêng | Chưa chọn | Nghiên cứu; chưa đổi |
| Reading text | Rải rác max-width riêng | Khoảng60–68ch; home copy395, catalog copy560 | Cùng nguyên tắc | Chỉ home/catalog đã render |
| Customer modal/portal | Width theo component, max viewport−32 | Giữ nguyên; theme độc lập container | Giữ nguyên | Regression |
| Footer background | Full-width | Full-width | Full-width | Giữ asset gốc |
| Footer inner | 1038 | 1440 | 1536 | Render trên Home/Catalog |
| Admin | Namespace riêng | Giữ nguyên | Giữ nguyên | Không áp dụng |

**Gutter và alignment:** trên 1122 px, header/home outer dùng tối thiểu24 px mỗi bên; catalog/footer inner tối thiểu32 px. Các container căn giữa cùng trục viewport, content cap riêng. Home heading/copy inset42 px trong composition, không dùng edge của artwork làm reading edge. Ở desktop đạt cap, heading home và catalog lệch khoảng2 px (x282 so x280 tại1920); ở1366 là x66 so x32. Đây là trade-off của các gutter trong preview, cần chốt optical inset khi triển khai chung; chưa tuyên bố mọi baseline chữ đã thẳng tuyệt đối giữa các route. Header/footer vẫn dùng cùng cap của từng phương án.

**Breakpoint:** thử nghiệm expansion chỉ từ1123 px; ở1122 giữ kích thước Figma hiện có. Dưới đó giữ breakpoint900/600 và gutter42/24/20 như baseline. Riêng aside upcoming có contract chia chữ/ảnh ở mọi viewport của B/C để không tái tạo VA-009. Mốc1122→1123 còn thay đổi inset và hero geometry; cần rà resize liên tục và chuyển tiếp mềm khi hiện thực hóa, không copy nguyên CSS injection thành hệ thống production.

**Typography:** giữ DM Sans/Playfair Display/Lora. Header64 px desktop, logo44×42, nav12.5 px, control và icon giữ cỡ hiện hành. Home H1 từ66 lên tối đa70(B)/74(C), line-height1.05; không scale body/nút theo H1. Catalog H1 từ39 lên tối đa44, line-height1.23. Body home17/22.95; catalog12/16.8; heading section32/1.3. Mobile giữ baseline50/1.08 cho home và30/1.25 cho catalog. Reading copy có max-width thay vì mở dài dòng vô hạn.

**Spacing:** giữ thang8/12/16/20/24/32, thêm khoảng section40 và optical inset42. Desktop home hero min-height460(B)/488(C), category min-height232, featured bottom40; catalog grid gap32×24. Không đổi tất cả spacing theo cùng hệ số.

**Ownership sau duyệt:** site-shell sở hữu vai trò container/gutter; site-header sở hữu header/logo/control; home composition sở hữu các field và section grid; catalog sở hữu collection/grid; detail và commerce/account sở hữu columns bên trong. Semantic theme của portal không sở hữu chiều rộng page. Nên sửa owner và loại rule hardcode xung đột ở file hiện có, không thêm stylesheet override vĩnh viễn hoặc blanket `!important`.

## 4. So sánh A/B/C bằng số đo và ảnh

[Trang xem ảnh](../frontend/qa-artifacts/visual-phase-2/index.html) · [Toàn bộ ảnh gốc](../frontend/qa-artifacts/visual-phase-2/screenshot-index.md) · [Computed styles/boxes/collision/image checks](../frontend/qa-artifacts/visual-phase-2/measurements/browser.json).

| Màn / viewport | A: width / gutter mỗi bên | B: width / gutter | C: width / gutter |
|---|---|---|---|
| home / 1920 | 1122 / 399 | 1440 / 240 | 1536 / 192 |
| home / 1536 | 1122 / 207 | 1440 / 48 | 1488 / 24 |
| home / 1440 | 1122 / 159 | 1392 / 24 | 1392 / 24 |
| home / 1366 | 1122 / 122 | 1318 / 24 | 1318 / 24 |
| home / 1122 | 1122 / 0 | 1122 / 0 | 1122 / 0 |
| home / 1024 | 1024 / 0 | 1024 / 0 | 1024 / 0 |
| home / 768 | 768 / 0 | 768 / 0 | 768 / 0 |
| home / 390 | 390 / 0 | 390 / 0 | 390 / 0 |
| home / 360 | 360 / 0 | 360 / 0 | 360 / 0 |
| catalog / 1920 | 1038 / 441 | 1360 / 280 | 1440 / 240 |
| catalog / 1536 | 1038 / 249 | 1360 / 88 | 1440 / 48 |
| catalog / 1440 | 1038 / 201 | 1360 / 40 | 1376 / 32 |
| catalog / 1366 | 1038 / 164 | 1302 / 32 | 1302 / 32 |
| catalog / 1122 | 1038 / 42 | 1038 / 42 | 1038 / 42 |
| catalog / 1024 | 940 / 42 | 940 / 42 | 940 / 42 |
| catalog / 768 | 720 / 24 | 720 / 24 | 720 / 24 |
| catalog / 390 | 350 / 20 | 350 / 20 | 350 / 20 |
| catalog / 360 | 320 / 20 | 320 / 20 | 320 / 20 |

Tại1920, home dùng58.4% viewport ởA,75%B,80%C; catalog54.1%A,70.8%B,75%C. Không dùng tỷ lệ này làm điểm thẩm mỹ; ảnh cho thấy B bớt cảm giác canvas nhỏ nhưng còn khoảng thở, C thoáng rộng hơn và làm minh họa lớn hơn.

| So sánh cần xem | Contact sheet |
|---|---|
| home A/B/C 1920 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/home-ABC-1920.jpg) |
| home A/B/C 1536 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/home-ABC-1536.jpg) |
| home A/B/C 1366 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/home-ABC-1366.jpg) |
| catalog A/B/C 1920 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/catalog-ABC-1920.jpg) |
| catalog A/B/C 1536 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/catalog-ABC-1536.jpg) |
| catalog A/B/C 1366 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/catalog-ABC-1366.jpg) |
| Home B / Figma1122 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/home-B-figma-1122.jpg) |
| Catalog B / Figma1122 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/catalog-B-figma-1122.jpg) |
| Header A/B/C | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/header-ABC-1920.jpg) |
| Footer A/B/C | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/footer-ABC-1920.jpg) |
| Home B tablet/mobile | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/home-B-responsive.jpg) |
| Catalog B tablet/mobile | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2/comparisons/catalog-B-responsive.jpg) |

ABC trong mỗi sheet cùng dữ liệu, viewport, tỷ lệ thu nhỏ; giữ file full-page và viewport gốc. Sheet responsive ghi rõ CSS width từng cột, không dùng để so kích thước tuyệt đối giữa các viewport. Đã xem trực quan 12 sheet đại diện và hai ảnh regression, không đưa toàn bộ ảnh vào context. Sheet header/footer và full home thể hiện các đường chuyển tiếp; footer field vốn đã full-width ởA.

Figma được đọc trực tiếp, session chỉ review: Home275:4601, Catalog275:6021, Header275:6020, Footer275:6019; đọc thêm các child heading/aside/art để lấy context đầy đủ. [Figma chính thức](https://www.figma.com/design/ye871BLzio8g0yv1D0kyNj/BlueBook--Reference-Reconstruction?node-id=0-1). Ảnh tham chiếu trong `figma-reference/`. Tại1122, B giữ geometry/catalog grid chính; aside có vùng chữ/ảnh khác baseline để tránh collision. Catalog vẫn còn các sai khác audit ngoài scope (nền, taxonomy/category shape, backdrop card); không sửa chúng để làm ảnh giống hơn. Dữ liệu sách thật có7 sách, phần lớn thiếu bìa, khác8 sách mẫu Figma; không hardcode giá/tên/review/ảnh để che khác biệt.

**Màn hình đầu tiên:** tại1920 hero bottom A474/B524/C552; featured-row top A848.97/B936.38/C964.38. Tại1536×864, B/C chưa đưa featured vào fold đầu; cả ba vẫn thấy hero/category. Mở rộng ngang không tự tăng lượng sách xuất hiện ngay đầu Home. Trên catalog1920, grid top A529.78/B558.59/C578.59; B thấy4 card/hàng, C5. B giữ nhịp4 cột phù hợp page size8 hiện có; C có hàng cuối ngắn hơn. Đây là trade-off thực, không tuyên bố B/C thắng mọi tiêu chí.

## 5. Responsive, collision và regression

Đã render đủ **9 viewport CSS**:1920×1080,1536×864,1440×900,1366×768,1122×900,1024×768,768×1024,390×844,360×800. Edge headless/Playwright, DPR1, visualViewport scale1; đợi font và ảnh trước đo. Tổng54 capture A/B/C, ảnh full/viewport và crop footer; 58 capture regression riêng. Số lượng ảnh không thay tiêu chí đánh giá.

- Toàn bộ54 preview có scrollWidth bằng viewport; không có pageerror, ảnh đã load bị hỏng hoặc ảnh `object-fit:fill` sai tỷ lệ phát hiện bằng detector.
- Detector lưu bounding box hero/art/banner/grid, typography, line-height, gap, padding, gutter, first-fold và ancestor clipping. Nó không phân tích pixel alpha của PNG/SVG: box giao nhau trong banner organic không tự đồng nghĩa chữ bị che. Các offer/rewards còn overlap box như baseline; đã xem ảnh để phân biệt composition chủ ý, không tự sửa phát hiện khác.
- **VA-009:** ở1024 baseline h2/img upcoming giao box125.53×57.5 px; B/C chiều giao ngang0. Ở1920 baseline giao71×62.5, B/C0. Hợp đồng grid tách hai vùng, không chỉ dùng z-index hoặc che overflow. B/C không còn giao box upcoming ở cả9 viewport.
- Desktop B/C decorative field home thoát cap; main không clip artwork phía trên. Detector còn ghi nhận ảnh ngoài vùng nhìn của horizontal carousel ở một số size: đây là scrolling cục bộ chủ ý. Dưới1123, composition clip legacy vẫn theo baseline; không tuyên bố đã chuẩn hóa toàn bộ clipping tablet/mobile.
- Không thay tỷ lệ asset hoặc root SVG, không dùng screenshot Figma làm UI. Các static assets giữ SHA256; ảnh dynamic vẫn theo API.

| Phát hiện giai đoạn1 | Regression thực tế |
|---|---|
| VA-001 | Logo transform none, box nằm trong slot trên9 viewport |
| VA-002 | No-image cover nằm trong gallery, child lấp đúng slot; không tràn trang |
| VA-003 | Ba label nằm trên input; focus trong dialog, Tab/Shift+Tab, Escape, scroll lock được kiểm tra |
| VA-004 | Saved address không có pseudo artwork legacy; tên/điện thoại/địa chỉ dài và thao tác còn đủ |
| VA-012 | Icon active rgb(17,21,65), NavLink/aria-current giữ nguyên |
| VA-019 | Customer modal/control DM Sans; admin modal Inter, không có customer theme |

[Regression summary](../frontend/qa-artifacts/visual-phase-2/regression/measurements/summary.json), [ảnh và computed](../frontend/qa-artifacts/visual-phase-2/regression/measurements/browser.json), [so sánh geometry route ngoài scope](../frontend/qa-artifacts/visual-phase-2/regression/measurements/layout-contracts.json).

Geometry của detail/profile/addresses/membership/orders không đổi khi inject B/C ở9 viewport. Cart, checkout, payment-result (error không có orderId), order-success với COD fixture được kiểm tra B ở1920/1122/360; modal admin ở1440. Payment card chưa được thử đủ paid/pending/failed trong đợt này; nghiên cứu source và bằng chứng audit gốc, không coi error state là coverage đầy đủ cho nghiệp vụ thanh toán. Không áp layout mới lên nhóm này.

`node --test frontend/tests/*.spec.cjs`: **100 pass,0 fail** ([log](../frontend/qa-artifacts/visual-phase-2/measurements/frontend-tests.log)). `npm run build`: backend Nest + frontend TypeScript/Vite **thành công** ([log](../frontend/qa-artifacts/visual-phase-2/measurements/build.log)); còn cảnh báo bundle lớn hiện hữu. `git diff --check` qua, có nhắc LF/CRLF. Không chạy backend test suite bổ sung vì không sửa backend/API. Test pass không thay phần xem ảnh nêu trên.

## 6. Đề xuất và quyết định cần duyệt

**Chọn B làm hướng triển khai.** Trên1920/1536, B giữ được pastel, organic shapes, thứ tự nội dung và tỷ trọng chữ/ảnh; mở field và collection mà không biến các control thành bản phóng to. Ở1366 B đã đủ rộng, C chủ yếu tăng artwork/chiều cao, chưa tạo lợi ích rõ cho Home. Catalog B giữ4 cột/page size8 và khoảng thở; C hữu ích nếu ưu tiên nhiều sản phẩm mỗi hàng, đổi lại5 cột cần xem lại pagination/density. A tiếp tục làm đối chứng và vẫn là source hiện hành.

Cần chủ dự án chọn A/B/C; nếu chọn B, cần đồng ý trade-off hero cao hơn và featured xuống thấp hơn, giữ4 cột hay ưu tiên5, cùng optical inset ở desktop trung gian. Không tự gộp B-home/C-catalog vào phương án mới chưa render. Các kích thước detail/commerce/account mới trong bảng là định hướng cho đợt triển khai được duyệt sau này, không phải kết quả đã nghiệm thu.

## 7. Kế hoạch sau phê duyệt

1. Chốt role tokens trong `site-shell.css`/`approved-design.css`: page shell, header, home, collection, reading, commerce, account; thay hardcode1038/1122 và media override xung đột tại owner. Không đổi semantic theme của portal.
2. Tách decorative field/content trong `HomePage.tsx` và `components/home/ApprovedHome.tsx`; giữ asset/callsite/thứ tự và bất đối xứng category. Loại scope clipping legacy trên `.store-main` bằng rule thuộc owner rõ ràng; carousel giữ overflow riêng.
3. Áp header/footer contract ở `SiteLayout.tsx`, `SiteHeader.tsx`, `site-header.css`; bỏ cap trùng trong approved-design. Giữ logo fitting và mobile disclosure đã nghiệm thu.
4. Áp collection contract trong `BooksPage.tsx`/approved-design; giữ dữ liệu, tìm kiếm, lọc, paging; giới hạn cover art/fallback riêng với card. Không sửa VA-005–008 nếu chưa được duyệt.
5. Rà resize quanh600/900/1100/1122/1123/1200/1280, có dữ liệu ít/nhiều, tên dài, campaign active/fallback; đo collision/alpha thực khi cần. Làm mượt bước chuyển1122 trước nghiệm thu production.
6. Chỉ sau duyệt phạm vi tiếp theo mới đổi `approved-detail.css`, `approved-account-commerce.css`, Cart/Checkout/Payment/Success/Account. Giữ cover-slot, sidebar/control, reading width và portal riêng. Không áp Admin hoặc membership redesign.
7. Regression bắt buộc:9 viewport, header/menu/search/cart/auth; Home art/transition/VA-009; catalog paging/search/filter/BookCard; sáu lỗi giai đoạn1; cart/checkout dài; payment các state; orders; admin portal. Build/test và xem ảnh cùng dữ liệu trước/sau, không coi không tràn là đủ.

## 8. Dọn thử nghiệm và bàn giao

Injection chỉ tồn tại trong browser context đã đóng; không có stylesheet thử nghiệm import vào frontend/src. Harness tạm dưới frontend đã được xóa sau chạy; mã tái hiện và CSS chỉ lưu trong thư mục bằng chứng. Không đụng vào audit/giai đoạn1. Schema fixture còn0; frontend5173/API3000 trả200 ([cleanup](../frontend/qa-artifacts/visual-phase-2/measurements/cleanup.json)).

Có thể tái hiện preview từ repo root bằng `node frontend/qa-artifacts/visual-phase-2/measurements/reproduce-preview.cjs` khi dịch vụ local đang chạy; thao tác này chụp lại bằng chứng giai đoạn2, không áp CSS production. Mã đo CSSOM và tạo sheet cũng được lưu cạnh nó. Không cần giữ nhiều layout trong production.

**VA-015: đã nghiên cứu và có preview, chưa triển khai chính thức/chưa đóng phát hiện.** Source production vẫn ở trạng thái đã nghiệm thu giai đoạn1. Dừng để chủ dự án chọn phương án.
