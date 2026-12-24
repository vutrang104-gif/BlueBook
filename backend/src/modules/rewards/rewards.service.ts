import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { businessDate, CampaignConfig, checkinState, DAILY_REWARDS, drawReward, previousDate, REWARDS_TIMEZONE } from './rewards.rules';

@Injectable()
export class RewardsClock { now() { return new Date(); } }

@Injectable()
export class RewardsService {
  constructor(@Inject(DB_POOL) private readonly db: Pool, private readonly clock: RewardsClock) {}

  private async transaction<T>(work: (client: PoolClient) => Promise<T>, readOnly = false): Promise<T> {
    const client = await this.db.connect();
    try {
      await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }

  private async lockWallet(client: PoolClient, userId: number) {
    await client.query('INSERT INTO bluk_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING', [userId]);
    await client.query('SELECT user_id FROM bluk_wallets WHERE user_id=$1 FOR UPDATE', [userId]);
  }

  private async lastCheckin(client: PoolClient, userId: number) {
    return (await client.query('SELECT attendance_date::text,streak_after_claim,reward_cycle_day FROM bluk_daily_checkins WHERE user_id=$1 ORDER BY attendance_date DESC LIMIT 1', [userId])).rows[0];
  }

  private async historyIn(client: PoolClient, userId: number, before?: string) {
    const rows = (await client.query(`SELECT id::text,type,amount::text,reason,created_at,
      (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS date
      FROM bluk_ledger AS ledger WHERE user_id=$1 AND ($2::bigint IS NULL OR ledger.id<$2::bigint) ORDER BY ledger.id DESC LIMIT 21`, [userId, before || null])).rows;
    const items = rows.slice(0, 20).map(row => ({ id: row.id as string, type: row.type as string, amount: Number(row.amount), reason: row.reason as string, createdAt: new Date(row.created_at).toISOString(), date: row.date as string }));
    return { items, nextCursor: rows.length > 20 ? items[items.length - 1].id : null };
  }

  private async stateIn(client: PoolClient, userId: number, now: Date) {
    const today = businessDate(now);
    const wallet = (await client.query('SELECT balance::text FROM bluk_wallets WHERE user_id=$1', [userId])).rows[0];
    const daily = checkinState(today, await this.lastCheckin(client, userId));
    const campaign = (await client.query(`SELECT id,code,name,type,start_date::text,end_date::text,active,config FROM bluk_campaigns
      WHERE type='OPEN_BOX' ORDER BY (active AND start_date<=$1::date AND end_date>=$1::date) DESC,
      (end_date>=$1::date) DESC,start_date DESC,id DESC LIMIT 1`, [today])).rows[0];
    let event = null;
    if (campaign) {
      const claim = (await client.query('SELECT selected_box,reward_amount,created_at,claim_date::text FROM bluk_campaign_claims WHERE user_id=$1 AND campaign_id=$2 AND claim_date=$3', [userId, campaign.id, today])).rows[0];
      const status = !campaign.active ? 'inactive' : today < campaign.start_date ? 'upcoming' : today > campaign.end_date ? 'ended' : 'active';
      const config = campaign.config as CampaignConfig;
      const maxRewardAmount = Array.isArray(config.buckets)
        ? Math.max(0, ...config.buckets.map(bucket => Number(bucket?.max) || 0))
        : 0;
      event = { id: campaign.id as number, code: campaign.code as string, name: campaign.name as string, type: 'OPEN_BOX',
        startDate: campaign.start_date as string, endDate: campaign.end_date as string, status,
        bannerUrl: config.bannerUrl, boxCount: 6, maxRewardAmount, todayClaimed: Boolean(claim),
        selectedBox: claim ? Number(claim.selected_box) : null, rewardAmount: claim ? Number(claim.reward_amount) : null,
        claimedAt: claim ? new Date(claim.created_at).toISOString() : null, claimDate: claim?.claim_date ?? null };
    }
    return { balance: Number(wallet?.balance || 0), businessDate: today, timezone: REWARDS_TIMEZONE,
      serverTime: now.toISOString(), nextRefreshAt: `${today}T17:00:00.000Z`, daily, campaign: event,
      history: await this.historyIn(client, userId) };
  }

  overview(userId: number) { return this.transaction(client => this.stateIn(client, userId, this.clock.now()), true); }
  history(userId: number, before?: string) { return this.transaction(client => this.historyIn(client, userId, before), true); }

  checkin(userId: number) {
    return this.transaction(async client => {
      await this.lockWallet(client, userId);
      // Capture authoritative time after acquiring the lock, including across midnight.
      const now = this.clock.now();
      const today = businessDate(now);
      const last = await this.lastCheckin(client, userId);
      if (last?.attendance_date !== today) {
        const streak = last?.attendance_date === previousDate(today) ? last.streak_after_claim + 1 : 1;
        const cycleDay = ((streak - 1) % 7) + 1;
        const amount = DAILY_REWARDS[cycleDay - 1];
        const row = (await client.query(`INSERT INTO bluk_daily_checkins(user_id,attendance_date,reward_cycle_day,streak_after_claim,reward_amount,created_at)
          VALUES($1,$2,$3,$4,$5,$6) RETURNING id`, [userId, today, cycleDay, streak, amount, now])).rows[0];
        // Ledger trigger credits the wallet in this same transaction.
        await client.query(`INSERT INTO bluk_ledger(user_id,type,amount,reason,checkin_id,created_at)
          VALUES($1,'CHECKIN_EARN',$2,$3,$4,$5)`, [userId, amount, `Điểm danh ngày ${cycleDay}`, row.id, now]);
      }
      return this.stateIn(client, userId, now);
    });
  }

  openBox(userId: number, campaignId: number, selectedBox: number) {
    if (!Number.isInteger(selectedBox) || selectedBox < 1 || selectedBox > 6) throw new BadRequestException('Vui lòng chọn hộp từ 1 đến 6');
    return this.transaction(async client => {
      await this.lockWallet(client, userId);
      const now = this.clock.now();
      const today = businessDate(now);
      const campaign = (await client.query('SELECT *,start_date::text,end_date::text FROM bluk_campaigns WHERE id=$1 FOR SHARE', [campaignId])).rows[0];
      if (!campaign) throw new NotFoundException('Không tìm thấy sự kiện');
      if (!campaign.active || campaign.type !== 'OPEN_BOX' || today < campaign.start_date || today > campaign.end_date) {
        throw new BadRequestException('Sự kiện chưa bắt đầu hoặc đã kết thúc');
      }
      const existing = await client.query('SELECT id FROM bluk_campaign_claims WHERE user_id=$1 AND campaign_id=$2 AND claim_date=$3', [userId, campaignId, today]);
      if (!existing.rowCount) {
        const amount = drawReward(campaign.config);
        const row = (await client.query(`INSERT INTO bluk_campaign_claims(user_id,campaign_id,claim_date,selected_box,reward_amount,created_at)
          VALUES($1,$2,$3,$4,$5,$6) RETURNING id`, [userId, campaignId, today, selectedBox, amount, now])).rows[0];
        await client.query(`INSERT INTO bluk_ledger(user_id,type,amount,reason,campaign_claim_id,created_at)
          VALUES($1,'EVENT_EARN',$2,$3,$4,$5)`, [userId, amount, campaign.name, row.id, now]);
      }
      return this.stateIn(client, userId, now);
    });
  }
}
