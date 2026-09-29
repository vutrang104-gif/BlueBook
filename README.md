# BlueBook

BlueBook là ứng dụng bán sách gồm cửa hàng dành cho khách hàng và Back Office dành cho quản trị viên. Hệ thống dùng React/Vite ở frontend, NestJS ở backend và PostgreSQL để lưu dữ liệu.

## Chức năng hiện có

### Cửa hàng khách hàng

- Trang chủ cinematic, danh mục khám phá, tìm kiếm/lọc và trang chi tiết sách.
- Đăng ký, đăng nhập local, đăng nhập Google theo cấu hình, phiên đăng nhập bằng cookie `HttpOnly`.
- Hồ sơ cá nhân, đổi mật khẩu, ảnh đại diện và sổ địa chỉ giao hàng.
- Giỏ hàng, checkout COD, chống tạo đơn trùng bằng idempotency key.
- Danh sách/chi tiết đơn hàng, lịch sử trạng thái và hủy đơn theo quyền sở hữu.
- Gợi ý sách dựa trên sự kiện xem, thêm vào giỏ và đơn đã hoàn tất.

### Admin Back Office

- Dashboard tổng quan và báo cáo doanh thu.
- Quản lý sách, nhiều tác giả, thể loại, ảnh sách và trạng thái hiển thị.
- Quản lý tồn kho, ngưỡng sắp hết hàng và lịch sử điều chỉnh kho.
- Quản lý đơn hàng với transition trạng thái, lịch sử thao tác và đồng bộ tồn kho.
- Quản lý tài khoản khách hàng và trạng thái tài khoản.
- Quản lý promotion theo mã, loại giảm giá, phạm vi áp dụng, lịch hiệu lực và trạng thái kích hoạt.

### Promotion/Voucher V1

Phần nền tảng quản trị promotion đã được triển khai ở backend và Admin UI: CRUD, bật/tắt, khoảng thời gian hiệu lực, giảm theo phần trăm hoặc số tiền cố định, điều kiện giá trị đơn tối thiểu và phạm vi toàn đơn/sách/thể loại.

Promotion hiện **chưa được áp dụng vào giá hiển thị, giỏ hàng hoặc checkout**. Voucher wallet/claim, phân hạng VIP và lựa chọn promotion tối ưu vẫn thuộc roadmap; không nên coi promotion đã tham gia vào luồng thanh toán.

## Cấu trúc dự án

```text
backend/        NestJS API, migration và upload runtime
database/       entrypoint PostgreSQL tối giản
frontend/       React + Vite customer site và Admin Back Office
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

2. Thay các placeholder bằng giá trị local phù hợp. Không commit file `.env`.
3. Khởi động PostgreSQL, cài dependency và chạy ứng dụng:

   ```powershell
   docker compose up -d db
   npm install
   npm run install:all
   npm run dev
   ```

Frontend mặc định ở `http://127.0.0.1:5173`; API ở `http://localhost:3000/api`.

Build toàn bộ dự án:

```powershell
npm run build
```

## Biến môi trường

Root `.env` dùng cho Docker Compose:

| Biến | Mục đích |
| --- | --- |
| `POSTGRES_DB` | Tên database PostgreSQL |
| `POSTGRES_USER` | Tài khoản PostgreSQL |
| `POSTGRES_PASSWORD` | Mật khẩu PostgreSQL local |
| `DB_PORT` | Cổng PostgreSQL expose ra máy host |

`backend/.env` dùng cho API:

| Biến | Mục đích |
| --- | --- |
| `PORT` | Cổng backend |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL |
| `FRONTEND_ORIGIN` | Origin frontend được phép gửi credential |
| `SESSION_SECRET` | Secret ký session token; phải là chuỗi ngẫu nhiên mạnh |
| `GOOGLE_CLIENT_ID` | OAuth Client ID của Google Web application |
| `ADMIN_EMAILS` | Danh sách email admin Google, phân tách bằng dấu phẩy |

Ví dụ chỉ dùng placeholder:

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
ADMIN_EMAILS=admin@example.com
SESSION_SECRET=replace_with_a_long_random_secret
```

Google Client Secret không được dùng trong luồng hiện tại. Backend xác minh Google ID token. Với OAuth local, khai báo cả `http://127.0.0.1:5173` và `http://localhost:5173` trong Authorized JavaScript origins nếu sử dụng cả hai địa chỉ.

## API tiêu biểu

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/google`, `GET /api/auth/me`, `POST /api/auth/logout`
- Catalog: `GET /api/books`, `GET /api/books/:id`, `GET /api/categories`, `GET /api/authors`
- Account: `/api/account`, `/api/addresses`
- Orders: `GET/POST /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel`
- Admin: `/api/admin/dashboard`, `/api/admin/users`, `/api/admin/orders`, `/api/admin/revenue`
- Admin catalog/inventory: `/api/admin/authors`, `/api/admin/inventory`, các mutation sách và thể loại được bảo vệ bởi admin guard
- Admin promotions: `/api/admin/promotions`

## Roadmap

- Tích hợp promotion vào pricing, cart và checkout.
- Voucher wallet/claim và quy tắc giới hạn sử dụng.
- Phân hạng khách hàng/VIP.
- Review/đánh giá sách.
- Mở rộng related/similar books và hệ thống recommendation.

## Lưu ý dữ liệu và Git

- Nội dung runtime trong `backend/uploads/` không được commit; chỉ giữ `.gitkeep`.
- File `.env`, log, build output, TypeScript build info và ảnh QA cục bộ được ignore.
- Không đưa tài khoản test, mật khẩu, token hoặc secret thật vào source control.
