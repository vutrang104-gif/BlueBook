import assert from "node:assert/strict";
import test from "node:test";
import { Pool } from "pg";
import { PaymentsService } from "./payments.service";
import { PayOSProvider } from "./payos.provider";
import { RefundsService } from "../refunds/refunds.service";
import { InventoryService } from "../inventory/inventory.service";
import { OrdersService } from "../orders/orders.service";
const db = new Pool({ connectionString: process.env.DATABASE_URL });
const key = `pay-${Date.now()}`;
let userId: number, bookId: number, categoryId: number;
const provider: any = {
  created: [] as any[],
  create: async (x: any) => {
    provider.created.push(x);
    return {
      paymentLinkId: `link-${x.orderCode}`,
      checkoutUrl: `https://pay.payos.vn/${x.orderCode}`,
    };
  },
  verify: async (x: any) => x.data,
  cancel: async () => undefined,
};
const config: any = {
  get: (name: string) =>
    (
      ({
        PAYMENT_RESERVATION_MINUTES: "5",
        PAYOS_RETURN_URL: "http://localhost:5173/payment/return",
        PAYOS_CANCEL_URL: "http://localhost:5173/payment/cancel",
      }) as any
    )[name],
};
const inventory = new InventoryService(db),
  refunds = new RefundsService(db),
  payments = new PaymentsService(db, config, provider, inventory, refunds),
  orders = new OrdersService(
    db,
    {} as any,
    inventory,
    {} as any,
    {} as any,
    payments,
    refunds,
  );
const user = () => ({
  id: userId,
  email: `${key}@test.local`,
  name: "Payment Test",
  avatarUrl: null,
  role: "customer" as const,
  status: "active" as const,
});
async function order(
  method: "cod" | "payos",
  deadline: Date | null,
  total = 1234,
  reserved = true,
) {
  const row = await db.query(
    `INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method,payment_deadline_at,inventory_reserved) VALUES($1,'Payment Test','0900000000','Test','',$2,$2,0,0,0,'pending',$3,$4,$5) RETURNING id`,
    [userId, total, method, deadline, reserved],
  );
  await db.query(
    `INSERT INTO order_items(order_id,book_id,title,price,quantity,category_name,category_id_snapshot,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount) VALUES($1,$2,'Payment Book',$3,1,'Payment',$4,$3,0,$3,0,0)`,
    [row.rows[0].id, bookId, total, categoryId],
  );
  return Number(row.rows[0].id);
}
async function payosAttempt(orderId: number, amount: number, deadline: Date) {
  return (
    await db.query(
      `INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at) VALUES($1,'payos','payos',$2,'pending',nextval('payment_order_code_seq'),$3) RETURNING provider_order_code`,
      [orderId, amount, deadline],
    )
  ).rows[0];
}
async function reserveOne() {
  await db.query("UPDATE books SET stock=stock-1 WHERE id=$1", [bookId]);
}
async function bankId() {
  const existing = (
    await db.query(
      "SELECT id FROM user_bank_accounts WHERE user_id=$1 LIMIT 1",
      [userId],
    )
  ).rows[0];
  if (existing) return Number(existing.id);
  return Number(
    (
      await refunds.addBank(userId, {
        bankCode: "970436",
        bankName: "Test Bank",
        accountNumber: "123456789",
        accountHolderName: "Payment Test",
        isDefault: true,
      })
    ).id,
  );
}
test.before(async () => {
  userId = Number(
    (
      await db.query(
        `INSERT INTO users(email,name,role,status) VALUES($1,'Payment Test','customer','active') RETURNING id`,
        [`${key}@test.local`],
      )
    ).rows[0].id,
  );
  categoryId = Number(
    (
      await db.query(
        `INSERT INTO categories(name,slug) VALUES($1,$2) RETURNING id`,
        [`Payment ${key}`, key],
      )
    ).rows[0].id,
  );
  bookId = Number(
    (
      await db.query(
        `INSERT INTO books(title,author,price,category_id,stock,is_active) VALUES($1,'Test',1234,$2,20,TRUE) RETURNING id`,
        [`Payment ${key}`, categoryId],
      )
    ).rows[0].id,
  );
});
test.after(async () => {
  await db.query("DELETE FROM refund_wallet_transactions WHERE user_id=$1", [
    userId,
  ]);
  await db.query("DELETE FROM withdrawal_requests WHERE user_id=$1", [userId]);
  await db.query("DELETE FROM user_bank_accounts WHERE user_id=$1", [userId]);
  await db.query("DELETE FROM refunds WHERE user_id=$1", [userId]);
  await db.query(
    "DELETE FROM payments WHERE order_id IN(SELECT id FROM orders WHERE user_id=$1)",
    [userId],
  );
  await db.query(
    "DELETE FROM order_status_history WHERE order_id IN(SELECT id FROM orders WHERE user_id=$1)",
    [userId],
  );
  await db.query(
    "DELETE FROM inventory_movements WHERE related_order_id IN(SELECT id FROM orders WHERE user_id=$1)",
    [userId],
  );
  await db.query(
    "DELETE FROM order_items WHERE order_id IN(SELECT id FROM orders WHERE user_id=$1)",
    [userId],
  );
  await db.query("DELETE FROM orders WHERE user_id=$1", [userId]);
  await db.query("DELETE FROM refund_wallets WHERE user_id=$1", [userId]);
  await db.query("DELETE FROM books WHERE id=$1", [bookId]);
  await db.query("DELETE FROM categories WHERE id=$1", [categoryId]);
  await db.query("DELETE FROM users WHERE id=$1", [userId]);
  await db.end();
});
test("payOS reports exactly which runtime credentials are missing", async () => {
  const missingConfig: any = { get: () => undefined };
  const missingProvider = new PayOSProvider(missingConfig);

  await assert.rejects(
    () =>
      missingProvider.create({
        orderCode: 1000000045,
        amount: 990,
        description: "BB174",
        returnUrl: "http://localhost:5173/payment/return?orderId=174",
        cancelUrl: "http://localhost:5173/payment/cancel?orderId=174",
        expiredAt: Math.floor(Date.now() / 1000) + 300,
        items: [{ name: "BlueBook order 174", quantity: 1, price: 990 }],
      }),
    (error: any) => {
      assert.equal(error.getStatus(), 503);
      assert.deepEqual(error.getResponse(), {
        code: "PAYOS_CONFIG_MISSING",
        message: "payOS chưa được cấu hình đầy đủ",
        missing: [
          "PAYOS_CLIENT_ID",
          "PAYOS_API_KEY",
          "PAYOS_CHECKSUM_KEY",
        ],
      });
      return true;
    },
  );
});
test("COD creates an unpaid manual payment", async () => {
  const id = await order("cod", null);
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await payments.createInitial(c, { id, userId, total: 1234, method: "cod" });
    await c.query("COMMIT");
  } finally {
    c.release();
  }
  const p = (
    await db.query(
      "SELECT provider,method,status,amount::int FROM payments WHERE order_id=$1",
      [id],
    )
  ).rows[0];
  assert.deepEqual(p, {
    provider: "manual",
    method: "cod",
    status: "unpaid",
    amount: 1234,
  });
});
test("payOS uses immutable server total and order deadline on retry", async () => {
  const deadline = new Date(Date.now() + 240000),
    id = await order("payos", deadline, 2345);
  const first = await payments.startPayOS(user(), id);
  assert.equal(provider.created.at(-1).amount, 2345);
  assert.equal(provider.created.at(-1).description, `BB${id}`.slice(0, 9));
  assert.ok(provider.created.at(-1).description.length <= 9);
  assert.equal(first.amount, 2345);
  const second = await payments.startPayOS(user(), id);
  assert.equal(second.id, first.id);
  assert.equal(new Date(second.expiresAt!).getTime(), deadline.getTime());
});
test("expiry cancels once and restores stock exactly once", async () => {
  const id = await order("payos", new Date(Date.now() - 1000), 1234, true);
  await db.query("UPDATE books SET stock=stock-1 WHERE id=$1", [bookId]);
  await db.query(
    `INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at) VALUES($1,'payos','payos',1234,'pending',nextval('payment_order_code_seq'),NOW()-INTERVAL '1 second')`,
    [id],
  );
  const before = Number(
    (await db.query("SELECT stock FROM books WHERE id=$1", [bookId])).rows[0]
      .stock,
  );
  await payments.expireOrderIfDue(id);
  await payments.expireOrderIfDue(id);
  const [o, b, m] = await Promise.all([
    db.query("SELECT status FROM orders WHERE id=$1", [id]),
    db.query("SELECT stock FROM books WHERE id=$1", [bookId]),
    db.query(
      `SELECT COUNT(*)::int n FROM inventory_movements WHERE related_order_id=$1 AND source='cancellation'`,
      [id],
    ),
  ]);
  assert.equal(o.rows[0].status, "cancelled");
  assert.equal(Number(b.rows[0].stock), before + 1);
  assert.equal(m.rows[0].n, 1);
});
test("verified webhook for an unknown order code is acknowledged without mutation", async () => {
  const result = await payments.webhook({
    data: { orderCode: 9007199254740991, amount: 123 },
  } as any);
  const matchingPayment = await db.query(
    "SELECT id FROM payments WHERE provider_order_code=$1",
    [9007199254740991],
  );
  assert.deepEqual(result, { success: true, ignored: true });
  assert.equal(matchingPayment.rowCount, 0);
});

test("late webhook and duplicate webhook create one paid payment and refund", async () => {
  const id = await order("payos", new Date(Date.now() - 1000), 3456, false);
  await db.query(`UPDATE orders SET status='cancelled' WHERE id=$1`, [id]);
  const p = (
      await db.query(
        `INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at) VALUES($1,'payos','payos',3456,'expired',nextval('payment_order_code_seq'),NOW()-INTERVAL '1 second') RETURNING provider_order_code`,
        [id],
      )
    ).rows[0],
    body: any = {
      data: {
        orderCode: Number(p.provider_order_code),
        amount: 3456,
        reference: `late-ref-${key}`,
        paymentLinkId: `late-link-${key}`,
      },
    };
  await payments.webhook(body);
  await payments.webhook(body);
  const [payment, refund, wallet, ledger] = await Promise.all([
    db.query(`SELECT status FROM payments WHERE provider_order_code=$1`, [
      p.provider_order_code,
    ]),
    db.query("SELECT COUNT(*)::int n FROM refunds WHERE order_id=$1", [id]),
    db.query(
      "SELECT available_balance::int FROM refund_wallets WHERE user_id=$1",
      [userId],
    ),
    db.query(
      `SELECT COUNT(*)::int n FROM refund_wallet_transactions WHERE order_id=$1 AND type='ORDER_REFUND_CREDIT'`,
      [id],
    ),
  ]);
  assert.equal(payment.rows[0].status, "paid");
  assert.equal(refund.rows[0].n, 1);
  assert.equal(wallet.rows[0].available_balance, 3456);
  assert.equal(ledger.rows[0].n, 1);
});
test("withdrawal reservation completion and rejection preserve balances", async () => {
  const bank = await refunds.addBank(userId, {
    bankCode: "970436",
    bankName: "Test Bank",
    accountNumber: "123456789",
    accountHolderName: "Payment Test",
    isDefault: true,
  });
  await db.query(
    "INSERT INTO refund_wallets(user_id,available_balance,reserved_balance) VALUES($1,3456,0) ON CONFLICT(user_id) DO UPDATE SET available_balance=3456,reserved_balance=0",
    [userId],
  );
  let w: any = await refunds.withdraw(userId, bank.id, 3000),
    balance = await refunds.wallet(userId);
  assert.equal(balance.available_balance, 456);
  assert.equal(balance.reserved_balance, 3000);
  await refunds.reviewWithdrawal(w.id, "completed", "", "bank-ref");
  await refunds.reviewWithdrawal(w.id, "completed", "", "bank-ref");
  balance = await refunds.wallet(userId);
  assert.equal(balance.available_balance, 456);
  assert.equal(balance.reserved_balance, 0);
  await db.query(
    "UPDATE refund_wallets SET available_balance=500000,reserved_balance=0 WHERE user_id=$1",
    [userId],
  );
  w = await refunds.withdraw(userId, bank.id, 400000);
  await refunds.reviewWithdrawal(w.id, "rejected", "invalid", "");
  balance = await refunds.wallet(userId);
  assert.equal(balance.available_balance, 500000);
  assert.equal(balance.reserved_balance, 0);
});

test("supported bank selection is canonical and withdrawal keeps its snapshot after deletion", async () => {
  const bank = await refunds.addBank(userId, {
    bankCode: "970422",
    bankName: "customer supplied name is ignored",
    accountNumber: "0123456789",
    accountHolderName: "Snapshot Customer",
    isDefault: false,
  });
  const saved = await db.query(
    "SELECT bank_code,bank_name,account_number,account_holder_name FROM user_bank_accounts WHERE id=$1",
    [bank.id],
  );
  assert.deepEqual(saved.rows[0], {
    bank_code: "970422",
    bank_name: "MB Bank",
    account_number: "0123456789",
    account_holder_name: "SNAPSHOT CUSTOMER",
  });
  await db.query(
    "INSERT INTO refund_wallets(user_id,available_balance) VALUES($1,10000) ON CONFLICT(user_id) DO UPDATE SET available_balance=refund_wallets.available_balance+10000",
    [userId],
  );
  const withdrawal = await refunds.withdraw(userId, Number(bank.id), 10000);
  await refunds.deleteBank(userId, Number(bank.id));
  const snapshot = await db.query(
    "SELECT bank_account_id,bank_code_snapshot,bank_name_snapshot,account_number_snapshot,account_holder_name_snapshot FROM withdrawal_requests WHERE id=$1",
    [withdrawal.id],
  );
  assert.deepEqual(snapshot.rows[0], {
    bank_account_id: null,
    bank_code_snapshot: "970422",
    bank_name_snapshot: "MB Bank",
    account_number_snapshot: "0123456789",
    account_holder_name_snapshot: "SNAPSHOT CUSTOMER",
  });
});

test("unsupported or missing bank selection is rejected before persistence", async () => {
  await assert.rejects(
    () => refunds.addBank(userId, { bankCode: "", bankName: "", accountNumber: "123", accountHolderName: "Test" }),
    (error: any) => error.getResponse().code === "BANK_UNSUPPORTED",
  );
});

test("true concurrency: two withdrawals serialize on one wallet row", async () => {
  const bank = await bankId();
  await db.query(
    "UPDATE refund_wallets SET available_balance=500000,reserved_balance=0 WHERE user_id=$1",
    [userId],
  );
  const beforeIds = (
    await db.query(
      "SELECT COALESCE(MAX(id),0)::int id FROM withdrawal_requests WHERE user_id=$1",
      [userId],
    )
  ).rows[0].id;
  const [a, b] = await Promise.allSettled([
    refunds.withdraw(userId, bank, 400000),
    refunds.withdraw(userId, bank, 400000),
  ]);
  assert.equal([a, b].filter((x) => x.status === "fulfilled").length, 1);
  assert.equal([a, b].filter((x) => x.status === "rejected").length, 1);
  const [wallet, withdrawals, ledger, negative] = await Promise.all([
    db.query(
      "SELECT available_balance::int,reserved_balance::int FROM refund_wallets WHERE user_id=$1",
      [userId],
    ),
    db.query(
      "SELECT COUNT(*)::int n FROM withdrawal_requests WHERE user_id=$1 AND id>$2 AND status='pending'",
      [userId, beforeIds],
    ),
    db.query(
      "SELECT COUNT(*)::int n FROM refund_wallet_transactions WHERE user_id=$1 AND withdrawal_id>$2 AND type='WITHDRAWAL_RESERVE'",
      [userId, beforeIds],
    ),
    db.query(
      "SELECT COUNT(*)::int n FROM refund_wallets WHERE user_id=$1 AND (available_balance<0 OR reserved_balance<0)",
      [userId],
    ),
  ]);
  assert.deepEqual(wallet.rows[0], {
    available_balance: 100000,
    reserved_balance: 400000,
  });
  assert.equal(withdrawals.rows[0].n, 1);
  assert.equal(ledger.rows[0].n, 1);
  assert.equal(negative.rows[0].n, 0);
});

test("true concurrency: paid webhook races customer cancellation", async () => {
  for (let iteration = 0; iteration < 5; iteration++) {
    const deadline = new Date(Date.now() + 300000),
      id = await order("payos", deadline, 5000, true);
    await reserveOne();
    const p = await payosAttempt(id, 5000, deadline);
    const body: any = {
      data: {
        orderCode: Number(p.provider_order_code),
        amount: 5000,
        reference: `cancel-race-${key}-${iteration}`,
        paymentLinkId: `cancel-race-link-${key}-${iteration}`,
      },
    };
    const results = await Promise.allSettled([
      orders.cancelOwned(user(), id, "Race cancellation"),
      payments.webhook(body),
    ]);
    assert.equal(results.filter((x) => x.status === "rejected").length, 0);
    await payments.webhook(body);
    const [state, refund, ledger, movement] = await Promise.all([
      db.query(
        "SELECT o.status,p.status payment_status,o.inventory_reserved FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=$1",
        [id],
      ),
      db.query("SELECT COUNT(*)::int n FROM refunds WHERE order_id=$1", [id]),
      db.query(
        "SELECT COUNT(*)::int n FROM refund_wallet_transactions WHERE order_id=$1 AND type='ORDER_REFUND_CREDIT'",
        [id],
      ),
      db.query(
        "SELECT COUNT(*)::int n,COALESCE(SUM(delta),0)::int delta FROM inventory_movements WHERE related_order_id=$1 AND source='cancellation'",
        [id],
      ),
    ]);
    assert.equal(state.rows[0].status, "cancelled");
    assert.equal(state.rows[0].payment_status, "paid");
    assert.equal(state.rows[0].inventory_reserved, false);
    assert.equal(refund.rows[0].n, 1);
    assert.equal(ledger.rows[0].n, 1);
    assert.equal(movement.rows[0].n, 1);
    assert.equal(movement.rows[0].delta, 1);
  }
});

test("true concurrency: expiry races paid webhook", async () => {
  for (let iteration = 0; iteration < 5; iteration++) {
    const deadline = new Date(Date.now() - 1000),
      id = await order("payos", deadline, 6000, true);
    await reserveOne();
    const p = await payosAttempt(id, 6000, deadline);
    const body: any = {
      data: {
        orderCode: Number(p.provider_order_code),
        amount: 6000,
        reference: `expiry-race-${key}-${iteration}`,
        paymentLinkId: `expiry-race-link-${key}-${iteration}`,
      },
    };
    const results = await Promise.allSettled([
      payments.expireOrderIfDue(id),
      payments.webhook(body),
    ]);
    assert.equal(results.filter((x) => x.status === "rejected").length, 0);
    await payments.webhook(body);
    await payments.expireOrderIfDue(id);
    const [state, refund, ledger, movement] = await Promise.all([
      db.query(
        "SELECT o.status,p.status payment_status,o.inventory_reserved FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=$1",
        [id],
      ),
      db.query("SELECT COUNT(*)::int n FROM refunds WHERE order_id=$1", [id]),
      db.query(
        "SELECT COUNT(*)::int n FROM refund_wallet_transactions WHERE order_id=$1 AND type='ORDER_REFUND_CREDIT'",
        [id],
      ),
      db.query(
        "SELECT COUNT(*)::int n,COALESCE(SUM(delta),0)::int delta FROM inventory_movements WHERE related_order_id=$1 AND source='cancellation'",
        [id],
      ),
    ]);
    assert.equal(state.rows[0].payment_status, "paid");
    assert.ok(["pending", "cancelled"].includes(state.rows[0].status));
    if (state.rows[0].status === "cancelled") {
      assert.equal(refund.rows[0].n, 1);
      assert.equal(ledger.rows[0].n, 1);
      assert.equal(movement.rows[0].n, 1);
      assert.equal(movement.rows[0].delta, 1);
    } else {
      assert.equal(refund.rows[0].n, 0);
      assert.equal(movement.rows[0].n, 0);
    }
  }
});

test("deadline is five minutes from creation and remains absolute across retry and refetch", async () => {
  const id = await order("payos", new Date(Date.now() + 300000), 7000, true),
    client = await db.connect();
  try {
    await client.query("BEGIN");
    await payments.createInitial(client, {
      id,
      userId,
      total: 7000,
      method: "payos",
    });
    await client.query("COMMIT");
  } finally {
    client.release();
  }
  const initial = (
      await db.query(
        "SELECT created_at,payment_deadline_at FROM orders WHERE id=$1",
        [id],
      )
    ).rows[0],
    delta =
      new Date(initial.payment_deadline_at).getTime() -
      new Date(initial.created_at).getTime();
  assert.ok(delta >= 299000 && delta <= 301000, `deadline delta ${delta}`);
  const first = await payments.startPayOS(user(), id);
  await new Promise((resolve) => setTimeout(resolve, 25));
  const second = await payments.startPayOS(user(), id),
    status = await payments.status(user(), id);
  assert.equal(
    new Date(first.expiresAt!).getTime(),
    new Date(initial.payment_deadline_at).getTime(),
  );
  assert.equal(
    new Date(second.expiresAt!).getTime(),
    new Date(initial.payment_deadline_at).getTime(),
  );
  assert.equal(
    new Date(status.paymentDeadlineAt).getTime(),
    new Date(initial.payment_deadline_at).getTime(),
  );
});

test("terminal withdrawal actions remain idempotent in the database", async () => {
  const bank = await bankId();
  await db.query(
    "UPDATE refund_wallets SET available_balance=500000,reserved_balance=0 WHERE user_id=$1",
    [userId],
  );
  const completed: any = await refunds.withdraw(userId, bank, 100000);
  await refunds.reviewWithdrawal(completed.id, "completed", "", "ref");
  await refunds.reviewWithdrawal(completed.id, "completed", "", "ref");
  await refunds.reviewWithdrawal(completed.id, "rejected", "late", "");
  const rejected: any = await refunds.withdraw(userId, bank, 100000);
  await refunds.reviewWithdrawal(rejected.id, "rejected", "no", "");
  await refunds.reviewWithdrawal(rejected.id, "completed", "", "late");
  const rows = await db.query(
    "SELECT withdrawal_id,type,COUNT(*)::int n FROM refund_wallet_transactions WHERE withdrawal_id=ANY($1::bigint[]) GROUP BY withdrawal_id,type ORDER BY withdrawal_id,type",
    [[completed.id, rejected.id]],
  );
  assert.equal(
    rows.rows.every((row) => row.n === 1),
    true,
  );
  assert.deepEqual(
    (
      await db.query(
        "SELECT status FROM withdrawal_requests WHERE id=ANY($1::bigint[]) ORDER BY id",
        [[completed.id, rejected.id]],
      )
    ).rows.map((x) => x.status),
    ["completed", "rejected"],
  );
});
