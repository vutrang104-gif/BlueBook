import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Pool } from 'pg';
import { migrations } from '../../database/migrations';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { PaymentsService } from '../payments/payments.service';
import { RefundsService } from '../refunds/refunds.service';
import { InventoryService } from '../inventory/inventory.service';
import { OrdersService } from '../orders/orders.service';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AuthService } from '../auth/auth.service';
import { AuthGuard, AdminGuard } from '../auth/auth.guard';
@Module({})
class HttpTestModule {
}
test('Notification V1 real PostgreSQL transactions, ownership, webhook and release scheduler', async (t) => {
    const connectionString = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
    assert.ok(connectionString, 'Set local TEST_DATABASE_URL or DATABASE_URL');
    assert.ok(process.env.TEST_DATABASE_URL || ['localhost', '127.0.0.1', '::1'].includes(new URL(connectionString!).hostname));
    const admin = new Pool({ connectionString });
    const schema = `bb_notifications_qa_${Date.now()}`;
    const db = new Pool({ connectionString, options: `-c search_path=${schema}`, max: 6 });
    try {
        await admin.query(`CREATE SCHEMA ${schema}`);
        for (const migration of migrations)
            await db.query(migration.sql);
        const users = (await db.query(`INSERT INTO users(email,name,role)VALUES('a@qa.local','A','customer'),('b@qa.local','B','customer'),('admin@qa.local','Admin','admin') RETURNING id`)).rows;
        const [a, b, adminId] = users.map(row => Number(row.id));
        const service = new NotificationsService(db);
        const controller = new NotificationsController(service);
        const refunds = new RefundsService(db);
        const payments = new PaymentsService(db, {} as any, { verify: async (body: any) => body.data, cancel: async () => { } } as any, new InventoryService(db), refunds);
        const orders = new OrdersService(db, {} as any, new InventoryService(db), {recordCompletedOrder:async()=>{}} as any, {reconcile:async()=>{}} as any, payments, refunds);
        const makeOrder = async (status = 'pending') => Number((await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,payment_method,status,inventory_reserved)VALUES($1,'A','0900000000','QA',1000,1000,0,0,0,'cod',$2,false) RETURNING id`, [a, status])).rows[0].id);
        const number = async (type: string) => Number((await db.query('SELECT COUNT(*)::int count FROM notifications WHERE type=$1', [type])).rows[0].count);
        await t.test('order transitions dedupe, real invalid transition and rollback', async () => {
            const id = await makeOrder();
            await (orders as any).transition(id, 'approved');
            await (orders as any).transition(id, 'approved');
            assert.equal(await number('ORDER_APPROVED'), 1);
            await assert.rejects((orders as any).transition(id, 'rejected'));
            assert.equal(await number('ORDER_REJECTED'), 0);
            const cancelled = await makeOrder();
            await (orders as any).transition(cancelled, 'cancelled');
            assert.equal(await number('ORDER_CANCELLED'), 1);
            const rejected = await makeOrder();
            await (orders as any).transition(rejected, 'rejected');
            assert.equal(await number('ORDER_REJECTED'), 1);
            const client = await db.connect();
            try {
                await client.query('BEGIN');
                await client.query(`UPDATE orders SET status='completed' WHERE id=$1`, [id]);
                await client.query('ROLLBACK');
            }
            finally {
                client.release();
            }
            assert.equal(await number('ORDER_COMPLETED'), 0);
            await (orders as any).transition(id,'completed');
            await (orders as any).transition(id,'completed');
            await assert.rejects((orders as any).transition(id,'approved'));
            assert.equal(await number('ORDER_COMPLETED'), 1);
        });
        await t.test('verified duplicate payment webhook and actual refund credit produce one each', async () => {
            const id = await makeOrder('cancelled');
            const payment = (await db.query(`INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at,provider_payment_link_id)VALUES($1,'payos','payos',1000,'pending',nextval('payment_order_code_seq'),NOW()+INTERVAL '1 hour','qa-link')RETURNING provider_order_code`, [id])).rows[0];
            const body: any = { data: { orderCode: Number(payment.provider_order_code), amount: 1000, code: '00', reference: 'QA' } };
            await payments.webhook(body);
            await payments.webhook(body);
            assert.equal(await number('PAYMENT_SUCCESS'), 1);
            assert.equal(await number('REFUND_COMPLETED'), 1);
            const client = await db.connect();
            try {
                await client.query('BEGIN');
                await refunds.creditForOrder(client, id, a, 'retry');
                await client.query('COMMIT');
            }
            finally {
                client.release();
            }
            assert.equal(await number('REFUND_COMPLETED'), 1);
            assert.equal(Number((await db.query('SELECT available_balance FROM refund_wallets WHERE user_id=$1', [a])).rows[0].available_balance), 1000);
            const failed = await makeOrder();
            await db.query(`INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at,provider_payment_link_id)VALUES($1,'payos','payos',1000,'pending',nextval('payment_order_code_seq'),NOW()+INTERVAL '1 hour','failed-link')`, [failed]);
            await db.query(`UPDATE payments SET status='failed' WHERE order_id=$1`, [failed]);
            assert.equal(await number('PAYMENT_FAILED'), 1);
            const rolled = await makeOrder();
            await db.query(`INSERT INTO payments(order_id,provider,method,amount,status)VALUES($1,'manual','cod',1000,'unpaid')`, [rolled]);
            const tx = await db.connect();
            try {
                await tx.query('BEGIN');
                await tx.query(`UPDATE payments SET status='paid' WHERE order_id=$1`, [rolled]);
                await refunds.creditForOrder(tx, rolled, a, 'rollback');
                await tx.query('ROLLBACK');
            }
            finally {
                tx.release();
            }
            assert.equal(await number('REFUND_COMPLETED'), 1);
            assert.equal(await number('PAYMENT_SUCCESS'), 1);
        });
        await t.test('list filters, pagination, read-all and cross-owner protection', async () => {
            const list = await service.list(a, 1, 2);
            assert.equal(list.items.length, 2);
            assert.ok(list.total > 2);
            const next=await service.list(a,2,2);
            assert.ok(next.items.length>0);
            assert.ok(next.items.every((item:any)=>!list.items.some((first:any)=>first.id===item.id)));
            assert.equal((await service.list(b)).total, 0);
            const item = list.items[0];
            await assert.rejects(service.read(b, item.id), (e: any) => e.getStatus() === 404);
            assert.equal((await service.count(a)).unreadCount, list.unreadCount);
            await service.read(a, item.id);
            const after = (await service.count(a)).unreadCount;
            await service.read(a, item.id);
            assert.equal((await service.count(a)).unreadCount, after);
            await assert.rejects(service.list(a, 0));
            await assert.rejects(service.read(a, '9999999999999999999'));
            assert.throws(() => controller.count({ user: { id: adminId, role: 'admin' } } as any), (e: any) => e.getStatus() === 403);
            await service.readAll(b);
            assert.equal((await service.count(a)).unreadCount, after);
            await service.readAll(a);
            assert.equal((await service.count(a)).unreadCount, 0);
            assert.ok((await service.list(a, 1, 20, 'ORDER')).items.every((row: any) => row.category === 'ORDER'));
        });
        await t.test('HTTP auth guard, owner-only routes and admin scheduling guard', async () => {
            const app = await NestFactory.create({ module: HttpTestModule, controllers: [NotificationsController], providers: [{ provide: NotificationsService, useValue: service }, { provide: AuthService, useValue: { userFromToken: async (token: string) => ({ id: token === 'b' ? b : token === 'admin' ? adminId : a, role: token === 'admin' ? 'admin' : 'customer' }) } }, AuthGuard, AdminGuard] }, { logger: false });
            app.use(cookieParser());
            await app.listen(0, '127.0.0.1');
            try {
                const url = await app.getUrl();
                assert.equal((await fetch(`${url}/notifications`)).status, 401);
                const own = await fetch(`${url}/notifications`, { headers: { cookie: 'bluebook_session=a' } });
                assert.equal(own.status, 200);
                const data: any = await own.json();
                assert.equal((await fetch(`${url}/notifications/${data.items[0].id}/read`, { method: 'PATCH', headers: { cookie: 'bluebook_session=b' } })).status, 404);
                assert.equal((await fetch(`${url}/notifications`, { headers: { cookie: 'bluebook_session=admin' } })).status, 403);
                assert.equal((await fetch(`${url}/admin/books/1/release-schedule`, { method: 'PATCH', headers: { cookie: 'bluebook_session=a', 'Content-Type': 'application/json' }, body: JSON.stringify({ releaseStatus: 'on_sale' }) })).status, 403);
                const other: any = await (await fetch(`${url}/notifications`, { headers: { cookie: 'bluebook_session=b' } })).json();
                assert.equal(other.total, 0);
            }
            finally {
                await app.close();
            }
        });
        await t.test('subscribed future books, schedule edits, cancellation, inactive and concurrent retry jobs', async () => {
            const category = (await db.query('SELECT id FROM categories LIMIT 1')).rows[0].id;
            const makeBook = async () => Number((await db.query(`INSERT INTO books(title,price,stock,category_id)VALUES('QA release',1000,10,$1) RETURNING id`, [category])).rows[0].id);
            const id = await makeBook();
            await service.schedule(id, { releaseStatus: 'scheduled', releaseAt: new Date(Date.now() + 3600000).toISOString() });
            await service.reminder(a, id, true);
            await service.reminder(a, id, true);
            assert.equal((await db.query('SELECT COUNT(*)::int count FROM product_release_reminders WHERE book_id=$1', [id])).rows[0].count, 1);
            await service.reminder(b, id, true);
            await service.reminder(b, id, false);
            await service.releaseDue();
            assert.equal(await number('PRODUCT_RELEASED'), 0);
            await service.schedule(id, { releaseStatus: 'scheduled', releaseAt: new Date(Date.now() + 7200000).toISOString() });
            assert.equal((await service.reminder(a, id)).subscribed, true);
            await service.releaseDue();
            assert.equal(await number('PRODUCT_RELEASED'), 0);
            await assert.rejects((orders as any).loadBooks(db, [id], false), (e: any) => e.getStatus() === 400);
            const cancelled = await makeBook();
            await service.schedule(cancelled, { releaseStatus: 'scheduled', releaseAt: new Date(Date.now() + 3600000).toISOString() });
            await service.reminder(a, cancelled, true);
            await service.schedule(cancelled, { releaseStatus: 'cancelled' });
            const hidden = await makeBook();
            await service.schedule(hidden, { releaseStatus: 'scheduled', releaseAt: new Date(Date.now() + 3600000).toISOString() });
            await service.reminder(a, hidden, true);
            await db.query('UPDATE books SET is_active=false WHERE id=$1', [hidden]);
            await db.query(`UPDATE books SET release_at=NOW()-INTERVAL '1 second' WHERE id=ANY($1::int[])`, [[id, cancelled, hidden]]);
            await Promise.all([service.releaseDue(), service.releaseDue()]);
            await service.releaseDue();
            assert.equal(await number('PRODUCT_RELEASED'), 1);
            const rows = (await db.query(`SELECT user_id,target_url,metadata FROM notifications WHERE type='PRODUCT_RELEASED'`)).rows;
            assert.equal(rows[0].user_id, a);
            assert.equal(rows[0].target_url, `/books/${id}`);
            assert.ok(rows[0].metadata.releaseAt);
            await assert.rejects(service.reminder(b, id, true));
            assert.equal((await service.reminder(a, id)).subscribed, false);
            assert.equal((await (orders as any).loadBooks(db, [id], false)).length, 1);
        });
    }
    finally {
        await db.end();
        await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
        await admin.end();
    }
});
