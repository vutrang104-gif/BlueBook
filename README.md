# BlueBook

BlueBook là ứng dụng bán sách gồm cửa hàng dành cho khách hàng và Back Office dành cho quản trị viên. Frontend sử dụng React/Vite, backend sử dụng NestJS và dữ liệu được lưu trong PostgreSQL.

## Chức năng

### Cửa hàng khách hàng

- Trang chủ responsive, tìm kiếm/lọc, chi tiết sách và sách liên quan theo tác giả, thể loại, lượt bán, điểm đánh giá.
- Đăng ký, đăng nhập nội bộ hoặc Google; phiên đăng nhập bằng cookie `HttpOnly`.
- Hồ sơ, đổi mật khẩu, ảnh đại diện và sổ địa chỉ; địa chỉ checkout được kiểm tra quyền sở hữu.
- Giỏ hàng và checkout có báo giá từ server, kiểm tra tồn kho, chống tạo đơn trùng và lưu snapshot giá.
- Khám phá, lưu, bỏ lưu, xem voucher đã dùng và áp dụng voucher theo phạm vi toàn đơn/sách/thể loại.
- Hạng thành viên/VIP tính từ đơn hoàn tất và tự động áp dụng mức giảm tương ứng.
- Thanh toán COD hoặc payOS; hỗ trợ quay lại từ payOS, thử lại và tự hết hạn giữ hàng.
- Theo dõi đơn, lịch sử trạng thái, hủy đơn đang chờ và gửi yêu cầu hủy đơn đã duyệt.
- Hoàn tiền vào ví, quản lý tài khoản ngân hàng và gửi yêu cầu rút tiền.
- Người đã hoàn tất mua hàng có thể tạo, sửa hoặc xóa một đánh giá cho mỗi sách.
- Gợi ý sách dựa trên hành vi xem, thêm vào giỏ và đơn đã hoàn tất.

### Admin Back Office

- Dashboard tổng quan và báo cáo doanh thu đã loại trừ giảm giá.
- Quản lý sách, nhiều tác giả, thể loại, ảnh, trạng thái hiển thị và tồn kho.
- Quản lý đơn, lịch sử trạng thái, thanh toán, yêu cầu hủy, hoàn kho và hoàn tiền.
- Quản lý tài khoản khách hàng và trạng thái tài khoản.
- Quản lý khuyến mãi/voucher: loại và mức giảm, mức giảm tối đa, đơn tối thiểu, phạm vi, thời gian, trạng thái và giới hạn dùng.
- Kiểm duyệt/xóa đánh giá; duyệt hoặc từ chối yêu cầu rút tiền.
- Giao diện responsive, chế độ sáng/tối và thanh cuộn tùy chỉnh.

## Cấu trúc dự án

```text
backend/        NestJS API, migration, integration test và upload runtime
database/       entrypoint PostgreSQL tối giản
frontend/       React + Vite customer site, Back Office và script QA
docker-compose.yml
```

Schema được quản lý bằng các migration có version trong `backend/src/database/migrations.ts`. Backend tự áp dụng migration chưa chạy khi khởi động; không cần reset database.

## Chạy local

Yêu cầu: Node.js 20+, npm và Docker Desktop.

1. Tạo file môi trường từ template:

   ```powershell
   Copy-Item .env.example .env
   Copy-Item backend/.env.example backend/.env
   ```

2. Điền thông tin PostgreSQL, session, Google và payOS. Không commit file `.env`.
3. Khởi động database, cài dependency và chạy ứng dụng:

   ```powershell
   docker compose up -d db
   npm install
   npm run install:all
   npm run dev
   ```

Frontend mặc định ở `http://127.0.0.1:5173`; API ở `http://localhost:3000/api`.

Kiểm tra trước khi phát hành:

```powershell
npm run build
npm test --prefix backend
```

Integration test cần PostgreSQL đang chạy và `DATABASE_URL` trỏ tới database local/test có thể ghi dữ liệu.

## Biến môi trường

Root `.env` dùng cho Docker Compose và cũng có thể cung cấp cấu hình payOS dự phòng cho backend:

| Biến | Mục đích |
| --- | --- |
| `POSTGRES_DB` | Tên database PostgreSQL |
| `POSTGRES_USER` | Tài khoản PostgreSQL |
| `POSTGRES_PASSWORD` | Mật khẩu PostgreSQL local |
| `DB_PORT` | Cổng PostgreSQL trên máy host |
| `PAYOS_CLIENT_ID` | Client ID do payOS cấp |
| `PAYOS_API_KEY` | API key do payOS cấp |
| `PAYOS_CHECKSUM_KEY` | Khóa xác minh chữ ký webhook payOS |
| `PAYOS_RETURN_URL` | URL frontend khi thanh toán thành công |
| `PAYOS_CANCEL_URL` | URL frontend khi hủy thanh toán |
| `PAYOS_WEBHOOK_URL` | URL webhook public của backend |
| `PAYMENT_RESERVATION_MINUTES` | Số phút giữ tồn kho chờ payOS, từ 1 đến 1440 |
| `BLUEBOOK_QA_PASSWORD` | Mật khẩu tài khoản test, chỉ dùng khi chạy script QA cục bộ |

`backend/.env` là cấu hình chính của API:

| Biến | Mục đích |
| --- | --- |
| `PORT` | Cổng backend |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL |
| `FRONTEND_ORIGIN` | Origin frontend được phép gửi credential |
| `SESSION_SECRET` | Khóa ký session; production cần chuỗi ngẫu nhiên tối thiểu 32 ký tự |
| `GOOGLE_CLIENT_ID` | OAuth Client ID của Google Web application |
| `ADMIN_EMAILS` | Danh sách email admin Google, phân tách bằng dấu phẩy |
| `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Credential payOS |
| `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL` | URL frontend nhận kết quả thanh toán |
| `PAYOS_WEBHOOK_URL` | Endpoint webhook public của backend |
| `PAYMENT_RESERVATION_MINUTES` | Thời gian giữ hàng chờ payOS |

Google Client Secret không dùng trong luồng hiện tại; backend xác minh Google ID token. Với OAuth local, thêm cả `http://127.0.0.1:5173` và `http://localhost:5173` vào Authorized JavaScript origins nếu dùng cả hai.

Webhook local phải được public qua tunnel HTTPS, sau đó cập nhật `PAYOS_WEBHOOK_URL` và đăng ký URL trên payOS. Không đưa credential thật vào `.env.example`.

## API chính

- Auth: `/api/auth/register`, `/api/auth/login`, `/api/auth/google`, `/api/auth/me`, `/api/auth/logout`
- Catalog: `/api/books`, `/api/books/:id`, `/api/books/:id/related`, `/api/categories`, `/api/authors`
- Account: `/api/account`, `/api/account/vouchers`, `/api/addresses`, `/api/vip/me`
- Checkout/orders: `/api/orders/quote`, `/api/orders`, `/api/orders/:id`, `/api/orders/:id/cancel`, `/api/orders/:id/cancellation-requests`
- Payments: `/api/payments/orders/:id/status`, `/api/payments/orders/:id/retry`, `/api/payments/payos/webhook`
- Refunds: `/api/refunds`, `/api/refunds/bank-accounts`, `/api/refunds/withdrawals`
- Reviews: `/api/reviews/books/:bookId`, `/api/reviews/:id`, `/api/admin/reviews`
- Admin: `/api/admin/dashboard`, `/api/admin/users`, `/api/admin/orders`, `/api/admin/revenue`, `/api/admin/withdrawals`
- Admin catalog: `/api/admin/authors`, `/api/admin/inventory`, `/api/admin/promotions`

## Lưu ý dữ liệu và Git

- Không commit `.env`, secret, token, tài khoản test hoặc credential payOS/Google thật.
- Không commit `node_modules`, `dist`, `*.tsbuildinfo`, log, file `.rar`, ảnh QA và thư mục `qa-artifacts`.
- Nội dung runtime trong `backend/uploads/` không được commit; chỉ giữ `.gitkeep`.
- Script `frontend/qa-*.cjs` là mã QA tái sử dụng nên được lưu; ảnh/kết quả do script sinh ra bị ignore.
- Trước khi chạy script QA trình duyệt, đặt mật khẩu tài khoản test qua biến `BLUEBOOK_QA_PASSWORD`; không ghi mật khẩu trực tiếp vào script.
