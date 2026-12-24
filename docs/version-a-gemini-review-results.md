# Kết quả kiểm tra độc lập và sửa lỗi Bluebook Version A

Ngày nghiệm thu: 24/12/2026
Kho mã nguồn: `D:\dattht\BlueBook` (nhánh đang làm việc giữ nguyên, không reset/commit/push/deploy).

## 1. Phạm vi đã kiểm tra và giới hạn truy cập

### Đã kiểm tra trực tiếp
- Hiện trạng Git (`git status --short`, diff toàn bộ backend/frontend, tệp mới chưa theo dõi), `package.json` gốc/backend/frontend, các tài liệu `docs/version-a-progress.md`, `docs/version-a-implementation-map.md`, `docs/version-a-backend-gaps.md`, `docs/version-a-catalog-intake.csv` và bảng ảnh `.tmp/version-a/compare.html`.
- Kiểm kê toàn bộ 249 ảnh `figma-*.png`, 270 ảnh `local-*.png` (529 thẻ `<img>`, 0 đường dẫn gãy), 239 cặp độc lập, 10 frame dùng chung ảnh local và 31 ảnh local bổ sung. Đối chiếu với danh sách 317 frame từ metadata 3 page khách hàng (`0:1`: 193; `2071:10057`: 34; `2120:10057`: 90).
- Kiểm tra cấu hình biến môi trường (chỉ đọc tên biến và trạng thái có/thiếu, không in giá trị bí mật).
- Khởi động và cô lập cụm PostgreSQL QA `.tmp/version-a/postgres-qa` tại `127.0.0.1:55432`, ép cả `DATABASE_URL` và `TEST_DATABASE_URL` trỏ về QA, xóa trống `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` (hoặc dùng khóa ngẫu nhiên cục bộ riêng cho chế độ webhook QA) và `SMTP_HOST` (hoặc dùng mailbox STARTTLS loopback `127.0.0.1:1587` riêng cho chế độ SMTP QA).
- Chạy đầy đủ typecheck, build backend/frontend, 8 bộ kiểm thử backend/carrier (156 ca), toàn bộ các chế độ Playwright trong `integration-tests/version-a-saved-books.cjs` và 9 ca hồi quy bổ sung cho các lỗi/biên vừa phát hiện.

### Giới hạn truy cập / phần chưa kiểm tra được trực tiếp
1. **Figma MCP trực tiếp (`NryaShitPnpq9WYZKLnJkw`)**: Môi trường thực thi không có plugin/tool Figma MCP được kết nối. Việc đối chiếu sử dụng 249 ảnh `figma-*.png` đã lưu sẵn trong `.tmp/version-a/` và danh mục 317 frame trong `docs/version-a-implementation-map.md`. 68 mục trong metadata (chủ yếu là sprite sheet `2120:10058`/`2120:10059`, component `2:90`, và các biến thể luồng trung gian/cũ ở Page 01 như `143:3130..3135`, `234:4539`, `234:4703`, `2053:*`–`2058:*`) chưa có ảnh `figma-*.png` xuất riêng nên chưa thể so sánh pixel từng biến thể cũ này.
2. **Dịch vụ preview trực tiếp (`http://127.0.0.1:5173`, `http://127.0.0.1:3000/api/health`) và DB `bluebook_preview` (port `5433`)**: Khi phiên kiểm tra bắt đầu, dịch vụ Windows `com.docker.service` đang ở trạng thái `Stopped` (`StartType: Manual`, cần quyền Administrator/Docker Desktop trên máy chủ), nên container PostgreSQL `localhost:5433/bluebook_preview` và hai tiến trình preview `3000`/`5173` đều không hoạt động. Do đó chưa thể truy vấn trực tiếp 151 bản ghi hiện tại trong `bluebook_preview` hay mở trực tiếp `http://127.0.0.1:5173` trong lượt này (dữ liệu đối chiếu 151 sách / 126 cũ + 25 mới tồn kho 0 được xác minh gián tiếp qua `docs/version-a-catalog-intake.csv`, `.tmp/version-a/verify-preview-catalog.cjs` và cơ chế chặn mua tồn kho 0 được xác minh trực tiếp qua API + UI trên PostgreSQL QA).
3. **Cổng thanh toán payOS thật & SMTP phát hành thật**: Không tạo giao dịch thật, không tạo payment link trên payOS, không gửi email ra ngoài. Webhook payOS được kiểm thử bằng SDK `@payos/node` thật với khóa HMAC ngẫu nhiên trên localhost; SMTP được kiểm thử bằng máy chủ STARTTLS loopback `integration-tests/version-a-smtp-qa.py` chỉ nhận `@qa.local`.

## 2. Kiểm tra cấu hình dịch vụ (chỉ tên biến & trạng thái)

- `.env`: `POSTGRES_DB` (SET), `POSTGRES_USER` (SET), `POSTGRES_PASSWORD` (SET), `DB_PORT` (SET), `PAYOS_CLIENT_ID` (SET), `PAYOS_API_KEY` (SET), `PAYOS_CHECKSUM_KEY` (SET), `PAYMENT_RESERVATION_MINUTES` (SET).
- `backend/.env`: `PORT` (SET), `DATABASE_URL` (SET → `localhost:5433/bluebook_preview`), `FRONTEND_ORIGIN` (SET), `SESSION_SECRET` (SET), `GOOGLE_CLIENT_ID` (EMPTY), `ADMIN_EMAILS` (SET), `PAYMENT_RESERVATION_MINUTES` (SET), `PAYOS_RETURN_URL` (SET), `PAYOS_CANCEL_URL` (SET), `PAYOS_WEBHOOK_URL` (SET), `SHIPPING_PROVIDER` (SET), `SHIPPING_API_URL` (SET), `SHIPPING_API_KEY` (SET), `SHIPPING_WEBHOOK_SECRET` (SET).
- **Thiếu cấu hình phát hành**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `PASSWORD_RESET_BASE_URL` đều chưa có trong `backend/.env` (khiến `/api/auth/password-reset/request` chủ động trả HTTP 503 fail-closed khi chưa cấu hình SMTP); `GOOGLE_CLIENT_ID` đang rỗng.

## 3. Kiểm tra riêng 10 frame dùng chung ảnh local

| Frame Figma | Ảnh local dùng chung | Kết quả kiểm tra trực quan |
| --- | --- | --- |
| `figma-detail-orange.png`, `figma-detail-midnight.png`, `figma-detail-namiya.png` | `local-book-detail-cay-cam-ngot-cua-toi.png`, `local-book-detail-thu-vien-nua-dem.png`, `local-book-detail-dieu-ky-dieu-cua-tiem-tap-hoa-namiya.png` | Bố cục, màu nền, artwork, giá và metadata khớp Figma; chỉ khác thanh header khi đã đăng nhập có thêm số dư Bluk và chuông. |
| `figma-quick-midnight.png`, `figma-quick-namiya.png` | `local-book-quick-thu-vien-nua-dem.png`, `local-book-quick-dieu-ky-dieu-cua-tiem-tap-hoa-namiya.png` | Phát hiện khoảng trắng thừa trước `₫` (`129.000 ₫` vs `129.000₫` ở Figma) và nhãn `Lưu để đọc sau` không bấm được → **đã sửa** (BUG-03, BUG-07). |
| `figma-checkout-address-2.png`, `figma-checkout-address-3.png` | `local-checkout-address-0.png`, `local-checkout-address-1.png` | Popup chọn địa chỉ khớp tốt; nền checkout phía sau có số điện thoại chưa tách nhóm (`0901111111`) → **đã sửa** (BUG-06). |
| `figma-checkout-address.png` | `local-address-add.png` | Sai khác có chủ đích giữa biến thể V2 Page 01 cũ (form 2 cột + sidebar cũ) và thiết kế chính thức Page 02 (`2073:10779`, `figma-address-add.png`, form 1 cột 4 trường + sidebar mới). |
| `figma-review-long-order.png` | `local-review-edit.png` | **Phát hiện lỗi bị che khuất (BUG-01)**: khi sách trong đơn không có `imageUrl` và không thuộc 28 tựa Figma, ô ảnh bìa bên trái bị trống hoàn toàn → **đã sửa và chụp lại**. |
| `figma-voucher-wallet-member-welcome.png` | `local-voucher-member.png` | Sai khác biến thể giữa V2 A08 Page 01 (thẻ thông báo đơn giản) và thiết kế chính thức Page 02 (`2074:10591`, bảng điều kiện voucher đầy đủ). |

## 4. Lỗi phát hiện và đã sửa

| Mã | Mức độ | Mô tả & cách tái hiện | Tệp đã sửa | Bằng chứng trước / sau |
| --- | --- | --- | --- | --- |
| **BUG-01** | Trung bình (UX/hiển thị) | Màn Đánh giá sách (`/orders?orderId=...` → `Đánh giá sách`): với sách ngoài 28 tựa Figma không có `imageUrl`, `<OrderThumbnail fallback={<span aria-hidden="true"/>}/>` tạo phần tử `<span>` rỗng không kích thước, để lộ khoảng trống trắng bên trái tên sách. | `frontend/src/pages/account/AccountReviews.tsx`, `frontend/src/pages/account/account-orders-version-a.css` | `.tmp/version-a/before-review-edit.png` → `.tmp/version-a/local-review-edit.png` |
| **BUG-02** | Trung bình (Nghiệp vụ/thao tác) | `CartDrawer` chỉ khóa nút `+` theo `line.quantity >= line.book.stock`, không kiểm tra `cartLineAvailability(line) !== 'available'`. Khi sách trong giỏ chuyển sang sắp mở bán (`is_upcoming`) hoặc ngừng bán nhưng còn tồn kho, người dùng vẫn bấm tăng số lượng được trong giỏ nhanh. Đồng thời thiếu fallback ảnh bìa ở `CartDrawer`, `CartPage`, `StoreDiscoveryDialog` và ảnh Tâm điểm Namiya trên `EditorialHome`. | `frontend/src/components/CartDrawer.tsx`, `frontend/src/pages/CartPage.tsx`, `frontend/src/components/layout/StoreDiscoveryDialog.tsx`, `frontend/src/components/home/EditorialHome.tsx` | Đã xác minh qua ca hồi quy tự động `[6]` (`CartDrawer` khóa nút `+` với sách `scheduled` còn kho). |
| **BUG-03** | Trung bình (Thao tác/phân quyền UI) | (a) Nhãn `Lưu sách` trên `/books/:id` và `Lưu để đọc sau` trong Quick View là thẻ `<span>` nằm ngoài `<button>`, bấm vào chữ không kích hoạt lưu sách. (b) Tài khoản quản trị xem `/books/:id` bị ẩn nút tim nhưng vẫn hiện chữ `Lưu sách` mồ côi. | `frontend/src/components/books/SaveBookButton.tsx`, `frontend/src/components/BookDetail.tsx`, `frontend/src/components/books/QuickBookView.tsx`, `frontend/src/components/books/book-detail-version-a.css` | Đã xác minh qua ca hồi quy `[2]` và `[3]` (bấm nhãn bật/tắt lưu ở cả chi tiết & Quick View; admin có `0` phần tử `.book-detail-save`). |
| **BUG-04** | Thấp (Thị giác) | Tab điều hướng editorial đang chọn (ví dụ `Bán chạy` ở `/bestselling`) kế thừa `border-radius: 20px` và `text-decoration: underline` từ `site-header.css`, làm thanh gạch chân `inset 0 -3px` bị cong hai đầu và xuất hiện gạch chân kép. | `frontend/src/pages/store-editorial.css` | `.tmp/version-a/before-bestselling.png` → `.tmp/version-a/local-bestselling.png` |
| **BUG-05** | Thấp (Thị giác) | Màn mở quà & nhận thưởng Bluk (`/rewards`) đặt `background-color: #fffbf4; background-blend-mode: multiply` trên `.rewards-receipt .rewards-gift-part` vốn đã có `mix-blend-mode: multiply`, tạo quầng chữ nhật màu kem sẫm quanh thân và nắp hộp xoay. | `frontend/src/rewards.css` | `.tmp/version-a/before-bluk-rung-xanh-3-receipt.png` → `.tmp/version-a/local-bluk-rung-xanh-3-receipt.png` |
| **BUG-06** | Thấp (Thị giác) | Số điện thoại hiển thị dính liền (`0902222222`, `0901111111`) ở thẻ địa chỉ checkout, chi tiết đơn và biên nhận, chưa đồng nhất với `090 000 0000` của Sổ địa chỉ và Figma. | `frontend/src/pages/CheckoutPage.tsx`, `frontend/src/pages/account/OrderDetailView.tsx`, `frontend/src/pages/CommerceReceipt.tsx` | `.tmp/version-a/before-checkout.png` → `.tmp/version-a/local-checkout.png`; `.tmp/version-a/before-shipping-in_transit.png` → `.tmp/version-a/local-shipping-in_transit.png` |
| **BUG-07** | Thấp (Thị giác) | Giá sách trong `QuickBookView` dùng `Intl.NumberFormat` sinh khoảng trắng trước `₫` (`129.000 ₫`), lệch với `BookDetail` và Figma (`129.000₫`). | `frontend/src/components/books/QuickBookView.tsx` | `.tmp/version-a/before-book-quick-thu-vien-nua-dem.png` → `.tmp/version-a/local-book-quick-thu-vien-nua-dem.png` |

## 5. Lệnh và kết quả kiểm thử thực tế sau khi sửa

Tất cả lệnh ghi dữ liệu chạy trên PostgreSQL QA cô lập `postgresql://bluebook_qa@127.0.0.1:55432/postgres` (đặt đồng thời `DATABASE_URL` và `TEST_DATABASE_URL`, xóa khóa payOS/SMTP thật).

| Lệnh / Bộ kiểm thử | Kết quả | Chi tiết |
| --- | --- | --- |
| `npm run typecheck --prefix backend` | **PASS** (exit 0) | Không lỗi TypeScript. |
| `npm run build` (`nest build` + `tsc -b && vite build`) | **PASS** (exit 0) | Backend và frontend build thành công (giữ cảnh báo chunk >500 kB giống baseline). |
| `node .tmp/version-a/backend-regression.cjs` | **PASS** (59/59) | Orders address validation, Reviews V1, Related Books V1, Payments/Refunds/Concurrency. |
| `npm run test:rewards --prefix backend` | **PASS** (14/14) | Điểm danh 7 ngày, hộp quà, 12 request đồng thời, rollover ngày VN, ledger rollback, phân trang cursor. |
| `npm run test:shipping --prefix backend` | **PASS** (24/24) | Chuyển trạng thái vận đơn, webhook, quyền sở hữu, snapshot địa chỉ, đồng thời. |
| `npm run test:notifications --prefix backend` | **PASS** (6/6) | Thông báo đơn/thanh toán/hoàn tiền, lọc chưa đọc, phân trang, bảo vệ chéo tài khoản, nhắc mở bán. |
| `npm run test:campaigns --prefix backend` | **PASS** (21/21) | Chiến dịch, tính khả dụng sách tương lai, overlap, end early. |
| `node --test -r ts-node/register src/modules/auth/password-reset.postgres.spec.ts` (tại `backend`) | **PASS** (5/5) | Fail-closed khi thiếu SMTP, token hash một lần, hết hạn, thu hồi phiên cũ. |
| `npm run test:carrier` | **PASS** (13/13) | Hợp đồng mock-carrier, idempotency, callback bền vững. |
| `node --test --test-concurrency=1 integration-tests/shipping.e2e.cjs` | **PASS** (14/14) | E2E 2 tiến trình BlueBook + mock-carrier trên schema/role cô lập. |
| `BLUEBOOK_QA_BOOK_FRAMES=1 node integration-tests/version-a-saved-books.cjs` | **PASS** (exit 0) | Bộ tổng hợp: catalog, đã lưu, hồ sơ, sổ địa chỉ, chọn địa chỉ checkout, Bluk, COD chọn lọc, thanh toán trọn bằng Bluk, polling thanh toán, thông báo, 4 hạng thành viên, bảo mật, mua ngay, voucher, hoàn tiền, đơn hàng, 7 trạng thái vận đơn + lỗi + hủy, đánh giá nhiều sách, xác thực, ma trận 9 viewport, 28 chi tiết + 28 Quick View, 13 route biên tập, thư Khám phá, dashboard quản trị. 0 lỗi JS/asset. |
| `BLUEBOOK_QA_FOCUSED=1 BLUEBOOK_QA_GIFT_FRAMES=1 node integration-tests/version-a-saved-books.cjs` | **PASS** (exit 0) | Nhắc mở bán (catalog/chi tiết/hero/đăng ký/hủy/mở bán), biến thể Bluk checkout, trạng thái xác thực, đủ 36 frame mở quà Bluk (6 hộp × 2 mốc điểm danh × 3 bước) + tải lại hết lượt + admin smoke. |
| `BLUEBOOK_QA_ARTWORK=1 node integration-tests/version-a-saved-books.cjs` | **PASS** (exit 0) | Fallback ảnh bìa xuyên suốt tìm kiếm/giỏ/checkout/biên nhận/đơn, bán chạy + hover vé, combo thiếu tựa bị khóa, nhóm cha danh mục cũ + admin smoke. |
| `BLUEBOOK_QA_PAYOS_WEBHOOK=1 node integration-tests/version-a-saved-books.cjs` | **PASS** (exit 0) | Webhook SDK payOS cục bộ: từ chối sai chữ ký (502), sai tiền (400), sai tiền tệ USD (502), thiếu mã (502), chặn guest (401), 2 callback hợp lệ đồng thời chỉ ghi nhận 1 lần, UI chờ → thành công / thất bại + admin smoke. |
| `BLUEBOOK_QA_FINANCE_STATES=1 node integration-tests/version-a-saved-books.cjs` | **PASS** (exit 0) | Checkout COD có voucher, biên nhận QA, 3 yêu cầu hủy & duyệt hủy cộng ví hoàn tiền, phân trang lịch sử hoàn tiền + admin smoke. |
| `BLUEBOOK_QA_SMTP=1 node integration-tests/version-a-saved-books.cjs` (cùng `version-a-smtp-qa.py`) | **PASS** (exit 0) | Gửi email thật qua STARTTLS loopback, mở link đặt lại mật khẩu trên Edge, hủy phiên cũ (401), đăng nhập mật khẩu mới (201), từ chối tái sử dụng token (400) + admin smoke. |
| `BLUEBOOK_QA_DESIGN_VISUALS=1 node integration-tests/version-a-saved-books.cjs` | **PASS** (exit 0) | 28 chi tiết + 28 Quick View theo giá/metadata/tồn kho mẫu Figma + Quick View mobile (360×800 không tràn) + admin smoke. |
| Kiểm thử hồi quy 9 ca bổ sung (`verify-fixes-and-edge-cases.cjs`) | **PASS** (9/9) | Chặn khách gọi `/api/admin/dashboard` (401), backend chặn mua sách `stock=0` (400), bấm nhãn `Lưu sách`/`Lưu để đọc sau`, admin không thấy chữ `Lưu sách`, gạch chân nav phẳng, giá combo = tổng giá cuốn & khóa khi thành viên hết hàng, `CartDrawer` khóa `+` khi sách sắp mở bán, fallback bìa ở `AccountReviews` (65×96), Bluk nhấn liên tiếp 3 lần chỉ gửi 1 request và lỗi mạng 503 hiện cảnh báo không giả lập thưởng. |
| `python .tmp/version-a/refresh-comparison.py` + kiểm tra ảnh | **PASS** | 239 cặp độc lập, 10 frame dùng chung, 31 ảnh local bổ sung, 529 thẻ `<img>`, 0 tệp thiếu. |

## 6. Kết luận và hạng mục cần chủ dự án cung cấp trước khi phát hành

- **Chưa thể ký nghiệm thu phát hành 100%** do còn 3 nhóm phụ thuộc ngoài môi trường QA:
  1. Khởi động Docker Desktop (`com.docker.service`) để chạy lại lượt đọc-only xác minh trực tiếp trên `bluebook_preview` (port 5433) và web preview (`127.0.0.1:5173`, `127.0.0.1:3000/api/health`).
  2. Dữ liệu kinh doanh chính thức cho 25 tựa Figma mới nhập (xác nhận ấn bản, giá bán thật, ISBN/thông tin xuất bản và nhập tồn kho thật) cùng phân loại danh mục con nếu muốn mở bán.
  3. Cấu hình dịch vụ phát hành: thông tin máy chủ SMTP TLS (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `PASSWORD_RESET_BASE_URL`), `GOOGLE_CLIENT_ID` (nếu bật đăng nhập Google) và kế hoạch nghiệm thu payOS thực tế (do payOS hiện không có môi trường sandbox riêng).
- Trong phạm vi mã nguồn, nghiệp vụ và giao diện Version A trên môi trường PostgreSQL QA cô lập: toàn bộ 7 lỗi phát hiện đã được sửa, xác minh lại bằng ảnh trước/sau, 156/156 ca backend/carrier và toàn bộ các chế độ Playwright (bao gồm dashboard quản trị) đều **PASS**.
