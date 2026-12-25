import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { Pool } from 'pg';
import { migrations } from '../../database/migrations';
import { AccountService } from '../account/account.service';
import { NotificationsService } from '../notifications/notifications.service';
import { VipService } from '../vip/vip.service';
import { SavePromotionDto } from './dto/save-promotion.dto';
import { distributeDuePromotions } from './promotion-distribution';
import { PromotionsService } from './promotions.service';

test('public voucher distribution and exact-tier announcements are atomic and retry-safe', async () => {
  const connectionString = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  assert.ok(connectionString, 'Set local TEST_DATABASE_URL or DATABASE_URL');
  assert.ok(process.env.TEST_DATABASE_URL || ['localhost', '127.0.0.1', '::1'].includes(new URL(connectionString).hostname));
  const schema = `bb_promotion_qa_${randomBytes(8).toString('hex')}`;
  const owner = new Pool({ connectionString });
  const db = new Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    await owner.query(`CREATE SCHEMA ${schema}`);
    for (const migration of migrations) await db.query(migration.sql);
    const customers = (await db.query(`INSERT INTO users(email,name,role) VALUES
      ('member@qa.local','Member','customer'),('silver@qa.local','Silver','customer'),
      ('gold@qa.local','Gold','customer'),('other@qa.local','Admin','admin') RETURNING id`)).rows;
    const [member,silver,gold,admin] = customers.map(user => Number(user.id));
    await db.query(`INSERT INTO user_vip_memberships(user_id,tier_id,eligible_spend)
      SELECT $1,id,0 FROM vip_tiers WHERE code='SILVER' ON CONFLICT(user_id) DO UPDATE SET tier_id=EXCLUDED.tier_id`, [silver]);
    await db.query(`INSERT INTO user_vip_memberships(user_id,tier_id,eligible_spend)
      SELECT $1,id,0 FROM vip_tiers WHERE code='GOLD' ON CONFLICT(user_id) DO UPDATE SET tier_id=EXCLUDED.tier_id`, [gold]);
    const promotions = new PromotionsService(db);
    const vip = new VipService(db);
    const account = new AccountService(db, {} as any, vip);
    const notifications = new NotificationsService(db);
    const hours = (value: number) => new Date(Date.now() + value * 3600000).toISOString();
    const dto = (code: string, overrides: Partial<SavePromotionDto> = {}): SavePromotionDto => ({
      name: code, code, discountType: 'percentage', discountValue: 10, minimumOrderAmount: 0,
      scope: 'order', startAt: hours(-1), endAt: hours(96), isActive: true, bookIds: [], categoryIds: [], ...overrides,
    });
    const saved = async (id: number) => (await db.query('SELECT user_id FROM user_vouchers WHERE promotion_id=$1 ORDER BY user_id',[id])).rows.map(row => Number(row.user_id));
    const notified = async (id: number) => (await db.query(`SELECT user_id FROM notifications WHERE metadata->>'promotionId'=$1 ORDER BY user_id`,[String(id)])).rows.map(row => Number(row.user_id));

    const publicVoucher = await promotions.create(dto('QA_PUBLIC', { eligibleVipTiers: [] }));
    assert.deepEqual(await saved(publicVoucher.id), [member,silver,gold]);
    assert.deepEqual(await notified(publicVoucher.id), [member,silver,gold]);
    await account.removeVoucher(member, publicVoucher.id);
    await Promise.all([distributeDuePromotions(db), distributeDuePromotions(db)]);
    assert.deepEqual(await saved(publicVoucher.id), [silver,gold]);
    assert.deepEqual(await notified(publicVoucher.id), [member,silver,gold]);

    const scheduledPublic = await promotions.create(dto('QA_SCHEDULED_PUBLIC', { startAt: hours(1) }));
    assert.deepEqual(await saved(scheduledPublic.id), []);
    await db.query(`UPDATE promotions SET start_at=NOW()-INTERVAL '1 minute' WHERE id=$1`, [scheduledPublic.id]);
    await distributeDuePromotions(db);
    assert.deepEqual(await saved(scheduledPublic.id), [member,silver,gold]);

    const draft = await promotions.create(dto('QA_DRAFT', { isActive: false }));
    assert.deepEqual(await saved(draft.id), []);
    await promotions.setActive(draft.id, true);
    assert.deepEqual(await saved(draft.id), [member,silver,gold]);
    await promotions.setActive(draft.id, false);
    await promotions.setActive(draft.id, true);
    assert.deepEqual(await notified(draft.id), [member,silver,gold]);

    await assert.rejects(promotions.create(dto('QA_LATE', { eligibleVipTiers: ['SILVER'], startAt: hours(24) })), /48 giờ/);
    const restricted = await promotions.create(dto('QA_SILVER', { eligibleVipTiers: ['SILVER'], startAt: hours(72) }));
    assert.deepEqual(await notified(restricted.id), []);
    await db.query(`UPDATE promotions SET start_at=NOW()+INTERVAL '47 hours' WHERE id=$1`, [restricted.id]);
    await Promise.all([distributeDuePromotions(db), distributeDuePromotions(db)]);
    assert.deepEqual(await notified(restricted.id), [member,silver,gold]);
    assert.deepEqual(await saved(restricted.id), []);
    await assert.rejects(account.saveVoucher(member, restricted.code));
    await assert.rejects(account.saveVoucher(gold, restricted.code));
    await account.saveVoucher(silver, restricted.code);
    assert.deepEqual(await saved(restricted.id), [silver]);
    await assert.rejects(account.saveVoucher(admin, publicVoucher.code));
    const edited = await promotions.update(restricted.id, dto('QA_SILVER', {
      eligibleVipTiers: ['SILVER'], startAt: (await promotions.detail(restricted.id)).startAt.toISOString(),
    }));
    assert.deepEqual(edited.eligibleVipTiers, ['SILVER']);
    assert.deepEqual(await notified(restricted.id), [member,silver,gold]);
    assert.equal((await notifications.list(member, 1, 20, 'PROMOTION')).items.some((item: { targetUrl: string }) => item.targetUrl === `/vouchers?promotion=${restricted.id}`), true);
    assert.equal((await notifications.list(admin, 1, 20, 'PROMOTION')).total, 0);
  } finally {
    await db.end();
    await owner.query(`DROP SCHEMA ${schema} CASCADE`);
    await owner.end();
  }
});
