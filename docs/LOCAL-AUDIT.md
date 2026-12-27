# Báo Cáo Rà Soát Cục Bộ Trước Khi Triển Khai — BlueBook (`LOCAL-AUDIT`)

- **Ngày rà soát:** 27/12/2026 (GMT+7)
- **Kho mã nguồn:** `D:\dattht\BlueBook`
- **Chế độ thực hiện:** Chỉ rà soát (audit-only), **không sửa source code**, không checkout/reset/commit/push, không sửa dữ liệu DB preview, không tạo giao dịch payOS thật, không gửi email thật.
- **Thư mục bằng chứng (được loại khỏi Git bởi `.gitignore`):** `.tmp/local-audit/` (gồm ảnh chụp `screenshots/`, log kiểm thử `test-*.log`, `full-desktop-audit.log` và JSON kết quả).

---

## 1. Bản đang kiểm tra & Môi trường thực tế

### 1.1. Trạng thái Git
- **Branch:** `vutrang2`
- **HEAD commit:** `80a4d47` (`Unify storefront footer and update review document`)
- **5 commit gần nhất:**
  - `80a4d47` Unify storefront footer and update review document
  - `c73b12f` Update BlueBook API, storefront cache and development setup
  - `2999ed4` Update voucher distribution and BlueBook interface
  - `e1b8b70` Update BlueBook storefront, account and admin workflows for Version A
  - `4188803` chore: remove Markdown reports and project documentation
- **Working tree trước khi audit:** Sạch (`git status --short` không có tệp chỉnh sửa chưa commit).

### 1.2. Dịch vụ, Database & Cấu hình môi trường (đã che bí mật)
- **Docker Desktop:** Đang tắt (`open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`), nên stack Docker Compose (`db`/`backend`/`frontend` Nginx) không hoạt động tại thời điểm kiểm tra.
- **Cụm PostgreSQL cục bộ phát hiện trên máy:**
  1. `127.0.0.1:5432` — PostgreSQL hệ thống (không phải user `bluebook`).
  2. `D:\dattht\BlueBook\.tmp\pg-catalogue-local` (PostgreSQL 18.6, cổng `5433`) — DB preview `bluebook_preview` (**chỉ kiểm tra đọc-only**).
     - Schema hiện có: chỉ có `public` (`bb_catalog_trial_20261125` khai báo trong `backend/.env` **không tồn tại**, nên Postgres tự rơi về `public`).
     - Tổng cộng `42` bảng, `20` migration (`001`..`019` + `001_mock_carrier` nằm chung trong `public`).
     - Dữ liệu hiện có: `users=1` (customer local), `books=126` (126 active, 10 hết hàng, 6 chưa có `image_url`), `book_images=120`, `authors=132`, `categories=8`, `orders=0`, `promotions=0`, `shipments=0`, `bluk_campaigns=1`.
     - **Ảnh upload:** Toàn bộ `240` tham chiếu ảnh trong `bluebook_preview` đều là URL `http(s)` bên ngoài; `0` tham chiếu `/api/uploads/`. Trên đĩa `backend/uploads/` có **20 tệp ảnh không được tham chiếu** trong `bluebook_preview` (orphan files từ phiên/schema trước). Thư mục `uploads/` ở gốc rỗng (`0` tệp).
  3. `D:\dattht\BlueBook\.tmp\version-a\postgres-qa` (PostgreSQL 18.6, cổng `55432`, user `bluebook_qa`, DB `postgres`) — **cụm QA cô lập** dùng cho toàn bộ kiểm thử ghi dữ liệu bằng schema dùng một lần (`CREATE SCHEMA ...` → `DROP SCHEMA ... CASCADE`).
- **Tình trạng biến môi trường (chỉ ghi trạng thái có/thiếu, không ghi bí mật):**
  - `.env`: `POSTGRES_DB=bluebook`, `POSTGRES_USER=bluebook`, `POSTGRES_PASSWORD=<SET>`, `DB_PORT=5433`, `PAYOS_CLIENT_ID=<SET>`, `PAYOS_API_KEY=<SET>`, `PAYOS_CHECKSUM_KEY=<SET>`, `PAYMENT_RESERVATION_MINUTES=5`.
  - `backend/.env`: `PORT=3000`, `DATABASE_URL=postgresql://***@localhost:5433/bluebook_preview?options=-c+search_path%3Dbb_catalog_trial_20261125%2Cpublic`, `FRONTEND_ORIGIN=http://127.0.0.1:5173`, `SESSION_SECRET=<SET>`, `GOOGLE_CLIENT_ID=<EMPTY>`, `ADMIN_EMAILS=<SET>`, `PAYOS_RETURN_URL=http://localhost:5173/payment/return`, `PAYOS_CANCEL_URL=http://localhost:5173/payment/cancel`, `PAYOS_WEBHOOK_URL=http://localhost:3000/api/payments/payos/webhook`, `SHIPPING_PROVIDER=standalone-mock`, `SHIPPING_API_URL=http://127.0.0.1:4010`, `SHIPPING_API_KEY=<SET>`, `SHIPPING_WEBHOOK_SECRET=<SET>`. **Thiếu hoàn toàn nhóm `SMTP_*` và `PASSWORD_RESET_BASE_URL`.**
  - `mock-carrier/.env`: `MOCK_PORT=4010`, `MOCK_HOST=127.0.0.1`, `MOCK_DATABASE_URL=postgresql://***@localhost:5433/bluebook_preview`, `MOCK_DATABASE_SCHEMA=<SET>`, `MOCK_API_KEY=<SET>`, `MOCK_BLUEBOOK_WEBHOOK_URL=http://127.0.0.1:3000/api/integrations/shipping/webhook`, `MOCK_BLUEBOOK_WEBHOOK_SECRET=<SET>`, `MOCK_WEBHOOK_TIMEOUT_MS=<SET>`, `MOCK_TEST_DATABASE_URL=<EMPTY>`.

---

## 2. Kiểm kê & Mức độ bao phủ kiểm tra

### 2.1. Kiểm tra Build & Test tự động (chạy mới trên HEAD `80a4d47`)

| Hạng mục / Bộ kiểm thử | Kết quả | Chi tiết & Bằng chứng |
| --- | --- | --- |
| `npm run typecheck --prefix backend` | **ĐẠT** (exit 0) | Không lỗi TypeScript. |
| `npm run build --prefix backend` (`nest build`) | **ĐẠT** (exit 0) | Build `backend/dist/` sạch. |
| `npm run build --prefix frontend` (`tsc -b && vite build`) | **ĐẠT** (exit 0) | Build `frontend/dist/` sạch (`index-*.js` ~643 kB, cảnh báo chunk >500 kB). |
| `mock-carrier` (`npm test --prefix mock-carrier`) | **ĐẠT** (13/13) | `.tmp/local-audit/test-carrier.log` — idempotency, transition, restart durability, retry queue, auth. |
| `integration-tests/shipping.e2e.cjs` | **ĐẠT** (14/14) | `.tmp/local-audit/test-shipping-e2e.log` — 2 tiến trình BlueBook + mock-carrier + cô lập DB role. |
| `books.related` + `reviews.integration` + `payments.integration` (trên schema đã migrate) | **ĐẠT** (57/57) | `.tmp/local-audit/test-migrated-specs.log` — gồm 3 ca true-concurrency (2 rút tiền cùng ví, webhook paid đua với khách hủy, expiry đua với webhook paid). |
| 15 bộ spec độc lập khác của backend (`orders.address-validation`, `checkout-rules`, `voucher-validation`, `reviews.lifecycle`, `book-badges`, `withdrawals.moderation`, `reporting.operational`, `password-reset.postgres`, `notifications.postgres`, `rewards.rules`, `rewards.postgres`, `bluk-checkout.postgres`, `shipping.domain`, `shipping.integration`) | **ĐẠT** (122/122 ca chạy trong nhóm này) | `.tmp/local-audit/test-backend-all.log` |
| `src/modules/reviews/reviews.postgres.spec.ts` | **LỖI (1 ca fail)** | Lỗi `column new_book.release_status does not exist` ở ca `related product rating/count also exclude hidden reviews` (xem **BUG-07**). |
| Kiểm thử 3 tiến trình (BlueBook + mock-carrier + Edge Desktop `1366×768` & `1920×1080`) | **Đã chạy & phát hiện lỗi cụ thể** | `.tmp/local-audit/full-desktop-audit.log`, `.tmp/local-audit/screenshots/` (37 ảnh chụp thực tế). |

### 2.2. Danh sách màn hình Desktop đã kiểm tra thực tế (`1366×768` và `1920×1080`)

Tất cả **33 route Desktop** (20 trang khách hàng + 13 trang admin) được mở trực tiếp bằng Microsoft Edge (`playwright-core`) ở cả `1366×768` và `1920×1080` (**66 lượt đo**):
- **Khách hàng (20 route):** `/`, `/books`, `/books/:id`, `/combos`, `/combos?set=nhung-dieu-nho`, `/discover`, `/bestselling`, `/new-releases`, `/saved`, `/cart`, `/checkout`, `/notifications`, `/rewards`, `/orders`, `/account/profile`, `/account/addresses`, `/account/membership`, `/account/vouchers`, `/account/refunds`, `/account/security` + trang chi tiết đơn `/orders?orderId=...` (nhánh `DELIVERED` và `RETURNED`).
- **Admin (13 route):** `/admin`, `/admin/orders`, `/admin/orders/:id`, `/admin/books`, `/admin/authors`, `/admin/categories`, `/admin/inventory`, `/admin/promotions`, `/admin/users`, `/admin/users/:id`, `/admin/reviews`, `/admin/withdrawals`, `/admin/revenue`.
- **Kết quả đo tự động trên 66 lượt:** `overflowX = 0px` trên 66/66 lượt, `brokenImgs = 0` trên 66/66 lượt, `HTTP 5xx = 0`, `pageerror = 0`, refresh trực tiếp URL sâu `/books/:id` và `/admin/orders/:id` đều **ĐẠT**.
- **Lưu ý quan trọng:** Kiểm tra bằng mắt trên ảnh chụp thực tế đã phát hiện nhiều lỗi UX/bố cục/nghiệp vụ dù chỉ số tràn ngang bằng 0 (liệt kê chi tiết ở Mục 3 và Mục 4).

### 2.3. Kiểm tra bảo mật, phân quyền & IDOR (đã chạy trực tiếp qua HTTP)
- **Guest bị chặn:** `GET /api/account/profile` (`401`), `GET /api/admin/dashboard` (`401`) — **ĐẠT**.
- **Customer bị chặn vào Admin:** `GET /api/admin/dashboard` (`401` — hoạt động chặn đúng, xem ghi chú mã HTTP ở **LOW-05**).
- **IDOR chéo tài khoản (Customer B truy cập dữ liệu Customer A):**
  - `GET /api/orders/:idA` → `404`
  - `PATCH /api/orders/:idA/cancel` → `404`
  - `DELETE /api/addresses/:addrA` → `404`
  - `PATCH /api/reviews/:revA` → `404`
  - `DELETE /api/refunds/bank-accounts/:bankA` → `404`
  - Kết luận IDOR trên các luồng đã thử: **ĐẠT**.
- **Idempotency & tồn kho khi đặt đơn:**
  - Gửi lặp `POST /api/orders` cùng `idempotencyKey` (UUIDv4) trả lại đúng `orderId` cũ (`orig=2, replay=2`) — **ĐẠT**.
  - Đặt sách `stock = 0` → `400` (`Sách “...” chỉ còn 0 cuốn`); đặt sách `release_status = 'scheduled'` tương lai → `400` (`Một hoặc nhiều sách đã ngừng bán`) — **ĐẠT**.
- **Upload ảnh:** `POST /api/admin/uploads` (`201`) → `GET /api/uploads/<uuid>.png` (`200`) — **ĐẠT**.
- **Thu hồi phiên sau khi đổi/đặt lại mật khẩu:** **LỖI ĐÃ TÁI HIỆN** (xem **BUG-01**).

---

## 3. Lỗi ưu tiên sửa trước khi deploy (Đã tái hiện có bằng chứng)

### BUG-01 — Đổi mật khẩu và Admin đặt lại mật khẩu KHÔNG thu hồi phiên đăng nhập cũ
- **Mức độ:** **CAO (HIGH — Bảo mật phiên)**
- **Trang / Luồng:** `POST /api/account/change-password` (`/account/security`) và `PATCH /api/admin/users/:id/reset-password` (`/admin/users/:id`).
- **Các bước tái hiện:**
  1. Đăng nhập Customer B lấy cookie `bluebook_session`.
  2. Gọi `POST /api/account/change-password` với mật khẩu hiện tại & mật khẩu mới hợp lệ → nhận `201`.
  3. Dùng lại chính cookie `bluebook_session` cũ gọi `GET /api/auth/me`.
  4. Gọi `PATCH /api/admin/users/:id/reset-password` bằng tài khoản Admin → nhận `200`, sau đó tiếp tục dùng cookie cũ của Customer B gọi `GET /api/auth/me`.
- **Kết quả mong đợi:** Cookie cũ bị vô hiệu hóa ngay (`401 Unauthorized`), tương tự luồng `PasswordResetService.reset()` (quên mật khẩu qua email). Với `changePassword`, chỉ cấp lại cookie mới cho phiên hiện tại sau khi tăng `session_version`.
- **Kết quả thực tế:** Cả hai trường hợp đều trả `200 OK` cho cookie cũ (`changePw=201 → oldSessionMe=200`, `adminReset=200 → oldSessionMe=200`). Nếu tài khoản bị lộ phiên, phiên cũ vẫn sống tối đa 7 ngày.
- **Bằng chứng:**
  - Log: `.tmp/local-audit/full-desktop-audit.log` (`[SECURITY] BUG_REPRODUCED`).
  - Code: `backend/src/modules/auth/auth.service.ts:67-82`:
    - `changePassword`: `UPDATE users SET password_hash=$1 WHERE id=$2` (không tăng `session_version`).
    - `adminResetPassword`: `UPDATE users SET password_hash=$2 WHERE id=$1 AND auth_provider='local' RETURNING id,email` (không tăng `session_version`).
- **Nguyên nhân đã xác nhận:** Cả hai câu lệnh `UPDATE users` đều thiếu `session_version = session_version + 1`, trong khi `userFromToken()` kiểm tra `(payload.v ?? 0) !== Number(result.rows[0].session_version)`.
- **Đề xuất sửa tối thiểu:**
  - Trong `adminResetPassword`: thêm `session_version = session_version + 1`.
  - Trong `changePassword`: thêm `session_version = session_version + 1 RETURNING ...` và cấp lại cookie `bluebook_session` mới ở `AccountController.changePassword` để người đang đổi không bị văng, còn toàn bộ thiết bị cũ bị đăng xuất ngay.
- **Cách kiểm tra lại:** Giữ 2 phiên của cùng tài khoản, đổi mật khẩu ở phiên 1 (hoặc admin reset), xác nhận phiên 2 gọi `/api/auth/me` trả `401`.

---

### BUG-02 — Lệch host `127.0.0.1` vs `localhost` và thiếu cấu hình phát hành trong `backend/.env`
- **Mức độ:** **CAO (HIGH — Cấu hình triển khai / Thanh toán / Đăng nhập)**
- **Trang / Luồng:** PayOS return/cancel redirect (`/payment/return`, `/payment/cancel`), Google Admin Login (`/api/auth/google`), Quên mật khẩu (`/api/auth/password-reset/request`), kết nối DB `search_path`.
- **Các bước tái hiện:**
  1. Kiểm tra `backend/.env` hiện tại: `FRONTEND_ORIGIN=http://127.0.0.1:5173`, nhưng `PAYOS_RETURN_URL=http://localhost:5173/payment/return` và `PAYOS_CANCEL_URL=http://localhost:5173/payment/cancel`.
  2. Gọi `GET /api/auth/config` và `POST /api/auth/google` khi `GOOGLE_CLIENT_ID=` rỗng → trả `401 Chưa cấu hình GOOGLE_CLIENT_ID`.
  3. Kiểm tra `DATABASE_URL` có `search_path=bb_catalog_trial_20261125,public`, nhưng `bluebook_preview` trên cổng `5433` chỉ có schema `public`.
- **Kết quả mong đợi:** Mọi URL gốc (`FRONTEND_ORIGIN`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL`, `PASSWORD_RESET_BASE_URL`) dùng thống nhất một domain/origin; cấu hình đầy đủ `GOOGLE_CLIENT_ID` và `SMTP_*` trước khi deploy; `DATABASE_URL` trỏ đúng schema tồn tại và tách biệt schema của `mock-carrier` khỏi `public` của BlueBook.
- **Kết quả thực tế:**
  - Nếu khách đăng nhập trên `127.0.0.1:5173` rồi thanh toán PayOS, PayOS chuyển hướng về `localhost:5173/payment/return` — trình duyệt không gửi cookie phiên của `127.0.0.1`, khiến `<CustomerRoute>` chặn bằng màn hình yêu cầu đăng nhập lại.
  - Quên mật khẩu luôn trả `503` vì thiếu toàn bộ `SMTP_*`.
  - Đăng nhập Google quản trị luôn trả `401` vì `GOOGLE_CLIENT_ID` đang rỗng.
  - Trên `bluebook_preview` (`5433`), bảng `mock_shipments` / `mock_shipment_events` đang nằm lẫn trong `public` cùng BlueBook.
- **Bằng chứng:** Kết quả đọc trạng thái `backend/.env` và `node .tmp/local-audit/db-inspect.cjs` (`SCHEMAS_ON_5433: ['public']`, bảng `mock_shipments`, `001_mock_carrier` trong `public`).
- **Nguyên nhân đã xác nhận:** Khác biệt giữa cấu hình dev cục bộ (`127.0.0.1`) và giá trị mặc định trong `.env.example` (`localhost`), cộng với các biến dịch vụ ngoài chưa điền.
- **Đề xuất sửa tối thiểu:** Chuẩn hóa đồng nhất origin (khi deploy dùng 1 domain HTTPS duy nhất cho `FRONTEND_ORIGIN`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL`, `PASSWORD_RESET_BASE_URL`), điền đầy đủ `GOOGLE_CLIENT_ID` và `SMTP_*` theo môi trường đích, đặt `MOCK_DATABASE_SCHEMA=mock_carrier` tách khỏi `public`.
- **Cách kiểm tra lại:** Kiểm tra `/api/health/ready`, `/api/auth/config` trả `clientId` hợp lệ, test luồng redirect return URL trên cùng origin không mất phiên.

---

### BUG-03 — Checklist mật khẩu trên `/account/security` mâu thuẫn với luật kiểm tra của Backend
- **Mức độ:** **TRUNG BÌNH (MEDIUM — Mâu thuẫn UI ↔ Backend)**
- **Trang / Luồng:** Tài khoản khách hàng → Bảo mật (`/account/security`).
- **Các bước tái hiện:**
  1. Đăng nhập tài khoản local, vào `/account/security`.
  2. Nhập mật khẩu hiện tại đúng; nhập mật khẩu mới & xác nhận là `abc1234` (7 ký tự, có chữ và số, khớp xác nhận).
  3. Quan sát 3 dòng điều kiện bên dưới ô nhập, sau đó bấm `Đổi mật khẩu`.
- **Kết quả mong đợi:** Checklist phản ánh đúng quy tắc backend (phải có chữ hoa, chữ thường, số, ký tự đặc biệt, không khoảng trắng) để người dùng biết trước khi bấm gửi.
- **Kết quả thực tế:** Cả 3 dòng checklist đều bật tick xanh (`✓ Tối thiểu 6 ký tự`, `✓ Nên kết hợp cả chữ và số`, `✓ Mật khẩu xác nhận trùng khớp`), nhưng khi bấm nút lại bị backend từ chối với lỗi `400 Mật khẩu mới phải có chữ hoa, chữ thường, số và ký tự đặc biệt`. Ngoài ra độ dài tối thiểu đang không thống nhất giữa `RegisterDto` / `ChangePasswordDto` / `PasswordResetDto` (6 ký tự) và `Admin PasswordDto` (8 ký tự).
- **Bằng chứng:**
  - Ảnh chụp: `.tmp/local-audit/screenshots/bug-security-checklist-mismatch-1366.png` (`uiGreenChecks=3/3` kèm banner lỗi đỏ ngay bên dưới).
  - Code: `frontend/src/pages/account/SecurityPage.tsx:60-62,107-111` vs `backend/src/modules/account/dto/change-password.dto.ts:5-6`.
- **Nguyên nhân đã xác nhận:** Frontend chỉ kiểm tra `length >= 6` và `[a-zA-Z]` + `\d`, bỏ sót yêu cầu chữ hoa, chữ thường, ký tự đặc biệt và không khoảng trắng của regex backend.
- **Đề xuất sửa tối thiểu:** Đồng bộ danh sách rule kiểm tra trực tiếp trên `SecurityPage.tsx` (và thống nhất độ dài tối thiểu nếu muốn) khớp 100% với regex của `ChangePasswordDto`.
- **Cách kiểm tra lại:** Nhập `abc1234` trên `/account/security` → checklist phải báo chưa đạt yêu cầu chữ hoa/ký tự đặc biệt; nhập `Abc@1234` → tất cả tick xanh và submit thành công `201`.

---

### BUG-04 — Lộ thông báo lỗi regex tiếng Anh thô ở 3 DTO Backend
- **Mức độ:** **TRUNG BÌNH (MEDIUM — UX / Validation)**
- **Trang / Luồng:**
  1. Lưu voucher ở `/account/vouchers` (`POST /api/account/vouchers`).
  2. Tạo/sửa khuyến mãi ở `/admin/promotions` (`POST/PATCH /api/admin/promotions`).
  3. Hoàn tất đặt lại mật khẩu qua link lỗi (`POST /api/auth/password-reset/complete`).
- **Các bước tái hiện:** Gửi `code: "MÃ LỖI!"` đến `POST /api/account/vouchers` hoặc `POST /api/admin/promotions`, hoặc gửi `token: "bad-token"` đến `POST /api/auth/password-reset/complete`.
- **Kết quả mong đợi:** Trả thông báo lỗi tiếng Việt dễ hiểu cho người dùng.
- **Kết quả thực tế:** Backend trả thông báo mặc định của `class-validator`:
  - `["code must match /^\\s*[A-Za-z0-9_-]+\\s*$/ regular expression"]`
  - `["token must match /^[A-Za-z0-9_-]{43}$/ regular expression"]`
- **Bằng chứng:**
  - Log: `.tmp/local-audit/full-desktop-audit.log` (`[SECURITY] BUG_REPRODUCED`).
  - Code: `backend/src/modules/account/dto/save-voucher.dto.ts:4`, `backend/src/modules/promotions/dto/save-promotion.dto.ts:6,14`, `backend/src/modules/auth/auth.controller.ts:25`.
- **Nguyên nhân đã xác nhận:** Các decorator `@Matches(...)` chưa truyền tham số `{ message: '...' }` tiếng Việt.
- **Đề xuất sửa tối thiểu:** Bổ sung `{ message: '...' }` tiếng Việt cho 4 decorator `@Matches` trên.
- **Cách kiểm tra lại:** Gửi lại payload sai định dạng cho cả 3 endpoint, xác nhận status `400` trả thông báo tiếng Việt, không chứa chuỗi `regular expression` hay `must match`.

---

### BUG-05 — Giao diện đơn hàng `RETURNED` (COD chưa thanh toán) của khách hàng hiển thị sai link hoàn tiền, còn nút “Yêu cầu hủy” và lộ mã `standalone-mock`
- **Mức độ:** **TRUNG BÌNH (MEDIUM — UX / Nghiệp vụ hiển thị vận chuyển)**
- **Trang / Luồng:** Chi tiết đơn hàng của khách (`/orders?orderId=...`) khi vận đơn ở trạng thái `RETURNED` (và `DELIVERED`).
- **Các bước tái hiện:**
  1. Tạo đơn COD, Admin duyệt và tạo vận đơn qua `mock-carrier`.
  2. Đẩy trạng thái vận đơn qua `PICKED_UP → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERY_FAILED → OUT_FOR_DELIVERY → DELIVERY_FAILED → RETURNED`.
  3. Mở `/orders?orderId=...` bằng tài khoản khách hàng.
- **Kết quả mong đợi:**
  - Đơn COD chưa thanh toán (0₫ đã trả, không có bản ghi `refund`) không nên gợi ý `Xem tình trạng hoàn tiền →` gây hiểu nhầm có tiền hoàn.
  - Khi kiện hàng đã hoàn về BlueBook (`RETURNED`), không nên còn nút `Yêu cầu hủy` như đơn chưa giao; đồng thời nên hiện mã vận đơn (`BB-...`) rõ ràng trên banner.
  - Tên đơn vị vận chuyển hiển thị thân thiện (`Mock Shipping`) giống bên Admin thay vì chuỗi kỹ thuật `standalone-mock`.
- **Kết quả thực tế:**
  - Banner `Đã hoàn hàng` luôn hiện `Xem tình trạng hoàn tiền →` dù `order.refund` rỗng và đơn là COD chưa trả tiền, không hiện mã vận đơn trực tiếp (phải bấm `Xem hành trình →`), và phía dưới vẫn hiện nút `Yêu cầu hủy`.
  - Ở đơn `DELIVERED`, banner hiển thị chuỗi kỹ thuật `standalone-mock · BB-...`.
- **Bằng chứng:**
  - Ảnh chụp: `.tmp/local-audit/screenshots/shipping-customer-returned-1366.png`, `shipping-customer-delivered-1366.png` (đối chiếu với `shipping-admin-returned-1366.png`).
  - Code: `frontend/src/pages/account/CustomerShipmentStatus.tsx:41,54-56` và `frontend/src/pages/account/OrderDetailView.tsx:112`.
- **Nguyên nhân đã xác nhận:**
  - `CustomerShipmentStatus.tsx` hardcode link `Xem tình trạng hoàn tiền →` cho mọi đơn `RETURNED` không xét `order.refund` hay `payment.status === 'paid'`, và render trực tiếp `{shipment.provider}` thay vì map qua nhãn thân thiện (`providerLabel`).
  - `OrderDetailView.tsx` chỉ kiểm tra `selected.status === 'approved' && !selected.cancellation_request`, chưa ẩn nút `Yêu cầu hủy` khi `state.shipment?.status === 'RETURNED'`.
- **Đề xuất sửa tối thiểu:** Chỉ hiện link hoàn tiền khi `order.refund` tồn tại hoặc đơn đã thanh toán online/dùng Bluk; ẩn nút `Yêu cầu hủy` khi vận đơn đã `RETURNED`; dùng chung hàm format tên đơn vị vận chuyển với phía Admin và hiển thị mã vận đơn ở trạng thái `RETURNED`.
- **Cách kiểm tra lại:** Chạy lại kịch bản `RETURNED` cho cả đơn COD và đơn payOS đã thanh toán, đối chiếu hiển thị trên `/orders?orderId=...`.

---

### BUG-06 — Màn Giỏ hàng trống gợi ý cả sách hết hàng / sắp mở bán và bị bóp méo ảnh bìa fallback
- **Mức độ:** **TRUNG BÌNH (MEDIUM — UX / Bố cục khách hàng)**
- **Trang / Luồng:** Trang Giỏ hàng khi trống (`/cart`).
- **Các bước tái hiện:** Mở `/cart` với giỏ rỗng khi trong danh mục có sách mới nhất đang ở trạng thái `scheduled` (sắp mở bán) hoặc `stock = 0` (hết hàng) và chưa có ảnh bìa.
- **Kết quả mong đợi:** Khu vực `Hai cuốn để bắt đầu` chỉ gợi ý các cuốn có thể mua ngay (`bookIsPurchasable(book)`), và khung ảnh bìa fallback giữ đúng tỷ lệ bìa sách (`~52×74px`).
- **Kết quả thực tế:** Cả 2 thẻ gợi ý đều hiện sách không mua được (`Sách sắp mở bán kiểm thử`, `Sách hết hàng kiểm thử`), và ô ảnh fallback chữ `S` bị ép dẹt thành một dải dọc mảnh ~18px.
- **Bằng chứng:**
  - Ảnh chụp: `.tmp/local-audit/screenshots/cart-1366x768.png`.
  - Code: `frontend/src/pages/CartPage.tsx:54-71` gọi `fetchBooks('', '', 2, 1, { sort: 'newest' })` không lọc `bookIsPurchasable`.
- **Nguyên nhân đã xác nhận:** `EmptyCart` lấy thẳng 2 phần tử đầu của `sort=newest` mà không lọc điều kiện `bookIsPurchasable`; CSS của `.commerce-empty-suggestions .commerce-cart-cover` thiếu kích thước cố định / `flex: none`.
- **Đề xuất sửa tối thiểu:** Lấy nhiều hơn một chút (ví dụ `limit: 8`) rồi lọc `.filter(bookIsPurchasable).slice(0, 2)`, đồng thời khóa kích thước tối thiểu cho `.commerce-empty-suggestions .commerce-cart-cover`.
- **Cách kiểm tra lại:** Mở `/cart` khi trống có lẫn sách `stock=0`/`scheduled` và sách không có ảnh bìa → xác nhận chỉ hiện sách còn hàng và bìa fallback vuông vắn.

---

### BUG-07 — Bộ test `reviews.postgres.spec.ts` đang FAIL trên HEAD `80a4d47`
- **Mức độ:** **TRUNG BÌNH (MEDIUM — Hồi quy kiểm thử tự động)**
- **Trang / Luồng:** `backend/src/modules/reviews/reviews.postgres.spec.ts` (ca `related product rating/count also exclude hidden reviews`).
- **Các bước tái hiện:** Chạy `node --test -r ts-node/register src/modules/reviews/reviews.postgres.spec.ts` trên QA PostgreSQL.
- **Kết quả mong đợi:** Toàn bộ ca trong `reviews.postgres.spec.ts` pass.
- **Kết quả thực tế:** Fail với lỗi PostgreSQL: `error: column new_book.release_status does not exist` tại `BooksService.related()` (`backend/src/modules/books/books.service.ts:101`).
- **Bằng chứng:** `.tmp/local-audit/test-backend-all.log` và `backend/src/modules/reviews/reviews.postgres.spec.ts:76`.
- **Nguyên nhân đã xác nhận:** `BooksService.related()` đã bổ sung `bookBadgeSelect` đọc cột `release_status`/`release_at` (thêm từ migration `018`), nhưng bảng `books` dựng tay trong fixture của `reviews.postgres.spec.ts` chưa có 2 cột này.
- **Đề xuất sửa tối thiểu:** Bổ sung `ADD COLUMN release_status TEXT DEFAULT 'on_sale', ADD COLUMN release_at TIMESTAMPTZ` vào câu `ALTER TABLE books` dòng 76 của `reviews.postgres.spec.ts`.
- **Cách kiểm tra lại:** Chạy lại `reviews.postgres.spec.ts` trên QA DB, xác nhận 100% pass.

---

### BUG-08 — Nút xóa ảnh bìa và nút thao tác ảnh phụ trong modal Sửa sách (Admin) bị CSS `.bo-shell button` đè kích thước
- **Mức độ:** **TRUNG BÌNH (MEDIUM — UI Admin)**
- **Trang / Luồng:** Admin → Quản lý sách (`/admin/books`) → Sửa một cuốn sách đã có ảnh bìa / ảnh phụ.
- **Các bước tái hiện:** Mở modal chỉnh sửa cuốn sách có sẵn ít nhất 1 ảnh bìa và 1 ảnh phụ; quan sát nút `×` góc trên phải ảnh bìa và các nút dưới ảnh phụ.
- **Kết quả mong đợi:** Nút xóa ảnh bìa gọn `28×28px`/`30×30px` hiện rõ icon `×`; nút ảnh phụ cao `28–30px`, chữ `10–11px`.
- **Kết quả thực tế:** Quy tắc `.bo-cover-image button` (`width: 30px; min-height: 30px; padding: 0`) và `.bo-additional-images button` ở dòng 88 bị quy tắc chung `.bo-shell button` ở dòng 196 (`min-height: 39px; padding: 0 14px; font-size: 12.5px`) ghi đè do cùng độ ưu tiên nhưng đứng sau — khiến `padding-inline: 28px` bóp xẹp icon `×` trong khung `30px` và làm nút ảnh phụ phình to.
- **Bằng chứng:** `frontend/src/admin-polish.css:88` vs `frontend/src/admin-polish.css:196` (cùng nguyên nhân đã từng xảy ra với `.bo-author-chip > button` ở dòng 89 và đã được sửa riêng ở dòng 900).
- **Nguyên nhân đã xác nhận:** Xung đột độ ưu tiên CSS trong `admin-polish.css`.
- **Đề xuất sửa tối thiểu:** Thêm quy tắc có độ ưu tiên `.bo-shell .bo-cover-image button` và `.bo-shell .bo-additional-images button` ở cuối `admin-polish.css`.
- **Cách kiểm tra lại:** Mở modal sửa sách có ảnh bìa + ảnh phụ, đo bounding box nút `×` (`<= 30px`) và icon SVG bên trong (`>= 12px`).

---

### BUG-09 — Sai lệch doanh thu giữa Dashboard và trang Thống kê doanh thu nếu có đơn hoàn tất thiếu bản ghi `order_status_history`
- **Mức độ:** **TRUNG BÌNH (MEDIUM — Báo cáo / Đối soát dữ liệu)**
- **Trang / Luồng:** `/admin` (Dashboard) so với `/admin/revenue` (Thống kê doanh thu).
- **Các bước tái hiện:** Khi tồn tại một đơn có `orders.status = 'completed'` nhưng không có dòng `to_status = 'completed'` trong `order_status_history` (ví dụ đơn cũ trước khi có bảng history hoặc dữ liệu import/seed), mở `/admin` và `/admin/revenue`.
- **Kết quả mong đợi:** Nguồn tính doanh thu thực nhận nhất quán giữa KPI Dashboard, biểu đồ Dashboard và trang Doanh thu (có fallback sang `COALESCE(history.created_at, orders.updated_at, orders.created_at)` cho đơn cũ nếu cần).
- **Kết quả thực tế:** Trong phiên audit với 2 đơn hoàn tất (`108.000₫` × 2): Dashboard KPI báo **`216.000 ₫`**, nhưng biểu đồ Dashboard chỉ báo đỉnh **`108.000 ₫`** và trang `/admin/revenue` chỉ báo **`108.000 ₫`** (`1 đơn hoàn tất`).
- **Bằng chứng:**
  - Ảnh chụp: `.tmp/local-audit/screenshots/admin-dashboard-1366x768.png` (`216.000 ₫` vs đỉnh `108.000 ₫`) và `admin-revenue-1366x768.png` (`108.000 ₫`).
  - Code: `backend/src/modules/reporting/reporting.service.ts:16` (query thẳng `orders WHERE status='completed'`) vs `reporting.service.ts:18,28-39` (`JOIN` bắt buộc vào `order_status_history WHERE to_status='completed'`).
- **Nguyên nhân đã xác nhận:** `dashboard()` KPI không `JOIN order_status_history`, còn biểu đồ và toàn bộ `revenue()` dùng `INNER JOIN` với `order_status_history`.
- **Đề xuất sửa tối thiểu:** Dùng `LEFT JOIN` vào `order_status_history` và lấy thời điểm hoàn tất là `COALESCE(c.completed_at, o.updated_at, o.created_at)` khi `o.status = 'completed'` để không bao giờ rơi đơn hoàn tất cũ khỏi biểu đồ/báo cáo.
- **Cách kiểm tra lại:** Tạo 1 đơn `completed` có history và 1 đơn `completed` không có history trong QA DB, kiểm tra Dashboard KPI, biểu đồ và `/admin/revenue` khớp cùng tổng tiền.

---

## 4. Các lỗi nhỏ còn lại & Rủi ro chỉ phát hiện khi đọc code

### 4.1. Lỗi nhỏ đã tái hiện (LOW)
1. **LOW-01 — Sidebar Admin bị cắt nửa mục `Doanh thu` ở màn hình laptop `1366×768`:**
   - **Bằng chứng:** `.tmp/local-audit/screenshots/admin-dashboard-1366x768.png`, `admin-books-1366x768.png`, `admin-revenue-1366x768.png`.
   - **Chi tiết:** Ở chiều cao `768px`, mục `Doanh thu` bị cắt ngang ngay sát đường viền `.bo-sidebar-foot` (`Xem cửa hàng` / `Đăng xuất`), còn mục `Yêu cầu rút tiền` bị ẩn hẳn dưới vùng cuộn mà không có dấu hiệu trực quan.
   - **Đề xuất:** Giảm nhẹ chiều cao item/khoảng cách nhóm mục trong `.bo-sidebar nav` (ví dụ `min-height: 38px`, padding nhóm `10px 11px 4px`) để đủ hiển thị gọn cả 11 mục trên màn `1366×768` mà không bị cắt.
2. **LOW-02 — Còn cụm chữ tiếng Anh `"Legacy / Không xác định"` ở trang Doanh thu & `"Units trong kho"` ở trang Tồn kho:**
   - **Bằng chứng:** `frontend/src/admin/pages/RevenuePage.tsx:8`, `backend/src/modules/reporting/reporting.service.ts:37`, `.tmp/local-audit/screenshots/admin-inventory-1366x768.png`.
   - **Đề xuất:** Đổi sang `"Không xác định"` (kèm ghi chú tiếng Việt) và `"Tổng số cuốn trong kho"`.
3. **LOW-03 — Trang Chi tiết người dùng (`/admin/users/:id`) thiếu toast khi Lưu hồ sơ / Đổi ảnh / Khóa-Mở tài khoản:**
   - **Bằng chứng:** `frontend/src/admin/pages/UserDetailPage.tsx:21-22` (chỉ có `toast.success` ở `reset()`, chưa có ở `update()` và `avatar()`).
4. **LOW-04 — Bảng Khuyến mãi ở `1366×768` bị xuống dòng xấu ở badge `Tất cả hạng` và cột `Thời gian`:**
   - **Bằng chứng:** `.tmp/local-audit/screenshots/admin-promotions-1366x768.png` (`Tất cả` / `hạng` bị tách 2 dòng; ngày `26/12/2026 - 03/01/2027` tách 3 dòng).
   - **Đề xuất:** Thêm `white-space: nowrap` cho `.bo-vip-tier` và ô thời gian.
5. **LOW-05 — `AdminGuard` trả `401 Unauthorized` thay vì `403 Forbidden` khi khách đã đăng nhập gọi `/api/admin/*`:**
   - **Bằng chứng:** `backend/src/modules/auth/auth.guard.ts:21` và log audit (`Customer bị chặn gọi /api/admin/dashboard — status=401`). Không ảnh hưởng bảo mật (vẫn chặn tuyệt đối), chỉ lệch chuẩn ngữ nghĩa HTTP REST.
6. **LOW-06 — Nhiều dòng `404` đỏ trong Console khi mở đơn hàng chưa tạo vận đơn:**
   - **Bằng chứng:** `GET /api/admin/orders/:id/shipment` và `GET /api/orders/:id/shipping` trả `404 Shipment not found` khi đơn chưa có vận đơn. UI xử lý đúng sang trạng thái rỗng, chỉ gây nhiễu DevTools Console (lưu ý: cần giữ tương thích với `shipping.e2e.cjs` / `shipping.integration.spec.ts` nếu đổi).

### 4.2. Rủi ro chỉ phát hiện khi đọc code (chưa gây lỗi runtime trong các ca đã thử)
1. **CODE-RISK-01 — `app.enableCors` thiếu `credentials: true` (`backend/src/main.ts:22`):**
   - Trong mô hình triển khai Nginx reverse proxy cùng origin (`/api`), trình duyệt không dùng CORS nên vẫn hoạt động. Nhưng nếu triển khai frontend và backend khác subdomain/origin, cookie `bluebook_session` sẽ bị trình duyệt chặn.
2. **CODE-RISK-02 — `clearCookie` khi đăng xuất không truyền đầy đủ cờ `httpOnly`, `sameSite`, `secure` (`backend/src/modules/auth/auth.controller.ts:53`):**
   - Trong `production` (`NODE_ENV=production`), `setCookie` đặt `secure: true, sameSite: 'lax', httpOnly: true`. Nên truyền cùng bộ tùy chọn vào `clearCookie` để tránh trình duyệt khó tính không xóa cookie trên HTTPS.
3. **CODE-RISK-03 — Giữ khóa dòng PostgreSQL `FOR UPDATE` trên `orders` trong suốt lời gọi HTTP sang nhà vận chuyển (`backend/src/modules/shipping/shipping.service.ts:33-53`):**
   - `ShippingService.create()` mở transaction, khóa `orders FOR UPDATE`, rồi `await this.provider.create(...)` (timeout tối đa 10 giây). Nếu nhà vận chuyển thật bị chậm/treo, connection pool và khóa dòng đơn hàng sẽ bị giữ lâu.
4. **CODE-RISK-04 — Mã nguồn chết của `CampaignsModule` và 20 tệp ảnh rác trong `backend/uploads/`:**
   - `backend/src/modules/campaigns/` và các file frontend `CampaignsPage.tsx`, `CampaignDetailPage.tsx`, `CampaignForm.tsx`, `CampaignActions.tsx`, `useHomeCampaign.ts`, `services/campaigns.ts` không còn được mount trong `AppModule`/`AdminApp`, không gây lỗi chạy nhưng làm phình codebase.
   - `backend/uploads/` có 20 tệp không còn được DB `bluebook_preview` tham chiếu; cần rà trước khi sao lưu/đóng gói dữ liệu lên server.

---

## 5. Kết quả kiểm tra chuyên sâu Mock-Carrier & Demo vận chuyển

**Lưu ý phạm vi:** `mock-carrier` là dịch vụ mô phỏng vận chuyển nội bộ — kết quả dưới đây xác nhận hợp đồng HTTP/webhook/DB giữa BlueBook và `mock-carrier`, **không** thay thế cho kiểm thử tích hợp nhà vận chuyển thật (GHN/GHTK/ViettelPost...).

| Hạng mục kiểm tra | Trạng thái | Bằng chứng |
| --- | --- | --- |
| Admin tạo vận đơn trên UI → backend gọi `mock-carrier` → nhận và lưu mã `BB-...` | **ĐẠT** | `full-desktop-audit.log` (`tracking1=BB-CF9DAA8FA2784BFDA065259C34D49C56`), `shipping-admin-delivered-1366.png`. |
| Tạo lặp `POST /api/admin/orders/:id/shipment` không sinh vận đơn trùng | **ĐẠT** | `full-desktop-audit.log` (`mcRows=1`, trả đúng mã cũ) + `shipping.e2e.cjs` + `test-carrier.log` (kể cả gọi đồng thời). |
| Mô phỏng Postman (`PATCH /shipments/:trackingCode/status`) cập nhật trạng thái → `mock-carrier` gửi webhook về BlueBook | **ĐẠT** | `full-desktop-audit.log` (`PICKED_UP → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERED`, `delivery.state = SUCCEEDED`, 5 events khớp DB). |
| Luồng giao thành công (`DELIVERED`) → tác động lên đơn, thanh toán COD, gợi ý mua hàng, VIP | **ĐẠT** | DB xác nhận `orders.status = 'completed'`, `payments.status = 'paid'`, `user_book_events` ghi 1 sự kiện `order`, không lặp khi replay. |
| Nhánh giao thất bại, giao lại và trả hàng (`DELIVERY_FAILED → OUT_FOR_DELIVERY → DELIVERY_FAILED → RETURNED`) | **ĐẠT ở Backend/Admin; có lỗi hiển thị nhẹ ở Customer UI (xem BUG-05)** | DB xác nhận `shipments.status = 'RETURNED'`, `orders.status = 'approved'`, `inventory_reserved = true`, `refunds = 0` (đúng quy tắc không tự hủy/hoàn tiền/hoàn kho trong code). |
| Bảo mật API key (`X-API-Key`), webhook secret (`X-Shipping-Webhook-Secret`), chuyển trạng thái sai, gửi lặp event | **ĐẠT** | Sai API key → `401`; chuyển `CREATED → DELIVERED` → `400`; sai webhook secret → `401`; replay `DELIVERED` → `200` idempotent, vẫn đúng `5` events. |
| Một bên tạm ngừng (outage), webhook thất bại, giữ trạng thái vật lý qua restart và retry theo thứ tự | **ĐẠT** | `test-carrier.log` (13/13) và `test-shipping-e2e.log` (14/14 — gồm cả kịch bản tắt/bật lại carrier, webhook bị từ chối khi đơn có yêu cầu hủy chờ duyệt, sau đó retry thành công). |
| Cô lập quyền DB của `mock-carrier` không đọc được bảng BlueBook | **ĐẠT** | `shipping.e2e.cjs` (`carrier database role cannot access BlueBook tables` PASS). **Cảnh báo cấu hình local:** trên `bluebook_preview` (`5433`), `mock-carrier` hiện đang nằm chung schema `public` — cần đặt `MOCK_DATABASE_SCHEMA=mock_carrier` và dùng DB role riêng khi triển khai. |

---

## 6. Phần chưa kiểm chứng hoặc bị chặn

1. **Tích hợp thanh toán PayOS thật:** Không tạo đơn/link thanh toán thật hay gọi API PayOS bằng khóa thật theo nguyên tắc bảo toàn dữ liệu. Chỉ kiểm chứng logic server + webhook + concurrency bằng test nội bộ (`payments.integration.spec.ts`: 14/14 pass).
2. **Gửi email quên mật khẩu qua SMTP relay thật:** `backend/.env` chưa có `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`/`SMTP_FROM`/`PASSWORD_RESET_BASE_URL`. Đã xác minh cơ chế fail-closed, token hash 1 lần, hết hạn và thu hồi phiên bằng `password-reset.postgres.spec.ts` (4/4 pass), chưa test gửi thư thực tế ra hộp thư ngoài.
3. **Đăng nhập Google OAuth thật:** `GOOGLE_CLIENT_ID` đang rỗng trong `backend/.env`, nên chưa kiểm chứng nút Sign in with Google và luồng xác thực `idToken` thật với Google. Đã xác minh backend fail-closed `401` khi thiếu `GOOGLE_CLIENT_ID`.
4. **Chạy trọn stack Docker Compose + Nginx (`docker compose up`):** Bị chặn do Docker Desktop trên máy đang tắt (`com.docker.service` chưa chạy). Đã kiểm tra tĩnh `docker-compose.yml` và `frontend/nginx.conf`, đồng thời test bản build sản xuất `frontend/dist` + `backend/dist` qua proxy cục bộ; cần test lại 1 lượt trong Docker Compose khi bật Docker Desktop.
5. **Khả năng tải và kiểm tra đường dẫn ảnh `http(s)` bên ngoài của 126 sách trong `bluebook_preview`:** Đã xác nhận `bluebook_preview` có 240 URL `http(s)` và 6 sách thiếu `image_url`, chưa gửi request kiểm tra sống/chết từng URL ảnh bên thứ 3 trên mạng ngoài.
6. **Nhà vận chuyển thật:** Chỉ kiểm chứng `mock-carrier` nội bộ, không phải kết nối thực với đơn vị giao nhận ngoài.

---

## 7. Thứ tự sửa đề xuất & Checklist kiểm tra lại trước khi deploy

### Thứ tự ưu tiên sửa
1. **Nhóm P0 (Bắt buộc trước khi đưa lên mạng):**
   - **BUG-01:** Tăng `session_version` trong `changePassword()` (cấp lại cookie mới cho phiên hiện tại) và `adminResetPassword()`.
   - **BUG-02 + CODE-RISK-01/02:** Chuẩn hóa cấu hình `.env` phát hành (1 origin HTTPS duy nhất, `GOOGLE_CLIENT_ID`, `SMTP_*`, tách schema/role `mock_carrier`, `credentials: true` nếu cần cross-origin, đồng bộ cờ `clearCookie`).
2. **Nhóm P1 (Sửa sớm để tránh lỗi người dùng & sai số liệu):**
   - **BUG-03:** Đồng bộ checklist mật khẩu trên `SecurityPage.tsx` với regex của `ChangePasswordDto` (và thống nhất min-length 6 vs 8).
   - **BUG-04:** Thêm thông báo tiếng Việt cho `@Matches` ở `SaveVoucherDto`, `SavePromotionDto`, `PasswordResetDto`.
   - **BUG-05:** Sửa banner `RETURNED` (chỉ hiện link hoàn tiền khi đã thanh toán/có refund, hiện mã vận đơn, dùng tên đơn vị vận chuyển thân thiện, ẩn nút `Yêu cầu hủy`).
   - **BUG-06:** Lọc `bookIsPurchasable` cho `EmptyCart` ở `CartPage.tsx` và cố định kích thước ảnh bìa fallback.
   - **BUG-08:** Sửa CSS độ ưu tiên cho `.bo-shell .bo-cover-image button` và `.bo-shell .bo-additional-images button` trong `admin-polish.css`.
   - **BUG-09:** Dùng `LEFT JOIN order_status_history` + `COALESCE` trong `ReportingService` để KPI Dashboard và trang Doanh thu không bao giờ lệch.
   - **BUG-07:** Cập nhật fixture bảng `books` trong `reviews.postgres.spec.ts` để toàn bộ bộ test backend xanh 100%.
3. **Nhóm P2 (Hoàn thiện giao diện & dọn dẹp):**
   - **LOW-01..04:** Chỉnh padding sidebar Admin cho màn `1366×768`, bỏ chữ `"Legacy"` / `"Units"`, thêm toast cho `UserDetailPage`, chống vỡ dòng badge bảng Khuyến mãi.
   - Dọn 20 tệp ảnh mồ côi trong `backend/uploads/` và cân nhắc dọn mã chết của `campaigns` nếu không dùng nữa.

### Checklist kiểm tra lại sau khi sửa
- [ ] `npm run typecheck --prefix backend && npm run build` (cả backend & frontend đều exit 0).
- [ ] Toàn bộ 18 file spec backend (gồm `reviews.postgres.spec.ts`) + `mock-carrier` (13/13) + `shipping.e2e.cjs` (14/14) pass 100% trên QA DB.
- [ ] Thử đổi mật khẩu và Admin reset mật khẩu với 2 trình duyệt: phiên cũ phải nhận `401` ngay lập tức.
- [ ] Thử nhập `abc1234` ở `/account/security`: checklist phải báo chưa đủ chữ hoa/ký tự đặc biệt.
- [ ] Thử gửi mã `MÃ LỖI!` ở `/account/vouchers`, `/admin/promotions` và token sai ở `/reset-password`: toàn bộ trả thông báo tiếng Việt.
- [ ] Mở `/cart` khi giỏ trống: chỉ gợi ý sách đang bán còn hàng, ảnh fallback đúng tỷ lệ.
- [ ] Mở `/admin/books` sửa cuốn có ảnh bìa & ảnh phụ: nút `×` và nút ảnh phụ hiển thị đúng kích thước.
- [ ] Chạy thử 1 đơn COD đi qua `RETURNED` trên `mock-carrier`: xác nhận Customer UI không hiện link hoàn tiền giả, không còn nút `Yêu cầu hủy`, hiện tên đơn vị vận chuyển thân thiện và mã vận đơn.
- [ ] Mở `/admin` ở `1366×768`: toàn bộ mục sidebar (gồm `Doanh thu` và `Yêu cầu rút tiền`) nhìn rõ, không bị cắt; đối chiếu tổng doanh thu Dashboard khớp trang Doanh thu.
- [ ] Bật Docker Desktop, chạy `docker compose up -d --build --wait` và kiểm tra lại `/api/health/ready`, Nginx SPA refresh, ảnh `/api/uploads/*`, Google Login thật, SMTP quên mật khẩu thật và luồng PayOS trên domain triển khai.
