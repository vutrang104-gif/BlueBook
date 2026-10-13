import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { DB_POOL } from "../../database/database.module";

const SUPPORTED_BANKS: Record<string, string> = {
  "970436": "Vietcombank", "970422": "MB Bank", "970407": "Techcombank",
  "970418": "BIDV", "970415": "VietinBank", "970416": "ACB",
  "970432": "VPBank", "970423": "TPBank", "970403": "Sacombank",
  "970405": "Agribank",
};

@Injectable()
export class RefundsService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}
  async creditForOrder(
    client: PoolClient,
    orderId: number,
    userId: number,
    reason: string,
  ) {
    const paid = await client.query(
      `SELECT id,amount FROM payments WHERE order_id=$1 AND status='paid' ORDER BY paid_at,id LIMIT 1 FOR UPDATE`,
      [orderId],
    );
    if (!paid.rows[0] || Number(paid.rows[0].amount) === 0) return null;
    const existing = await client.query(
      "SELECT * FROM refunds WHERE order_id=$1",
      [orderId],
    );
    if (existing.rows[0]) return existing.rows[0];
    await client.query(
      `INSERT INTO refund_wallets(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING`,
      [userId],
    );
    await client.query(
      "SELECT user_id FROM refund_wallets WHERE user_id=$1 FOR UPDATE",
      [userId],
    );
    const refund = await client.query(
      `INSERT INTO refunds(order_id,user_id,payment_id,amount,reason) VALUES($1,$2,$3,$4,$5) RETURNING *`,
      [
        orderId,
        userId,
        paid.rows[0].id,
        paid.rows[0].amount,
        reason.slice(0, 500),
      ],
    );
    await client.query(
      `UPDATE refund_wallets SET available_balance=available_balance+$2,updated_at=NOW() WHERE user_id=$1`,
      [userId, paid.rows[0].amount],
    );
    await client.query(
      `INSERT INTO refund_wallet_transactions(user_id,type,available_delta,reserved_delta,order_id,refund_id) VALUES($1,'ORDER_REFUND_CREDIT',$2,0,$3,$4)`,
      [userId, paid.rows[0].amount, orderId, refund.rows[0].id],
    );
    return refund.rows[0];
  }
  async wallet(userId: number) {
    await this.db.query(
      "INSERT INTO refund_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING",
      [userId],
    );
    const [wallet, transactions, withdrawals] = await Promise.all([
      this.db.query(
        "SELECT available_balance::int,reserved_balance::int,updated_at FROM refund_wallets WHERE user_id=$1",
        [userId],
      ),
      this.db.query(
        `SELECT id,type,available_delta::int,reserved_delta::int,order_id,refund_id,withdrawal_id,created_at FROM refund_wallet_transactions WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 100`,
        [userId],
      ),
      this.db.query(
        `SELECT id,amount::int,status,bank_name_snapshot,bank_code_snapshot,RIGHT(account_number_snapshot,4) account_last4,account_holder_name_snapshot,admin_note,bank_reference,requested_at,completed_at,rejected_at FROM withdrawal_requests WHERE user_id=$1 ORDER BY requested_at DESC,id DESC`,
        [userId],
      ),
    ]);
    return {
      ...wallet.rows[0],
      transactions: transactions.rows,
      withdrawals: withdrawals.rows,
    };
  }
  bankAccounts(userId: number) {
    return this.db
      .query(
        `SELECT id,bank_code,bank_name,CONCAT(REPEAT('•',GREATEST(LENGTH(account_number)-4,0)),RIGHT(account_number,4)) account_number_masked,account_holder_name,is_default,created_at FROM user_bank_accounts WHERE user_id=$1 ORDER BY is_default DESC,created_at DESC`,
        [userId],
      )
      .then((x) => x.rows);
  }
  async addBank(
    userId: number,
    input: {
      bankCode: string;
      bankName: string;
      accountNumber: string;
      accountHolderName: string;
      isDefault?: boolean;
    },
  ) {
    const bankCode = input.bankCode.trim();
    const bankName = SUPPORTED_BANKS[bankCode];
    if (!bankName)
      throw new BadRequestException({
        code: "BANK_UNSUPPORTED",
        message: "Vui lòng chọn ngân hàng trong danh sách hỗ trợ.",
      });
    if (!input.accountNumber.trim() || !input.accountHolderName.trim())
      throw new BadRequestException({
        code: "BANK_ACCOUNT_REQUIRED",
        message: "Vui lòng nhập đầy đủ số tài khoản và tên chủ tài khoản.",
      });
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      if (input.isDefault)
        await client.query(
          "UPDATE user_bank_accounts SET is_default=FALSE WHERE user_id=$1",
          [userId],
        );
      const row = await client.query(
        `INSERT INTO user_bank_accounts(user_id,bank_code,bank_name,account_number,account_holder_name,is_default) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,bank_code,bank_name,account_holder_name,is_default,created_at`,
        [
          userId,
          bankCode,
          bankName,
          input.accountNumber.trim(),
          input.accountHolderName.trim().toUpperCase(),
          Boolean(input.isDefault),
        ],
      );
      await client.query("COMMIT");
      return row.rows[0];
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  async defaultBank(userId: number, id: number) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const owned = await client.query(
        "SELECT id FROM user_bank_accounts WHERE id=$1 AND user_id=$2 FOR UPDATE",
        [id, userId],
      );
      if (!owned.rows[0])
        throw new NotFoundException("Không tìm thấy tài khoản ngân hàng");
      await client.query(
        "UPDATE user_bank_accounts SET is_default=FALSE WHERE user_id=$1",
        [userId],
      );
      await client.query(
        "UPDATE user_bank_accounts SET is_default=TRUE,updated_at=NOW() WHERE id=$1",
        [id],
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
  async deleteBank(userId: number, id: number) {
    const row = await this.db.query(
      "DELETE FROM user_bank_accounts WHERE id=$1 AND user_id=$2 RETURNING id",
      [id, userId],
    );
    if (!row.rows[0])
      throw new NotFoundException("Không tìm thấy tài khoản ngân hàng");
    return { success: true };
  }
  async withdraw(userId: number, bankId: number, amount: number) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const bank = await client.query(
        "SELECT * FROM user_bank_accounts WHERE id=$1 AND user_id=$2 FOR SHARE",
        [bankId, userId],
      );
      if (!bank.rows[0])
        throw new BadRequestException("Tài khoản ngân hàng không hợp lệ");
      await client.query(
        "INSERT INTO refund_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING",
        [userId],
      );
      const wallet = await client.query(
        "SELECT * FROM refund_wallets WHERE user_id=$1 FOR UPDATE",
        [userId],
      );
      if (amount <= 0 || !Number.isInteger(amount))
        throw new BadRequestException("Số tiền rút phải là số nguyên dương");
      if (Number(wallet.rows[0].available_balance) < amount)
        throw new BadRequestException("Số dư hoàn tiền khả dụng không đủ");
      const b = bank.rows[0],
        request = await client.query(
          `INSERT INTO withdrawal_requests(user_id,amount,bank_account_id,bank_name_snapshot,bank_code_snapshot,account_number_snapshot,account_holder_name_snapshot) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [
            userId,
            amount,
            bankId,
            b.bank_name,
            b.bank_code,
            b.account_number,
            b.account_holder_name,
          ],
        );
      await client.query(
        "UPDATE refund_wallets SET available_balance=available_balance-$2,reserved_balance=reserved_balance+$2,updated_at=NOW() WHERE user_id=$1",
        [userId, amount],
      );
      await client.query(
        `INSERT INTO refund_wallet_transactions(user_id,type,available_delta,reserved_delta,withdrawal_id) VALUES($1,'WITHDRAWAL_RESERVE',$2,$3,$4)`,
        [userId, -amount, amount, request.rows[0].id],
      );
      await client.query("COMMIT");
      return request.rows[0];
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  adminWithdrawals() {
    return this.db
      .query(
        `SELECT w.*,u.email,u.name customer_name FROM withdrawal_requests w JOIN users u ON u.id=w.user_id ORDER BY w.requested_at DESC,w.id DESC`,
      )
      .then((x) => x.rows);
  }
  async reviewWithdrawal(
    id: number,
    status: "completed" | "rejected",
    note: string,
    reference: string,
  ) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        "SELECT * FROM withdrawal_requests WHERE id=$1 FOR UPDATE",
        [id],
      );
      const w = result.rows[0];
      if (!w) throw new NotFoundException("Không tìm thấy yêu cầu rút tiền");
      if (w.status !== "pending") {
        await client.query("COMMIT");
        return w;
      }
      await client.query(
        "SELECT user_id FROM refund_wallets WHERE user_id=$1 FOR UPDATE",
        [w.user_id],
      );
      if (status === "completed") {
        await client.query(
          `UPDATE withdrawal_requests SET status='completed',completed_at=NOW(),admin_note=$2,bank_reference=$3 WHERE id=$1`,
          [id, note || null, reference || null],
        );
        await client.query(
          "UPDATE refund_wallets SET reserved_balance=reserved_balance-$2,updated_at=NOW() WHERE user_id=$1",
          [w.user_id, w.amount],
        );
        await client.query(
          `INSERT INTO refund_wallet_transactions(user_id,type,available_delta,reserved_delta,withdrawal_id) VALUES($1,'WITHDRAWAL_COMPLETE',0,$2,$3)`,
          [w.user_id, -Number(w.amount), id],
        );
      } else {
        await client.query(
          `UPDATE withdrawal_requests SET status='rejected',rejected_at=NOW(),admin_note=$2 WHERE id=$1`,
          [id, note || null],
        );
        await client.query(
          "UPDATE refund_wallets SET available_balance=available_balance+$2,reserved_balance=reserved_balance-$2,updated_at=NOW() WHERE user_id=$1",
          [w.user_id, w.amount],
        );
        await client.query(
          `INSERT INTO refund_wallet_transactions(user_id,type,available_delta,reserved_delta,withdrawal_id) VALUES($1,'WITHDRAWAL_RELEASE',$2,$3,$4)`,
          [w.user_id, w.amount, -Number(w.amount), id],
        );
      }
      await client.query("COMMIT");
      return { success: true, status };
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
}
