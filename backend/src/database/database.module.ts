import { Global, Module, OnModuleDestroy, Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

export const DB_POOL = Symbol('DB_POOL');

@Injectable()
class DatabaseSetupService implements OnApplicationBootstrap {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async onApplicationBootstrap() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        name VARCHAR(180) NOT NULL,
        avatar_url TEXT,
        role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
        status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) NOT NULL DEFAULT 'local';
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        customer_name VARCHAR(180) NOT NULL,
        phone VARCHAR(30) NOT NULL,
        address TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        total NUMERIC(14,2) NOT NULL CHECK (total >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','completed')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
        title VARCHAR(255) NOT NULL,
        price NUMERIC(12,2) NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity > 0)
      );
      ALTER TABLE books ADD COLUMN IF NOT EXISTS image_url TEXT;
      CREATE TABLE IF NOT EXISTS book_images (
        id SERIAL PRIMARY KEY,
        book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
        url TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      INSERT INTO book_images(book_id,url,sort_order)
      SELECT b.id,b.image_url,0 FROM books b
      WHERE b.image_url IS NOT NULL AND b.image_url<>''
        AND NOT EXISTS (SELECT 1 FROM book_images bi WHERE bi.book_id=b.id);
      CREATE INDEX IF NOT EXISTS idx_book_images_book_id ON book_images(book_id,sort_order);
      CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE TABLE IF NOT EXISTS user_book_events (
        id BIGSERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
        event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('view','add_to_cart','order')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_user_book_events_user ON user_book_events(user_id,created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_user_book_events_book ON user_book_events(book_id,event_type);
    `);
  }
}
@Global()
@Module({
  providers: [{
    provide: DB_POOL,
    inject: [ConfigService],
    useFactory: (config: ConfigService) => new Pool({ connectionString: config.getOrThrow<string>('DATABASE_URL') }),
  }, DatabaseSetupService],
  exports: [DB_POOL],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}
  async onModuleDestroy() { await this.pool.end(); }
}
