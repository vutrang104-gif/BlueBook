# BlueBook v2

React + Vite, NestJS và PostgreSQL.

## Cấu hình lần đầu

Mở Docker Desktop. Từ thư mục gốc dự án, tạo các file cấu hình nếu chưa có.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

Thiết lập `SESSION_SECRET` trong `backend/.env` (ít nhất 32 ký tự), cùng các thông tin tích hợp Google, PayOS, email và vận chuyển nếu sử dụng. `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` trong `.env` phải tương ứng với thông tin kết nối trong `backend/.env`.

## Chạy toàn bộ bằng Docker

Nếu đang chạy dev tại cổng 5173 và 3000, dừng terminal dev bằng `Ctrl+C` trước khi chạy:

```powershell
docker compose up -d --build --wait
```

| Thành phần | Địa chỉ mặc định |
| --- | --- |
| Website | http://localhost:5173 |
| API qua Nginx | http://localhost:5173/api |
| Swagger | http://localhost:5173/api/docs |
| OpenAPI JSON | http://localhost:5173/api/docs-json |
| Backend trực tiếp | http://localhost:3000/api |
| Health check | http://localhost:3000/api/health/ready |

Nginx phục vụ bản build React, hỗ trợ đường dẫn SPA như `/books/1`, `/account/profile` và chuyển các request `/api/` đến NestJS. Backend kết nối PostgreSQL qua mạng Docker nội bộ tại `db:5432`. Compose dùng lại volume `postgres_data` của dự án và mount `backend/uploads` để giữ dữ liệu và ảnh đã upload.

```powershell
docker compose ps
docker compose logs -f backend frontend
docker compose stop
```

Sau khi sửa source, chạy lại `docker compose up -d --build --wait`. Có thể đổi `WEB_PORT`, `API_PORT` và `DB_PORT` trong `.env` nếu bị trùng cổng. Khi đổi địa chỉ website, cập nhật `FRONTEND_ORIGIN` và các URL trả về thanh toán/đặt lại mật khẩu trong cấu hình tương ứng.

## Chạy dev với hot reload

Sau khi cài dependencies lần đầu và mở Docker Desktop, chỉ cần chạy `npm run dev` ở thư mục gốc.

```powershell
npm install
npm run install:all
npm run dev
```

Các lần chạy tiếp theo chỉ cần `npm run dev`. Lệnh tự dừng backend/frontend chạy bằng Compose nếu có, khởi động PostgreSQL và chờ database sẵn sàng rồi chạy NestJS và Vite với hot reload. Nhấn `Ctrl` + nhấp vào link `http://localhost:5173/` trong terminal để mở website. Nhấn `Ctrl+C` để dừng server dev, PostgreSQL tiếp tục chạy.

Backend chạy tại cổng 3000, Vite tại cổng 5173. Với dev, `DATABASE_URL` trong `backend/.env` cần dùng cổng host `DB_PORT` (ví dụ 5433 nếu đã đổi). Hai cách chạy dùng chung database và ảnh upload.

## Swagger và triển khai HTTPS

Swagger mặc định bật ngoài môi trường production. Có thể dùng `/api/auth/login` trong Swagger để nhận session cookie và thử các API cần đăng nhập. Các API admin yêu cầu tài khoản quản trị.

Khi triển khai lên máy chủ, cấu hình reverse proxy HTTPS, đặt `APP_NODE_ENV=production` trong `.env`, dùng URL HTTPS cho `FRONTEND_ORIGIN`, PayOS và đặt lại mật khẩu. Cookie phiên sẽ dùng cờ Secure theo cấu hình production vốn có. Swagger mặc định tắt trong production; đặt `SWAGGER_ENABLED=true` nếu cần bật. Compose mặc định chỉ bind website và API vào loopback; cấu hình `WEB_BIND_ADDRESS` theo cách proxy của máy chủ.
