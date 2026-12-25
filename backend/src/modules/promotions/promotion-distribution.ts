import type { Pool, PoolClient } from 'pg';

// Lock the due promotion and persist the wallet grants, notifications and delivery
// marker together, so retries or multiple API instances cannot grant it twice.
export function distributeDuePromotions(db: Pool | PoolClient, promotionId?: number) {
  return db.query(`WITH candidates AS (
    SELECT p.id, p.code, p.name, p.start_at, p.minimum_vip_tier_id, p.eligible_vip_tiers,
      (p.minimum_vip_tier_id IS NULL AND p.eligible_vip_tiers IS NULL) AS is_public,
      CONCAT(EXTRACT(EPOCH FROM p.start_at), ':', COALESCE(array_to_string(p.eligible_vip_tiers, ','), p.minimum_vip_tier_id::text, '')) AS notice_key,
      COALESCE((SELECT string_agg(t.name, ', ' ORDER BY t.level) FROM vip_tiers t WHERE t.code=ANY(p.eligible_vip_tiers)), required.name||' trở lên') AS audience,
      p.public_distributed_at, p.vip_announced_for
    FROM promotions p LEFT JOIN vip_tiers required ON required.id=p.minimum_vip_tier_id
    WHERE p.is_active AND p.end_at>NOW() AND ($1::int IS NULL OR p.id=$1)
      AND (p.usage_limit_total IS NULL OR (SELECT COUNT(*) FROM promotion_usages pu WHERE pu.promotion_id=p.id)<p.usage_limit_total)
      AND (
        (p.minimum_vip_tier_id IS NULL AND p.eligible_vip_tiers IS NULL AND p.start_at<=NOW() AND p.public_distributed_at IS NULL)
        OR ((p.minimum_vip_tier_id IS NOT NULL OR p.eligible_vip_tiers IS NOT NULL) AND p.start_at<=NOW()+INTERVAL '48 hours'
          AND p.vip_announced_for IS DISTINCT FROM CONCAT(EXTRACT(EPOCH FROM p.start_at), ':', COALESCE(array_to_string(p.eligible_vip_tiers, ','), p.minimum_vip_tier_id::text, '')))
      )
    ORDER BY p.start_at,p.id LIMIT 100 FOR UPDATE OF p SKIP LOCKED
  ), grants AS (
    INSERT INTO user_vouchers(user_id,promotion_id)
    SELECT u.id,p.id FROM candidates p CROSS JOIN users u
    WHERE p.is_public AND u.role='customer'
    ON CONFLICT(user_id,promotion_id) DO NOTHING RETURNING user_id
  ), notices AS (
    INSERT INTO notifications(user_id,category,type,title,message,target_url,event_key,metadata)
    SELECT u.id,'PROMOTION',CASE WHEN p.is_public THEN 'PROMOTION_GRANTED' ELSE 'PROMOTION_VIP_ANNOUNCEMENT' END,
      CASE WHEN p.is_public THEN 'Bạn có voucher mới!' WHEN p.start_at>NOW() THEN 'Sắp phát hành voucher thành viên' ELSE 'Voucher thành viên đã phát hành' END,
      CASE WHEN p.is_public THEN p.name||' ('||p.code||') đã được lưu vào Ví voucher của bạn.'
        ELSE p.name||' ('||p.code||') dành cho hạng '||p.audience||'. Bắt đầu lúc '||to_char(p.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh','HH24:MI DD/MM/YYYY')||'. Chỉ thành viên thuộc hạng được áp dụng mới có thể lưu và sử dụng mã.' END,
      CASE WHEN p.is_public THEN '/account/vouchers?voucher='||p.id ELSE '/vouchers?promotion='||p.id END,
      CASE WHEN p.is_public THEN 'PROMOTION_GRANTED:'||p.id ELSE 'PROMOTION_VIP:'||p.id||':'||p.notice_key END,
      jsonb_build_object('promotionId',p.id,'code',p.code,'startAt',p.start_at,'audience',p.audience)
    FROM candidates p CROSS JOIN users u WHERE u.role='customer'
    ON CONFLICT(user_id,event_key) DO NOTHING RETURNING id
  ) UPDATE promotions p SET
    public_distributed_at=CASE WHEN c.is_public THEN NOW() ELSE p.public_distributed_at END,
    vip_announced_for=CASE WHEN c.is_public THEN p.vip_announced_for ELSE c.notice_key END
    FROM candidates c WHERE p.id=c.id RETURNING p.id`, [promotionId ?? null]);
}
