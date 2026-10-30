import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { OrdersService } from '../orders/orders.service';
import { ShippingProvider } from './shipping.provider';
import { assertShippingTransition } from './shipping.domain';
import { ShippingWebhookDto } from './shipping.dto';

@Injectable()
export class ShippingService {
  constructor(
    @Inject(DB_POOL) private readonly db: Pool,
    private readonly provider: ShippingProvider,
    private readonly orders: OrdersService,
  ) {}

  private async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const value = await work(client);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK');
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Shipment or tracking code already exists');
      throw error;
    } finally { client.release(); }
  }

  async create(orderId: number) {
    return this.transaction(async client => {
      // All shipping writes lock order before shipment, matching order transitions.
      const order = (await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId])).rows[0];
      if (!order) throw new NotFoundException('Order not found');
      const existing = (await client.query('SELECT id FROM shipments WHERE order_id=$1', [orderId])).rows[0];
      if (existing) return this.read(client, orderId);
      if (order.status !== 'approved') throw new BadRequestException('Only approved orders can ship');
      if (!['cod', 'payos'].includes(order.payment_method)) throw new BadRequestException('Order payment method is not supported for shipping');
      const paid = (await client.query("SELECT COALESCE(SUM(amount),0) amount,COUNT(*)::int count FROM payments WHERE order_id=$1 AND status='paid'", [orderId])).rows[0];
      const cashPayable = Number(order.cash_payable), paidAmount = Number(paid.amount);
      if (!Number.isSafeInteger(cashPayable) || cashPayable < 0 || !Number.isSafeInteger(paidAmount) || paidAmount < 0) throw new BadRequestException('Invalid order payment amount');
      if (order.payment_method !== 'cod' && (!paid.count || paidAmount < cashPayable)) throw new BadRequestException('Online order must be paid before shipping');
      if (!order.shipping_recipient_name?.trim() || !order.shipping_phone?.trim() || !order.shipping_address_line?.trim()) throw new BadRequestException('Order shipping snapshot is incomplete');
      const provider = this.provider.name();
      const shipment = await this.provider.create({
        orderId,
        destination: {
          recipientName: order.shipping_recipient_name, phone: order.shipping_phone,
          addressLine: order.shipping_address_line, ward: order.shipping_ward,
          district: order.shipping_district, province: order.shipping_province, note: order.shipping_note,
        },
        codAmount: order.payment_method === 'cod' ? Math.max(0, cashPayable - paidAmount) : 0,
      });
      const saved = (await client.query(`INSERT INTO shipments(order_id,provider,external_shipment_id,tracking_code,status,created_at) VALUES($1,$2,$3,$4,'CREATED',$5) RETURNING id`,
        [orderId, provider, shipment.externalShipmentId, shipment.trackingCode, shipment.occurredAt])).rows[0];
      await client.query(`INSERT INTO shipment_events(shipment_id,external_event_id,status,description,occurred_at) VALUES($1,$2,'CREATED',$3,$4)`,
        [saved.id, `bluebook:created:${saved.id}`, 'Shipment created', shipment.occurredAt]);
      return this.read(client, orderId);
    });
  }

  async forCustomer(orderId: number, userId: number) {
    return this.transaction(async client => {
      // The row and timeline must describe the same snapshot if a webhook commits between reads.
      await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      // Do not reveal whether a foreign order has a shipment.
      const owned = await client.query('SELECT id FROM orders WHERE id=$1 AND user_id=$2', [orderId, userId]);
      if (!owned.rowCount) throw new NotFoundException('Order not found');
      return this.read(client, orderId);
    });
  }

  forAdmin(orderId: number) {
    return this.transaction(async client => {
      await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      return this.read(client, orderId);
    });
  }

  private async read(client: PoolClient, orderId: number) {
    const shipment = (await client.query(`SELECT id,provider,tracking_code AS "trackingCode",status,created_at AS "createdAt",updated_at AS "updatedAt" FROM shipments WHERE order_id=$1`, [orderId])).rows[0];
    if (!shipment) throw new NotFoundException('Shipment not found');
    const events = (await client.query(`SELECT status,description,occurred_at AS "occurredAt" FROM shipment_events WHERE shipment_id=$1 ORDER BY occurred_at,id`, [shipment.id])).rows;
    const { id, ...visible } = shipment;
    return { ...visible, events };
  }

  async webhook(event: ShippingWebhookDto) {
    return this.transaction(async client => {
      const lookup = (await client.query('SELECT order_id FROM shipments WHERE tracking_code=$1', [event.trackingCode])).rows[0];
      if (!lookup) throw new NotFoundException('Unknown tracking code');
      await client.query('SELECT id FROM orders WHERE id=$1 FOR UPDATE', [lookup.order_id]);
      const shipment = (await client.query('SELECT id,status FROM shipments WHERE tracking_code=$1 FOR UPDATE', [event.trackingCode])).rows[0];
      const duplicate = await client.query('SELECT id FROM shipment_events WHERE shipment_id=$1 AND external_event_id=$2', [shipment.id, event.eventId]);
      if (duplicate.rowCount) return this.read(client, lookup.order_id);
      assertShippingTransition(shipment.status, event.status);
      await client.query(`INSERT INTO shipment_events(shipment_id,external_event_id,status,description,occurred_at) VALUES($1,$2,$3,$4,$5)`,
        [shipment.id, event.eventId, event.status, event.description ?? null, event.occurredAt]);
      await client.query('UPDATE shipments SET status=$2,updated_at=NOW() WHERE id=$1', [shipment.id, event.status]);
      if (event.status === 'DELIVERED') await this.orders.completeDeliveredShipment(client, lookup.order_id);
      return this.read(client, lookup.order_id);
    });
  }
}
