export type Migration = { id: string; sql: string };

export const migrations: Migration[] = [{
  id: '001_baseline_and_domain_ownership',
  sql: `
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,name VARCHAR(120) NOT NULL UNIQUE,slug VARCHAR(120) NOT NULL UNIQUE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS books (
      id SERIAL PRIMARY KEY,title VARCHAR(255) NOT NULL,author VARCHAR(180) NOT NULL DEFAULT '',description TEXT NOT NULL DEFAULT '',
      price NUMERIC(12,2) NOT NULL CHECK(price>=0),stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),
      low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK(low_stock_threshold>=0),category_id INTEGER REFERENCES categories(id),
      image_url TEXT,is_active BOOLEAN NOT NULL DEFAULT TRUE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE books ADD COLUMN IF NOT EXISTS image_url TEXT;
    ALTER TABLE books ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE books ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER NOT NULL DEFAULT 5;
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

    INSERT INTO categories(name,slug) VALUES ('Văn học','van-hoc'),('Kỹ năng','ky-nang'),('Công nghệ','cong-nghe') ON CONFLICT(slug) DO NOTHING;
    INSERT INTO books(title,author,description,price,stock,category_id)
    SELECT x.title,x.author,x.description,x.price,x.stock,c.id FROM (VALUES
      ('Người bán sách và biển xanh','BlueBook Studio','Một câu chuyện về những trang sách và hành trình khám phá.',125000::numeric,22,'van-hoc'),
      ('Ngày mai bắt đầu hôm nay','BlueBook Studio','Những ghi chú nhỏ để xây dựng thói quen tốt.',99000::numeric,34,'ky-nang'),
      ('Lập trình web từ nền tảng','BlueBook Studio','Khám phá giao diện, API và hệ quản trị dữ liệu.',189000::numeric,18,'cong-nghe'),
      ('Một trang sách mỗi ngày','BlueBook Studio','Tản văn dành cho những buổi chiều yên tĩnh.',79000::numeric,42,'van-hoc'),
      ('Tư duy thiết kế sản phẩm','BlueBook Studio','Từ vấn đề của người dùng đến trải nghiệm sản phẩm.',159000::numeric,12,'ky-nang'),
      ('TypeScript thực hành','BlueBook Studio','Làm quen với hệ thống kiểu dữ liệu trong ứng dụng web.',215000::numeric,15,'cong-nghe')
    ) x(title,author,description,price,stock,category_slug) JOIN categories c ON c.slug=x.category_slug
    WHERE NOT EXISTS(SELECT 1 FROM books);

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,email VARCHAR(255) NOT NULL UNIQUE,name VARCHAR(180) NOT NULL,avatar_url TEXT,password_hash TEXT,
      auth_provider VARCHAR(20) NOT NULL DEFAULT 'local',role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK(role IN('customer','admin')),
      status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK(status IN('active','disabled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) NOT NULL DEFAULT 'local';
    CREATE TABLE IF NOT EXISTS user_addresses (
      id SERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,recipient_name VARCHAR(180) NOT NULL,
      phone VARCHAR(30) NOT NULL,address_line VARCHAR(500) NOT NULL,ward VARCHAR(180) NOT NULL DEFAULT '',district VARCHAR(180) NOT NULL DEFAULT '',
      province VARCHAR(180) NOT NULL DEFAULT '',note VARCHAR(500) NOT NULL DEFAULT '',is_default BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_user_addresses_one_default ON user_addresses(user_id) WHERE is_default;
    CREATE INDEX IF NOT EXISTS idx_user_addresses_user ON user_addresses(user_id,created_at DESC);

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),customer_name VARCHAR(180) NOT NULL,phone VARCHAR(30) NOT NULL,
      address TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',total NUMERIC(14,2) NOT NULL CHECK(total>=0),status VARCHAR(20) NOT NULL DEFAULT 'pending',
      shipping_recipient_name VARCHAR(180),shipping_phone VARCHAR(30),shipping_address_line VARCHAR(500),shipping_ward VARCHAR(180) NOT NULL DEFAULT '',
      shipping_district VARCHAR(180) NOT NULL DEFAULT '',shipping_province VARCHAR(180) NOT NULL DEFAULT '',shipping_note VARCHAR(500) NOT NULL DEFAULT '',
      cancelled_at TIMESTAMPTZ,cancel_reason VARCHAR(500),cancelled_by INTEGER REFERENCES users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_recipient_name VARCHAR(180);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_phone VARCHAR(30);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_address_line VARCHAR(500);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_ward VARCHAR(180) NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_district VARCHAR(180) NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_province VARCHAR(180) NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_note VARCHAR(500) NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancel_reason VARCHAR(500);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_by INTEGER REFERENCES users(id);
    ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
    ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK(status IN('pending','approved','rejected','completed','cancelled'));
    UPDATE orders SET shipping_recipient_name=COALESCE(shipping_recipient_name,customer_name),shipping_phone=COALESCE(shipping_phone,phone),shipping_address_line=COALESCE(shipping_address_line,address);
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
      title VARCHAR(255) NOT NULL,price NUMERIC(12,2) NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0),category_name VARCHAR(180),category_id_snapshot INTEGER
    );
    ALTER TABLE order_items ADD COLUMN IF NOT EXISTS category_name VARCHAR(180);
    ALTER TABLE order_items ADD COLUMN IF NOT EXISTS category_id_snapshot INTEGER;
    UPDATE order_items oi SET category_name=c.name FROM books b JOIN categories c ON c.id=b.category_id WHERE oi.book_id=b.id AND oi.category_name IS NULL;
    UPDATE order_items oi SET category_id_snapshot=b.category_id FROM books b WHERE oi.book_id=b.id AND oi.category_id_snapshot IS NULL;

    CREATE TABLE IF NOT EXISTS book_images (
      id SERIAL PRIMARY KEY,book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,url TEXT NOT NULL,sort_order INTEGER NOT NULL DEFAULT 0,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    INSERT INTO book_images(book_id,url,sort_order) SELECT b.id,b.image_url,0 FROM books b WHERE b.image_url IS NOT NULL AND b.image_url<>'' AND NOT EXISTS(SELECT 1 FROM book_images bi WHERE bi.book_id=b.id);
    CREATE INDEX IF NOT EXISTS idx_book_images_book_id ON book_images(book_id,sort_order);

    CREATE TABLE IF NOT EXISTS authors (
      id SERIAL PRIMARY KEY,name VARCHAR(180) NOT NULL,normalized_name VARCHAR(180) NOT NULL UNIQUE,slug VARCHAR(200) NOT NULL UNIQUE,
      avatar_url TEXT,bio TEXT NOT NULL DEFAULT '',is_active BOOLEAN NOT NULL DEFAULT TRUE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS book_authors (
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,author_id INTEGER NOT NULL REFERENCES authors(id),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(book_id,author_id)
    );
    INSERT INTO authors(name,normalized_name,slug)
    SELECT MIN(clean_name),LOWER(clean_name),'author-'||SUBSTRING(MD5(LOWER(clean_name)),1,12)
    FROM (SELECT REGEXP_REPLACE(TRIM(author),'\\s+',' ','g') clean_name FROM books WHERE TRIM(author)<>'') legacy GROUP BY LOWER(clean_name)
    ON CONFLICT(normalized_name) DO NOTHING;
    INSERT INTO book_authors(book_id,author_id)
    SELECT b.id,a.id FROM books b JOIN authors a ON a.normalized_name=LOWER(REGEXP_REPLACE(TRIM(b.author),'\\s+',' ','g'))
    WHERE TRIM(b.author)<>'' ON CONFLICT DO NOTHING;
    CREATE INDEX IF NOT EXISTS idx_book_authors_author ON book_authors(author_id,book_id);
    CREATE INDEX IF NOT EXISTS idx_authors_active_name ON authors(is_active,name);

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id BIGSERIAL PRIMARY KEY,book_id INTEGER NOT NULL REFERENCES books(id),delta INTEGER NOT NULL,reason VARCHAR(500) NOT NULL DEFAULT '',
      source VARCHAR(30) NOT NULL,created_by INTEGER REFERENCES users(id),related_order_id INTEGER REFERENCES orders(id),stock_before INTEGER,stock_after INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE inventory_movements ADD COLUMN IF NOT EXISTS related_order_id INTEGER REFERENCES orders(id);
    ALTER TABLE inventory_movements ADD COLUMN IF NOT EXISTS stock_before INTEGER;
    ALTER TABLE inventory_movements ADD COLUMN IF NOT EXISTS stock_after INTEGER;
    ALTER TABLE inventory_movements DROP CONSTRAINT IF EXISTS inventory_movements_source_check;
    ALTER TABLE inventory_movements ADD CONSTRAINT inventory_movements_source_check CHECK(source IN('restock','manual_adjustment','order','cancellation'));
    CREATE INDEX IF NOT EXISTS idx_inventory_movements_book ON inventory_movements(book_id,created_at DESC);

    CREATE TABLE IF NOT EXISTS order_status_history (
      id BIGSERIAL PRIMARY KEY,order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,from_status VARCHAR(20),to_status VARCHAR(20) NOT NULL,
      reason VARCHAR(500),changed_by_user_id INTEGER REFERENCES users(id),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    INSERT INTO order_status_history(order_id,from_status,to_status,reason,created_at)
    SELECT o.id,NULL,o.status,'Bản ghi hiện trạng khi nâng cấp',o.created_at FROM orders o
    WHERE NOT EXISTS(SELECT 1 FROM order_status_history h WHERE h.order_id=o.id);
    CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON order_status_history(order_id,created_at,id);

    CREATE TABLE IF NOT EXISTS user_book_events (
      id BIGSERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      event_type VARCHAR(30) NOT NULL CHECK(event_type IN('view','add_to_cart','order')),order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE user_book_events ADD COLUMN IF NOT EXISTS order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE;
    DELETE FROM user_book_events WHERE event_type='order';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_user_book_events_realized_order ON user_book_events(order_id,book_id,event_type) WHERE order_id IS NOT NULL AND event_type='order';
    INSERT INTO user_book_events(user_id,book_id,event_type,order_id,created_at)
    SELECT DISTINCT o.user_id,oi.book_id,'order',o.id,o.updated_at FROM orders o JOIN order_items oi ON oi.order_id=o.id
    WHERE o.status='completed' AND oi.book_id IS NOT NULL ON CONFLICT DO NOTHING;
    CREATE INDEX IF NOT EXISTS idx_user_book_events_user ON user_book_events(user_id,created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_user_book_events_book ON user_book_events(book_id,event_type);
    CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_books_active ON books(is_active,id);
  `,
},{
  id:'002_reporting_snapshot_reconciliation',
  sql:`
    ALTER TABLE order_items ADD COLUMN IF NOT EXISTS category_id_snapshot INTEGER;
    UPDATE order_items oi SET category_id_snapshot=b.category_id
    FROM books b WHERE oi.book_id=b.id AND oi.category_id_snapshot IS NULL;
    CREATE INDEX IF NOT EXISTS idx_order_items_category_snapshot ON order_items(category_id_snapshot);
  `,
},{
  id:'003_order_checkout_idempotency',
  sql:`
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key UUID;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_hash CHAR(64);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_user_idempotency_key
      ON orders(user_id,idempotency_key) WHERE idempotency_key IS NOT NULL;
  `,
},{
  id:'004_promotion_admin_foundation',
  sql:`
    CREATE TABLE promotions (
      id SERIAL PRIMARY KEY,
      name VARCHAR(180) NOT NULL CHECK(BTRIM(name) <> ''),
      code VARCHAR(80) NOT NULL UNIQUE CHECK(code = UPPER(code) AND code ~ '^[A-Z0-9_-]+$'),
      description TEXT NOT NULL DEFAULT '',
      discount_type VARCHAR(20) NOT NULL CHECK(discount_type IN('percentage','fixed')),
      discount_value NUMERIC(14,2) NOT NULL CHECK(discount_value > 0),
      maximum_discount NUMERIC(14,2),
      minimum_order_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK(minimum_order_amount >= 0),
      scope VARCHAR(20) NOT NULL CHECK(scope IN('order','book','category')),
      start_at TIMESTAMPTZ NOT NULL,
      end_at TIMESTAMPTZ NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK(start_at < end_at),
      CHECK((discount_type='percentage' AND discount_value<=100) OR discount_type='fixed'),
      CHECK((discount_type='percentage' AND (maximum_discount IS NULL OR maximum_discount>0)) OR (discount_type='fixed' AND maximum_discount IS NULL))
    );
    CREATE TABLE promotion_books (
      promotion_id INTEGER NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id),
      PRIMARY KEY(promotion_id,book_id)
    );
    CREATE TABLE promotion_categories (
      promotion_id INTEGER NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      PRIMARY KEY(promotion_id,category_id)
    );
    CREATE INDEX idx_promotions_schedule ON promotions(is_active,start_at,end_at);
    CREATE INDEX idx_promotions_scope ON promotions(scope);
    CREATE INDEX idx_promotion_books_book ON promotion_books(book_id,promotion_id);
    CREATE INDEX idx_promotion_categories_category ON promotion_categories(category_id,promotion_id);
  `,
}];
