# Gói dữ liệu Demo Catalog — BlueBook (Cloud Test)

Thư mục `database/demo/` chứa **dữ liệu danh mục sách demo** phục vụ môi trường **cloud test** đã chạy sẵn migrations của nhánh `vutrang2`.  
Tuyệt đối **không chứa** tài khoản, mật khẩu, phiên đăng nhập, thông tin khách hàng, đơn hàng thật hay `.env`.

---

## 1. Thành phần trong thư mục

```text
database/demo/
├── 01-catalog-demo.sql               # BẮT BUỘC: categories, authors, books, book_authors, book_images
├── 02-promotions-demo-optional.sql   # TÙY CHỌN: 1 khuyến mãi demo (DEMO_CATALOG_10) + promotion_books
├── manifest.json                     # Thống kê số dòng, dải ID, kiểm kê ảnh và danh sách bảng loại trừ
└── README-IMPORT.md                  # Tài liệu hướng dẫn nạp dữ liệu
```

### Số lượng bản ghi xuất

| Bảng | Tệp SQL | Số dòng | Dải ID |
|---|---|---:|---|
| `categories` | `01-catalog-demo.sql` | 41 | `1..50` (cây 2 cấp cha–con) |
| `authors` | `01-catalog-demo.sql` | 180 | `1..305` |
| `books` | `01-catalog-demo.sql` | 152 | `1..164` |
| `book_authors` | `01-catalog-demo.sql` | 198 | FK `book_id` + `author_id` |
| `book_images` | `01-catalog-demo.sql` | 145 | `1..145` |
| `promotions` *(tùy chọn)* | `02-promotions-demo-optional.sql` | 1 | `1` (`DEMO_CATALOG_10`) |
| `promotion_books` *(tùy chọn)* | `02-promotions-demo-optional.sql` | 8 | Sách `id 7..14` |
| `promotion_categories` *(tùy chọn)* | `02-promotions-demo-optional.sql` | 0 | — |

### Dữ liệu đã loại trừ hoàn toàn

- **Tài khoản & bảo mật:** `users`, `customer_password_resets`, `password_reset_limits`, toàn bộ `.env` / bí mật.
- **Thông tin khách hàng & tương tác:** `user_addresses`, `user_bank_accounts`, `user_saved_books`, `user_vip_memberships`, `user_vouchers`, `user_book_events`, `reviews`, `notifications`, `product_release_reminders`.
- **Đơn hàng, kho, thanh toán, hoàn tiền, Bluk, vận chuyển:** `orders`, `order_items`, `order_promotions`, `order_status_history`, `order_cancellation_requests`, `payments`, `shipments`, `shipment_events`, `inventory_movements`, `refund_wallets`, `refunds`, `refund_wallet_transactions`, `withdrawal_requests`, `bluk_wallets`, `bluk_daily_checkins`, `bluk_campaign_claims`, `bluk_ledger`, `promotion_usages`, `campaigns`, `product_launch_campaigns`.
- **Giữ nguyên từ migrations của DB đích (không ghi đè):** `schema_migrations`, `vip_tiers`, `bluk_campaigns`.

---

## 2. Về `backend/uploads/` và ảnh bìa sách

Kiểm kê toàn bộ đường dẫn ảnh của 152 sách và 180 tác giả trong gói xuất:

- **120 sách (`id 7..126`):** Dùng URL HTTPS bên ngoài (`https://bizweb.dktcdn.net/...`).
- **25 sách Version-A (`id 139..163`, tồn kho `0`):** Dùng ảnh tĩnh frontend `/bluebook/version-a/...` (đã có sẵn trong `frontend/public/bluebook/version-a/` của mã nguồn Git, tự đóng gói khi build frontend).
- **7 sách (`id 1..6` và `id 164` — *Ghi chép bên cửa sổ mùa đông*):** `image_url` là `NULL` (frontend tự hiển thị bìa mặc định).
- **`backend/uploads/` được catalog tham chiếu:** **0 tệp**. Không cần copy thêm tệp upload nào lên server cho bộ dữ liệu demo này.

---

## 3. Cơ chế xử lý dữ liệu seed & tránh trùng ID

Khi backend BlueBook khởi chạy lần đầu trên DB cloud test, migrations tự tạo sẵn dữ liệu seed mặc định (`37` danh mục, `1` tác giả `BlueBook Studio`, `6` sách mẫu). Nếu `INSERT` thẳng dữ liệu demo lên trên sẽ bị trùng khóa chính (`id`) và trùng `UNIQUE(name)` / `UNIQUE(slug)` ở bảng `categories`.

Tệp `01-catalog-demo.sql` xử lý an toàn trong **1 transaction duy nhất (`BEGIN; ... COMMIT;`)**:

1. **Kiểm tra an toàn trước khi chạy (Fail-fast guard):**
   - Xác nhận các bảng catalog đã tồn tại (migrations đã chạy).
   - **Tự động hủy (rollback)** nếu phát hiện DB đích đã có dữ liệu giao dịch/người dùng liên kết với sách (`orders`, `order_items`, `reviews`, `inventory_movements`, `promotion_books`, `promotion_categories`, `user_saved_books`, `user_book_events`, `product_launch_campaigns`, `product_release_reminders`).
2. **Xóa sạch chỉ các dòng seed catalog theo đúng thứ tự khóa ngoại:**
   `book_images` → `book_authors` → `books` → `authors` → đặt `categories.parent_id = NULL` → `categories`.  
   Không chạm tới `users`, `vip_tiers`, `bluk_campaigns`, `schema_migrations`.
3. **Nạp lại dữ liệu giữ nguyên ID & khóa ngoại:**
   - Nạp `categories` qua **2 bước** (`parent_id = NULL` trước, sau đó `UPDATE parent_id`) để tránh lỗi self-FK khi `id` danh mục con nhỏ hơn `id` danh mục cha (ví dụ `id=2 → parent_id=16`).
   - Nạp lần lượt `authors` → `books` → `book_authors` → `book_images`.
4. **Cập nhật lại toàn bộ sequence (`setval`):**
   Đẩy `categories_id_seq`, `authors_id_seq`, `books_id_seq`, `book_images_id_seq` lên đúng `MAX(id)` để mọi thao tác tạo mới sau này trên Admin không bao giờ đụng trùng ID.

---

## 4. Hướng dẫn nạp lên môi trường Cloud Test

### Điều kiện tiên quyết
1. Đã chạy backend BlueBook ít nhất 1 lần (hoặc chạy xong toàn bộ migrations của nhánh `vutrang2`) trên DB cloud test.
2. DB cloud test chưa có đơn hàng/đánh giá/dữ liệu giao dịch thật tham chiếu tới sách.

### Bước 1 — Nạp catalog demo (`01-catalog-demo.sql`)

**Cách A: Kết nối trực tiếp qua `psql` với `DATABASE_URL` (Cloud SQL / Managed Postgres / VPS)**

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/demo/01-catalog-demo.sql
```

*(Nếu dùng schema riêng khác `public`, truyền `search_path` trước khi chạy:)*

```bash
PGOPTIONS="-c search_path=ten_schema_cua_ban,public" \
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/demo/01-catalog-demo.sql
```

**Cách B: Chạy qua Docker Compose trên server cloud**

```bash
docker compose exec -T db psql -U "${POSTGRES_USER:-bluebook}" -d "${POSTGRES_DB:-bluebook}" \
  -v ON_ERROR_STOP=1 < database/demo/01-catalog-demo.sql
```

### Bước 2 — (Tùy chọn) Nạp khuyến mãi demo (`02-promotions-demo-optional.sql`)

Chỉ chạy bước này **sau Bước 1** nếu muốn có sẵn 1 mã khuyến mãi mẫu `DEMO_CATALOG_10` (giảm 10% cho 8 tựa sách `id 7..14`):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/demo/02-promotions-demo-optional.sql
```

### Bước 3 — Kiểm tra sau khi nạp

```sql
SELECT 'categories' AS tbl, count(*) AS cnt, max(id) AS max_id FROM categories
UNION ALL SELECT 'authors', count(*), max(id) FROM authors
UNION ALL SELECT 'books', count(*), max(id) FROM books
UNION ALL SELECT 'book_authors', count(*), max(book_id) FROM book_authors
UNION ALL SELECT 'book_images', count(*), max(id) FROM book_images
UNION ALL SELECT 'promotions', count(*), max(id) FROM promotions
UNION ALL SELECT 'users_untouched', count(*), coalesce(max(id), 0) FROM users
UNION ALL SELECT 'orders_untouched', count(*), coalesce(max(id), 0) FROM orders;
```

Kết quả mong đợi:
- `categories = 41` (`max_id = 50`)
- `authors = 180` (`max_id = 305`)
- `books = 152` (`max_id = 164`)
- `book_authors = 198`
- `book_images = 145` (`max_id = 145`)
- `promotions = 1` (nếu chạy Bước 2) hoặc `0` (nếu bỏ qua)
- `users_untouched` & `orders_untouched`: giữ nguyên trạng thái DB đích.

---

## 5. Ghi chú dữ liệu
- Danh mục `id = 9` (*Chuyên đề kiểm thử ảnh*) đang ở trạng thái ẩn (`is_active = false`, `0` sách), không hiển thị trên giao diện khách hàng.
- 25 tựa Version-A (`id 139..163`) có tồn kho `0` theo cấu hình catalog tham chiếu.
