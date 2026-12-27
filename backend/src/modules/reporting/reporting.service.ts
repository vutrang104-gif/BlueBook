import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';

// Legacy/imported completed orders may have no history. Keep one row per order;
// only use the last known order timestamp when its completion timestamp is missing.
const completedOrders = `completed AS (
  SELECT o.id AS order_id,COALESCE(
    (SELECT h.created_at FROM order_status_history h WHERE h.order_id=o.id AND h.to_status='completed' ORDER BY h.created_at,h.id LIMIT 1),
    o.updated_at,o.created_at) AS completed_at
  FROM orders o WHERE o.status='completed'
)`;

@Injectable()
export class ReportingService{
  constructor(@Inject(DB_POOL) private readonly db:Pool){}

  async dashboard(days=7){
    const safeDays=days===30?30:7;
    const [summary,chart,recent,lowStock,best]=await Promise.all([
      this.db.query(`SELECT (SELECT COUNT(*)::int FROM users WHERE role='customer') customers,
        (SELECT COUNT(*)::int FROM books WHERE is_active) active_books,(SELECT COUNT(*)::int FROM orders WHERE status='pending') pending_orders,
        (SELECT COUNT(*)::int FROM orders WHERE status='approved') approved_orders,
        (SELECT COUNT(*)::int FROM books WHERE is_active AND stock<=low_stock_threshold) low_stock_books,
        (SELECT COUNT(*)::int FROM withdrawal_requests WHERE status='pending') pending_withdrawals,
        (SELECT COALESCE(SUM(total),0)::float8 FROM orders WHERE status='completed') realized_revenue,
        (SELECT COALESCE(SUM(total),0)::float8 FROM orders WHERE status='approved') approved_value`),
      this.db.query(`WITH d AS(SELECT generate_series((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-($1::int-1),(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,'1 day')::date AS date_key), ${completedOrders} SELECT d.date_key AS day,COALESCE(SUM(o.total),0)::float8 value FROM d LEFT JOIN completed c ON (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=d.date_key LEFT JOIN orders o ON o.id=c.order_id AND o.status='completed' GROUP BY d.date_key ORDER BY d.date_key`,[safeDays]),
      this.db.query('SELECT id,customer_name,total::float8 total,status,created_at FROM orders ORDER BY created_at DESC LIMIT 6'),
      this.db.query('SELECT id,title,stock,is_active,low_stock_threshold FROM books WHERE is_active AND stock<=low_stock_threshold ORDER BY stock,title LIMIT 6'),
      this.db.query(`SELECT oi.book_id,oi.title,SUM(oi.quantity)::int units,SUM(oi.net_line_total)::float8 revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed' GROUP BY oi.book_id,oi.title ORDER BY units DESC,revenue DESC LIMIT 6`),
    ]);
    return {...summary.rows[0],chart:chart.rows,recent_orders:recent.rows,low_stock:lowStock.rows,best_sellers:best.rows};
  }

  async revenue(from?:string,to?:string){
    const formatDate=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
    const end=to||formatDate(new Date()),start=from||formatDate(new Date(Date.now()-6*86400000)),params=[start,end];
    const completed=`WITH ${completedOrders}`;
    const [kpi,chart,books,categories,authors,tiers]=await Promise.all([
      this.db.query(`${completed} SELECT COALESCE(SUM(o.total),0)::float8 realized_revenue,COUNT(*)::int completed_orders,COALESCE(AVG(o.total),0)::float8 average_order_value,COALESCE((SELECT SUM(total) FROM orders WHERE status='pending' AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date),0)::float8 pending_value,COALESCE((SELECT SUM(total) FROM orders WHERE status='approved' AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date),0)::float8 approved_value,COALESCE((SELECT SUM(total) FROM orders WHERE status IN('cancelled','rejected') AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date),0)::float8 lost_value FROM completed c JOIN orders o ON o.id=c.order_id AND o.status='completed' WHERE (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date`,params),
      this.db.query(`${completed}, d AS(SELECT generate_series($1::date,$2::date,'1 day')::date AS date_key) SELECT d.date_key AS day,COALESCE(SUM(o.total),0)::float8 value FROM d LEFT JOIN completed c ON (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=d.date_key LEFT JOIN orders o ON o.id=c.order_id AND o.status='completed' GROUP BY d.date_key ORDER BY d.date_key`,params),
      this.db.query(`${completed} SELECT oi.book_id,oi.title,SUM(oi.quantity)::int units,SUM(oi.net_line_total)::float8 revenue FROM completed c JOIN orders o ON o.id=c.order_id AND o.status='completed' JOIN order_items oi ON oi.order_id=o.id WHERE (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date GROUP BY oi.book_id,oi.title ORDER BY revenue DESC LIMIT 20`,params),
      this.db.query(`${completed} SELECT COALESCE(oi.category_name,'Chưa phân loại') category,SUM(oi.quantity)::int units,SUM(oi.net_line_total)::float8 revenue FROM completed c JOIN orders o ON o.id=c.order_id AND o.status='completed' JOIN order_items oi ON oi.order_id=o.id WHERE (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date GROUP BY oi.category_name ORDER BY revenue DESC LIMIT 20`,params),
      this.db.query(`${completed} SELECT a.id,a.name,SUM(oi.quantity)::int units,SUM(oi.net_line_total)::float8 revenue FROM completed c JOIN orders o ON o.id=c.order_id AND o.status='completed' JOIN order_items oi ON oi.order_id=o.id JOIN book_authors ba ON ba.book_id=oi.book_id JOIN authors a ON a.id=ba.author_id WHERE (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date GROUP BY a.id,a.name ORDER BY revenue DESC LIMIT 20`,params),
      this.db.query(`${completed}, grouped AS (SELECT COALESCE(o.vip_tier_code_snapshot,'LEGACY') code,COALESCE(o.vip_tier_name_snapshot,'Legacy / Không xác định') name,COUNT(*)::int orders,COUNT(DISTINCT o.user_id)::int customers,SUM(o.total) revenue FROM completed c JOIN orders o ON o.id=c.order_id AND o.status='completed' WHERE (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date GROUP BY COALESCE(o.vip_tier_code_snapshot,'LEGACY'),COALESCE(o.vip_tier_name_snapshot,'Legacy / Không xác định')) SELECT code,name,orders,customers,revenue::float8 revenue,CASE WHEN SUM(revenue) OVER()>0 THEN ROUND(revenue*100/SUM(revenue) OVER(),2)::float8 ELSE 0 END share FROM grouped ORDER BY CASE code WHEN 'MEMBER' THEN 0 WHEN 'SILVER' THEN 1 WHEN 'GOLD' THEN 2 WHEN 'PLATINUM' THEN 3 ELSE 4 END`,params),
    ]);
    const units=await this.db.query(`${completed} SELECT COALESCE(SUM(oi.quantity),0)::int units FROM completed c JOIN orders o ON o.id=c.order_id AND o.status='completed' JOIN order_items oi ON oi.order_id=o.id WHERE (c.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date`,params);
    return {...kpi.rows[0],units_sold:units.rows[0].units,from:start,to:end,chart:chart.rows,top_books:books.rows,top_categories:categories.rows,top_authors:authors.rows,revenue_by_tier:tiers.rows};
  }

  async categoryPage(query:{q?:string;status?:string;sort?:string;page?:number;limit?:number}={}){
    const page=Math.max(1,query.page||1),limit=Math.min(100,Math.max(1,query.limit||20));
    const params=[query.q?.trim()||null,query.status||null];
    const where=`WHERE ($1::text IS NULL OR c.name ILIKE '%'||$1||'%' OR c.slug ILIKE '%'||$1||'%')
      AND ($2::text IS NULL OR ($2='active' AND c.is_active) OR ($2='inactive' AND NOT c.is_active))`;
    const order=({name_asc:'c.name COLLATE "vi-x-icu" ASC',name_desc:'c.name COLLATE "vi-x-icu" DESC',newest:'c.created_at DESC',oldest:'c.created_at ASC',books_desc:'book_count DESC',books_asc:'book_count ASC',units_desc:'units_sold DESC',units_asc:'units_sold ASC',revenue_desc:'completed_revenue DESC',revenue_asc:'completed_revenue ASC'} as Record<string,string>)[query.sort||'name_asc']||'c.name COLLATE "vi-x-icu" ASC';
    const [rows,count]=await Promise.all([
      this.db.query(`WITH current_books AS(
          SELECT category_id,COUNT(*)::int book_count,COUNT(*) FILTER(WHERE is_active)::int active_book_count FROM books GROUP BY category_id
        ), historical AS(
          SELECT oi.category_id_snapshot category_id,SUM(oi.quantity)::int units_sold,SUM(oi.net_line_total)::float8 completed_revenue
          FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed' GROUP BY oi.category_id_snapshot
        ) SELECT c.id,c.name,c.slug,c.is_active,c.created_at,c.updated_at,
          COALESCE(cb.book_count,0)::int book_count,COALESCE(cb.active_book_count,0)::int active_book_count,
          COALESCE(h.units_sold,0)::int units_sold,COALESCE(h.completed_revenue,0)::float8 completed_revenue
        FROM categories c LEFT JOIN current_books cb ON cb.category_id=c.id LEFT JOIN historical h ON h.category_id=c.id
        ${where} ORDER BY ${order},c.id LIMIT $3 OFFSET $4`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total FROM categories c ${where}`,params),
    ]);
    return {items:rows.rows,total:count.rows[0].total,page,limit};
  }

  async categoryMetrics(ids:number[]){if(!ids.length)return new Map();const result=await this.db.query(`SELECT oi.category_id_snapshot id,COALESCE(SUM(oi.quantity),0)::int units_sold,COALESCE(SUM(oi.net_line_total),0)::float8 completed_revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed' AND oi.category_id_snapshot=ANY($1::int[]) GROUP BY oi.category_id_snapshot`,[ids]);return new Map(result.rows.map(row=>[Number(row.id),row]))}
  async authorMetrics(ids:number[]){if(!ids.length)return new Map();const result=await this.db.query(`SELECT ba.author_id id,COALESCE(SUM(oi.quantity),0)::int units_sold,COALESCE(SUM(oi.net_line_total),0)::float8 completed_revenue FROM book_authors ba JOIN order_items oi ON oi.book_id=ba.book_id JOIN orders o ON o.id=oi.order_id WHERE o.status='completed' AND ba.author_id=ANY($1::int[]) GROUP BY ba.author_id`,[ids]);return new Map(result.rows.map(row=>[Number(row.id),row]))}
  async customerMetrics(ids:number[]){if(!ids.length)return new Map();const result=await this.db.query(`SELECT user_id id,COUNT(*)::int order_count,COUNT(*) FILTER(WHERE status='completed')::int completed_orders,COALESCE(SUM(total) FILTER(WHERE status='completed'),0)::float8 completed_spend FROM orders WHERE user_id=ANY($1::int[]) GROUP BY user_id`,[ids]);return new Map(result.rows.map(row=>[Number(row.id),row]))}
  async customerSummary(id:number){return (await this.customerMetrics([id])).get(id)||{id,order_count:0,completed_orders:0,completed_spend:0}}
}
