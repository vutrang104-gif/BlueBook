import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { Module, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { migrations } from '../../database/migrations';
import { OrdersService } from '../orders/orders.service';
import { AddressesService } from '../addresses/addresses.service';
import { PaymentsService } from '../payments/payments.service';
import { InventoryService } from '../inventory/inventory.service';
import { RefundsService } from '../refunds/refunds.service';
import { RecommendationsService } from '../recommendations/recommendations.service';
import { VipService } from '../vip/vip.service';
import { AuthGuard, AdminGuard } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { ShippingService } from './shipping.service';
import { CreateShippingRequest, ShippingProvider } from './shipping.provider';
import { AdminShippingController, CustomerShippingController, ShippingWebhookController } from './shipping.controllers';
import { ShippingWebhookGuard } from './shipping.webhook.guard';
import { ShippingStatus } from './shipping.domain';

@Module({}) class ShippingTestModule {}

test('shipping: real PostgreSQL transactions, completion side effects and authenticated HTTP', async t => {
  const connectionString = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  assert.ok(connectionString, 'Set TEST_DATABASE_URL or local DATABASE_URL');
  assert.ok(process.env.TEST_DATABASE_URL || ['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString!).hostname), 'Use a local database or explicitly configured test database');
  const schema = `bb_shipping_test_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const db = new Pool({ connectionString, options: `-c search_path=${schema}`, max: 8, connectionTimeoutMillis: 5000 });
  const requests: CreateShippingRequest[] = [];
  let failProvider = false;
  const provider: ShippingProvider = {
    name: () => 'test-carrier',
    create: async input => {
      requests.push(input);
      await new Promise(resolve => setTimeout(resolve, 20));
      if (failProvider) throw new Error('controlled provider failure');
      return { externalShipmentId: `ext-${input.orderId}`, trackingCode: `track-${input.orderId}`, status: 'CREATED', occurredAt: '2026-10-17T01:00:00Z' };
    },
  };
  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    for (const migration of migrations) await db.query(migration.sql);
    const users = (await db.query(`INSERT INTO users(email,name,role) VALUES('shipping-a@test.local','A','customer'),('shipping-b@test.local','B','customer'),('shipping-admin@test.local','Admin','admin') RETURNING id,role`)).rows;
    const ownerId = users[0].id, otherId = users[1].id;
    const book = (await db.query('SELECT id,category_id FROM books ORDER BY id LIMIT 1')).rows[0];
    const inventory = new InventoryService(db), refunds = new RefundsService(db);
    const payments = new PaymentsService(db, {} as any, {} as any, inventory, refunds);
    const orders = new OrdersService(db, {} as any, inventory, new RecommendationsService(db), new VipService(db), payments, refunds);
    const shipping = new ShippingService(db, provider, orders);
    const webhookSecret = randomBytes(24).toString('hex');
    const config = { get: (key: string) => key === 'SHIPPING_WEBHOOK_SECRET' ? webhookSecret : undefined };
    // Only session resolution is stubbed: actual guards, DTO validation and controllers run.
    const auth = { userFromToken: async (token: string) => {
      const row = users.find(u => `test-session-${u.id}` === token);
      if (!row) throw new UnauthorizedException();
      return { ...row, status: 'active' };
    } };
    app = await NestFactory.create({ module: ShippingTestModule,
      controllers: [AdminShippingController, CustomerShippingController, ShippingWebhookController],
      providers: [{ provide: ShippingService, useValue: shipping }, { provide: ConfigService, useValue: config },
        { provide: AuthService, useValue: auth }, AuthGuard, AdminGuard, ShippingWebhookGuard],
    }, { logger: false });
    app.use(cookieParser()); app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const http = async (path: string, method = 'GET', userId?: number, body?: unknown, secret?: string) => {
      const response = await fetch(`${base}/api${path}`, { method, headers: {
        ...(userId ? { Cookie: `bluebook_session=test-session-${userId}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(secret ? { 'X-Shipping-Webhook-Secret': secret } : {}),
      }, body: body ? JSON.stringify(body) : undefined });
      return { status: response.status, body: await response.json() as any };
    };
    const makeOrder = async (status = 'approved', method = 'cod', paid = false, bluk = 0) => {
      const id = (await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method,payment_deadline_at,inventory_reserved,shipping_recipient_name,shipping_phone,shipping_address_line,shipping_ward,shipping_district,shipping_province,shipping_note,bluk_used,bluk_status)
        VALUES($1,'Snapshot Name','0900000000','Snapshot legacy',1000,1000,0,0,0,$2,$3::varchar,CASE WHEN $3::varchar='payos' THEN NOW()+INTERVAL '1 day' ELSE NULL END,false,'Snapshot Name','0900000000','Immutable Street','Ward','District','Province','Order note',$4::bigint,CASE WHEN $4::bigint>0 THEN 'spent' ELSE 'none' END) RETURNING id`, [ownerId, status, method, bluk])).rows[0].id;
      await db.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount) VALUES($1,$2,'Shipping book',1000,1,1000,0,1000,0,0)`, [id, book.id]);
      await db.query(`INSERT INTO payments(order_id,provider,method,amount,status,paid_at) VALUES($1,'manual',$2,$3,$4::varchar,CASE WHEN $4::varchar='paid' THEN NOW() ELSE NULL END)`, [id, method, 1000 - bluk, paid ? 'paid' : 'unpaid']);
      return Number(id);
    };
    const event = (id: number, status: ShippingStatus, eventId = `${id}-${status}`) => ({ eventId, trackingCode: `track-${id}`, status, description: `Shipping ${status}`, occurredAt: '2026-10-17T02:00:00Z' });
    const advance = async (id: number) => {
      for (const status of ['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'] as const) await shipping.webhook(event(id, status));
    };
    let codId: number;
    await t.test('approved COD creates exactly one shipment and CREATED event from immutable snapshot and remaining cash', async () => {
      await db.query(`INSERT INTO user_addresses(user_id,recipient_name,phone,address_line) VALUES($1,'Changed address book','0999999999','Different Street')`, [ownerId]);
      codId = await makeOrder('approved', 'cod', false, 200);
      const response = await http(`/admin/orders/${codId}/shipment`, 'POST', users[2].id);
      assert.equal(response.status, 201); assert.equal(response.body.status, 'CREATED');
      assert.equal(response.body.events.length, 1); assert.equal(response.body.events[0].status, 'CREATED');
      assert.equal(requests.at(-1)!.destination.addressLine, 'Immutable Street');
      assert.equal(requests.at(-1)!.destination.recipientName, 'Snapshot Name');
      assert.equal(requests.at(-1)!.codAmount, 800);
      assert.equal('externalShipmentId' in response.body, false);
    });
    await t.test('pending order cannot create shipment', async () => {
      const id = await makeOrder('pending'), before = requests.length;
      await assert.rejects(shipping.create(id), (e: any) => e.getStatus() === 400);
      assert.equal(requests.length, before);
    });
    await t.test('unpaid online order cannot ship; paid online ships with zero COD including zero-cash order', async () => {
      await assert.rejects(shipping.create(await makeOrder('approved', 'payos')), (e: any) => e.getStatus() === 400);
      for (const bluk of [0, 1000]) {
        await shipping.create(await makeOrder('approved', 'payos', true, bluk));
        assert.equal(requests.at(-1)!.codAmount, 0);
      }
    });
    await t.test('duplicate and concurrent creates return existing shipment with one provider call', async () => {
      const id = await makeOrder(), before = requests.length;
      const responses = await Promise.all([shipping.create(id), shipping.create(id), shipping.create(id)]);
      assert.equal(requests.length, before + 1);
      assert.equal(new Set(responses.map(r => r.trackingCode)).size, 1);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM shipments WHERE order_id=$1', [id])).rows[0].n, 1);
      assert.equal(responses[2].events.length, 1);
    });
    await t.test('valid webhook persists current status and ordered timeline', async () => {
      const response = await http('/integrations/shipping/webhook', 'POST', undefined, event(codId!, 'PICKED_UP'), webhookSecret);
      assert.equal(response.status, 201); assert.equal(response.body.status, 'PICKED_UP');
      assert.deepEqual(response.body.events.map((e: any) => e.status), ['CREATED', 'PICKED_UP']);
    });
    await t.test('duplicate concurrent webhook is idempotent', async () => {
      await Promise.all([shipping.webhook(event(codId!, 'PICKED_UP')), shipping.webhook(event(codId!, 'PICKED_UP'))]);
      assert.equal((await shipping.forAdmin(codId!)).events.length, 2);
    });
    await t.test('invalid transition and unknown code rejected without history mutation', async () => {
      await assert.rejects(shipping.webhook(event(codId!, 'DELIVERED')), (e: any) => e.getStatus() === 400);
      await assert.rejects(shipping.webhook(event(2147483647, 'PICKED_UP')), (e: any) => e.getStatus() === 404);
      assert.equal((await shipping.forAdmin(codId!)).events.length, 2);
    });
    await t.test('manual completion blocked while shipment is non-delivered', async () => {
      await assert.rejects(orders.setStatus(codId!, 'completed', users[2].id), (e: any) => e.getStatus() === 400);
      assert.equal((await db.query('SELECT status FROM orders WHERE id=$1', [codId!])).rows[0].status, 'approved');
    });
    await t.test('DELIVERY_FAILED leaves order approved; retry then delivery uses real completion side effects once', async () => {
      await shipping.webhook(event(codId!, 'IN_TRANSIT'));
      await shipping.webhook(event(codId!, 'OUT_FOR_DELIVERY'));
      await shipping.webhook(event(codId!, 'DELIVERY_FAILED'));
      assert.equal((await db.query('SELECT status FROM orders WHERE id=$1', [codId!])).rows[0].status, 'approved');
      await shipping.webhook(event(codId!, 'OUT_FOR_DELIVERY', 'retry-out'));
      const delivered = event(codId!, 'DELIVERED');
      await Promise.all([shipping.webhook(delivered), shipping.webhook(delivered)]);
      await shipping.create(codId!); // existing shipment remains safe even after order completes
      assert.equal((await db.query('SELECT status FROM orders WHERE id=$1', [codId!])).rows[0].status, 'completed');
      assert.equal((await db.query('SELECT status FROM payments WHERE order_id=$1', [codId!])).rows[0].status, 'paid');
      assert.equal((await db.query("SELECT COUNT(*)::int n FROM order_status_history WHERE order_id=$1 AND to_status='completed'", [codId!])).rows[0].n, 1);
      assert.equal((await db.query("SELECT COUNT(*)::int n FROM user_book_events WHERE order_id=$1 AND event_type='order'", [codId!])).rows[0].n, 1);
      assert.equal(Number((await db.query('SELECT eligible_spend FROM user_vip_memberships WHERE user_id=$1', [ownerId])).rows[0].eligible_spend), 1000);
      assert.equal((await db.query("SELECT COUNT(*)::int n FROM notifications WHERE event_key=$1", [`ORDER:${codId!}:completed`])).rows[0].n, 1);
      const vipBeforeReplay = (await db.query('SELECT * FROM user_vip_memberships WHERE user_id=$1', [ownerId])).rows[0];
      const paymentBeforeReplay = (await db.query('SELECT * FROM payments WHERE order_id=$1', [codId!])).rows;
      await shipping.webhook(delivered);
      await orders.setStatus(codId!, 'completed', users[2].id);
      assert.deepEqual((await db.query('SELECT * FROM user_vip_memberships WHERE user_id=$1', [ownerId])).rows[0], vipBeforeReplay);
      assert.deepEqual((await db.query('SELECT * FROM payments WHERE order_id=$1', [codId!])).rows, paymentBeforeReplay);
      assert.equal((await shipping.forAdmin(codId!)).status, 'DELIVERED');
    });
    await t.test('failed delivery may return, without cancelling order; returned is terminal', async () => {
      const id = await makeOrder(); await shipping.create(id); await advance(id);
      await shipping.webhook(event(id, 'DELIVERY_FAILED')); await shipping.webhook(event(id, 'RETURNED'));
      assert.equal((await db.query('SELECT status FROM orders WHERE id=$1', [id])).rows[0].status, 'approved');
      await assert.rejects(shipping.webhook(event(id, 'OUT_FOR_DELIVERY', 'after-return')));
    });
    await t.test('completion failure rolls back delivery event and shipment status, then same event can retry', async () => {
      const id = await makeOrder(); await shipping.create(id); await advance(id);
      await db.query("INSERT INTO order_cancellation_requests(order_id,user_id,reason) VALUES($1,$2,'Controlled pending request')", [id, ownerId]);
      await assert.rejects(shipping.webhook(event(id, 'DELIVERED')), (e: any) => e.getStatus() === 400);
      assert.equal((await shipping.forAdmin(id)).status, 'OUT_FOR_DELIVERY');
      assert.equal((await shipping.forAdmin(id)).events.length, 4);
      assert.equal((await db.query('SELECT status FROM payments WHERE order_id=$1', [id])).rows[0].status, 'unpaid');
      await db.query("UPDATE order_cancellation_requests SET status='rejected' WHERE order_id=$1", [id]);
      await shipping.webhook(event(id, 'DELIVERED'));
      assert.equal((await shipping.forAdmin(id)).status, 'DELIVERED');
    });
    await t.test('late completion-side-effect error rolls back history, payment, recommendations and delivery', async () => {
      const id = await makeOrder(); await shipping.create(id); await advance(id);
      const brokenOrders = new OrdersService(db, {} as any, inventory, new RecommendationsService(db), { reconcile: async () => { throw new Error('Controlled VIP failure'); } } as any, payments, refunds);
      await assert.rejects(new ShippingService(db, provider, brokenOrders).webhook(event(id, 'DELIVERED')));
      assert.equal((await shipping.forAdmin(id)).status, 'OUT_FOR_DELIVERY');
      assert.equal((await db.query('SELECT status FROM orders WHERE id=$1', [id])).rows[0].status, 'approved');
      assert.equal((await db.query('SELECT status FROM payments WHERE order_id=$1', [id])).rows[0].status, 'unpaid');
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM user_book_events WHERE order_id=$1', [id])).rows[0].n, 0);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM order_status_history WHERE order_id=$1', [id])).rows[0].n, 0);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM notifications WHERE event_key=$1', [`ORDER:${id}:completed`])).rows[0].n, 0);
      await shipping.webhook(event(id, 'DELIVERED'));
    });
    await t.test('customer owns read; foreign/missing orders hidden; admin guard and webhook secret enforced', async () => {
      assert.equal((await http(`/orders/${codId!}/shipping`, 'GET', ownerId)).status, 200);
      assert.equal((await http(`/orders/${codId!}/shipping`, 'GET', otherId)).status, 404);
      assert.equal((await http('/orders/2147483647/shipping', 'GET', ownerId)).status, 404);
      assert.equal((await http(`/orders/${codId!}/shipping`)).status, 401);
      assert.equal((await http(`/admin/orders/${codId!}/shipment`, 'GET', ownerId)).status, 401);
      assert.equal((await http(`/admin/orders/${codId!}/shipment`, 'POST', ownerId)).status, 401);
      assert.equal((await http(`/admin/orders/${codId!}/shipment`, 'GET', users[2].id)).status, 200);
      assert.equal((await http('/integrations/shipping/webhook', 'POST', undefined, event(codId!, 'DELIVERED'))).status, 401);
      assert.equal((await http('/integrations/shipping/webhook', 'POST', undefined, event(codId!, 'DELIVERED'), 'wrong')).status, 401);
    });
    await t.test('webhook DTO rejects blank identifiers, unsupported status, oversized description and invalid date', async () => {
      for (const patch of [{eventId:' '}, {trackingCode:' '}, {status:'completed'}, {description:'x'.repeat(501)}, {occurredAt:'yesterday'}, {occurredAt:'2026-02-30T01:00:00Z'}]) {
        assert.equal((await http('/integrations/shipping/webhook', 'POST', undefined, { ...event(codId!, 'DELIVERED'), ...patch }, webhookSecret)).status, 400);
      }
    });
    await t.test('legacy approved order without shipment can still complete', async () => {
      const id = await makeOrder(); await orders.setStatus(id, 'completed', users[2].id);
      assert.equal((await db.query('SELECT status FROM orders WHERE id=$1', [id])).rows[0].status, 'completed');
    });
    await t.test('provider failure leaves no shipment/event and allows retry', async () => {
      const id = await makeOrder(); failProvider = true;
      try { await assert.rejects(shipping.create(id)); } finally { failProvider = false; }
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM shipments WHERE order_id=$1', [id])).rows[0].n, 0);
      await shipping.create(id);
    });
    await t.test('manual completion stays blocked at every non-delivered shipping stage', async () => {
      const id = await makeOrder(); await shipping.create(id);
      for (const stage of ['CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED', 'RETURNED'] as const) {
        if (stage !== 'CREATED') await shipping.webhook(event(id, stage));
        await assert.rejects(orders.setStatus(id, 'completed', users[2].id), (e: any) => e.getStatus() === 400);
        assert.equal((await db.query('SELECT status FROM orders WHERE id=$1', [id])).rows[0].status, 'approved');
      }
    });
    await t.test('order placed at Address A still ships to A after Address Book edit/default to B', async () => {
      const addresses = new AddressesService(db);
      const a = await addresses.create(ownerId, { recipientName: 'Snapshot A', phone: '0900000000', addressLine: 'Address A', ward: 'Ward A', district: 'District A', province: 'Province A', note: 'Note A', isDefault: true });
      const checkout = new OrdersService(db, addresses, inventory, new RecommendationsService(db), new VipService(db), payments, refunds);
      const order = await checkout.create({ id: ownerId, name: 'A', email: 'shipping-a@test.local', role: 'customer', status: 'active', avatarUrl: null }, { addressId: a.id, idempotencyKey: randomUUID(), paymentMethod: 'cod', items: [{ bookId: book.id, quantity: 1 }] });
      await addresses.update(ownerId, a.id, { recipientName: 'Changed B', addressLine: 'Address B', ward: 'Ward B', district: 'District B', province: 'Province B', note: 'Note B', isDefault: true });
      await checkout.setStatus(order.id, 'approved', users[2].id);
      await shipping.create(order.id);
      assert.equal(requests.at(-1)!.destination.addressLine, 'Address A');
      assert.equal(requests.at(-1)!.destination.recipientName, 'Snapshot A');
      assert.equal(requests.at(-1)!.destination.ward, 'Ward A');
      assert.equal((await addresses.findOwned(ownerId, a.id)).addressLine, 'Address B');
    });
    await t.test('customer and Admin reads keep shipment status and timeline in one snapshot during concurrent webhook', async () => {
      for (const mode of ['customer', 'admin'] as const) {
        const id = await makeOrder(); await shipping.create(id);
        let interleaved = false;
        const interleavedPool = { connect: async () => {
          const client = await db.connect();
          return {
            release: () => client.release(),
            query: async (sql: string, params?: unknown[]) => {
              const result = await client.query(sql, params);
              if (!interleaved && sql.startsWith('SELECT id,provider,tracking_code')) {
                interleaved = true;
                await shipping.webhook(event(id, 'PICKED_UP'));
              }
              return result;
            },
          };
        } };
        const reader = new ShippingService(interleavedPool as any, provider, orders);
        const response = mode === 'customer' ? await reader.forCustomer(id, ownerId) : await reader.forAdmin(id);
        assert.equal(interleaved, true);
        assert.equal(response.status, response.events.at(-1)!.status, `${mode} read must not mix pre/post webhook snapshots`);
        assert.equal((await shipping.forAdmin(id)).status, 'PICKED_UP');
      }
    });
    await t.test('database enforces unique order/tracking/event and allowed status', async () => {
      const row = (await db.query('SELECT * FROM shipments WHERE order_id=$1', [codId!])).rows[0];
      await assert.rejects(db.query("INSERT INTO shipments(order_id,provider,tracking_code,status) VALUES($1,'other','different','CREATED')", [codId!]), (e: any) => e.code === '23505');
      await assert.rejects(db.query("UPDATE shipments SET status='completed' WHERE id=$1", [row.id]), (e: any) => e.code === '23514');
      await assert.rejects(db.query("INSERT INTO shipment_events(shipment_id,external_event_id,status,occurred_at) VALUES($1,$2,'DELIVERED',NOW())", [row.id, `${codId!}-DELIVERED`]), (e: any) => e.code === '23505');
    });
  } finally {
    if (app) await app.close();
    await db.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
});
