import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import type { SessionUser } from '../auth/auth.types';
import { UploadsService } from '../uploads/uploads.service';
import { VipService } from '../vip/vip.service';

@Injectable()
export class AccountService{
  constructor(@Inject(DB_POOL) private readonly db:Pool,private readonly uploads:UploadsService,private readonly vip:VipService){}

  async profile(userId:number){
    const result=await this.db.query('SELECT id,email,name,avatar_url,role,status,auth_provider,created_at,profile_phone FROM users WHERE id=$1',[userId]);
    if(!result.rows[0])throw new NotFoundException('Không tìm thấy tài khoản');
    return this.mapProfile(result.rows[0]);
  }
  async updateProfile(user: SessionUser, name: string, phone?: string) {
    await this.db.query(
      'UPDATE users SET name=$1, profile_phone=CASE WHEN $3 THEN $4 ELSE profile_phone END WHERE id=$2',
      [name.trim(), user.id, phone !== undefined, phone || null],
    );
    return this.profile(user.id);
  }
  async updateAvatar(user:SessionUser,avatarUrl:string){
    const previous=await this.db.query('SELECT avatar_url FROM users WHERE id=$1',[user.id]);
    await this.db.query('UPDATE users SET avatar_url=$1 WHERE id=$2',[avatarUrl,user.id]);
    await this.uploads.removeIfOrphaned(previous.rows[0]?.avatar_url);
    return this.profile(user.id);
  }
  async savedVouchers(userId:number){
    const result=await this.db.query(`SELECT p.id,p.code,p.name,p.description,p.discount_type AS "discountType",p.discount_value::float8 AS "discountValue",p.maximum_discount::float8 AS "maximumDiscount",p.minimum_order_amount::float8 AS "minimumOrderAmount",p.scope,p.start_at AS "startAt",p.end_at AS "endAt",p.is_active AS "isActive",uv.saved_at AS "savedAt",
      p.usage_limit_per_user AS "perUserLimit",usage.used_by_user AS "usedByUser",
      CASE WHEN p.usage_limit_per_user IS NULL THEN NULL ELSE GREATEST(0,p.usage_limit_per_user-usage.used_by_user) END AS "remainingByUser",
      CASE WHEN NOT p.is_active THEN 'disabled' WHEN NOW()>=p.end_at THEN 'expired' WHEN p.usage_limit_total IS NOT NULL AND usage.used_total>=p.usage_limit_total THEN 'exhausted' WHEN p.usage_limit_per_user IS NOT NULL AND usage.used_by_user>=p.usage_limit_per_user THEN 'user_exhausted' WHEN NOW()<p.start_at THEN 'scheduled' ELSE 'active' END status
      FROM user_vouchers uv JOIN promotions p ON p.id=uv.promotion_id
      CROSS JOIN LATERAL (SELECT COUNT(*)::int used_total,COUNT(*) FILTER(WHERE pu.user_id=$1)::int used_by_user FROM promotion_usages pu WHERE pu.promotion_id=p.id) usage
      WHERE uv.user_id=$1 ORDER BY uv.saved_at DESC,p.id DESC`,[userId]);
    return result.rows;
  }
  async usedVouchers(userId:number){const result=await this.db.query(`SELECT pu.id,pu.promotion_id AS "promotionId",op.code_snapshot AS code,op.name_snapshot AS name,pu.used_at AS "usedAt",o.id AS "orderId",o.status AS "orderStatus",op.discount_amount::float8 AS "discountAmount",o.total::float8 AS "finalTotal" FROM promotion_usages pu JOIN orders o ON o.id=pu.order_id JOIN order_promotions op ON op.order_id=o.id AND op.promotion_id=pu.promotion_id WHERE pu.user_id=$1 ORDER BY pu.used_at DESC,pu.id DESC`,[userId]);return result.rows}
  async saveVoucher(userId:number,code:string){
    const normalized=code.trim().toUpperCase();
    const client=await this.db.connect();
    try{await client.query('BEGIN');const promotion=await client.query('SELECT id,is_active,end_at FROM promotions WHERE code=$1 FOR UPDATE',[normalized]);const row=promotion.rows[0];if(!row)throw new NotFoundException('Voucher không tồn tại.');await this.vip.assertPromotionEligibility(client,userId,normalized);if(!row.is_active)throw new BadRequestException('Voucher hiện không thể lưu.');if(Date.now()>=new Date(row.end_at).getTime())throw new BadRequestException('Voucher đã hết hạn.');await client.query('INSERT INTO user_vouchers(user_id,promotion_id) VALUES($1,$2) ON CONFLICT(user_id,promotion_id) DO NOTHING',[userId,row.id]);await client.query('COMMIT');return {saved:true,promotionId:Number(row.id),code:normalized}}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async removeVoucher(userId:number,promotionId:number){await this.db.query('DELETE FROM user_vouchers WHERE user_id=$1 AND promotion_id=$2',[userId,promotionId]);return {saved:false,promotionId}}
  async adminList(query:{q?:string;status?:string;role?:string;provider?:string;vipTier?:string;from?:string;to?:string;sort?:string;page?:number;limit?:number}={}){
    const page=Math.max(1,query.page||1),limit=Math.min(100,Math.max(1,query.limit||20));
    const params=[query.q?.trim()||null,query.status||null,query.role||null,query.provider||null,query.from||null,query.to||null,query.vipTier?.trim().toUpperCase()||null];
    const where=`WHERE ($1::text IS NULL OR u.name ILIKE '%'||$1||'%' OR u.email ILIKE '%'||$1||'%') AND ($2::text IS NULL OR u.status=$2) AND ($3::text IS NULL OR u.role=$3) AND ($4::text IS NULL OR u.auth_provider=$4) AND ($5::date IS NULL OR u.created_at::date >= $5::date) AND ($6::date IS NULL OR u.created_at::date <= $6::date) AND ($7::text IS NULL OR (u.role='customer' AND COALESCE(vt.code,'MEMBER')=$7))`;
    const order=query.sort==='oldest'?'u.created_at ASC':query.sort==='login'?'u.last_login_at DESC':'u.created_at DESC';
    const [rows,count]=await Promise.all([
      this.db.query(`SELECT u.id,u.email,u.name,u.avatar_url,u.auth_provider,u.role,u.status,u.created_at,u.last_login_at,CASE WHEN u.role='customer' THEN COALESCE(vt.code,'MEMBER') END AS vip_tier,CASE WHEN u.role='customer' THEN COALESCE(m.eligible_spend,0)::float8 END AS eligible_spend FROM users u LEFT JOIN user_vip_memberships m ON m.user_id=u.id LEFT JOIN vip_tiers vt ON vt.id=m.tier_id ${where} ORDER BY ${order} LIMIT $8 OFFSET $9`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total FROM users u LEFT JOIN user_vip_memberships m ON m.user_id=u.id LEFT JOIN vip_tiers vt ON vt.id=m.tier_id ${where}`,params),
    ]);
    return {items:rows.rows,total:count.rows[0].total,page,limit};
  }
  async adminDetail(id:number){const result=await this.db.query('SELECT id,email,name,avatar_url,auth_provider,role,status,created_at,last_login_at FROM users WHERE id=$1',[id]);if(!result.rows[0])throw new NotFoundException('Không tìm thấy người dùng');return result.rows[0]}
  async adminUpdate(id:number,changes:{name?:string;avatarUrl?:string;status?:'active'|'disabled'},actorId:number){
    if(id===actorId&&changes.status==='disabled')throw new BadRequestException('Bạn không thể tự khóa tài khoản đang dùng');
    const previous=await this.db.query('SELECT avatar_url FROM users WHERE id=$1',[id]);
    const result=await this.db.query(`UPDATE users SET name=COALESCE($2,name),avatar_url=CASE WHEN $3::boolean THEN $4 ELSE avatar_url END,status=COALESCE($5,status) WHERE id=$1 RETURNING id,email,name,avatar_url,auth_provider,role,status,created_at,last_login_at`,[id,changes.name?.trim()||null,changes.avatarUrl!==undefined,changes.avatarUrl?.trim()||null,changes.status||null]);
    if(!result.rows[0])throw new NotFoundException('Không tìm thấy người dùng');
    if(changes.avatarUrl!==undefined)await this.uploads.removeIfOrphaned(previous.rows[0]?.avatar_url);
    return result.rows[0];
  }
  async customerCount(){return Number((await this.db.query("SELECT COUNT(*)::int total FROM users WHERE role='customer'")).rows[0].total)}
  private mapProfile(row:Record<string,unknown>){return {id:Number(row.id),email:String(row.email),name:String(row.name),avatarUrl:row.avatar_url?String(row.avatar_url):null,role:row.role,status:row.status,authProvider:row.auth_provider,createdAt:row.created_at,phone:row.profile_phone ? String(row.profile_phone) : null}}
}
