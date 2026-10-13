import type { Migration } from './migrations';

export const blukCheckoutMigration: Migration = {
  id: '016_bluk_checkout',
  sql: `
    ALTER TABLE bluk_wallets ADD COLUMN reserved_balance BIGINT NOT NULL DEFAULT 0 CHECK(reserved_balance >= 0);
    ALTER TABLE orders ADD COLUMN bluk_used BIGINT NOT NULL DEFAULT 0 CHECK(bluk_used >= 0 AND bluk_used <= total);
    ALTER TABLE orders ADD COLUMN cash_payable NUMERIC(14,2) GENERATED ALWAYS AS (total-bluk_used) STORED;
    ALTER TABLE orders ADD COLUMN bluk_status VARCHAR(20) NOT NULL DEFAULT 'none'
      CHECK(bluk_status IN('none','reserved','spent','released','restored'));
    ALTER TABLE orders ADD CONSTRAINT orders_bluk_state_check CHECK((bluk_used=0 AND bluk_status='none') OR (bluk_used>0 AND bluk_status<>'none'));
    ALTER TABLE bluk_ledger ADD COLUMN order_id INTEGER REFERENCES orders(id);
    CREATE UNIQUE INDEX idx_bluk_order_event ON bluk_ledger(order_id,type) WHERE order_id IS NOT NULL;
    CREATE OR REPLACE FUNCTION bluk_apply_ledger() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    DECLARE available_change BIGINT; reserved_change BIGINT;
    BEGIN
      IF NEW.type='CHECKIN_EARN' AND NOT EXISTS(SELECT 1 FROM bluk_daily_checkins WHERE id=NEW.checkin_id AND user_id=NEW.user_id AND reward_amount=NEW.amount) THEN
        RAISE EXCEPTION 'Bluk check-in source mismatch';
      END IF;
      IF NEW.type='EVENT_EARN' AND NOT EXISTS(SELECT 1 FROM bluk_campaign_claims WHERE id=NEW.campaign_claim_id AND user_id=NEW.user_id AND reward_amount=NEW.amount) THEN
        RAISE EXCEPTION 'Bluk campaign source mismatch';
      END IF;
      IF NEW.type IN('BLUK_RESERVE','BLUK_RELEASE','BLUK_SPEND','ORDER_CANCEL_RESTORE') THEN
        IF NOT EXISTS(SELECT 1 FROM orders WHERE id=NEW.order_id AND user_id=NEW.user_id AND bluk_used=ABS(NEW.amount)
          AND bluk_status=CASE NEW.type WHEN 'BLUK_RESERVE' THEN 'reserved' WHEN 'BLUK_SPEND' THEN 'spent' WHEN 'BLUK_RELEASE' THEN 'released' ELSE 'restored' END)
          OR (NEW.type IN('BLUK_RESERVE','BLUK_SPEND') AND NEW.amount>=0)
          OR (NEW.type IN('BLUK_RELEASE','ORDER_CANCEL_RESTORE') AND NEW.amount<=0) THEN
          RAISE EXCEPTION 'Bluk order source mismatch';
        END IF;
      END IF;
      available_change := CASE WHEN NEW.type='BLUK_SPEND' THEN 0 ELSE NEW.amount END;
      reserved_change := CASE WHEN NEW.type IN('BLUK_RESERVE','BLUK_RELEASE') THEN -NEW.amount WHEN NEW.type='BLUK_SPEND' THEN NEW.amount ELSE 0 END;
      UPDATE bluk_wallets SET balance=balance+available_change,reserved_balance=reserved_balance+reserved_change,updated_at=NEW.created_at WHERE user_id=NEW.user_id;
      RETURN NEW;
    END $$;
    CREATE OR REPLACE FUNCTION bluk_guard_balance() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP='INSERT' THEN
        IF NEW.balance<>0 OR NEW.reserved_balance<>0 THEN RAISE EXCEPTION 'Initial Bluk balance must be zero'; END IF;
      ELSIF (NEW.balance<>OLD.balance OR NEW.reserved_balance<>OLD.reserved_balance) AND pg_trigger_depth()<2 THEN
        RAISE EXCEPTION 'Bluk balance must change through the ledger';
      END IF;
      RETURN NEW;
    END $$;
  `,
};
