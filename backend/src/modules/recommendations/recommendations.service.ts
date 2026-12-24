import { bookAvailabilitySelect, bookBadgeSelect } from '../books/book-availability';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';

type EventType = 'view' | 'add_to_cart';

const eventWeight: Record<string, number> = { view: 1, add_to_cart: 3, order: 6 };

@Injectable()
export class RecommendationsService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}

  async track(userId: number, bookId: number, eventType: EventType) {
    const result = await this.db.query(`INSERT INTO user_book_events(user_id,book_id,event_type)
      SELECT $1::int,$2::int,$3::varchar WHERE EXISTS (SELECT 1 FROM books WHERE id=$2::int AND is_active=TRUE)
      AND NOT EXISTS (
        SELECT 1 FROM user_book_events
        WHERE user_id=$1::int AND book_id=$2::int AND event_type=$3::varchar AND created_at > NOW() - INTERVAL '5 minutes'
      ) RETURNING id`, [userId, bookId, eventType]);
    if (!result.rowCount) {
      const exists = await this.db.query('SELECT 1 FROM books WHERE id=$1', [bookId]);
      if (!exists.rowCount) throw new NotFoundException('Không tìm thấy sách');
    }
    return { success: true };
  }

  async recordCompletedOrder(client:PoolClient,userId:number,orderId:number){
    await client.query(`INSERT INTO user_book_events(user_id,book_id,event_type,order_id)
      SELECT $1,oi.book_id,'order',$2 FROM order_items oi WHERE oi.order_id=$2 AND oi.book_id IS NOT NULL
      ON CONFLICT DO NOTHING`,[userId,orderId]);
  }

  async forUser(userId: number) {
    const [eventsResult, booksResult] = await Promise.all([
      this.db.query(`SELECT e.book_id,e.event_type,b.category_id,
        COALESCE((SELECT ARRAY_AGG(ba.author_id) FROM book_authors ba WHERE ba.book_id=b.id),ARRAY[]::int[]) author_ids
        FROM user_book_events e JOIN books b ON b.id=e.book_id
        WHERE e.user_id=$1 AND e.created_at > NOW() - INTERVAL '180 days'`, [userId]),
      this.db.query(`SELECT b.id,b.title,
        COALESCE((SELECT STRING_AGG(a.name,', ' ORDER BY a.name COLLATE "vi-x-icu") FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id),b.author) author,
        COALESCE((SELECT JSON_AGG(JSON_BUILD_OBJECT('id',a.id,'name',a.name,'slug',a.slug,'avatar_url',a.avatar_url,'is_active',a.is_active) ORDER BY a.name COLLATE "vi-x-icu") FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id),'[]'::json) authors,
        COALESCE((SELECT ARRAY_AGG(a.id ORDER BY a.name COLLATE "vi-x-icu") FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id),ARRAY[]::int[]) author_ids,
        b.description,b.price::float8 AS price,b.stock,
        COALESCE((SELECT bi.url FROM book_images bi WHERE bi.book_id=b.id ORDER BY bi.sort_order,bi.id LIMIT 1),b.image_url) AS image_url,
        COALESCE((SELECT json_agg(bi.url ORDER BY bi.sort_order,bi.id) FROM book_images bi WHERE bi.book_id=b.id),'[]'::json) AS images,
        c.id AS category_id,c.name AS category,c.slug AS category_slug,${bookBadgeSelect},${bookAvailabilitySelect},
        COALESCE((SELECT SUM(CASE e.event_type WHEN 'view' THEN 1 WHEN 'add_to_cart' THEN 3 ELSE 6 END) FROM user_book_events e WHERE e.book_id=b.id),0)::float8 AS popularity
        FROM books b LEFT JOIN categories c ON c.id=b.category_id WHERE b.stock>0 AND b.is_active=TRUE AND c.is_active=TRUE`),
    ]);

    const categoryScores = new Map<number, number>();
    const authorScores = new Map<number, number>();
    const ordered = new Set<number>();
    for (const event of eventsResult.rows) {
      const weight = eventWeight[event.event_type] || 0;
      if (event.category_id) categoryScores.set(event.category_id, (categoryScores.get(event.category_id) || 0) + weight);
      for (const authorId of event.author_ids as number[]) authorScores.set(authorId, (authorScores.get(authorId) || 0) + weight);
      if (event.event_type === 'order') ordered.add(event.book_id);
    }

    const hasProfile = eventsResult.rows.length > 0;
    const ranked = booksResult.rows.map(book => {
      const categoryScore = categoryScores.get(book.category_id) || 0;
      const matchedAuthor = (book.authors as { id:number; name:string }[]).map(author => ({ ...author, score: authorScores.get(author.id) || 0 })).sort((a,b) => b.score-a.score)[0];
      const authorScore = matchedAuthor?.score || 0;
      const score = categoryScore * 3 + authorScore * 2 + Math.log1p(Number(book.popularity));
      let recommendation_reason = 'Được độc giả BlueBook quan tâm';
      if (authorScore > 0) recommendation_reason = `Vì bạn quan tâm sách của ${matchedAuthor.name}`;
      else if (categoryScore > 0) recommendation_reason = `Vì bạn quan tâm thể loại ${book.category}`;
      return { ...book, recommendation_score: score, recommendation_reason };
    }).sort((a, b) => b.recommendation_score - a.recommendation_score || a.title.localeCompare(b.title, 'vi'));

    const fresh = ranked.filter(book => !ordered.has(book.id));
    return { personalized: hasProfile, items: [...fresh, ...ranked.filter(book => ordered.has(book.id))].slice(0, 6) };
  }

  async stats() {
    const [funnel, categories, books] = await Promise.all([
      this.db.query(`SELECT
        COUNT(DISTINCT user_id) FILTER (WHERE event_type='view')::int AS views,
        COUNT(DISTINCT user_id) FILTER (WHERE event_type='add_to_cart')::int AS add_to_carts,
        COUNT(DISTINCT user_id) FILTER (WHERE event_type='order')::int AS orders,
        COUNT(DISTINCT user_id)::int AS active_users,
        COUNT(DISTINCT user_id) FILTER (WHERE event_type='order' AND user_id IN (SELECT user_id FROM user_book_events WHERE event_type='view'))::int AS purchasers_from_view
        FROM user_book_events`),
      this.db.query(`SELECT c.name,
        COUNT(*) FILTER (WHERE e.event_type='view')::int AS views,
        COUNT(*) FILTER (WHERE e.event_type='add_to_cart')::int AS add_to_carts,
        COUNT(*) FILTER (WHERE e.event_type='order')::int AS orders
        FROM user_book_events e JOIN books b ON b.id=e.book_id JOIN categories c ON c.id=b.category_id
        GROUP BY c.id,c.name ORDER BY COUNT(*) DESC,c.name ASC LIMIT 5`),
      this.db.query(`SELECT b.id,b.title,
        COUNT(*) FILTER (WHERE e.event_type='view')::int AS views,
        COUNT(*) FILTER (WHERE e.event_type='add_to_cart')::int AS add_to_carts,
        COUNT(*) FILTER (WHERE e.event_type='order')::int AS orders
        FROM user_book_events e JOIN books b ON b.id=e.book_id
        GROUP BY b.id,b.title ORDER BY COUNT(*) DESC,b.title ASC LIMIT 5`),
    ]);
    const summary = funnel.rows[0];
    return {
      summary: { ...summary, conversion_rate: summary.views ? Math.round((summary.purchasers_from_view / summary.views) * 1000) / 10 : 0 },
      top_categories: categories.rows,
      top_books: books.rows,
    };
  }
}
