-- Demo schema + seed; runs only when postgres_data is initialized for the first time.
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY, name VARCHAR(120) NOT NULL UNIQUE, slug VARCHAR(120) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS books (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(180) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category_id INTEGER REFERENCES categories(id),
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO categories (name, slug) VALUES
 ('Văn học', 'van-hoc'), ('Kỹ năng', 'ky-nang'), ('Công nghệ', 'cong-nghe')
ON CONFLICT (slug) DO NOTHING;
INSERT INTO books (title, author, description, price, stock, category_id)
SELECT x.title, x.author, x.description, x.price, x.stock, c.id
FROM (VALUES
 ('Người bán sách và biển xanh', 'BlueBook Studio', 'Một câu chuyện về những trang sách và hành trình khám phá.', 125000::numeric, 22, 'van-hoc'),
 ('Ngày mai bắt đầu hôm nay', 'BlueBook Studio', 'Những ghi chú nhỏ để xây dựng thói quen tốt.', 99000::numeric, 34, 'ky-nang'),
 ('Lập trình web từ nền tảng', 'BlueBook Studio', 'Khám phá giao diện, API và hệ quản trị dữ liệu.', 189000::numeric, 18, 'cong-nghe'),
 ('Một trang sách mỗi ngày', 'BlueBook Studio', 'Tản văn dành cho những buổi chiều yên tĩnh.', 79000::numeric, 42, 'van-hoc'),
 ('Tư duy thiết kế sản phẩm', 'BlueBook Studio', 'Từ vấn đề của người dùng đến trải nghiệm sản phẩm.', 159000::numeric, 12, 'ky-nang'),
 ('TypeScript thực hành', 'BlueBook Studio', 'Làm quen với hệ thống kiểu dữ liệu trong ứng dụng web.', 215000::numeric, 15, 'cong-nghe')
) AS x(title, author, description, price, stock, category_slug)
JOIN categories c ON c.slug = x.category_slug
WHERE NOT EXISTS (SELECT 1 FROM books);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE, name VARCHAR(180) NOT NULL,
  avatar_url TEXT, password_hash TEXT, auth_provider VARCHAR(20) NOT NULL DEFAULT 'local',
  role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), customer_name VARCHAR(180) NOT NULL,
  phone VARCHAR(30) NOT NULL, address TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  total NUMERIC(14,2) NOT NULL CHECK (total >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id INTEGER REFERENCES books(id) ON DELETE SET NULL, title VARCHAR(255) NOT NULL,
  price NUMERIC(12,2) NOT NULL, quantity INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE TABLE IF NOT EXISTS book_images (
  id SERIAL PRIMARY KEY, book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  url TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS user_book_events (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('view','add_to_cart','order')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_book_events_user ON user_book_events(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_book_events_book ON user_book_events(book_id,event_type);
