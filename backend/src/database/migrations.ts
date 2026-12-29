import { campaignsMigration } from './campaigns.migration';
import { shippingMigration } from './shipping.migration';
import { blukCheckoutMigration } from './bluk-checkout.migration';
import { notificationsMigration } from './notifications.migration';
import { rewardsMigration } from './rewards.migration';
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
},{
  id:'005_promotion_pricing_snapshots',
  sql:`
    ALTER TABLE orders ADD COLUMN gross_subtotal NUMERIC(14,2);
    ALTER TABLE orders ADD COLUMN total_discount NUMERIC(14,2);
    UPDATE orders SET gross_subtotal=total,total_discount=0 WHERE gross_subtotal IS NULL OR total_discount IS NULL;
    ALTER TABLE orders ALTER COLUMN gross_subtotal SET NOT NULL;
    ALTER TABLE orders ALTER COLUMN total_discount SET NOT NULL;
    ALTER TABLE orders ADD CONSTRAINT orders_pricing_check CHECK(gross_subtotal>=0 AND total_discount>=0 AND total_discount<=gross_subtotal AND total=gross_subtotal-total_discount);

    ALTER TABLE order_items ADD COLUMN gross_line_total NUMERIC(14,2);
    ALTER TABLE order_items ADD COLUMN discount_amount NUMERIC(14,2);
    ALTER TABLE order_items ADD COLUMN net_line_total NUMERIC(14,2);
    UPDATE order_items SET gross_line_total=price*quantity,discount_amount=0,net_line_total=price*quantity
      WHERE gross_line_total IS NULL OR discount_amount IS NULL OR net_line_total IS NULL;
    ALTER TABLE order_items ALTER COLUMN gross_line_total SET NOT NULL;
    ALTER TABLE order_items ALTER COLUMN discount_amount SET NOT NULL;
    ALTER TABLE order_items ALTER COLUMN net_line_total SET NOT NULL;
    ALTER TABLE order_items ADD CONSTRAINT order_items_pricing_check CHECK(gross_line_total>=0 AND discount_amount>=0 AND discount_amount<=gross_line_total AND net_line_total=gross_line_total-discount_amount);

    CREATE TABLE order_promotions (
      id BIGSERIAL PRIMARY KEY,order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      promotion_id INTEGER REFERENCES promotions(id) ON DELETE SET NULL,code_snapshot VARCHAR(80) NOT NULL,name_snapshot VARCHAR(180) NOT NULL,
      discount_type_snapshot VARCHAR(20) NOT NULL CHECK(discount_type_snapshot IN('percentage','fixed')),
      discount_value_snapshot NUMERIC(14,2) NOT NULL,maximum_discount_snapshot NUMERIC(14,2),minimum_order_amount_snapshot NUMERIC(14,2) NOT NULL,
      scope_snapshot VARCHAR(20) NOT NULL CHECK(scope_snapshot IN('order','book','category')),
      eligible_amount NUMERIC(14,2) NOT NULL CHECK(eligible_amount>=0),discount_amount NUMERIC(14,2) NOT NULL CHECK(discount_amount>=0),
      evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(order_id)
    );
    CREATE INDEX idx_order_promotions_promotion ON order_promotions(promotion_id);
  `,
},{
  id:'006_user_voucher_wallet',
  sql:`
    CREATE TABLE user_vouchers (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      promotion_id INTEGER NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
      saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(user_id,promotion_id)
    );
    CREATE INDEX idx_user_vouchers_user_saved ON user_vouchers(user_id,saved_at DESC,promotion_id);
  `,
},{
  id:'007_promotion_usage_limits',
  sql:`
    ALTER TABLE promotions ADD COLUMN usage_limit_total INTEGER;
    ALTER TABLE promotions ADD COLUMN usage_limit_per_user INTEGER;
    ALTER TABLE promotions ADD CONSTRAINT promotions_usage_limit_total_check CHECK(usage_limit_total IS NULL OR usage_limit_total>0);
    ALTER TABLE promotions ADD CONSTRAINT promotions_usage_limit_per_user_check CHECK(usage_limit_per_user IS NULL OR usage_limit_per_user>0);
    CREATE TABLE promotion_usages (
      id BIGSERIAL PRIMARY KEY,
      promotion_id INTEGER NOT NULL REFERENCES promotions(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(order_id,promotion_id)
    );
    CREATE INDEX idx_promotion_usages_promotion ON promotion_usages(promotion_id);
    CREATE INDEX idx_promotion_usages_promotion_user ON promotion_usages(promotion_id,user_id);
    CREATE INDEX idx_promotion_usages_order ON promotion_usages(order_id);
  `,
},{
  id:'008_vip_membership_foundation',
  sql:`
    CREATE TABLE vip_tiers (
      id SERIAL PRIMARY KEY, code VARCHAR(30) NOT NULL UNIQUE CHECK(code=UPPER(code) AND code~'^[A-Z0-9_]+$'),
      name VARCHAR(80) NOT NULL CHECK(BTRIM(name)<>''), level INTEGER NOT NULL UNIQUE CHECK(level>=0),
      minimum_spend NUMERIC(14,2) NOT NULL CHECK(minimum_spend>=0),
      automatic_discount_percent NUMERIC(5,2) NOT NULL CHECK(automatic_discount_percent>=0 AND automatic_discount_percent<=100),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    INSERT INTO vip_tiers(code,name,level,minimum_spend,automatic_discount_percent) VALUES
      ('MEMBER','Member',0,0,0),('SILVER','Silver',1,1000000,1),('GOLD','Gold',2,3000000,2),('PLATINUM','Platinum',3,6000000,3)
    ON CONFLICT(code) DO UPDATE SET name=EXCLUDED.name,level=EXCLUDED.level,minimum_spend=EXCLUDED.minimum_spend,
      automatic_discount_percent=EXCLUDED.automatic_discount_percent,updated_at=NOW();
    CREATE TABLE user_vip_memberships (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, tier_id INTEGER NOT NULL REFERENCES vip_tiers(id),
      eligible_spend NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK(eligible_spend>=0), tier_achieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX idx_user_vip_memberships_tier ON user_vip_memberships(tier_id);
    INSERT INTO user_vip_memberships(user_id,tier_id,eligible_spend,tier_achieved_at)
    SELECT u.id,t.id,sp.eligible_spend,NOW() FROM users u
    CROSS JOIN LATERAL (SELECT COALESCE(SUM(o.total),0)::NUMERIC(14,2) eligible_spend FROM orders o WHERE o.user_id=u.id AND o.status='completed') sp
    JOIN LATERAL (SELECT vt.id FROM vip_tiers vt WHERE vt.minimum_spend<=sp.eligible_spend ORDER BY vt.level DESC LIMIT 1) t ON TRUE
    WHERE u.role='customer'
    ON CONFLICT(user_id) DO NOTHING;
    ALTER TABLE promotions ADD COLUMN minimum_vip_tier_id INTEGER REFERENCES vip_tiers(id);
    CREATE INDEX idx_promotions_minimum_vip_tier ON promotions(minimum_vip_tier_id);
  `,
},{
  id:'009_customer_only_vip_memberships',
  sql:`
    DELETE FROM user_vip_memberships m
    USING users u
    WHERE u.id=m.user_id AND u.role<>'customer';

    CREATE OR REPLACE FUNCTION enforce_customer_vip_membership() RETURNS TRIGGER AS $$
    BEGIN
      IF NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND role='customer') THEN
        RAISE EXCEPTION 'VIP membership is only available to customer accounts' USING ERRCODE='23514';
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
    DROP TRIGGER IF EXISTS trg_customer_vip_membership ON user_vip_memberships;
    CREATE TRIGGER trg_customer_vip_membership
      BEFORE INSERT OR UPDATE OF user_id ON user_vip_memberships
      FOR EACH ROW EXECUTE FUNCTION enforce_customer_vip_membership();

    CREATE OR REPLACE FUNCTION remove_vip_membership_for_non_customer() RETURNS TRIGGER AS $$
    BEGIN
      IF OLD.role='customer' AND NEW.role<>'customer' THEN
        DELETE FROM user_vip_memberships WHERE user_id=NEW.id;
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
    DROP TRIGGER IF EXISTS trg_remove_non_customer_vip_membership ON users;
    CREATE TRIGGER trg_remove_non_customer_vip_membership
      AFTER UPDATE OF role ON users
      FOR EACH ROW EXECUTE FUNCTION remove_vip_membership_for_non_customer();
  `,
},{
  id:'010_vip_pricing_snapshots',
  sql:`
    ALTER TABLE orders ADD COLUMN promotion_discount_amount NUMERIC(14,2);
    ALTER TABLE orders ADD COLUMN vip_discount_amount NUMERIC(14,2);
    ALTER TABLE orders ADD COLUMN vip_tier_code_snapshot VARCHAR(30);
    ALTER TABLE orders ADD COLUMN vip_tier_name_snapshot VARCHAR(80);
    ALTER TABLE orders ADD COLUMN vip_tier_level_snapshot INTEGER;
    ALTER TABLE orders ADD COLUMN vip_discount_percent_snapshot NUMERIC(5,2);
    UPDATE orders SET promotion_discount_amount=total_discount,vip_discount_amount=0;
    ALTER TABLE orders ALTER COLUMN promotion_discount_amount SET NOT NULL;
    ALTER TABLE orders ALTER COLUMN vip_discount_amount SET NOT NULL;
    ALTER TABLE orders ADD CONSTRAINT orders_vip_pricing_check CHECK(promotion_discount_amount>=0 AND vip_discount_amount>=0 AND total_discount=promotion_discount_amount+vip_discount_amount AND total=gross_subtotal-total_discount);
    ALTER TABLE orders ADD CONSTRAINT orders_vip_snapshot_check CHECK((vip_tier_code_snapshot IS NULL AND vip_tier_name_snapshot IS NULL AND vip_tier_level_snapshot IS NULL AND vip_discount_percent_snapshot IS NULL) OR (vip_tier_code_snapshot IS NOT NULL AND vip_tier_name_snapshot IS NOT NULL AND vip_tier_level_snapshot IS NOT NULL AND vip_discount_percent_snapshot>=0 AND vip_discount_percent_snapshot<=100));

    ALTER TABLE order_items ADD COLUMN promotion_discount_amount NUMERIC(14,2);
    ALTER TABLE order_items ADD COLUMN vip_discount_amount NUMERIC(14,2);
    UPDATE order_items SET promotion_discount_amount=discount_amount,vip_discount_amount=0;
    ALTER TABLE order_items ALTER COLUMN promotion_discount_amount SET NOT NULL;
    ALTER TABLE order_items ALTER COLUMN vip_discount_amount SET NOT NULL;
    ALTER TABLE order_items ADD CONSTRAINT order_items_vip_pricing_check CHECK(promotion_discount_amount>=0 AND vip_discount_amount>=0 AND discount_amount=promotion_discount_amount+vip_discount_amount AND net_line_total=gross_line_total-discount_amount);
  `,
},{
  id:'011_review_rating_v1',
  sql:`
    CREATE TABLE reviews (
      id BIGSERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      book_id INTEGER NOT NULL REFERENCES books(id),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT reviews_user_book_unique UNIQUE(user_id,book_id),
      CONSTRAINT reviews_comment_length CHECK(comment IS NULL OR CHAR_LENGTH(comment)<=1000)
    );
    CREATE INDEX idx_reviews_book_newest ON reviews(book_id,created_at DESC,id DESC);
    CREATE INDEX idx_reviews_user ON reviews(user_id,created_at DESC,id DESC);
  `,
},{
  id:'012_payment_refund_balance_v1',
  sql:`
    ALTER TABLE orders ADD COLUMN payment_method VARCHAR(20);
    ALTER TABLE orders ADD COLUMN payment_deadline_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN inventory_reserved BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE orders ADD CONSTRAINT orders_payment_method_check CHECK(payment_method IS NULL OR payment_method IN('cod','payos'));
    ALTER TABLE orders ADD CONSTRAINT orders_payment_deadline_check CHECK((payment_method='payos' AND payment_deadline_at IS NOT NULL) OR payment_method IS DISTINCT FROM 'payos');

    CREATE SEQUENCE payment_order_code_seq AS BIGINT START WITH 1000000000;
    CREATE TABLE payments (
      id BIGSERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      provider VARCHAR(20) NOT NULL CHECK(provider IN('manual','payos')),
      method VARCHAR(20) NOT NULL CHECK(method IN('cod','payos')),
      amount BIGINT NOT NULL CHECK(amount>=0),
      status VARCHAR(20) NOT NULL CHECK(status IN('unpaid','pending','paid','cancelled','expired','failed')),
      provider_order_code BIGINT UNIQUE,
      provider_payment_link_id VARCHAR(180) UNIQUE,
      provider_reference VARCHAR(180),
      checkout_url TEXT,
      expires_at TIMESTAMPTZ,
      paid_at TIMESTAMPTZ,
      cancelled_at TIMESTAMPTZ,
      failed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK((provider='payos' AND provider_order_code IS NOT NULL AND expires_at IS NOT NULL) OR provider='manual')
    );
    CREATE INDEX idx_payments_order_created ON payments(order_id,created_at DESC,id DESC);
    CREATE UNIQUE INDEX idx_payments_one_paid_per_order ON payments(order_id) WHERE status='paid';
    CREATE UNIQUE INDEX idx_payments_one_active_payos_per_order ON payments(order_id) WHERE provider='payos' AND status='pending';

    CREATE TABLE order_cancellation_requests (
      id BIGSERIAL PRIMARY KEY,order_id INTEGER NOT NULL REFERENCES orders(id),user_id INTEGER NOT NULL REFERENCES users(id),
      reason VARCHAR(500) NOT NULL CHECK(BTRIM(reason)<>''),status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),
      reviewed_by INTEGER REFERENCES users(id),review_note VARCHAR(500),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),reviewed_at TIMESTAMPTZ
    );
    CREATE UNIQUE INDEX idx_cancellation_one_pending ON order_cancellation_requests(order_id) WHERE status='pending';
    CREATE INDEX idx_cancellation_user ON order_cancellation_requests(user_id,created_at DESC);

    CREATE TABLE refund_wallets (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      available_balance BIGINT NOT NULL DEFAULT 0 CHECK(available_balance>=0),
      reserved_balance BIGINT NOT NULL DEFAULT 0 CHECK(reserved_balance>=0),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE refunds (
      id BIGSERIAL PRIMARY KEY,order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),user_id INTEGER NOT NULL REFERENCES users(id),
      payment_id BIGINT NOT NULL REFERENCES payments(id),amount BIGINT NOT NULL CHECK(amount>0),reason VARCHAR(500) NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'credited_to_refund_balance' CHECK(status='credited_to_refund_balance'),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE user_bank_accounts (
      id BIGSERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,bank_code VARCHAR(30) NOT NULL,
      bank_name VARCHAR(120) NOT NULL,account_number VARCHAR(50) NOT NULL,account_holder_name VARCHAR(180) NOT NULL,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id,bank_code,account_number)
    );
    CREATE UNIQUE INDEX idx_bank_one_default ON user_bank_accounts(user_id) WHERE is_default;
    CREATE TABLE withdrawal_requests (
      id BIGSERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),amount BIGINT NOT NULL CHECK(amount>0),
      status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN('pending','completed','rejected')),
      bank_account_id BIGINT REFERENCES user_bank_accounts(id) ON DELETE SET NULL,bank_name_snapshot VARCHAR(120) NOT NULL,
      bank_code_snapshot VARCHAR(30) NOT NULL,account_number_snapshot VARCHAR(50) NOT NULL,account_holder_name_snapshot VARCHAR(180) NOT NULL,
      admin_note VARCHAR(500),bank_reference VARCHAR(180),requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),completed_at TIMESTAMPTZ,rejected_at TIMESTAMPTZ
    );
    CREATE INDEX idx_withdrawals_user ON withdrawal_requests(user_id,requested_at DESC);
    CREATE INDEX idx_withdrawals_status ON withdrawal_requests(status,requested_at);
    CREATE TABLE refund_wallet_transactions (
      id BIGSERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),
      type VARCHAR(40) NOT NULL CHECK(type IN('ORDER_REFUND_CREDIT','WITHDRAWAL_RESERVE','WITHDRAWAL_RELEASE','WITHDRAWAL_COMPLETE')),
      available_delta BIGINT NOT NULL,reserved_delta BIGINT NOT NULL,order_id INTEGER REFERENCES orders(id),refund_id BIGINT REFERENCES refunds(id),
      withdrawal_id BIGINT REFERENCES withdrawal_requests(id),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX idx_ledger_refund_credit ON refund_wallet_transactions(refund_id) WHERE type='ORDER_REFUND_CREDIT';
    CREATE UNIQUE INDEX idx_ledger_withdrawal_event ON refund_wallet_transactions(withdrawal_id,type) WHERE withdrawal_id IS NOT NULL;
    CREATE INDEX idx_ledger_user ON refund_wallet_transactions(user_id,created_at DESC,id DESC);
  `,
} ,{
 id:'013_review_one_edit',
 sql:`ALTER TABLE reviews ADD COLUMN edit_count INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE reviews ADD CONSTRAINT reviews_edit_count_check CHECK(edit_count BETWEEN 0 AND 1);
 ALTER TABLE reviews ADD COLUMN edited_at TIMESTAMPTZ;`
},
{
 id:'014_review_visibility',
 sql:`ALTER TABLE reviews ADD COLUMN is_hidden BOOLEAN NOT NULL DEFAULT FALSE;`
},
rewardsMigration,
blukCheckoutMigration,
notificationsMigration,
campaignsMigration,
shippingMigration,
{
  id: 'version_a_saved_books',
  sql: `
    CREATE TABLE user_saved_books (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, book_id)
    );
    CREATE INDEX idx_saved_books_book ON user_saved_books(book_id);
  `,
},
{
  id: 'version_a_profile_phone',
  sql: 'ALTER TABLE users ADD COLUMN profile_phone VARCHAR(30);',
},
{
  id: 'version_a_book_publication',
  sql: `
    ALTER TABLE books ADD COLUMN publication_language VARCHAR(80),
      ADD COLUMN publication_pages INTEGER CHECK(publication_pages > 0),
      ADD COLUMN publication_format VARCHAR(80);
  `,
},
{
  id: 'version_a_category_hierarchy',
  sql: `
    ALTER TABLE categories ADD COLUMN parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL;
    ALTER TABLE categories ADD CONSTRAINT categories_not_own_parent CHECK(parent_id IS NULL OR parent_id <> id);
    CREATE INDEX categories_parent_idx ON categories(parent_id);

    INSERT INTO categories(name,slug) VALUES
      ('Văn học','van-hoc'), ('Tâm lý & kỹ năng','tam-ly-ky-nang'),
      ('Kinh tế & kinh doanh','kinh-te-kinh-doanh'), ('Giáo dục & ngoại ngữ','giao-duc-ngoai-ngu'),
      ('Khoa học & tri thức','khoa-hoc-tri-thuc'), ('Thiếu nhi','thieu-nhi'),
      ('Đời sống & nghệ thuật','doi-song-nghe-thuat') ON CONFLICT DO NOTHING;

    WITH taxonomy(name,slug,parent_slug) AS (VALUES
      ('Tiểu thuyết','tieu-thuyet','van-hoc'), ('Truyện ngắn & tản văn','truyen-ngan-tan-van','van-hoc'),
      ('Trinh thám & kinh dị','trinh-tham-kinh-di','van-hoc'), ('Kỳ ảo & viễn tưởng','ky-ao-vien-tuong','van-hoc'), ('Kinh điển','kinh-dien','van-hoc'),
      ('Tâm lý học','tam-ly-hoc','tam-ly-ky-nang'), ('Phát triển bản thân','phat-trien-ban-than','tam-ly-ky-nang'),
      ('Giao tiếp & ứng xử','giao-tiep-ung-xu','tam-ly-ky-nang'), ('Thói quen & năng suất','thoi-quen-nang-suat','tam-ly-ky-nang'),
      ('Quản trị & lãnh đạo','quan-tri-lanh-dao','kinh-te-kinh-doanh'), ('Marketing & bán hàng','marketing-ban-hang','kinh-te-kinh-doanh'),
      ('Tài chính cá nhân','tai-chinh-ca-nhan','kinh-te-kinh-doanh'), ('Khởi nghiệp','khoi-nghiep','kinh-te-kinh-doanh'),
      ('Học ngoại ngữ','hoc-ngoai-ngu','giao-duc-ngoai-ngu'), ('Sách tham khảo','sach-tham-khao','giao-duc-ngoai-ngu'),
      ('Giáo trình','giao-trinh','giao-duc-ngoai-ngu'), ('Phương pháp học tập','phuong-phap-hoc-tap','giao-duc-ngoai-ngu'),
      ('Khoa học phổ thông','khoa-hoc-pho-thong','khoa-hoc-tri-thuc'), ('Công nghệ','cong-nghe','khoa-hoc-tri-thuc'),
      ('Lịch sử & văn hóa','lich-su-van-hoa','khoa-hoc-tri-thuc'), ('Triết học & xã hội','triet-hoc-xa-hoi','khoa-hoc-tri-thuc'),
      ('Sách tranh','sach-tranh','thieu-nhi'), ('Truyện thiếu nhi','truyen-thieu-nhi','thieu-nhi'),
      ('Kiến thức cho trẻ','kien-thuc-cho-tre','thieu-nhi'), ('Sách tương tác','sach-tuong-tac','thieu-nhi'),
      ('Sức khỏe & đời sống','suc-khoe-doi-song','doi-song-nghe-thuat'), ('Nghệ thuật & thiết kế','nghe-thuat-thiet-ke','doi-song-nghe-thuat'),
      ('Ẩm thực','am-thuc','doi-song-nghe-thuat'), ('Gia đình & nuôi dạy con','gia-dinh-nuoi-day-con','doi-song-nghe-thuat')
    ), assigned AS (
      UPDATE categories SET parent_id=parent.id FROM taxonomy child JOIN categories parent ON parent.slug=child.parent_slug
      WHERE categories.parent_id IS NULL AND categories.id<>parent.id
        AND (categories.slug=child.slug OR categories.name=child.name) RETURNING categories.id
    )
    INSERT INTO categories(name,slug,parent_id)
    SELECT child.name,child.slug,parent.id FROM taxonomy child JOIN categories parent ON parent.slug=child.parent_slug
    ON CONFLICT DO NOTHING;

    UPDATE categories SET parent_id=parent.id FROM categories parent
    WHERE categories.parent_id IS NULL AND (categories.slug,parent.slug) IN
      (('cong-nghe','khoa-hoc-tri-thuc'),('ky-nang','tam-ly-ky-nang'),('kinh-te','kinh-te-kinh-doanh'),
       ('giao-duc','giao-duc-ngoai-ngu'),('khoa-hoc','khoa-hoc-tri-thuc'),('nghe-thuat','doi-song-nghe-thuat'));
  `,
},
{
  id: 'version_a_password_recovery',
  sql: `
    ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0 CHECK(session_version>=0);
    CREATE TABLE customer_password_resets (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      token_hash VARCHAR(64) NOT NULL UNIQUE,
      credential_hash VARCHAR(64) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE TABLE password_reset_limits (
      key_hash VARCHAR(64) PRIMARY KEY,
      window_start TIMESTAMPTZ NOT NULL,
      attempts INTEGER NOT NULL CHECK(attempts>0)
    );
    CREATE INDEX password_reset_limits_window ON password_reset_limits(window_start);
  `,
},
{
  id: 'version_a_legacy_category_parents',
  sql: `
    UPDATE categories SET parent_id=parent.id FROM categories parent
    WHERE categories.parent_id IS NULL AND (categories.slug,parent.slug) IN
      (('kinh-doanh','kinh-te-kinh-doanh'),
       ('khoa-hoc-kham-pha','khoa-hoc-tri-thuc'),
       ('nghe-thuat-sang-tao','doi-song-nghe-thuat'));
  `,
},
{
  id: 'version_a_book_badge_indexes',
  sql: `
    CREATE INDEX IF NOT EXISTS idx_order_items_book_order ON order_items(book_id, order_id) WHERE book_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_books_active_release_created ON books(is_active, COALESCE(release_at, created_at) DESC, id DESC);
  `,
},
{
  id: 'version_a_promotion_distribution',
  sql: `
    ALTER TABLE promotions ADD COLUMN eligible_vip_tiers TEXT[],
      ADD COLUMN public_distributed_at TIMESTAMPTZ,
      ADD COLUMN vip_announced_for TEXT;
    ALTER TABLE promotions ADD CONSTRAINT promotions_eligible_tiers CHECK(
      eligible_vip_tiers IS NULL OR (
        cardinality(eligible_vip_tiers) BETWEEN 1 AND 3 AND
        eligible_vip_tiers <@ ARRAY['MEMBER','SILVER','GOLD','PLATINUM']::TEXT[] AND
        minimum_vip_tier_id IS NULL
      )
    );
    ALTER TABLE notifications DROP CONSTRAINT notifications_category_check,
      ADD CONSTRAINT notifications_category_check CHECK(category IN ('ORDER','PAYMENT','PRODUCT','PROMOTION'));
    ALTER TABLE notifications DROP CONSTRAINT notifications_target_url_check,
      ADD CONSTRAINT notifications_target_url_check CHECK(target_url ~ '^/(orders|books|account|vouchers)([/?]|$)');
    CREATE INDEX promotions_distribution_due ON promotions(start_at) WHERE is_active;
  `,
}
,{
  id: 'version_a_durable_uploads_bytea',
  sql: `
    CREATE TABLE IF NOT EXISTS uploaded_files (
      filename VARCHAR(120) PRIMARY KEY,
      mime_type VARCHAR(80) NOT NULL,
      size_bytes INTEGER NOT NULL CHECK(size_bytes > 0),
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `,
},
{
  id: 'google_identity_subject',
  sql: `
    ALTER TABLE users ADD COLUMN google_sub TEXT UNIQUE;
    ALTER TABLE users ADD CONSTRAINT google_identity_provider CHECK (
      google_sub IS NULL OR (auth_provider='google' AND password_hash IS NULL AND btrim(google_sub)<>'')
    );
  `,
}
];
