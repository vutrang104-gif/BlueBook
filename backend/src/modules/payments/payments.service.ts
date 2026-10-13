import { settleOrderBluk } from '../rewards/bluk-checkout';
import {
  BadRequestException,
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Pool, PoolClient } from "pg";
import { DB_POOL } from "../../database/database.module";
import type { SessionUser } from "../auth/auth.types";
import { InventoryService } from "../inventory/inventory.service";
import { RefundsService } from "../refunds/refunds.service";
import { PayOSProvider, PayOSWebhookBody } from "./payos.provider";

@Injectable()
export class PaymentsService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(PaymentsService.name);
  private timer?: NodeJS.Timeout;
  constructor(
    @Inject(DB_POOL) private readonly db: Pool,
    private readonly config: ConfigService,
    private readonly provider: PayOSProvider,
    private readonly inventory: InventoryService,
    private readonly refunds: RefundsService,
  ) {}
  onApplicationBootstrap() {
    this.timer = setInterval(
      () => void this.expireDueOrders().catch(() => undefined),
      30000,
    );
    this.timer.unref();
    void this.expireDueOrders();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  reservationMinutes() {
    const value = Number(
      this.config.get<string>("PAYMENT_RESERVATION_MINUTES") || 30,
    );
    if (!Number.isInteger(value) || value < 1 || value > 1440)
      throw new Error(
        "PAYMENT_RESERVATION_MINUTES must be an integer from 1 to 1440",
      );
    return value;
  }
  async createInitial(
    client: PoolClient,
    order: {
      id: number;
      userId: number;
      total: number;
      method: "cod" | "payos";
    },
  ) {
    if (order.total === 0) {
      await client.query(`INSERT INTO payments(order_id,provider,method,amount,status,paid_at) VALUES($1,'manual',$2,0,'paid',NOW())`, [order.id, order.method]);
      return;
    }
    if (order.method === "cod") {
      await client.query(
        `INSERT INTO payments(order_id,provider,method,amount,status) VALUES($1,'manual','cod',$2,'unpaid')`,
        [order.id, order.total],
      );
      return;
    }
    const deadline = new Date(Date.now() + this.reservationMinutes() * 60000);
    await client.query(
      `UPDATE orders SET payment_deadline_at=COALESCE(payment_deadline_at,$2) WHERE id=$1`,
      [order.id, deadline],
    );
  }
  async startPayOS(user: SessionUser, orderId: number) {
    await this.expireOrderIfDue(orderId);
    const client = await this.db.connect();
    let attempt: any;
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT o.id,o.user_id,o.cash_payable::int total,o.status,o.payment_method,o.payment_deadline_at,u.email,u.name FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=$1 AND o.user_id=$2 FOR UPDATE OF o`,
        [orderId, user.id],
      );
      const o = result.rows[0];
      if (!o) throw new NotFoundException("Không tìm thấy đơn hàng");
      if (Number(o.total) <= 0) throw new BadRequestException("Đơn không còn tiền cần thanh toán");
      if (o.payment_method !== "payos" || o.status !== "pending")
        throw new BadRequestException("Đơn hàng không thể thanh toán lại");
      if (await this.hasPaid(client, orderId))
        throw new BadRequestException("Đơn hàng đã được thanh toán");
      if (
        !o.payment_deadline_at ||
        new Date(o.payment_deadline_at).getTime() <= Date.now()
      )
        throw new BadRequestException("Đơn hàng đã hết thời gian thanh toán.");
      const active = await client.query(
        `SELECT * FROM payments WHERE order_id=$1 AND provider='payos' AND status='pending' ORDER BY id DESC LIMIT 1 FOR UPDATE`,
        [orderId],
      );
      if (active.rows[0]?.checkout_url) {
        await client.query("COMMIT");
        return this.publicPayment(active.rows[0]);
      }
      if (active.rows[0])
        await client.query(
          `UPDATE payments SET status='failed',failed_at=NOW(),updated_at=NOW() WHERE id=$1`,
          [active.rows[0].id],
        );
      attempt = (
        await client.query(
          `INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at) VALUES($1,'payos','payos',$2,'pending',nextval('payment_order_code_seq'),$3) RETURNING *`,
          [orderId, o.total, o.payment_deadline_at],
        )
      ).rows[0];
      attempt.customer = o;
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
    try {
      const returnUrl = this.orderUrl(
        this.requiredUrl("PAYOS_RETURN_URL"),
        orderId,
      ),
      cancelUrl = this.orderUrl(this.requiredUrl("PAYOS_CANCEL_URL"), orderId);
      const link = await this.provider.create({
        orderCode: Number(attempt.provider_order_code),
        amount: Number(attempt.amount),
        description: `BB${orderId}`.slice(0, 9),
        returnUrl,
        cancelUrl,
        expiredAt: Math.floor(new Date(attempt.expires_at).getTime() / 1000),
        items: [
          {
            name: `Đơn BlueBook #${orderId}`,
            quantity: 1,
            price: Number(attempt.amount),
          },
        ],
      });
      const row = await this.db.query(
        `UPDATE payments SET provider_payment_link_id=$2,checkout_url=$3,updated_at=NOW() WHERE id=$1 AND status='pending' RETURNING *`,
        [attempt.id, link.paymentLinkId, link.checkoutUrl],
      );
      return this.publicPayment(row.rows[0]);
    } catch (e) {
      await this.db.query(
        `UPDATE payments SET status='failed',failed_at=NOW(),updated_at=NOW() WHERE id=$1 AND status='pending'`,
        [attempt.id],
      );
      // Failed Bluk checkouts terminate, so released value cannot fund a retry or late payment.
      await this.failBlukOrder(orderId);
      throw e;
    }
  }
  async status(user: SessionUser, orderId: number) {
    await this.expireOrderIfDue(orderId);
    const order = await this.db.query(
      `SELECT id,status,payment_method,payment_deadline_at FROM orders WHERE id=$1 AND (user_id=$2 OR $3='admin')`,
      [orderId, user.id, user.role],
    );
    if (!order.rows[0]) throw new NotFoundException("Không tìm thấy đơn hàng");
    const payment = await this.db.query(
      `SELECT * FROM payments WHERE order_id=$1 ORDER BY (status='paid') DESC,created_at DESC,id DESC LIMIT 1`,
      [orderId],
    );
    return {
      orderStatus: order.rows[0].status,
      paymentMethod: order.rows[0].payment_method,
      paymentDeadlineAt: order.rows[0].payment_deadline_at,
      payment: payment.rows[0] ? this.publicPayment(payment.rows[0]) : null,
    };
  }
  async webhook(body: PayOSWebhookBody) {
    const data = await this.provider.verify(body);
    const orderCode = Number(data.orderCode),
      amount = Number(data.amount);
    this.logger.log(`Verified payOS webhook for orderCode=${orderCode}`);
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const identity = await client.query(
        `SELECT order_id FROM payments WHERE provider_order_code=$1`,
        [orderCode],
      );
      if (!identity.rows[0]) {
        await client.query("COMMIT");
        this.logger.log(
          `Ignored verified payOS webhook for unknown orderCode=${orderCode}`,
        );
        return { success: true, ignored: true };
      }
      const lockedOrder = await client.query(
        `SELECT id,status,user_id,inventory_reserved FROM orders WHERE id=$1 FOR UPDATE`,
        [identity.rows[0].order_id],
      );
      const result = await client.query(
        `SELECT * FROM payments WHERE provider_order_code=$1 FOR UPDATE`,
        [orderCode],
      );
      const p = {
        ...result.rows[0],
        order_status: lockedOrder.rows[0].status,
        user_id: lockedOrder.rows[0].user_id,
        inventory_reserved: lockedOrder.rows[0].inventory_reserved,
      };
      if (!p) throw new NotFoundException("Không tìm thấy mã thanh toán payOS");
      if (Number(p.amount) !== amount)
        throw new BadRequestException("Số tiền webhook không khớp");
      if (p.status === "paid") {
        await client.query("COMMIT");
        return { success: true, duplicate: true };
      }
      if (data.code && data.code !== "00") {
        await client.query("UPDATE payments SET status='failed',failed_at=NOW(),updated_at=NOW() WHERE id=$1 AND status='pending'", [p.id]);
        await client.query("COMMIT");
        await this.failBlukOrder(p.order_id);
        return { success: true };
      }
      await client.query(
        `UPDATE payments SET status='paid',paid_at=NOW(),provider_reference=$2,provider_payment_link_id=COALESCE(provider_payment_link_id,$3),updated_at=NOW() WHERE id=$1`,
        [
          p.id,
          String(data.reference || ""),
          String(data.paymentLinkId || "") || null,
        ],
      );
      if (!["cancelled", "rejected"].includes(p.order_status))
        await settleOrderBluk(client, p.order_id, "spend");
      if (["cancelled", "rejected"].includes(p.order_status))
        await this.refunds.creditForOrder(
          client,
          p.order_id,
          p.user_id,
          "Thanh toán đến sau khi đơn đã hủy",
        );
      await client.query("COMMIT");
      return { success: true };
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  async cancelActive(client: PoolClient, orderId: number, reason: string) {
    const rows = await client.query(
      `UPDATE payments SET status='cancelled',cancelled_at=NOW(),updated_at=NOW() WHERE order_id=$1 AND provider='payos' AND status='pending' RETURNING provider_order_code`,
      [orderId],
    );
    for (const row of rows.rows)
      setImmediate(
        () =>
          void this.provider.cancel(Number(row.provider_order_code), reason),
      );
  }
  async markCodPaid(client: PoolClient, orderId: number) {
    await client.query(
      `UPDATE payments SET status='paid',paid_at=NOW(),updated_at=NOW() WHERE order_id=$1 AND method='cod' AND status='unpaid'`,
      [orderId],
    );
  }
  async expireDueOrders() {
    const ids = await this.db.query(
      `SELECT id FROM orders WHERE payment_method='payos' AND status='pending' AND payment_deadline_at<=NOW() ORDER BY id LIMIT 100`,
    );
    for (const row of ids.rows) await this.expireOrderIfDue(Number(row.id));
  }
  private async failBlukOrder(orderId: number) {
    await this.expireOrderIfDue(orderId, true);
  }
  async expireOrderIfDue(orderId: number, failedBlukPayment = false) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT id,user_id,status,payment_deadline_at,inventory_reserved,bluk_used FROM orders WHERE id=$1 FOR UPDATE`,
        [orderId],
      );
      const o = result.rows[0];
      if (
        !o ||
        o.status !== "pending" ||
        (failedBlukPayment ? !Number(o.bluk_used) : (!o.payment_deadline_at || new Date(o.payment_deadline_at).getTime() > Date.now())) ||
        (await this.hasPaid(client, orderId))
      ) {
        await client.query("COMMIT");
        return;
      }
      await client.query(
        `UPDATE payments SET status='expired',updated_at=NOW() WHERE order_id=$1 AND status='pending'`,
        [orderId],
      );
      const reason = failedBlukPayment ? 'Thanh toán không thành công. Bluk đã được giải phóng.' : 'Đơn hàng đã hết thời gian thanh toán.';
      await settleOrderBluk(client, orderId, "return");
      if (o.inventory_reserved) {
        const items = (
          await client.query(
            "SELECT book_id,quantity FROM order_items WHERE order_id=$1 AND book_id IS NOT NULL",
            [orderId],
          )
        ).rows;
        await this.inventory.restoreForCancellation(
          client,
          items,
          orderId,
          undefined,
          reason,
        );
      }
      await client.query(
        `UPDATE orders SET status='cancelled',inventory_reserved=FALSE,cancelled_at=NOW(),cancel_reason=$2,updated_at=NOW() WHERE id=$1`,
        [orderId, reason],
      );
      await client.query(
        `INSERT INTO order_status_history(order_id,from_status,to_status,reason) VALUES($1,'pending','cancelled',$2)`,
        [orderId, reason],
      );
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  private hasPaid(client: PoolClient, orderId: number) {
    return client
      .query(
        `SELECT 1 FROM payments WHERE order_id=$1 AND status='paid' LIMIT 1`,
        [orderId],
      )
      .then((x) => Boolean(x.rows[0]));
  }
  private requiredUrl(key: string) {
    const value = this.config.get<string>(key)?.trim();
    if (!value || !/^https?:\/\//.test(value))
      throw new BadGatewayException(
        `${key} chưa được cấu hình bằng URL tuyệt đối`,
      );
    return value;
  }
  private orderUrl(value: string, orderId: number) {
    const url = new URL(value);
    url.searchParams.set("orderId", String(orderId));
    return url.toString();
  }
  private publicPayment(p: any) {
    return {
      id: Number(p.id),
      provider: p.provider,
      method: p.method,
      amount: Number(p.amount),
      status: p.status,
      checkoutUrl: p.checkout_url || null,
      expiresAt: p.expires_at,
      paidAt: p.paid_at,
      cancelledAt: p.cancelled_at,
      failedAt: p.failed_at,
      createdAt: p.created_at,
    };
  }
}
