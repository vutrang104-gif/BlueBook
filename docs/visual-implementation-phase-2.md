# BlueBook — Giai đoạn 2: Balanced chính thức

Ngày thực hiện: 24/11/2026. **Đã triển khai production local phương án Balanced và xử lý VA-005, VA-006, VA-007, VA-008, VA-009, VA-015 trong phạm vi được duyệt.** Ứng dụng tiếp tục chạy tại http://localhost:5173, API local3000. Dừng để chủ dự án nghiệm thu thực tế.

## 1. Working tree và phạm vi

Branch trước/sau `nguyentrang3`; HEAD `e0a0f04ec6a88a0bfbc50fd8bd21e6a43776c3a8`. Không commit, push, merge hoặc reset. Giữ các thay đổi giai đoạn1 và preview đã nghiệm thu. [Git trước](../frontend/qa-artifacts/visual-phase-2-final/measurements/git-before.txt), [Git sau](../frontend/qa-artifacts/visual-phase-2-final/measurements/git-after.txt).

Đợt này thay9 file ứng dụng, thêm11 SVG gốc Figma và script QA. So sánh với snapshot **2021 file** lúc bắt đầu: **1885 file được bảo toàn**, gồm backend, test hiện có, assets cũ, báo cáo và bằng chứng audit/giai đoạn1/preview. [Integrity](../frontend/qa-artifacts/visual-phase-2-final/measurements/integrity.json), [patch chỉ riêng đợt này](../frontend/qa-artifacts/visual-phase-2-final/measurements/incremental-source.patch). Git diff so HEAD còn chứa thay đổi từ các giai đoạn trước, không dùng nó làm danh sách thay đổi của riêng giai đoạn2.

Không sửa backend/API/nghiệp vụ, Admin, account navigation, membership hoặc payment composition. Không áp các ứng viên1320/1200 vào nội dung Detail/Commerce/Account. Header/footer dùng chung thay đổi có chủ ý theo contract đã duyệt. BookCard related nhận palette mới có chủ ý, geometry giữ nguyên.

## 2. Layout contract đã thực hiện

| Vai trò | Contract production | Owner |
|---|---|---|
| Page shell | Full viewport; page-width1038 cũ tiếp tục phục vụ các route ngoài scope | `site-shell.css`, approved theme |
| Header | Max1440; desktop64px; logo44×42 và icon giữ nguyên cỡ | `.site-shell .site-header .header-inner` trong `approved-design.css` |
| Home composition | Max1440, ở giữa full-width field | HomePage / `.approved-home-field`, `.approved-home-composition` |
| Decorative field | Ribbon gốc ở field ngoài content cap; wave theo100vw; main Home không clip field | `.hero-ribbon`, `.approved-categories::before` |
| Reading container | Max1360, cùng reading edge cho brand/hero/heading/catalog/footer text | Các role token trong `site-shell.css` |
| Catalog collection | Max1360;4 cột desktop,3 ở tablet,2 ở mobile | `.approved-catalog .wrap`, `.book-grid` |
| Footer inner | Max1440, padding theo reading edge; shoreline background full viewport | `.approved-footer>.page-container` |
| Portal | Giữ theme/width/control riêng của giai đoạn1; không nhận page sizing | AccountModal/customer-modal-theme giữ nguyên |

Gutter reading là `clamp(20px,3.7433vw,42px)` trước khi đạt cap1360. Trừ chrome edge của cap1440 để suy ra inset bên trong header/home/footer. Nhờ cùng công thức, ở1366 reading edge x42 cho cả brand/Home/Catalog/footer, thay chênh lệch x66/x32 của preview. Artwork có vị trí riêng, không bắt nó trùng trục chữ.

Không có bước bật layout mới tại1123. Container tăng theo chiều rộng khả dụng liên tục, chạm cap riêng rồi dừng. Bỏ media hardcode width1038 đang đè storefront; không đổi `--page-max-width` chung thành1360 cho mọi route.

**Hero/density:** giữ min-height410px trên desktop, art429×446 contain, top tương đối−18px; H1 fluid60–70, không scale icon/nút/body đồng loạt. Bản preview B cao460px không được copy vào production. Fallback tiêu đề ngắn dùng hai vùng chữ/ảnh; API title trên64 ký tự dùng variant bố cục: heading toàn hàng, CTA và art ở hai ô riêng bên dưới. Không cắt tiêu đề, không giấu bằng overflow/z-index; banner có thể tăng chiều cao theo nội dung thật.

**Header responsive:** chuyển sang bố cục2 hàng ở≤740px, trước khi row desktop hết chỗ. Menu/search/tài khoản/thông báo/cart/rewards vẫn giữ chức năng. Phát hiện tràn tại601 trong lượt resize đầu đã được xử lý bằng breakpoint của chính header, không che overflow trang. Các reflow900/600 của nội dung vẫn phục vụ tablet/mobile; không tuyên bố page height liên tục qua mọi reflow, nhưng1122→1123 không có bước nhảy lớn.

## 3. Trạng thái phát hiện và xử lý nguyên nhân

| ID | Trạng thái | Thay đổi và bằng chứng |
|---|---|---|
| VA-015 | Đã xử lý | Cap theo role, background/content tách lớp; reading edge chung; xem6 cặp ảnh desktop và số đo bên dưới |
| VA-009 | Đã xử lý | Upcoming dùng Grid chia chữ/ảnh; title dài có reading row riêng; fallback/active/scheduled-long đều không giao box. [Crop1024](../frontend/qa-artifacts/visual-phase-2-final/comparisons/VA-009.jpg), [active/long](../frontend/qa-artifacts/visual-phase-2-final/comparisons/campaign-active-long.jpg), [mobile long](../frontend/qa-artifacts/visual-phase-2-final/comparisons/campaign-mobile-long.jpg) |
| VA-005 | Đã xử lý | Chỉ catalog shell đổi surface trắng; hero pastel giữ nguyên. Detail và các route khác giữ nền riêng. [Crop005–008](../frontend/qa-artifacts/visual-phase-2-final/comparisons/VA-005-008.jpg) |
| VA-006 | Đã xử lý | Thêm slot `.catalog-hero-ribbon`, asset node275:6024 gốc100×160, contain; vị trí x0/y56 tương đối hero (y120 toàn trang desktop). [Figma1122](../frontend/qa-artifacts/visual-phase-2-final/comparisons/catalog-figma-1122.jpg) |
| VA-007 | Đã xử lý |7 organic SVG gốc275:6033/6039/6043/6047/6051/6055/6059 làm field riêng sau semantic button; active mask giữ silhouette, focus-visible navy2px, API category/label/slug giữ nguyên. [Crop](../frontend/qa-artifacts/visual-phase-2-final/comparisons/VA-005-008.jpg) |
| VA-008 | Đã xử lý | Presentation variants lavender/peach/mint/cream dùng4 backdrop gốc; vị trí collection chọnvariant, không random hoặc mapID. Catalog dùng offset trang+index; related/Home caller truyền index. [Palette](../frontend/qa-artifacts/visual-phase-2-final/comparisons/catalog-before-after-1920.jpg) |

Variant có thể đổi khi sách đổi vị trí sau lọc/sắp xếp, vì đây là nhịp trình bày collection, không phải thuộc tính nhận diện sách. Reload cùng query/trang giữ cùng variant. Ảnh bìa thật, giá/tên/tác giả/review/stock/availability tiếp tục từ API; thiếu ảnh vẫn là placeholder có dữ liệu sách, không thay bằng bìa mẫu Figma. Fallback vertical giới hạn162px để không bè khi card rộng hơn.

Đã lấy context/screenshot trực tiếp từ [Figma chính thức](https://www.figma.com/design/ye871BLzio8g0yv1D0kyNj/BlueBook--Reference-Reconstruction?node-id=0-1), đọc các child node cần thiết. Home/header/footer đối chiếu các frame275:4601/6020/6019 đã có ở preview; catalog275:6021 và các child ribbon/category/card được đọc lại. Không chỉnh Figma. [Danh sách SVG mới và root dimensions/hash](../frontend/qa-artifacts/visual-phase-2-final/measurements/new-assets.json), [11 asset HTTP200](../frontend/qa-artifacts/visual-phase-2-final/measurements/asset-http.json).

## 4. CSS ownership và rule đã thay thế

| File | Thay đổi trong đợt này |
|---|---|
| `frontend/src/site-shell.css` | Role tokens chrome/home/collection, gutter, reading edge/inset; giữ page-width ngoài scope |
| `frontend/src/approved-design.css` | Thay cap header/home/footer; collection width riêng; bỏ width1038 media override; full-width wave; sửa upcoming contract và long-title variant; catalog white/ribbon/category fields; cover lấy backdrop variant; gutter responsive cùng trục |
| `frontend/src/customer-experience.css` | Giới hạn root scroll-snap/clip legacy vào cinematic-home; không áp lên ApprovedHome |
| `frontend/src/pages/HomePage.tsx` | Tách decorative field/ribbon khỏi composition cap, giữ nội dung và dữ liệu động |
| `frontend/src/components/home/ApprovedHome.tsx` | Chuyển ribbon ra field owner; fallback title wrap tự nhiên; class long-title; truyền presentation theo vị trí |
| `frontend/src/pages/BooksPage.tsx` | Ribbon slot, organic category field và presentation theo page offset; giữ API/search/filter/paging |
| `frontend/src/components/books/BookCard.tsx` | Presentation prop/helper và data attribute; giữ nghiệp vụ/cấu trúc data/CTA |
| `frontend/src/components/books/book-card.css` | Owner của4 token backdrop variant |
| `frontend/src/components/BookDetail.tsx` | Chỉ truyền presentation cho related BookCard; cover-slot giai đoạn1 không đổi |

Không thêm stylesheet override tổng hợp hoặc `!important`. Không dùng global overflow để che lỗi. File `site-header.css`, `approved-detail.css`, AccountModal/Nav/Admin không bị sửa trong đợt này.

Một xung đột được tìm thấy khi test login: root `scroll-snap-type:y mandatory` legacy nhắm mọi `.store-main`, nhưng ApprovedHome không còn cinematic snap section. Khi recommendations xuất hiện sau login, trang bị kéo xuống, cản quay lại header. Rule được giới hạn vào `.cinematic-home`, đúng owner cũ; ApprovedHome trở về document flow. Đã kiểm tra login/header search/navigation sau sửa; đây là xử lý layout/Home legacy trong phạm vi, không thay auth hoặc modal lifecycle. [Root scroll/navigation check](../frontend/qa-artifacts/visual-phase-2-final/measurements/navigation.json).

## 5. Số đo trước/sau và ảnh

[Mở gallery](../frontend/qa-artifacts/visual-phase-2-final/index.html) · [Ảnh gốc theo viewport](../frontend/qa-artifacts/visual-phase-2-final/screenshot-index.md) · [Computed styles/boxes](../frontend/qa-artifacts/visual-phase-2-final/measurements/browser.json) · [Matched CSS/source](../frontend/qa-artifacts/visual-phase-2-final/measurements/effective-rules.json).

Ảnh trước sao chép từ phương án A của preview, không ghi đè bản gốc; SHA256 bản sao khớp nguồn trong `measurements/pairs.json`. Cùng dữ liệu guest live local,7 sách/3 category thật; fixture stress riêng không trộn vào các cặp desktop. Contact sheet cùng viewport dùng cùng tỷ lệ hiển thị, còn full PNG giữ kích thước gốc.

| Viewport | Home width trước→sau | Catalog width trước→sau | Reading edge Home/Catalog sau |
|---|---|---|---|
| 1920×1080 | 1122.0→1440.0 | 1038.0→1360.0 | 280.00 / 280.00 |
| 1536×864 | 1122.0→1440.0 | 1038.0→1360.0 | 88.00 / 88.00 |
| 1440×900 | 1122.0→1440.0 | 1038.0→1356.0 | 42.00 / 42.00 |
| 1366×768 | 1122.0→1366.0 | 1038.0→1282.0 | 42.00 / 42.00 |
| 1122×900 | 1122.0→1122.0 | 1038.0→1038.0 | 41.98 / 42.00 |
| 1024×768 | 1024.0→1024.0 | 940.0→947.3 | 38.33 / 38.33 |
| 768×1024 | 768.0→768.0 | 720.0→710.5 | 28.73 / 28.75 |
| 390×844 | 390.0→390.0 | 350.0→350.0 | 20.00 / 20.00 |
| 360×800 | 360.0→360.0 | 320.0→320.0 | 20.00 / 20.00 |

Ở1920: Home1440/gutter240; collection1360/gutter280; header/footer outer1440 nhưng brand/footer heading inset40 nên reading edge cũng280. Ở1536 reading edge88; ở1366 là42. Hero bottom vẫn474; featured-row top tại1536 là843.38 (baseline848.97, preview B936.38), tại1366 là848.97 (baseline848.97, preview B936.38). Không đẩy sách xuống chỉ để hero lớn hơn; cũng không ép featured hoàn chỉnh vào fold768px.

Transition1122→1123: width tăng1px, hero height không nhảy; xem `final-summary.json`. Không có breakpoint1123 để bật desktop mở rộng. Đo thêm17 mẫu header, gồm736–744 để xác nhận điểm reflow740 không tạo overflow/collision giữa control.

| Nhóm ảnh | Liên kết |
|---|---|
| home trước/sau 1920 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/home-before-after-1920.jpg) |
| home trước/sau 1536 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/home-before-after-1536.jpg) |
| home trước/sau 1366 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/home-before-after-1366.jpg) |
| catalog trước/sau 1920 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/catalog-before-after-1920.jpg) |
| catalog trước/sau 1536 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/catalog-before-after-1536.jpg) |
| catalog trước/sau 1366 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/catalog-before-after-1366.jpg) |
| Home/Figma1122 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/home-figma-1122.jpg) |
| Catalog/Figma1122 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/catalog-figma-1122.jpg) |
| Home tablet/mobile | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/home-responsive.jpg) |
| Catalog tablet/mobile | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/catalog-responsive.jpg) |
| Crop VA005–008 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/VA-005-008.jpg) |
| Crop VA009 | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/VA-009.jpg) |
| Header/footer và shoreline | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/header-footer.png) |
| Campaign active/long | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/campaign-active-long.jpg) |
| Campaign long mobile | [Mở ảnh](../frontend/qa-artifacts/visual-phase-2-final/comparisons/campaign-mobile-long.jpg) |

Đã xem các sheet đại diện và crop bất thường, không dùng test pass thay xem ảnh. Tại1122 vẫn giữ typeface/pastel/art/organic/order; reading edge thống nhất có thể khác tọa độ chữ riêng lẻ trong Figma (Home H1 từ khoảng67 về42). Đây là tinh chỉnh alignment đã được yêu cầu, không tuyên bố pixel-perfect toàn trang. Hình hero giữ429×446 và vị trí x349/y46 tại1122.

## 6. Nghiệm thu tự động và regression

Browser Microsoft Edge headless/Playwright, DPR1, visualViewport scale1. Đã kiểm tra đủ1920×1080,1536×864,1440×900,1366×768,1122×900,1024×768,768×1024,390×844,360×800; đợi font/ảnh trước đo. Các mẫu campaign/control bổ sung ghi rõ viewport trong artifact.

- 18 capture Home/Catalog production,110 mẫu resize từng pixel quanh600/900/1100/1122/1123/1200/1280, thêm17 mẫu header. Không tràn document hoặc collision h2/art upcoming trong bộ kiểm tra. [Resize data](../frontend/qa-artifacts/visual-phase-2-final/measurements/resize.json), [header](../frontend/qa-artifacts/visual-phase-2-final/measurements/header-resize.json).
- Campaign active/fallback qua API thật trong schema tạm; title dài107 ký tự, scheduled/reminder CTA, kiểm tra9 viewport và các điểm trung gian. H2 và art không giao box; title dài đọc đủ, vùng CTA riêng. [Flow summary và số đo](../frontend/qa-artifacts/visual-phase-2-final/flows/measurements/summary.json).
- Thêm12 category nhãn dài và12 sách fixture để kiểm tra nhiều category/paging, thiếu bìa và dữ liệu dài. UI search/filter/pagination và variant ổn định qua reload được kiểm tra ở1920/1122/768/390/360. Không thêm taxonomy/sách fixture vào database thật.
- Kiểm tra local login, header search, catalog search/filter/paging, add-to-cart, đóng mini-cart rồi mở giỏ, account menu/Escape, notification control, mobile menu/Escape, rewards link, Home category anchor và book detail navigation. Không test OAuth Google bên ngoài hoặc chi thưởng.
- **57 trường hợp geometry nội dung ngoài scope khớp baseline**, gồm Detail/Account/Orders/Membership9 viewport và Cart/Checkout/Payment error/Order Success ở1920/1122/360. Header/footer có thay đổi được duyệt nên không tính chúng là body regression. [Comparison](../frontend/qa-artifacts/visual-phase-2-final/regression/measurements/layout-contracts.json).
-58 capture regression riêng, không có pageerror. Admin thêm sách vẫn Inter, không có customer theme. Không test toàn bộ state nghiệp vụ payment trong đợt UI này.

| Phát hiện giai đoạn1 | Kết quả regression |
|---|---|
| VA-001 | Logo transform none, nằm trong slot; nguyên asset gốc |
| VA-002 | Cover slot/fallback nằm trong gallery, không tràn viewport |
| VA-003 |3 label trên3 input, Tab/Shift+Tab trong dialog, Escape và scroll lock hoạt động |
| VA-004 | Saved address không có pseudo artwork cũ; tên/phone/address dài/thao tác hiển thị |
| VA-012 | Icon active navy rgb(17,21,65); navigation không đổi |
| VA-019 | Customer modal/input DM Sans; Admin modal Inter, không nhận customer theme |

[Regression summary](../frontend/qa-artifacts/visual-phase-2-final/regression/measurements/summary.json), [ảnh và styles](../frontend/qa-artifacts/visual-phase-2-final/regression/measurements/browser.json).

**Build/test cuối:** `npm run build` thành công backend Nest + frontend TypeScript/Vite; `node --test frontend/tests/*.spec.cjs` **100 pass,0 fail**. [Build log](../frontend/qa-artifacts/visual-phase-2-final/measurements/build.log), [test log](../frontend/qa-artifacts/visual-phase-2-final/measurements/frontend-tests.log). Vite vẫn cảnh báo chunk lớn hiện hữu; không đổi dependency để xử lý ngoài scope. `git diff --check` qua, có thông báo LF/CRLF. Không chạy backend test suite bổ sung vì không sửa backend/API; browser fixture sử dụng API production local trong schema riêng.

## 7. Khác biệt còn tồn tại và bàn giao

- Live có7 sách/3 category, nhiều sách thiếu ảnh, khác dữ liệu mẫu Figma; không giả bìa/review hoặc bỏ danh mục thật. Category không có illustration tương ứng dùng icon fallback, shape vẫn organic.
- Title campaign rất dài làm banner và hero tăng chiều cao theo nội dung; variant mới tận dụng toàn hàng cho title, không cắt chữ để giữ chiều cao giả. Mốc410px là min-height cho dữ liệu thông thường.
- Thẻ featured horizontal giữ contract190px hiện hữu; tên cực dài vẫn có giới hạn bố cục đã ghi nhận ở giai đoạn1. Đợt này không redesign toàn bộ typography/height của card horizontal ngoài presentation được duyệt.
- Không đóng các phát hiện audit khác về membership/payment/account/mobile navigation hoặc Admin. Không áp ứng viên Detail1320/Commerce1200/Account1200.
- Asset PNG có transparency nên box overlap detector không tương đương pixel overlap; đã xem ảnh để phân biệt artwork chủ ý với chữ bị che. Carousel cục bộ có clipping chủ ý; không tuyên bố toàn website hết mọi clipping chỉ từ scrollWidth.

Không còn quyết định chặn triển khai trong phạm vi Balanced đã chọn. Nếu muốn chuẩn hóa illustration cho category taxonomy thật hoặc mở rộng presentation/card typography sau này, cần scope riêng; không tự làm trong đợt này.

Đã xóa schema fixture, đóng browser context và dọn harness tạm; chỉ giữ mã QA/bằng chứng cần truy xuất. [Cleanup/health](../frontend/qa-artifacts/visual-phase-2-final/measurements/cleanup.json), [tổng kết](../frontend/qa-artifacts/visual-phase-2-final/measurements/final-summary.json). Backend/API và dữ liệu thật không đổi; báo cáo/ảnh audit, giai đoạn1 và preview A/B/C không bị ghi đè. Ứng dụng giữ chạy tại localhost để nghiệm thu. **Dừng trước giai đoạn tiếp theo.**
