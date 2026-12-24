import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { Pool } from 'pg';
import { BooksService } from './books.service';
import { RecommendationsService } from '../recommendations/recommendations.service';
import { migrations } from '../../database/migrations';

test('Book NEW and HOT badge rules across list, detail, related, and recommendations', async t => {
  const connectionString = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  assert(connectionString, 'Set TEST_DATABASE_URL or DATABASE_URL');
  const schema = `bb_badge_test_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString });
  const db = new Pool({ connectionString, options: `-c search_path=${schema}` });
  const uploads = { removeOrphaned: async () => undefined } as never;
  const booksService = new BooksService(db, uploads);
  const recommendationsService = new RecommendationsService(db);
  const key = `badge-test-${Date.now()}`;
  const categories: number[] = [];
  const authors: number[] = [];
  const books: number[] = [];
  const orders: number[] = [];
  const users: number[] = [];

  await admin.query(`CREATE SCHEMA ${schema}`);
  for (const migration of migrations) {
    await db.query(migration.sql);
  }
  // Age seeded books so only test books control the 30-day NEW window
  await db.query(`UPDATE books SET created_at = NOW() - INTERVAL '90 days'`);

  const createCategory = async (suffix: string) => {
    const id = (await db.query(
      'INSERT INTO categories(name,slug) VALUES($1,$2) RETURNING id',
      [`${key}-${suffix}`, `${key}-${suffix}`],
    )).rows[0].id as number;
    categories.push(id);
    return id;
  };

  const createAuthor = async (suffix: string) => {
    const id = (await db.query(
      'INSERT INTO authors(name,normalized_name,slug) VALUES($1,$2,$3) RETURNING id',
      [`${key}-${suffix}`, `${key}-${suffix}`, `${key}-${suffix}`],
    )).rows[0].id as number;
    authors.push(id);
    return id;
  };

  const createBook = async (
    suffix: string,
    categoryId: number,
    authorId: number,
    opts: {
      stock?: number;
      isActive?: boolean;
      createdDaysAgo?: number;
      releaseStatus?: 'on_sale' | 'scheduled' | 'cancelled';
      releaseOffsetDays?: number | null;
    } = {},
  ) => {
    const {
      stock = 10,
      isActive = true,
      createdDaysAgo = 45,
      releaseStatus = 'on_sale',
      releaseOffsetDays = null,
    } = opts;
    const id = (await db.query(
      `INSERT INTO books(title,author,description,price,stock,category_id,is_active,created_at,release_status,release_at)
       VALUES($1,$2,'',120000,$3,$4,$5,NOW() - ($6 || ' days')::interval,$7,
              CASE WHEN $8::double precision IS NULL THEN NULL ELSE NOW() + ($8 || ' days')::interval END)
       RETURNING id`,
      [`${key}-${suffix}`, `${key}-author`, stock, categoryId, isActive, createdDaysAgo, releaseStatus, releaseOffsetDays],
    )).rows[0].id as number;
    books.push(id);
    await db.query('INSERT INTO book_authors(book_id,author_id) VALUES($1,$2)', [id, authorId]);
    return id;
  };

  const createOrder = async (bookId: number, status: string, quantity: number) => {
    const userId = (await db.query(
      `INSERT INTO users(email,name,role,status) VALUES($1,'Badge buyer','customer','active') RETURNING id`,
      [`${key}-${users.length}@test.local`],
    )).rows[0].id as number;
    users.push(userId);
    const orderId = (await db.query(
      `INSERT INTO orders(user_id,customer_name,phone,address,note,total,status,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount)
       VALUES($1,'Buyer','0900000000','Address','',120000,$2,120000,0,0,0) RETURNING id`,
      [userId, status],
    )).rows[0].id as number;
    orders.push(orderId);
    await db.query(
      `INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount)
       VALUES($1,$2,'Badge book',120000,$3,120000,0,120000,0,0)`,
      [orderId, bookId, quantity],
    );
    return userId;
  };

  try {
    const catId = await createCategory('cat');
    const authorId = await createAuthor('author');

    // Push 13 very recent purchasable books so Top-12 NEW cutoff is deterministic
    const topNewIds: number[] = [];
    for (let i = 0; i < 12; i++) {
      // Spread in the last ~12 minutes so these 12 are guaranteed newest in DB
      const id = (await db.query(
        `INSERT INTO books(title,author,description,price,stock,category_id,is_active,created_at,release_status)
         VALUES($1,$2,'',120000,10,$3,TRUE,NOW() - ($4 || ' seconds')::interval,'on_sale')
         RETURNING id`,
        [`${key}-top-new-${i}`, `${key}-author`, catId, 600 - i * 30],
      )).rows[0].id as number;
      books.push(id);
      await db.query('INSERT INTO book_authors(book_id,author_id) VALUES($1,$2)', [id, authorId]);
      topNewIds.push(id);
    }

    const thirteenthNew = await createBook('13th-new', catId, authorId, { createdDaysAgo: 2 });
    const outOfStockNew = await createBook('oos-new', catId, authorId, { stock: 0, createdDaysAgo: 0 });
    const upcomingNew = await createBook('upcoming-new', catId, authorId, {
      stock: 10,
      createdDaysAgo: 0,
      releaseStatus: 'scheduled',
      releaseOffsetDays: 5,
    });
    const oldReleasedRecently = (await db.query(
      `INSERT INTO books(title,author,description,price,stock,category_id,is_active,created_at,release_status,release_at)
       VALUES($1,$2,'',120000,10,$3,TRUE,NOW() - INTERVAL '60 days','on_sale',NOW() - INTERVAL '5 seconds')
       RETURNING id`,
      [`${key}-released-now`, `${key}-author`, catId],
    )).rows[0].id as number;
    books.push(oldReleasedRecently);
    await db.query('INSERT INTO book_authors(book_id,author_id) VALUES($1,$2)', [oldReleasedRecently, authorId]);

    // HOT candidates (use high quantities so they deterministically beat any existing QA rows)
    const hotTop5: number[] = [];
    for (let i = 0; i < 5; i++) {
      const id = await createBook(`hot-${i}`, catId, authorId, { stock: 15, createdDaysAgo: 60 });
      await createOrder(id, 'completed', 10000 + i * 10);
      hotTop5.push(id);
    }
    const hotSixth = await createBook('hot-6th', catId, authorId, { stock: 15, createdDaysAgo: 60 });
    await createOrder(hotSixth, 'completed', 5000);
    const hotBelowMin = await createBook('hot-below-min', catId, authorId, { stock: 15, createdDaysAgo: 60 });
    await createOrder(hotBelowMin, 'completed', 2);
    const hotPendingOnly = await createBook('hot-pending', catId, authorId, { stock: 15, createdDaysAgo: 60 });
    await createOrder(hotPendingOnly, 'pending', 99999);
    const hotOutOfStock = await createBook('hot-oos', catId, authorId, { stock: 0, createdDaysAgo: 60 });
    await createOrder(hotOutOfStock, 'completed', 99999);

    await t.test('NEW respects Top 12, release_at, stock > 0, and non-upcoming', async () => {
      const releasedDetail = await booksService.detail(oldReleasedRecently);
      assert.equal(releasedDetail.is_new, true);

      const newestCreated = await booksService.detail(topNewIds[topNewIds.length - 1]);
      assert.equal(newestCreated.is_new, true);

      // Because oldReleasedRecently took 1 of the Top 12 slots, topNewIds[0] (oldest of the 12) and thirteenthNew fall outside Top 12
      const pushedOut = await booksService.detail(topNewIds[0]);
      assert.equal(pushedOut.is_new, false);
      const thirteenth = await booksService.detail(thirteenthNew);
      assert.equal(thirteenth.is_new, false);

      const oos = await booksService.detail(outOfStockNew);
      assert.equal(oos.is_new, false);

      const upcoming = await booksService.detail(upcomingNew);
      assert.equal(upcoming.is_upcoming, true);
      assert.equal(upcoming.is_new, false);
    });

    await t.test('HOT respects Top 5, completed orders, min qty >= 3, and stock > 0', async () => {
      for (const id of hotTop5) {
        const row = await booksService.detail(id);
        assert.equal(row.is_hot, true);
      }
      assert.equal((await booksService.detail(hotSixth)).is_hot, false);
      assert.equal((await booksService.detail(hotBelowMin)).is_hot, false);
      assert.equal((await booksService.detail(hotPendingOnly)).is_hot, false);
      assert.equal((await booksService.detail(hotOutOfStock)).is_hot, false);
    });

    await t.test('related() and recommendations.forUser() include is_new and is_hot', async () => {
      const related = await booksService.related(thirteenthNew);
      assert.ok(related.length > 0);
      assert.equal(typeof related[0].is_new, 'boolean');
      assert.equal(typeof related[0].is_hot, 'boolean');
      assert.equal(related.find(item => item.id === hotTop5[4])?.is_hot, true);

      const viewerId = (await db.query(
        `INSERT INTO users(email,name,role,status) VALUES($1,'Rec viewer','customer','active') RETURNING id`,
        [`${key}-viewer@test.local`],
      )).rows[0].id as number;
      users.push(viewerId);
      await recommendationsService.track(viewerId, thirteenthNew, 'view');
      const rec = await recommendationsService.forUser(viewerId);
      assert.ok(rec.items.length > 0);
      for (const item of rec.items) {
        assert.equal(typeof item.is_new, 'boolean');
        assert.equal(typeof item.is_hot, 'boolean');
      }
    });

    await t.test('badge indexes exist in PostgreSQL', async () => {
      const idx = await db.query(
        `SELECT indexname FROM pg_indexes WHERE schemaname=$1 AND indexname IN ('idx_order_items_book_order','idx_books_active_release_created')`,
        [schema],
      );
      assert.equal(idx.rows.length, 2);
    });
  } finally {
    await db.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => undefined);
    await admin.end();
  }
});
