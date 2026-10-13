import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { rewardsMigration } from '../../database/rewards.migration';
import { RewardsClock, RewardsService } from './rewards.service';
import { RewardsController } from './rewards.controller';

test('Bluk rewards: real PostgreSQL constraints, transactions, concurrency and state', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert(connectionString, 'Set TEST_DATABASE_URL to run the required PostgreSQL tests');
  const schema = `bb_rewards_test_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const db = new Pool({ connectionString, options: `-c search_path=${schema}`, max: 12 });
  let instant = new Date('2026-10-10T16:59:00Z');
  const clock: RewardsClock = { now: () => new Date(instant) };
  const service = new RewardsService(db, clock);
  const at = (date: string) => { instant = new Date(date); };
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users(id) SELECT generate_series(1,20)');
    await db.query(rewardsMigration.sql);
    const campaignId = Number((await db.query('SELECT id FROM bluk_campaigns')).rows[0].id);

    await t.test('new user has zero balance, empty history and independent unclaimed actions', async () => {
      const state = await service.overview(1);
      assert.equal(state.balance, 0); assert.equal(state.daily.streak, 0); assert.equal(state.daily.rewardCycleDay, 1);
      assert.equal(state.history.items.length, 0); assert.equal(state.campaign?.todayClaimed, false);
      assert.equal(state.campaign?.status, 'active');
    });
    await t.test('first claim, retries and 12 simultaneous requests credit exactly one reward', async () => {
      const results = await Promise.all(Array.from({ length: 12 }, () => service.checkin(1)));
      results.forEach(state => { assert.equal(state.balance, 200); assert.equal(state.daily.streak, 1); assert.equal(state.daily.todayClaimed, true); });
      assert.equal((await service.checkin(1)).balance, 200);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM bluk_daily_checkins WHERE user_id=1')).rows[0].n, 1);
      assert.equal((await service.history(1)).items.length, 1);
    });
    await t.test('23:59 and 00:01 Vietnam are distinct claims; Day 7 and Day 8 keep streak', async () => {
      at('2026-10-10T17:01:00Z');
      let state = await service.checkin(1);
      assert.equal(state.daily.streak, 2); assert.equal(state.balance, 400);
      for (let day = 12; day <= 16; day++) { at(`2026-10-${day}T02:00:00Z`); state = await service.checkin(1); }
      assert.equal(state.daily.streak, 7); assert.equal(state.daily.rewardCycleDay, 7); assert.equal(state.balance, 2700);
      assert.equal(state.history.items[0].amount, 1000);
      at('2026-10-17T02:00:00Z'); state = await service.checkin(1);
      assert.equal(state.daily.streak, 8); assert.equal(state.daily.rewardCycleDay, 1); assert.equal(state.balance, 2900);
      at('2026-10-19T02:00:00Z');
      assert.equal((await service.overview(1)).daily.streak, 0);
      state = await service.checkin(1); assert.equal(state.daily.streak, 1); assert.equal(state.daily.rewardCycleDay, 1); assert.equal(state.balance, 3100);
    });
    await t.test('simultaneous box selections, retries and reload keep one selected box and one credit', async () => {
      const results = await Promise.all(Array.from({ length: 12 }, (_, index) => service.openBox(2, campaignId, index % 6 + 1)));
      const first = results[0];
      assert.equal(first.daily.todayClaimed, false);
      assert(first.campaign?.todayClaimed); assert.equal(first.balance, first.campaign.rewardAmount);
      results.forEach(state => { assert.equal(state.balance, first.balance); assert.equal(state.campaign?.selectedBox, first.campaign?.selectedBox); });
      const reloaded = await new RewardsService(db, clock).overview(2);
      assert.deepEqual(reloaded.campaign, first.campaign); assert.equal(reloaded.history.items.length, 1);
      assert.equal((await service.openBox(2, campaignId, 6)).balance, first.balance);
      at('2026-10-21T02:00:00Z');
      assert.equal((await service.overview(2)).campaign?.todayClaimed, false);
      const next = await service.openBox(2, campaignId, 4);
      assert.equal(next.campaign?.selectedBox, 4);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM bluk_campaign_claims WHERE user_id=2')).rows[0].n, 2);
      assert.equal((await service.openBox(2, campaignId, 5)).balance, next.balance);
    });
    await t.test('check-in and mini game can run concurrently without a lost wallet update', async () => {
      await Promise.all([service.checkin(3), service.openBox(3, campaignId, 3)]);
      const state = await service.overview(3);
      assert.equal(state.balance, 200 + state.campaign!.rewardAmount!);
      assert.equal(state.history.items.length, 2); assert(state.daily.todayClaimed);
    });
    await t.test('inclusive event dates, disabled campaign and independent check-in after event ends', async () => {
      at('2026-10-09T16:59:00Z'); await assert.rejects(service.openBox(4, campaignId, 1));
      at('2026-10-09T17:00:00Z'); assert.equal((await service.openBox(4, campaignId, 1)).campaign?.todayClaimed, true);
      at('2027-03-10T16:59:00Z'); assert.equal((await service.openBox(4, campaignId, 2)).campaign?.todayClaimed, true);
      at('2027-03-10T17:00:00Z'); await assert.rejects(service.openBox(4, campaignId, 3));
      assert.equal((await service.overview(4)).campaign?.status, 'ended');
      assert.equal((await service.checkin(4)).daily.todayClaimed, true);
      at('2026-11-01T03:00:00Z');
      await db.query('UPDATE bluk_campaigns SET active=false');
      await assert.rejects(service.openBox(5, campaignId, 1));
      assert.equal((await service.overview(5)).campaign?.status, 'inactive');
      await db.query('UPDATE bluk_campaigns SET active=true');
    });
    await t.test('a ledger failure rolls back claim, newly created wallet and reward', async () => {
      await db.query(`CREATE FUNCTION fail_test_ledger() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN
        IF NEW.user_id=6 THEN RAISE EXCEPTION 'Injected ledger failure'; END IF; RETURN NEW; END $$;
        CREATE TRIGGER fail_test_ledger BEFORE INSERT ON bluk_ledger FOR EACH ROW EXECUTE FUNCTION fail_test_ledger()`);
      await assert.rejects(service.checkin(6), /Injected ledger failure/);
      await assert.rejects(service.openBox(6, campaignId, 1), /Injected ledger failure/);
      for (const table of ['bluk_wallets', 'bluk_daily_checkins', 'bluk_campaign_claims', 'bluk_ledger']) {
        assert.equal((await db.query(`SELECT COUNT(*)::int n FROM ${table} WHERE user_id=6`)).rows[0].n, 0);
      }
      await db.query('DROP TRIGGER fail_test_ledger ON bluk_ledger; DROP FUNCTION fail_test_ledger()');
      assert.equal((await service.checkin(6)).balance, 200);
    });
    await t.test('database enforces unique claims, ledger sources, nonnegative balance and immutable audit', async () => {
      await assert.rejects(db.query(`INSERT INTO bluk_daily_checkins(user_id,attendance_date,reward_cycle_day,streak_after_claim,reward_amount) VALUES(6,'2026-11-01',1,1,200)`), (error: any) => error.code === '23505');
      await assert.rejects(db.query(`INSERT INTO bluk_campaign_claims(user_id,campaign_id,claim_date,selected_box,reward_amount) VALUES(3,$1,'2026-10-21',1,1000)`, [campaignId]), (error: any) => error.code === '23505');
      const claim = (await db.query('SELECT id FROM bluk_daily_checkins WHERE user_id=6')).rows[0];
      await assert.rejects(db.query(`INSERT INTO bluk_ledger(user_id,type,amount,reason,checkin_id) VALUES(6,'CHECKIN_EARN',200,'Duplicate',$1)`, [claim.id]));
      await assert.rejects(db.query('UPDATE bluk_wallets SET balance=99999 WHERE user_id=6'), /through the ledger/);
      await assert.rejects(db.query(`INSERT INTO bluk_ledger(user_id,type,amount,reason) VALUES(6,'ADJUSTMENT',-201,'Invalid negative balance')`));
      await assert.rejects(db.query('UPDATE bluk_ledger SET amount=300 WHERE user_id=6'), /append-only/);
      await assert.rejects(db.query('DELETE FROM bluk_ledger WHERE user_id=6'), /append-only/);
      assert.equal((await service.overview(6)).balance, 200);
    });
    await t.test('history belongs to current user, supports signed entries and stable cursor pagination', async () => {
      await service.checkin(7);
      // Cross a digit boundary: the JSON id is text, but ORDER BY must use the bigint column.
      await db.query('ALTER SEQUENCE bluk_ledger_id_seq RESTART WITH 1000');
      for (let i = 0; i < 25; i++) await db.query(`INSERT INTO bluk_ledger(user_id,type,amount,reason,created_at) VALUES(7,'ADJUSTMENT',10,'Isolated test adjustment','2026-11-01T17:01:00Z')`);
      await db.query(`INSERT INTO bluk_ledger(user_id,type,amount,reason,created_at) VALUES(7,'ADJUSTMENT',-50,'Isolated test reversal','2026-11-01T17:02:00Z')`);
      const first = await service.history(7); assert.equal(first.items.length, 20); assert(first.nextCursor);
      assert.equal(first.items[0].id, '1025');
      assert.equal(first.items[0].amount, -50); assert.equal(first.items[0].date, '2026-11-02');
      const second = await service.history(7, first.nextCursor);
      assert.equal(second.items.length, 7); assert.equal(second.nextCursor, null);
      assert.equal(new Set([...first.items, ...second.items].map(item => item.id)).size, 27);
      const ordered = [...first.items, ...second.items];
      ordered.slice(1).forEach((item, index) => assert(BigInt(ordered[index].id) > BigInt(item.id)));
      assert.equal((await service.history(8)).items.length, 0);
      const sums = (await db.query('SELECT w.user_id,w.balance::text,COALESCE(SUM(l.amount),0)::text total FROM bluk_wallets w LEFT JOIN bluk_ledger l ON l.user_id=w.user_id GROUP BY w.user_id')).rows;
      sums.forEach(row => assert.equal(row.balance, row.total));
      const controller = new RewardsController(service);
      assert.equal((await controller.overview({ id: 8, role: 'admin' } as any)).balance, 0);
      assert.equal((await controller.overview({ id: 8, role: 'customer' } as any)).balance, 0);
    });
  } finally {
    await db.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
});
