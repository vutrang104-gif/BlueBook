import type { Migration } from './migrations';

export const rewardsMigration: Migration = {
  id: '015_bluk_rewards',
  sql: `
    CREATE TABLE bluk_wallets (
      user_id INTEGER PRIMARY KEY REFERENCES users(id),
      balance BIGINT NOT NULL DEFAULT 0 CHECK(balance BETWEEN 0 AND 9007199254740991),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE bluk_daily_checkins (
      id BIGSERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      attendance_date DATE NOT NULL,
      reward_cycle_day INTEGER NOT NULL CHECK(reward_cycle_day BETWEEN 1 AND 7),
      streak_after_claim INTEGER NOT NULL CHECK(streak_after_claim > 0),
      reward_amount INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id,attendance_date),
      CHECK(reward_cycle_day = ((streak_after_claim - 1) % 7) + 1),
      CHECK(reward_amount = CASE reward_cycle_day WHEN 1 THEN 200 WHEN 2 THEN 200 WHEN 3 THEN 200 WHEN 4 THEN 300 WHEN 5 THEN 300 WHEN 6 THEN 500 WHEN 7 THEN 1000 END)
    );
    CREATE TABLE bluk_campaigns (
      id SERIAL PRIMARY KEY,
      code VARCHAR(100) NOT NULL UNIQUE,
      name VARCHAR(180) NOT NULL,
      type VARCHAR(40) NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL CHECK(end_date >= start_date),
      active BOOLEAN NOT NULL DEFAULT TRUE,
      config JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    INSERT INTO bluk_campaigns(code,name,type,start_date,end_date,config)
    VALUES('LUCKY_BOX_2026','Mở hộp may mắn','OPEN_BOX','2026-10-10','2027-03-10',
      '{"dailyAttempt":1,"boxCount":6,"bannerUrl":"/rewards-assets/event-banner.png","withinBucket":"uniform","buckets":[{"min":1000,"max":5000,"weight":7000},{"min":6000,"max":10000,"weight":2000},{"min":11000,"max":20000,"weight":800},{"min":21000,"max":30000,"weight":150},{"min":40000,"max":40000,"weight":40},{"min":50000,"max":50000,"weight":10}]}');
    CREATE TABLE bluk_campaign_claims (
      id BIGSERIAL PRIMARY KEY,
      campaign_id INTEGER NOT NULL REFERENCES bluk_campaigns(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      claim_date DATE NOT NULL,
      selected_box INTEGER NOT NULL CHECK(selected_box BETWEEN 1 AND 6),
      reward_amount INTEGER NOT NULL CHECK((reward_amount BETWEEN 1000 AND 30000 OR reward_amount IN(40000,50000)) AND reward_amount % 1000 = 0),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id,campaign_id,claim_date)
    );
    CREATE TABLE bluk_ledger (
      id BIGSERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES bluk_wallets(user_id),
      type VARCHAR(40) NOT NULL CHECK(type IN('CHECKIN_EARN','EVENT_EARN','BLUK_RESERVE','BLUK_RELEASE','BLUK_SPEND','ORDER_CANCEL_RESTORE','ADJUSTMENT')),
      amount BIGINT NOT NULL CHECK(amount <> 0),
      reason VARCHAR(255) NOT NULL,
      checkin_id BIGINT UNIQUE REFERENCES bluk_daily_checkins(id),
      campaign_claim_id BIGINT UNIQUE REFERENCES bluk_campaign_claims(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK((type='CHECKIN_EARN' AND checkin_id IS NOT NULL AND campaign_claim_id IS NULL AND amount>0)
        OR (type='EVENT_EARN' AND campaign_claim_id IS NOT NULL AND checkin_id IS NULL AND amount>0)
        OR (type NOT IN('CHECKIN_EARN','EVENT_EARN') AND checkin_id IS NULL AND campaign_claim_id IS NULL))
    );
    CREATE INDEX idx_bluk_ledger_user ON bluk_ledger(user_id,id DESC);
    CREATE FUNCTION bluk_apply_ledger() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.type='CHECKIN_EARN' AND NOT EXISTS(SELECT 1 FROM bluk_daily_checkins WHERE id=NEW.checkin_id AND user_id=NEW.user_id AND reward_amount=NEW.amount) THEN
        RAISE EXCEPTION 'Bluk check-in source mismatch';
      END IF;
      IF NEW.type='EVENT_EARN' AND NOT EXISTS(SELECT 1 FROM bluk_campaign_claims WHERE id=NEW.campaign_claim_id AND user_id=NEW.user_id AND reward_amount=NEW.amount) THEN
        RAISE EXCEPTION 'Bluk campaign source mismatch';
      END IF;
      UPDATE bluk_wallets SET balance=balance+NEW.amount,updated_at=NEW.created_at WHERE user_id=NEW.user_id;
      RETURN NEW;
    END $$;
    CREATE TRIGGER bluk_ledger_apply AFTER INSERT ON bluk_ledger FOR EACH ROW EXECUTE FUNCTION bluk_apply_ledger();
    CREATE FUNCTION bluk_guard_balance() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP='INSERT' THEN
        IF NEW.balance<>0 THEN RAISE EXCEPTION 'Initial Bluk balance must be zero'; END IF;
      ELSIF NEW.balance<>OLD.balance AND pg_trigger_depth()<2 THEN
        RAISE EXCEPTION 'Bluk balance must change through the ledger';
      END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER bluk_wallet_guard BEFORE INSERT OR UPDATE ON bluk_wallets FOR EACH ROW EXECUTE FUNCTION bluk_guard_balance();
    CREATE FUNCTION bluk_immutable_ledger() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Bluk ledger is append-only; use a reversal entry';
    END $$;
    CREATE TRIGGER bluk_ledger_immutable BEFORE UPDATE OR DELETE ON bluk_ledger FOR EACH ROW EXECUTE FUNCTION bluk_immutable_ledger();
  `,
};
