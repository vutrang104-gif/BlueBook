import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { percentageToHundredths, VipPricingRule } from '../orders/pricing';

type Queryable = Pool | PoolClient;

@Injectable()
export class VipService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}
  async getForUser(userId:number){const client=await this.db.connect();try{await client.query('BEGIN');const membership=await this.reconcile(client,userId);if(!membership)throw new ForbiddenException('Hạng thành viên chỉ dành cho tài khoản khách hàng');const [result,tiers]=await Promise.all([client.query(`SELECT m.eligible_spend::float8 AS "eligibleSpend",json_build_object('code',current.code,'name',current.name,'level',current.level,'minimumSpend',current.minimum_spend::float8,'automaticDiscountPercent',current.automatic_discount_percent::float8) AS "currentTier",CASE WHEN next.id IS NULL THEN NULL ELSE json_build_object('code',next.code,'name',next.name,'level',next.level,'minimumSpend',next.minimum_spend::float8,'automaticDiscountPercent',next.automatic_discount_percent::float8) END AS "nextTier",CASE WHEN next.id IS NULL THEN 0 ELSE GREATEST(next.minimum_spend-m.eligible_spend,0)::float8 END AS "amountToNextTier" FROM user_vip_memberships m JOIN vip_tiers current ON current.id=m.tier_id LEFT JOIN LATERAL (SELECT t.* FROM vip_tiers t WHERE t.level>current.level ORDER BY t.level LIMIT 1) next ON TRUE WHERE m.user_id=$1`,[userId]),client.query(`SELECT code,name,level,minimum_spend::float8 AS "minimumSpend",automatic_discount_percent::float8 AS "automaticDiscountPercent" FROM vip_tiers ORDER BY level`)]);await client.query('COMMIT');return {...result.rows[0],tiers:tiers.rows}}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}}
  async reconcile(db:Queryable,userId:number){await db.query('SELECT pg_advisory_xact_lock(84201,$1)',[userId]);const user=await db.query('SELECT role FROM users WHERE id=$1',[userId]);if(!user.rows[0])throw new NotFoundException('Không tìm thấy tài khoản');if(user.rows[0].role!=='customer'){await db.query('DELETE FROM user_vip_memberships WHERE user_id=$1',[userId]);return null}const result=await db.query(`WITH spending AS (SELECT COALESCE(SUM(total),0)::NUMERIC(14,2) eligible_spend FROM orders WHERE user_id=$1 AND status='completed'),resolved AS (SELECT t.id tier_id,t.level,s.eligible_spend FROM spending s JOIN LATERAL (SELECT id,level FROM vip_tiers WHERE minimum_spend<=s.eligible_spend ORDER BY level DESC LIMIT 1) t ON TRUE) INSERT INTO user_vip_memberships(user_id,tier_id,eligible_spend,tier_achieved_at) SELECT $1,tier_id,eligible_spend,NOW() FROM resolved ON CONFLICT(user_id) DO UPDATE SET eligible_spend=EXCLUDED.eligible_spend,tier_id=CASE WHEN (SELECT level FROM vip_tiers WHERE id=user_vip_memberships.tier_id)<(SELECT level FROM vip_tiers WHERE id=EXCLUDED.tier_id) THEN EXCLUDED.tier_id ELSE user_vip_memberships.tier_id END,tier_achieved_at=CASE WHEN (SELECT level FROM vip_tiers WHERE id=user_vip_memberships.tier_id)<(SELECT level FROM vip_tiers WHERE id=EXCLUDED.tier_id) THEN NOW() ELSE user_vip_memberships.tier_achieved_at END,updated_at=NOW() RETURNING user_id`,[userId]);return result.rows[0]}
  async assertPromotionEligibility(db: Queryable, userId: number, code: string) {
    const membership = await this.reconcile(db, userId);
    if (!membership) throw new ForbiddenException('Ưu đãi thành viên chỉ dành cho tài khoản khách hàng');
    const result = await db.query(`SELECT required.name required_name,required.level required_level,current.level current_level,
      current.code current_code,p.eligible_vip_tiers,
      (SELECT string_agg(t.name, ', ' ORDER BY t.level) FROM vip_tiers t WHERE t.code=ANY(p.eligible_vip_tiers)) AS eligible_names
      FROM promotions p LEFT JOIN vip_tiers required ON required.id=p.minimum_vip_tier_id
      LEFT JOIN user_vip_memberships m ON m.user_id=$2 LEFT JOIN vip_tiers current ON current.id=m.tier_id WHERE p.code=$1`, [code,userId]);
    const row = result.rows[0];
    if (!row) return;
    if (row.eligible_vip_tiers?.length) {
      if (!row.eligible_vip_tiers.includes(row.current_code)) {
        throw new BadRequestException({ code:'PROMOTION_VIP_TIER_REQUIRED', message:`Ưu đãi này chỉ dành cho thành viên ${row.eligible_names}.` });
      }
      return;
    }
    if (row.required_level !== null && (row.current_level === null || row.current_level < row.required_level)) {
      throw new BadRequestException({ code:'PROMOTION_VIP_TIER_REQUIRED', message:`Ưu đãi này dành cho thành viên ${row.required_name} trở lên.` });
    }
  }
  async pricingRule(db:Queryable,userId:number):Promise<VipPricingRule>{const membership=await this.reconcile(db,userId);if(!membership)throw new ForbiddenException('Ưu đãi thành viên chỉ dành cho tài khoản khách hàng');const result=await db.query(`SELECT t.code,t.name,t.level,t.automatic_discount_percent::text discount FROM user_vip_memberships m JOIN vip_tiers t ON t.id=m.tier_id WHERE m.user_id=$1`,[userId]);const row=result.rows[0];return {tierCode:row.code,tierName:row.name,tierLevel:row.level,discountPercentHundredths:percentageToHundredths(row.discount)}}
}
