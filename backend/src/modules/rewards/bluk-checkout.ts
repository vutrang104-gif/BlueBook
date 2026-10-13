import { Pool, PoolClient } from 'pg';

// Wallet balance is available Bluk; reserved_balance remains owned until settlement.
export async function quoteBluk(db: Pool | PoolClient, userId: number, amountBeforeBluk: number, useBluk = false, lock = false) {
  if (lock) await db.query('INSERT INTO bluk_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING', [userId]);
  const row = (await db.query(`SELECT balance::text FROM bluk_wallets WHERE user_id=$1${lock ? ' FOR UPDATE' : ''}`, [userId])).rows[0];
  const blukBalance = Number(row?.balance || 0);
  const blukUsed = useBluk ? Math.min(blukBalance, amountBeforeBluk) : 0;
  return { blukBalance, amountBeforeBluk, blukUsed, cashPayable: amountBeforeBluk - blukUsed };
}

export async function reserveOrderBluk(client: PoolClient, orderId: number, userId: number, amount: number) {
  if (!amount) return;
  await client.query("UPDATE orders SET bluk_used=$2,bluk_status='reserved' WHERE id=$1", [orderId, amount]);
  await client.query(`INSERT INTO bluk_ledger(user_id,order_id,type,amount,reason) VALUES($1,$2,'BLUK_RESERVE',$3,$4)`,
    [userId, orderId, -amount, `Giữ Bluk cho đơn #${orderId}`]);
}

// All callers hold the order row lock, or have just inserted the order.
export async function settleOrderBluk(client: PoolClient, orderId: number, action: 'spend' | 'return') {
  const row = (await client.query('SELECT user_id,bluk_used,bluk_status FROM orders WHERE id=$1 FOR UPDATE', [orderId])).rows[0];
  if (!row || !Number(row.bluk_used)) return;
  let type: string, state: string, amount: number, reason: string;
  if (action === 'spend' && row.bluk_status === 'reserved') {
    type = 'BLUK_SPEND'; state = 'spent'; amount = -Number(row.bluk_used); reason = `Thanh toán đơn #${orderId}`;
  } else if (action === 'return' && row.bluk_status === 'reserved') {
    type = 'BLUK_RELEASE'; state = 'released'; amount = Number(row.bluk_used); reason = `Giải phóng Bluk đơn #${orderId}`;
  } else if (action === 'return' && row.bluk_status === 'spent') {
    type = 'ORDER_CANCEL_RESTORE'; state = 'restored'; amount = Number(row.bluk_used); reason = `Hoàn Bluk đơn #${orderId}`;
  } else return;
  await client.query('SELECT user_id FROM bluk_wallets WHERE user_id=$1 FOR UPDATE', [row.user_id]);
  await client.query('UPDATE orders SET bluk_status=$2 WHERE id=$1', [orderId, state]);
  await client.query('INSERT INTO bluk_ledger(user_id,order_id,type,amount,reason) VALUES($1,$2,$3,$4,$5)', [row.user_id, orderId, type, amount, reason]);
}
