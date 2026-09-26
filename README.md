# BlueBook v2

Website bán sách gồm cửa hàng cho khách hàng và trang quản trị riêng cho admin.

## Phân quyền tài khoản

- Khách chưa đăng nhập chỉ được xem, tìm kiếm và lọc sách; không có giỏ hàng.
- Khách hàng phải đăng ký bằng email và mật khẩu. Email chỉ cần đúng định dạng, không cần là hộp thư thật.
- Mật khẩu có tối thiểu 6 ký tự và bắt buộc chứa chữ hoa, chữ thường, số và ký tự đặc biệt.
- Mật khẩu được băm bằng bcrypt trước khi lưu vào PostgreSQL.
- Khách hàng đã đăng nhập có giỏ hàng, đặt hàng COD và theo dõi trạng thái đơn.
- Chỉ email nằm trong `ADMIN_EMAILS` được đăng nhập bằng Google và nhận quyền admin.
- Không thể cấp vai trò admin cho tài khoản khách hàng từ dashboard hoặc API.

Admin có thể xem dashboard, đăng/sửa/xóa sách, khóa/mở tài khoản khách hàng và duyệt, từ chối hoặc hoàn tất đơn hàng. Khi duyệt đơn, PostgreSQL khóa bản ghi và trừ tồn kho trong transaction.

### Quản lý kho sách

- Admin có thể thêm thể loại mới và xóa thể loại chưa có sách.
- Trang quản trị hiển thị số đầu sách của từng thể loại và cho phép lọc nhanh theo thể loại.
- Danh sách được sắp theo bảng chữ cái tiếng Việt: tên thể loại trước, sau đó đến tên sách.
- Mỗi sách có tối đa 12 ảnh. Hỗ trợ JPEG, PNG, WebP, GIF động và AVIF, tối đa 15 MB mỗi ảnh.
- Ảnh được lưu trong `backend/uploads`; ảnh đầu tiên là ảnh bìa chính. Nội dung thư mục upload không được commit vào Git.

## Chạy dự án

Yêu cầu Node.js 20+, npm và Docker Desktop.

```powershell
docker compose up -d db
npm install
npm run install:all
npm run dev
```

Mở `http://127.0.0.1:5173`. API chạy tại `http://localhost:3000/api`.

Nếu đang đứng trong thư mục `backend`, chạy trực tiếp `npm run build` hoặc `npm run start:dev`, không thêm `--prefix backend`.

## Cấu hình admin Google

Trong Google Cloud Console, OAuth Client loại **Web application** cần có các Authorized JavaScript origins:

```text
http://127.0.0.1:5173
http://localhost:5173
```

Đồng thời thêm Gmail admin vào **Audience → Test users** khi ứng dụng đang ở trạng thái Testing.

Cấu hình `backend/.env`:

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
ADMIN_EMAILS=vutrang10439@gmail.com
SESSION_SECRET=replace-with-a-long-random-secret
```

Google Client Secret không được sử dụng trong luồng hiện tại. Backend xác minh Google ID token và lưu phiên đăng nhập bằng cookie `HttpOnly`.

## API chính

- Đăng ký khách hàng: `POST /api/auth/register`
- Đăng nhập khách hàng: `POST /api/auth/login`
- Đăng nhập Google dành riêng cho admin: `POST /api/auth/google`
- Phiên đăng nhập: `GET /api/auth/me`, `POST /api/auth/logout`
- Sách công khai: `GET /api/books`
- Đơn của khách hàng: `GET/POST /api/orders`
- Quản trị: `/api/admin/dashboard`, `/api/admin/users`, `/api/admin/orders`
- CRUD sách dành cho admin: `POST/PATCH/DELETE /api/books`
