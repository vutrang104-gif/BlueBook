# Đồng bộ Customer Book Detail với Figma

Nguồn thiết kế: [Customer / 02 Chi tiết sách — node 211:217](https://www.figma.com/design/XYa6jLbX34JpHahD6GeIjI/BlueBook-%E2%80%94-Account-Membership?node-id=211-217).

Đã đọc trực tiếp design context, screenshot và metadata qua tích hợp Figma; đọc thêm context header 211:218. Không sửa file Figma.

## Các file đã kiểm tra

- Route: `frontend/src/App.tsx`, `frontend/src/pages/BookDetailPage.tsx`.
- Nội dung, ảnh, nút mua: `frontend/src/components/BookDetail.tsx`.
- Đánh giá, điều kiện mua/sửa: `frontend/src/components/Reviews.tsx`, `frontend/src/services/api.ts`, `frontend/src/types/app.ts`; đối chiếu truy vấn public loại review ẩn trong `backend/src/modules/reviews/reviews.service.ts`.
- Dữ liệu sách/gợi ý: `frontend/src/services/books.ts`, `frontend/src/types/book.ts`, `frontend/src/components/books/BookCard.tsx`, `backend/src/modules/books/books.service.ts`.
- Cart và giới hạn tồn kho: `frontend/src/features/store/StoreContext.tsx`, `frontend/src/features/store/cartState.ts`, `frontend/src/components/CartDrawer.tsx`.
- Shell và CSS: `frontend/src/components/layout/SiteHeader.tsx`, `frontend/src/components/layout/SiteLayout.tsx`, `frontend/src/main.tsx`, `frontend/src/book-detail.css`, `frontend/src/styles.css`, `frontend/src/customer-experience.css`, `frontend/src/cinematic-home.css`, `frontend/src/account-ui.css`, `frontend/src/qa-fixes.css`.
- Kiểm tra dependency hiện có trong `frontend/package.json`, asset manifest `ACCOUNT-UI-ASSETS.md` và test frontend hiện có. Dùng React, CSS, Inter, Lucide và các component đang có; không thêm dependency.

## Chính xác các file thay đổi trong task này

| File | Thay đổi |
| --- | --- |
| `frontend/src/components/BookDetail.tsx` | Bố cục hero, gallery, purchase card, giới thiệu mở/thu gọn, thông tin và đánh giá cạnh nhau; vẫn dùng dữ liệu và callback thật |
| `frontend/src/components/Reviews.tsx` | Presentation cho Book Detail, summary/card ngang, xem thêm/phân trang qua API hiện có, chặn phản hồi cũ; tránh lặp review của chính khách hàng |
| `frontend/src/pages/BookDetailPage.tsx` | Chặn related response cũ; không hiển thị sách cũ khi ID route đổi; remount nội dung theo sách |
| `frontend/src/components/layout/SiteHeader.tsx` | Marker route Book Detail và asset header đúng Figma; giữ các handler điều hướng/auth/dropdown/cart |
| `frontend/src/components/layout/SiteLayout.tsx` | Chọn class footer riêng cho Book Detail |
| `frontend/src/main.tsx` | Import stylesheet có phạm vi riêng |
| `frontend/src/book-detail-figma.css` | File mới: geometry, màu, typography, border/radius và responsive cho riêng trang này |
| `frontend/public/book-detail-assets/cart-background.svg` | Asset mới, export nguyên bản Figma, 249 bytes, 30×30 |
| `frontend/public/book-detail-assets/cart-icon.svg` | Asset mới, export nguyên bản Figma, 643 bytes, 22×22 |
| `frontend/tests/bookDetail.spec.cjs` | File mới: 8 regression test cho tương tác và phản hồi API đến muộn, không dùng browser |
| `BOOK-DETAIL-FIGMA-SYNC.md` | Báo cáo này |

Hai asset brand được tái sử dụng từ `frontend/public/account-assets/headerimgProperty1Ellipse1.svg` và `headerimgProperty1CiBookOpen.svg`: đã so SHA-256 với export từ node này và trùng hoàn toàn. Không thay đổi chúng.

## Những khác biệt bố cục đã sửa

| Hạng mục | Thiết kế đã đọc / mục tiêu CSS |
| --- | --- |
| Canvas desktop | 1440×1024, nền #f7f8f6 |
| Nội dung | Max-width 1280px; ở desktop 1440px bắt đầu x=80, breadcrumb y=102 |
| Hero | Một card chung, nominal 1280×518, border #dce5ec, radius 16px, shadow nhẹ |
| Hai cột | Gallery : thông tin theo tỷ lệ 438 : 842, có divider; thay bố cục hai card rời |
| Bìa | Khung 246×344, ảnh thật object-fit contain; thay vùng ảnh cao 560px |
| Gallery | Nhãn/counter và thumbnail 72×64, khoảng cách 20px; giữ chọn ảnh, mũi tên và tự chuyển ảnh 5 giây |
| Tiêu đề/metadata | Inter 25px bold; category pill; tác giả, số sao và tổng review thật |
| Mua sách | Purchase card nền #f8fafc, radius 12px; giá 21px, stock pill; quantity 134×42, nút cao 46px/radius 10px |
| Giới thiệu | Card ngắn trong cột thông tin, mở được toàn bộ mô tả bằng Xem thêm |
| Trust strip | Dải gọn theo thiết kế, thay danh sách benefit lớn |
| Hàng dưới | Thông tin sách và review cạnh nhau theo tỷ lệ 322 : 934, gap 24px, card min-height 188px |
| Review | Summary bên trái, tối đa ba card public ban đầu; đọc thêm/phân trang bằng API hiện có |
| Shell | Header pill gradient cao 54px và footer navy min-height 80px, chỉ trên route Book Detail |

Các số đo là mục tiêu từ design context/metadata, chưa phải phép đo ảnh render của trình duyệt. Height dùng min-height và flow tự nhiên để không cắt nội dung động.

## Logic và tương tác

- Giữ route `/books/:id` và component hiện có. Sách, author/category, giá, stock, mô tả, cover/gallery và related đều từ API hiện có.
- Giữ auth, cart store/localStorage, giới hạn quantity/tồn kho, sự kiện view/add_to_cart và cơ chế xác thực giá/tồn kho ở checkout.
- Không đổi cách tính giá. Book Detail hiển thị `book.price`; VIP, promotion/voucher và giá cuối cùng vẫn do luồng quote/checkout hiện có xác định.
- **Thêm vào giỏ:** gọi `addToCart(book, quantity, false)`, giữ trạng thái đã thêm tại trang.
- **Mua ngay:** giữ hành vi trước task: `addToCart(book, quantity, true)`, mở giỏ nhanh; từ đó tới cart/checkout. Không đổi thành một cơ chế checkout riêng.
- Khách chưa đăng nhập được đưa tới modal login; sách hết hàng/ngừng bán không mua được; admin chỉ xem trước.
- Giữ Editor và API tạo/sửa review đã duyệt, canEdit và giới hạn một lần sửa. Không có nút/call xóa rồi tạo lại, không dùng “Đã khóa”.
- Public review/summary vẫn từ API loại review bị ẩn. Review riêng của người mua vẫn được giữ để xem/sửa theo quyền, đồng thời ngăn tạo review mới. Review của chính người xem xuất hiện một lần, không lặp giữa public list và own-review.
- Summary public cập nhật sao/tổng review ở hero và thông tin sách. Request public và private có guard riêng; chuyển sách/tài khoản hoặc phân trang không nhận phản hồi cũ.
- Related card dùng nguyên `BookCard`, route tới `/books/:id`. Trang tải sách mới, xóa related cũ, bỏ success/error đến muộn. State ảnh/quantity/mô tả reset theo sách; review reset theo sách/người xem.
- Header navigation, account dropdown, logout, login và cart giữ nguyên handler. CSS và asset branch chỉ áp dụng Book Detail; không đổi Homepage/Cinematic.

## Responsive

Desktop là mục tiêu chính. Dưới 1200/1000px thu gọn metadata, purchase controls và review layout. Từ 800px gallery/info và specs/reviews chuyển thành một cột. Từ 560px giảm gutter/padding, giữ nút mua usable, review thành một cột, footer xếp dọc; related có hai cột. Gallery rail có scroll ngang và bìa giới hạn theo chiều rộng khả dụng. Tiêu đề/tác giả/mô tả dài được wrap; mở mô tả làm trang tăng chiều cao tự nhiên.

## Kết quả kiểm tra

- `node node_modules/typescript/bin/tsc -b`: PASS.
- `npm run build` (bao gồm typecheck bản cuối): PASS.
- Toàn bộ 8 file test frontend hiện có và mới: **47/47 PASS**, không skip. Gồm 8 test Book Detail kiểm tra dữ liệu động, ảnh, quantity, callbacks mua, login, stock/admin, related navigation, response cũ, review một lần sửa, review ẩn riêng và pagination race.
- `git diff --check`: PASS; kiểm tra whitespace các source/test mới cũng sạch.
- Bốn SVG header đều không rỗng, root dimensions và CSS slot khớp 34/20.16/30/22px; file trong build có hash trùng bản local. Không có URL asset Figma tạm trong code ứng dụng.
- Không thay đổi backend trong task này nên không chạy lại backend tests.
- Vite vẫn có cảnh báo chunk JS lớn hơn 500kB (bản build 552.65kB); build thành công.

## Khác biệt còn lại / QA thủ công

- Cover, thumbnail, avatar, nội dung và số review thật thay ví dụ Figma. Không dựng lại bìa Conan hoặc bốn thumbnail giả.
- Frame 211:217 không có related section. Giữ gợi ý thật bên dưới các section trong frame; khi có dữ liệu này footer sẽ thấp hơn canvas mẫu.
- Own-review/editor, trạng thái chưa có review, eligibility, lỗi và nội dung dài làm card/trang tăng chiều cao; không ép clipping theo frame tĩnh.
- Chưa chạy so sánh ảnh trên trình duyệt vì yêu cầu không dùng browser automation. Cần người dùng QA thủ công ở desktop 1440px và các chiều rộng nhỏ, đặc biệt title dài, nhiều ảnh, đã đánh giá/hết lượt sửa, hết hàng và chuyển qua related book. Không khẳng định pixel-perfect.

## Git / phạm vi

Branch cuối: **nguyentrang2**. Giữ các chỉnh sửa có sẵn ngoài task. Không switch branch, commit, push, merge, rebase, reset, restore, clean hoặc stash. Không sửa Figma, không dùng browser automation.
