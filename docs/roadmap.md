# Kế hoạch phát triển BlueBook v2

## Đã có trong bộ khung
- NestJS API: `GET /api/health`, `GET /api/books?q=&category=&page=&limit=`, `GET /api/books/:id`.
- PostgreSQL schema mẫu `categories`, `books`, dữ liệu demo tự tạo (không phải dữ liệu BlueBook cũ).
- React frontend: trang chủ, lọc danh mục, tìm sách, trạng thái tải/lỗi.

## Cần phát triển (CHƯA CÓ trong bộ khung)
1. Phân tích nghiệp vụ repo cũ và lập bảng ánh xạ chức năng/màn hình sang hệ thống mới.
2. Thiết kế schema/migration đầy đủ: users, roles, authors, book_authors, inventory, carts, orders, order_items, payments.
3. Authentication + authorization, hashing, refresh tokens/cookie an toàn.
4. Admin CRUD sách và thể loại, upload ảnh với kiểm soát loại/kích thước file.
5. Trang chi tiết sách, cart, checkout, order management; transaction kiểm tra tồn kho, lưu giá ở thời điểm mua.
6. Thanh toán sandbox nếu cần; tuyệt đối không lưu thông tin thẻ trực tiếp.
7. Kiểm thử unit/integration/e2e, validation, CI, deployment, backup.

## Gợi ý quản lý migration
`database/init.sql` chỉ là bootstrap demo trong Docker; từ lúc phát triển thật, chuyển qua Prisma Migrate hoặc một công cụ migration thống nhất. Không sửa trực tiếp init.sql với kỳ vọng DB đã có volume sẽ tự cập nhật.
