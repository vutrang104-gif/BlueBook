import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { migrations } from '../../database/migrations';
import { OrdersService } from '../orders/orders.service';
import { CreateOrderDto } from '../orders/dto/create-order.dto';
import { PaymentsService } from '../payments/payments.service';
import { InventoryService } from '../inventory/inventory.service';
import { RefundsService } from '../refunds/refunds.service';
import { VipService } from '../vip/vip.service';
import { RewardsService } from './rewards.service';

test('Bluk checkout: real PostgreSQL order/payment/ledger integration', async t => {
  assert(process.env.TEST_DATABASE_URL, 'TEST_DATABASE_URL is required');
  const schema = `bb_bluk_checkout_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const db = new Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema}`, max: 16 });
  const created: any[] = [];
  let failProvider = false, bookId: number;
  const provider: any = { create: async (x: any) => { created.push(x); if (failProvider) throw new Error('Provider unavailable'); return { paymentLinkId: `link-${x.orderCode}`, checkoutUrl: `https://example.test/pay/${x.orderCode}` }; }, verify: async (x: any) => x.data, cancel: async () => undefined };
  const config: any = { get: (key: string) => ({ PAYMENT_RESERVATION_MINUTES: '30', PAYOS_RETURN_URL: 'http://localhost/payment/return', PAYOS_CANCEL_URL: 'http://localhost/payment/cancel' } as any)[key] };
  const inventory = new InventoryService(db), refunds = new RefundsService(db), vip = new VipService(db);
  const payments = new PaymentsService(db, config, provider, inventory, refunds);
  const orders = new OrdersService(db, {} as any, inventory, { recordCompletedOrder: async () => {} } as any, vip, payments, refunds);
  const rewards = new RewardsService(db, { now: () => new Date('2026-10-11T03:00:00Z') });
  const dto = (extra: any = {}): CreateOrderDto => ({ idempotencyKey: randomUUID(), paymentMethod: 'cod', recipientName: 'Bluk QA', phone: '0900000000', addressLine: 'QA address', items: [{ bookId, quantity: 1 }], useBluk: true, ...extra });
  const user = async (balance: number) => {
    const row = (await db.query("INSERT INTO users(name,email,password_hash,role) VALUES('Bluk QA',$1,'test','customer') RETURNING id", [`${randomUUID()}@test.local`])).rows[0];
    await db.query('INSERT INTO bluk_wallets(user_id) VALUES($1)', [row.id]);
    if (balance) await db.query("INSERT INTO bluk_ledger(user_id,type,amount,reason) VALUES($1,'ADJUSTMENT',$2,'Test setup')", [row.id, balance]);
    return { id: row.id, name: 'Bluk QA', email: 'qa@test.local', role: 'customer' as const, status: 'active' as const, avatarUrl: null };
  };
  const wallet = async (id: number) => (await db.query('SELECT balance::int,reserved_balance::int FROM bluk_wallets WHERE user_id=$1', [id])).rows[0];
  const count = async (id: number, type: string) => Number((await db.query('SELECT COUNT(*) FROM bluk_ledger WHERE order_id=$1 AND type=$2', [id, type])).rows[0].count);
  const webhook = async (id: number, code = '00') => {
    const p = (await db.query('SELECT * FROM payments WHERE order_id=$1 ORDER BY id DESC LIMIT 1', [id])).rows[0];
    return payments.webhook({ code, success: code === '00', desc: '', signature: 'verified-by-test-provider', data: { code, orderCode: p.provider_order_code, amount: p.amount, reference: `r-${p.id}` } });
  };
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    for (const migration of migrations) await db.query(migration.sql);
    const category = (await db.query('SELECT id FROM categories LIMIT 1')).rows[0].id;
    bookId = (await db.query("INSERT INTO books(title,price,stock,category_id) VALUES('Bluk QA book',100000,1000,$1) RETURNING id", [category])).rows[0].id;
    await db.query('UPDATE vip_tiers SET automatic_discount_percent=0');

    await t.test('OFF preserves old total and wallet, creates no Bluk ledger', async () => {
      const u = await user(30000), o = await orders.create(u, dto({ useBluk: false }));
      assert.equal(o.total, 100000); assert.equal(o.cash_payable, 100000); assert.equal(o.bluk_used, 0);
      assert.deepEqual(await wallet(u.id), { balance: 30000, reserved_balance: 0 });
      assert.equal(Number((await db.query('SELECT COUNT(*) FROM bluk_ledger WHERE order_id=$1', [o.id])).rows[0].count), 0);
    });
    for (const balance of [0, 30000, 100000, 150000]) await t.test(`COD uses min(balance=${balance},100000), full coverage settles without provider`, async () => {
      const u = await user(balance), before = created.length, o = await orders.create(u, dto());
      const used = Math.min(balance, 100000);
      assert.equal(o.bluk_used, used); assert.equal(o.cash_payable, 100000-used);
      assert.equal(o.payment.amount, 100000-used); assert.equal(created.length, before);
      assert.deepEqual(await wallet(u.id), { balance: balance-used, reserved_balance: 0 });
      assert.equal(await count(o.id, 'BLUK_SPEND'), used ? 1 : 0);
      if (used === 100000) { assert.equal(o.payment.status, 'paid'); assert.equal(o.cash_paid, 0); }
    });
    await t.test('full online Bluk skips PayOS, zero cash paid, cancellation never converts Bluk to Refund Wallet', async () => {
      const u = await user(150000), before = created.length, o = await orders.create(u, dto({ paymentMethod: 'payos' }));
      assert.equal(created.length, before); assert.equal(o.bluk_used, 100000); assert.equal(o.cash_paid, 0); assert.equal(o.payment.status, 'paid');
      await assert.rejects(payments.startPayOS(u, o.id));
      await orders.cancelOwned(u, o.id, 'Cancel'); await orders.cancelOwned(u, o.id, 'Cancel again');
      assert.equal((await wallet(u.id)).balance, 150000); assert.equal(await count(o.id, 'ORDER_CANCEL_RESTORE'), 1);
      assert.equal((await refunds.wallet(u.id)).available_balance, 0);
    });
    await t.test('zero payable before Bluk uses none and bypasses provider', async () => {
      await db.query('UPDATE books SET price=0 WHERE id=$1', [bookId]);
      try { const u = await user(1000), before = created.length, o = await orders.create(u, dto({ paymentMethod: 'payos' })); assert.equal(o.bluk_used, 0); assert.equal(o.cash_payable, 0); assert.equal(created.length, before); assert.equal((await wallet(u.id)).balance, 1000); }
      finally { await db.query('UPDATE books SET price=100000 WHERE id=$1', [bookId]); }
    });
    for (const tampered of [1000000, -1000, 1000.5]) await t.test(`DTO ignores client blukAmount=${tampered} and userId, backend caps actual amount`, async () => {
      const u = await user(10000), other = await user(900000);
      const input: any = plainToInstance(CreateOrderDto, { ...dto(), blukAmount: tampered, userId: other.id });
      assert.equal((await validate(input, { whitelist: true })).length, 0);
      assert.equal(input.blukAmount, undefined); assert.equal(input.userId, undefined);
      const o = await orders.create(u, input); assert.equal(o.bluk_used, 10000); assert.equal((await wallet(other.id)).balance, 900000);
    });
    await t.test('tampered amount above payable is ignored; intent must be a real boolean', async () => {
      const u = await user(200000), o = await orders.create(u, dto({ blukAmount: 500000 })); assert.equal(o.bluk_used, 100000);
      for (const value of [-1, 1, 'true', 0.5]) assert((await validate(plainToInstance(CreateOrderDto, dto({ useBluk: value })))).length > 0);
    });
    for (const [voucher, vipPercent] of [[true, 0], [false, 10], [true, 10]] as const) await t.test(`voucher=${voucher}, VIP=${vipPercent}% precede Bluk; quote recalculates items and voucher removal`, async () => {
      await db.query('UPDATE vip_tiers SET automatic_discount_percent=$1', [vipPercent]);
      const code = `BLUK${randomBytes(4).toString('hex').toUpperCase()}`;
      await db.query("INSERT INTO promotions(code,name,discount_type,discount_value,minimum_order_amount,scope,start_at,end_at,is_active) VALUES($1,'QA','fixed',30000,0,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE)", [code]);
      try {
        const u = await user(80000), input = dto({ voucherCode: voucher ? code : undefined });
        const expected = (100000-(voucher ? 30000 : 0))*(1-vipPercent/100);
        const q = await orders.quote(u, input); assert.equal(q.amountBeforeBluk, expected); assert.equal(q.blukUsed, Math.min(80000, expected));
        const changed = await orders.quote(u, { ...input, items: [{ bookId, quantity: 2 }] }); assert.equal(changed.blukUsed, 80000);
        const removed = await orders.quote(u, { ...input, voucherCode: undefined }); assert.equal(removed.amountBeforeBluk, 100000*(1-vipPercent/100));
        const o = await orders.create(u, input); assert.equal(o.total, expected); assert.equal(o.bluk_used, q.blukUsed); assert.equal(o.cash_payable, q.cashPayable);
      } finally { await db.query('UPDATE vip_tiers SET automatic_discount_percent=0'); }
    });
    await t.test('two simultaneous different orders cannot double spend 50000', async () => {
      const u = await user(50000);
      const results = await Promise.all([orders.create(u, dto()), orders.create(u, dto())]);
      assert.equal(results.reduce((n, o) => n+o.bluk_used, 0), 50000); assert.equal((await wallet(u.id)).balance, 0);
    });
    await t.test('12 double clicks/retries and lost response create one order and one spend', async () => {
      const u = await user(50000), input = dto();
      const results = await Promise.all(Array.from({ length: 12 }, () => orders.create(u, input)));
      assert.equal(new Set(results.map(o => o.id)).size, 1); assert.equal(await count(results[0].id, 'BLUK_SPEND'), 1);
      assert.equal((await orders.create(u, input)).id, results[0].id);
      await assert.rejects(orders.create(u, { ...input, useBluk: false }));
    });
    await t.test('async reserves, charges remaining cash, retries do not reserve again, repeated success spends once', async () => {
      const u = await user(30000), input = dto({ paymentMethod: 'payos' }), o = await orders.create(u, input);
      assert.equal(created.at(-1).amount, 70000); assert.deepEqual(await wallet(u.id), { balance: 0, reserved_balance: 30000 });
      await orders.create(u, input); await payments.startPayOS(u, o.id);
      assert.equal(await count(o.id, 'BLUK_RESERVE'), 1);
      await Promise.all(Array.from({ length: 6 }, () => webhook(o.id)));
      assert.equal(await count(o.id, 'BLUK_SPEND'), 1); assert.deepEqual(await wallet(u.id), { balance: 0, reserved_balance: 0 });
      const detail = await orders.detail(o.id, u); assert.equal(detail.cash_paid, 70000);
      const history = await rewards.history(u.id); assert(history.items.some(x => x.type === 'BLUK_SPEND' && x.amount === -30000));
      await Promise.all([orders.cancelOwned(u, o.id, 'Cancel'), orders.cancelOwned(u, o.id, 'Cancel')]);
      assert.equal((await wallet(u.id)).balance, 30000); assert.equal(await count(o.id, 'ORDER_CANCEL_RESTORE'), 1);
      assert.equal((await refunds.wallet(u.id)).available_balance, 70000);
      assert((await rewards.history(u.id)).items.some(x => x.type === 'ORDER_CANCEL_RESTORE' && x.amount === 30000));
    });
    await t.test('provider creation failure releases once; retry original checkout does not reserve anew', async () => {
      const u = await user(30000), input = dto({ paymentMethod: 'payos' }); failProvider = true;
      try { await assert.rejects(orders.create(u, input), /Provider unavailable/); } finally { failProvider = false; }
      const o = await orders.create(u, input); assert.equal(o.status, 'cancelled'); assert.equal(await count(o.id, 'BLUK_RELEASE'), 1);
      assert.deepEqual(await wallet(u.id), { balance: 30000, reserved_balance: 0 });
    });
    await t.test('unpaid reserved Bluk cannot leave pending via approval; settled order can', async () => {
      const u = await user(30000), o = await orders.create(u, dto({ paymentMethod: 'payos' }));
      await assert.rejects(orders.setStatus(o.id, 'approved'));
      await webhook(o.id); await orders.setStatus(o.id, 'approved');
      assert.equal((await orders.detail(o.id, u)).status, 'approved');
    });
    for (const action of ['cancel', 'expiry']) await t.test(`true race: success versus ${action} preserves balance, ledger and cash refund`, async () => {
      for (let iteration = 0; iteration < 3; iteration++) {
        const u = await user(30000), o = await orders.create(u, dto({ paymentMethod: 'payos' }));
        if (action === 'expiry') await db.query("UPDATE orders SET payment_deadline_at=NOW()-INTERVAL '1 second' WHERE id=$1", [o.id]);
        await Promise.all([webhook(o.id), action === 'cancel' ? orders.cancelOwned(u, o.id, 'Race') : payments.expireOrderIfDue(o.id)]);
        const detail = await orders.detail(o.id, u), balance = await wallet(u.id);
        assert.equal(balance.reserved_balance, 0);
        assert.equal(balance.balance, detail.status === 'cancelled' ? 30000 : 0);
        assert.equal((await refunds.wallet(u.id)).available_balance, detail.status === 'cancelled' ? 70000 : 0);
        assert((await count(o.id, 'BLUK_SPEND')) <= 1);
        assert((await count(o.id, 'BLUK_RELEASE')) + (await count(o.id, 'ORDER_CANCEL_RESTORE')) <= 1);
      }
    });
    await t.test('100% voucher leaves zero before Bluk, does not reserve and does not call PayOS', async () => {
      const code = `FREE${randomBytes(4).toString('hex')}`;
      await db.query("INSERT INTO promotions(code,name,discount_type,discount_value,minimum_order_amount,scope,start_at,end_at,is_active) VALUES($1,'Free QA','percentage',100,0,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE)", [code.toUpperCase()]);
      const u = await user(50000), before = created.length, o = await orders.create(u, dto({ paymentMethod: 'payos', voucherCode: code }));
      assert.equal(o.bluk_used, 0); assert.equal(o.cash_payable, 0); assert.equal(created.length, before); assert.equal((await wallet(u.id)).balance, 50000);
    });
    for (const action of ['failure', 'expiry', 'cancel', 'reject']) await t.test(`${action}: repeated callbacks restore reservation once; late success refunds cash only`, async () => {
      const u = await user(30000), o = await orders.create(u, dto({ paymentMethod: 'payos' }));
      if (action === 'failure') { await webhook(o.id, '01'); await webhook(o.id, '01'); }
      if (action === 'expiry') { await db.query("UPDATE orders SET payment_deadline_at=NOW()-INTERVAL '1 second' WHERE id=$1", [o.id]); await payments.expireOrderIfDue(o.id); await payments.expireOrderIfDue(o.id); }
      if (action === 'cancel') { await orders.cancelOwned(u, o.id, 'Cancel'); await orders.cancelOwned(u, o.id, 'Cancel'); }
      if (action === 'reject') { await orders.setStatus(o.id, 'rejected'); await orders.setStatus(o.id, 'rejected'); }
      assert.equal(await count(o.id, 'BLUK_RELEASE'), 1); assert.deepEqual(await wallet(u.id), { balance: 30000, reserved_balance: 0 });
      await webhook(o.id); await webhook(o.id);
      assert.equal(await count(o.id, 'BLUK_SPEND'), 0); assert.equal((await refunds.wallet(u.id)).available_balance, 70000);
    });
    await t.test('reject spent COD restores once; approved cancellation review restores full Bluk', async () => {
      const u = await user(50000), o = await orders.create(u, dto());
      await orders.setStatus(o.id, 'rejected'); await orders.setStatus(o.id, 'rejected');
      assert.equal(await count(o.id, 'ORDER_CANCEL_RESTORE'), 1);
      const second = await orders.create(u, dto()); await orders.setStatus(second.id, 'approved');
      const request = await orders.requestCancellation(u, second.id, 'Please cancel');
      await orders.reviewCancellation(request.id, true, u.id); await orders.reviewCancellation(request.id, true, u.id);
      assert.equal((await wallet(u.id)).balance, 50000); assert.equal(await count(second.id, 'ORDER_CANCEL_RESTORE'), 1);
    });
    await t.test('quote/refresh never mutates wallet; check-in and game still credit after spending', async () => {
      const u = await user(30000); const input = dto();
      await orders.quote(u, input); await orders.quote(u, input); assert.equal((await wallet(u.id)).balance, 30000);
      await orders.create(u, input); const state = await rewards.checkin(u.id); assert.equal(state.balance, 200);
      const opened = await rewards.openBox(u.id, state.campaign!.id, 1); assert(opened.balance >= 1200);
    });
    await t.test('wallet invariants and every available/reserved delta reconcile to immutable ledger', async () => {
      const bad = await db.query(`SELECT w.user_id FROM bluk_wallets w LEFT JOIN bluk_ledger l ON l.user_id=w.user_id GROUP BY w.user_id HAVING w.balance<>COALESCE(SUM(CASE WHEN l.type='BLUK_SPEND' THEN 0 ELSE l.amount END),0) OR w.reserved_balance<>COALESCE(SUM(CASE WHEN l.type IN('BLUK_RESERVE','BLUK_RELEASE') THEN -l.amount WHEN l.type='BLUK_SPEND' THEN l.amount ELSE 0 END),0) OR w.balance<0 OR w.reserved_balance<0`);
      assert.equal(bad.rowCount, 0);
      await assert.rejects(db.query('UPDATE bluk_wallets SET reserved_balance=reserved_balance+1'));
      await assert.rejects(db.query('DELETE FROM bluk_ledger'));
    });
  } finally {
    await db.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await admin.end();
  }
});
