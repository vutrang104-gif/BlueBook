import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { Pool } from 'pg';
import { migrations } from '../../database/migrations';
import { ReportingService } from './reporting.service';

test('completed revenue includes missing history once and uses the same Vietnam dates', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert(connectionString, 'Set TEST_DATABASE_URL to an isolated local QA database');
  assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const schema = `bb_revenue_test_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString });
  const db = new Pool({ connectionString, options: `-c search_path=${schema} -c timezone=UTC` });
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    for (const migration of migrations) await db.query(migration.sql);
    const user = (await db.query("INSERT INTO users(email,name) VALUES('revenue@qa.local','Revenue QA') RETURNING id")).rows[0].id;
    const dates = (await db.query(`SELECT (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text today,
      ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-1)::text yesterday,
      ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-6)::text week_start,
      ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-40)::text old,
      ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-60)::text range_start`)).rows[0];
    const now = `${dates.today}T00:05:00+07:00`, old = `${dates.old}T12:00:00+07:00`;
    const order = async (total: number, updatedAt: string, history: string[], status = 'completed') => {
      const id = (await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,total,gross_subtotal,total_discount,
        promotion_discount_amount,vip_discount_amount,status,payment_method,created_at,updated_at)
        VALUES($1,'QA','0900000000','QA',$2,$2,0,0,0,$3,'cod',$4,$5) RETURNING id`,
        [user,total,status,old,updatedAt])).rows[0].id;
      for (const at of history) await db.query("INSERT INTO order_status_history(order_id,to_status,created_at) VALUES($1,'completed',$2)", [id,at]);
    };
    await order(100, now, [now, `${dates.today}T00:06:00+07:00`]);
    await order(200, now, []);
    await order(300, now, [old]);
    await order(400, old, []);
    await order(500, now, [now], 'cancelled');
    await order(600, now, [`${dates.yesterday}T23:59:00+07:00`]);
    const service = new ReportingService(db);
    const dashboard = await service.dashboard(7);
    const all = await service.revenue(dates.range_start, dates.today);
    const week = await service.revenue(dates.week_start, dates.today);
    const day = await service.revenue(dates.today, dates.today);
    const sum = (chart: { value: number }[]) => chart.reduce((total, point) => total + point.value, 0);
    t.diagnostic(JSON.stringify({ dashboard:dashboard.realized_revenue, all:all.realized_revenue,
      dashboardWeek:sum(dashboard.chart), revenueWeek:week.realized_revenue, today:day.realized_revenue }));
    assert.equal(dashboard.realized_revenue, 1600);
    assert.equal(all.realized_revenue, dashboard.realized_revenue);
    assert.equal(all.completed_orders, 5);
    assert.equal(sum(dashboard.chart), 900);
    assert.equal(week.realized_revenue, sum(dashboard.chart));
    assert.equal(sum(week.chart), week.realized_revenue);
    assert.equal(day.realized_revenue, 300);
    assert.equal(day.completed_orders, 2);
    assert.equal(sum(day.chart), 300);
  } finally {
    await db.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
});
