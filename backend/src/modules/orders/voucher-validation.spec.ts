import assert from 'node:assert/strict';
import test from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { VipService } from '../vip/vip.service';

type Promo = Record<string, any>;

function harness(promotions: Record<string, Promo>) {
  const statements: string[] = [];
  const book = { id: 9, title: 'Test book', price: '1000', stock: 10, category_id: 2, category_name: 'Test' };
  const db: any = {
    async query(sql: string, params: any[] = []) {
      if (sql.includes('FROM bluk_wallets')) return { rows: [] };
      statements.push(sql);
      if (sql.includes('FROM books b JOIN categories c')) return { rows: [book], rowCount: 1 };
      if (sql.includes('SELECT pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      if (sql === 'SELECT role FROM users WHERE id=$1') return { rows: [{ role: 'customer' }], rowCount: 1 };
      if (sql.includes('WITH spending AS')) return { rows: [{ user_id: 1 }], rowCount: 1 };
      if (sql.includes('SELECT required.name required_name')) {
        const promo = promotions[params[0]];
        return { rows: promo ? [{ required_name: promo.required_name, required_level: promo.required_level, current_level: promo.current_level }] : [], rowCount: promo ? 1 : 0 };
      }
      if (sql.includes('FROM promotions p LEFT JOIN promotion_books')) {
        const promo = promotions[params[0]];
        return { rows: promo ? [promo] : [], rowCount: promo ? 1 : 0 };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  const vip = new VipService(db);
  const vipWithPricing: any = {
    assertPromotionEligibility: (queryable: any, userId: number, code: string) => vip.assertPromotionEligibility(queryable, userId, code),
    pricingRule: async () => ({ tierCode: 'MEMBER', tierName: 'Member', tierLevel: 0, discountPercentHundredths: 0 }),
  };
  const service = new OrdersService(db, {} as any, { reserveForOrder: async () => { statements.push('RESERVE'); } } as any, {} as any, vipWithPricing, { createInitial: async () => { statements.push('PAYMENT'); } } as any, {} as any);
  return { service, db, statements };
}

const now = Date.now();
const promotion = (code: string, requiredLevel: number | null, currentLevel = 0): Promo => ({
  id: 4, code, name: code, discount_type: 'percentage', discount_value: '10', maximum_discount: null,
  minimum_order_amount: '0', usage_limit_total: null, usage_limit_per_user: null, scope: 'order',
  is_active: true, start_at: new Date(now - 60_000), end_at: new Date(now + 60_000), total_usage: 0,
  user_usage: 0, book_ids: [], category_ids: [], required_name: requiredLevel === null ? null : 'Gold',
  required_level: requiredLevel, current_level: currentLevel,
});
const user = { id: 1, email: 'test@example.com', name: 'Test', role: 'customer' as const, status: 'active' as const };
const quoteInput = (voucherCode?: string) => ({ items: [{ bookId: 9, quantity: 1 }], voucherCode } as any);

test('unknown voucher follows the ordinary invalid-promotion business error', async () => {
  const { service } = harness({});
  await assert.rejects(service.quote(user as any, quoteInput('TYPO')), (error: any) => {
    assert.ok(error instanceof BadRequestException);
    assert.equal((error.getResponse() as any).code, 'PROMOTION_INVALID');
    assert.doesNotMatch(error.stack || '', /TypeError/);
    return true;
  });
});

test('promotion without a VIP requirement still prices normally', async () => {
  const { service } = harness({ SALE10: promotion('SALE10', null) });
  const result = await service.quote(user as any, quoteInput('SALE10'));
  assert.equal(result.promotion?.code, 'SALE10');
  assert.equal(result.promotionDiscount, 100);
});

test('VIP restricted promotion still rejects an ineligible customer', async () => {
  const { service } = harness({ GOLD10: promotion('GOLD10', 2, 1) });
  await assert.rejects(service.quote(user as any, quoteInput('GOLD10')), (error: any) => {
    assert.ok(error instanceof BadRequestException);
    assert.equal((error.getResponse() as any).code, 'PROMOTION_VIP_TIER_REQUIRED');
    return true;
  });
});

test('VIP restricted promotion follows normal pricing for an eligible customer', async () => {
  const { service } = harness({ GOLD10: promotion('GOLD10', 2, 2) });
  const result = await service.quote(user as any, quoteInput('GOLD10'));
  assert.equal(result.promotion?.code, 'GOLD10');
  assert.equal(result.promotionDiscount, 100);
});

test('no voucher remains unaffected', async () => {
  const { service } = harness({});
  const result = await service.quote(user as any, quoteInput());
  assert.equal(result.promotion, null);
  assert.equal(result.finalTotal, 1000);
});

test('invalid voucher fails before order, payment, or inventory writes', async () => {
  const h = harness({});
  const client: any = {
    query: async (sql: string, params: any[] = []) => {
      h.statements.push(sql);
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
      if (sql.includes('SELECT id,idempotency_hash FROM orders')) return { rows: [], rowCount: 0 };
      if (sql.includes('SELECT id FROM promotions WHERE code=$1 FOR UPDATE')) return { rows: [], rowCount: 0 };
      return h.db.query(sql, params);
    },
    release() {},
  };
  h.db.connect = async () => client;
  const addresses: any = { findForCheckout: async () => ({ recipientName: 'Test', phone: '0900000000', addressLine: 'Test address' }) };
  (h.service as any).addresses = addresses;
  await assert.rejects(h.service.create(user as any, {
    idempotencyKey: 'test-invalid-voucher', paymentMethod: 'cod', note: '', addressId: 1,
    items: [{ bookId: 9, quantity: 1 }], voucherCode: 'TYPO',
  } as any), (error: any) => error instanceof BadRequestException && (error.getResponse() as any).code === 'PROMOTION_INVALID');
  assert.equal(h.statements.some(sql => /INSERT INTO orders|INSERT INTO payments|RESERVE|PAYMENT/.test(sql)), false);
});
