import { BadRequestException, Inject, Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
const fields = `id::text,category,type,title,message,target_url AS "targetUrl",read_at IS NOT NULL AS "isRead",read_at AS "readAt",created_at AS "createdAt",metadata`;
@Injectable()
export class NotificationsService implements OnApplicationBootstrap, OnModuleDestroy {
    private timer?: ReturnType<typeof setInterval>;
    private running = false;
    private readonly logger = new Logger(NotificationsService.name);
    constructor(
    @Inject(DB_POOL)
    private readonly db: Pool) { }
    onApplicationBootstrap() {
        const tick = async () => { if (this.running)
            return; this.running = true; try {
            await this.releaseDue();
        }
        catch {
            this.logger.error('Product release notification job failed; retrying next minute');
        }
        finally {
            this.running = false;
        } };
        void tick();
        this.timer = setInterval(() => void tick(), 60000);
        this.timer.unref();
    }
    onModuleDestroy() { if (this.timer)
        clearInterval(this.timer); }
    async list(userId: number, page = 1, limit = 20, category?: string, unread = false) {
        if (!Number.isInteger(page) || page < 1 || page > 100000 || !Number.isInteger(limit) || limit < 1 || limit > 50 || category && !['ORDER', 'PAYMENT', 'PRODUCT', 'PROMOTION'].includes(category))
            throw new BadRequestException('Bộ lọc thông báo không hợp lệ');
        const client = await this.db.connect();
        try {
            await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
            const filter = '($2::text IS NULL OR category=$2) AND (NOT $3::boolean OR read_at IS NULL)';
            const params = [userId, category || null, unread];
            const items = await client.query(`SELECT ${fields} FROM notifications WHERE user_id=$1 AND ${filter} ORDER BY created_at DESC,id DESC LIMIT $4 OFFSET $5`, [...params, limit, (page - 1) * limit]);
            const counts = await client.query(`SELECT COUNT(*) FILTER(WHERE ${filter})::int total,COUNT(*) FILTER(WHERE read_at IS NULL)::int "unreadCount" FROM notifications WHERE user_id=$1`, params);
            await client.query('COMMIT');
            return { items: items.rows, ...counts.rows[0], page, limit };
        }
        catch (e) {
            await client.query('ROLLBACK');
            throw e;
        }
        finally {
            client.release();
        }
    }
    async count(userId: number) { return (await this.db.query(`SELECT COUNT(*)::int "unreadCount" FROM notifications WHERE user_id=$1 AND read_at IS NULL`, [userId])).rows[0]; }
    async read(userId: number, id: string) {
        if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n)
            throw new BadRequestException('ID không hợp lệ');
        const item = await this.db.query(`UPDATE notifications SET read_at=COALESCE(read_at,NOW()) WHERE user_id=$1 AND id=$2 RETURNING ${fields}`, [userId, id]);
        if (!item.rows[0])
            throw new NotFoundException('Không tìm thấy thông báo');
        return { item: item.rows[0], ...await this.count(userId) };
    }
    async readAll(userId: number) { await this.db.query(`UPDATE notifications SET read_at=NOW() WHERE user_id=$1 AND read_at IS NULL`, [userId]); return this.count(userId); }
    async reminder(userId: number, bookId: number, subscribe?: boolean) {
        const client = await this.db.connect();
        try {
            await client.query('BEGIN');
            const book = await client.query(`SELECT b.release_at,b.release_status,b.release_at>NOW() AND b.release_status='scheduled' AND b.is_active AND c.is_active AS upcoming FROM books b JOIN categories c ON c.id=b.category_id WHERE b.id=$1 FOR UPDATE OF b`, [bookId]);
            if (!book.rows[0])
                throw new NotFoundException('Không tìm thấy sách');
            if (subscribe === true) {
                if (!book.rows[0].upcoming)
                    throw new BadRequestException('Sách không còn nhận nhắc mở bán');
                await client.query(`INSERT INTO product_release_reminders(user_id,book_id) VALUES($1,$2) ON CONFLICT(user_id,book_id) DO NOTHING`, [userId, bookId]);
            }
            if (subscribe === false)
                await client.query(`DELETE FROM product_release_reminders WHERE user_id=$1 AND book_id=$2 AND notified_at IS NULL`, [userId, bookId]);
            const subscription = await client.query(`SELECT 1 FROM product_release_reminders WHERE user_id=$1 AND book_id=$2 AND notified_at IS NULL`, [userId, bookId]);
            await client.query('COMMIT');
            return { subscribed: Boolean(subscription.rowCount), upcoming: Boolean(book.rows[0].upcoming), releaseAt: book.rows[0].release_at };
        }
        catch (e) {
            await client.query('ROLLBACK');
            throw e;
        }
        finally {
            client.release();
        }
    }
    async releaseDue() {
        // One atomic statement locks due books; subscriptions and schedule edits take the same book lock.
        return this.db.query(`WITH due AS (
      SELECT b.id FROM books b JOIN categories c ON c.id=b.category_id WHERE b.release_status='scheduled' AND b.release_at<=NOW() AND b.is_active AND c.is_active AND b.stock>0 ORDER BY b.release_at LIMIT 100 FOR UPDATE OF b SKIP LOCKED
    ), released AS (
      UPDATE books b SET release_status='on_sale' FROM due WHERE b.id=due.id RETURNING b.id,b.title,b.release_at
    ), sent AS (
      INSERT INTO notifications(user_id,category,type,title,message,target_url,event_key,metadata)
      SELECT r.user_id,'PRODUCT','PRODUCT_RELEASED','Sách bạn chờ đã mở bán!',b.title||' hiện đã có thể đặt mua.','/books/'||b.id,'PRODUCT_RELEASED:'||b.id,jsonb_build_object('productId',b.id,'bookId',b.id,'releaseAt',b.release_at)
      FROM released b JOIN product_release_reminders r ON r.book_id=b.id AND r.notified_at IS NULL JOIN users u ON u.id=r.user_id AND u.role='customer'
      ON CONFLICT(user_id,event_key) DO NOTHING RETURNING id
    ) UPDATE product_release_reminders r SET notified_at=NOW() FROM released b WHERE r.book_id=b.id AND r.notified_at IS NULL RETURNING r.id`);
    }
    async schedule(id: number, body: {
        releaseStatus?: string;
        releaseAt?: string;
    }) {
        if (!['scheduled', 'on_sale', 'cancelled'].includes(body.releaseStatus || ''))
            throw new BadRequestException('Trạng thái mở bán không hợp lệ');
        const date = body.releaseStatus === 'scheduled' ? new Date(body.releaseAt || '') : null;
        if (date && (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now() || !/(Z|[+-]\d{2}:\d{2})$/.test(body.releaseAt || '')))
            throw new BadRequestException('Chọn thời gian mở bán trong tương lai, có múi giờ');
        const client = await this.db.connect();
        try {
            await client.query('BEGIN');
            const book = await client.query('SELECT id FROM books WHERE id=$1 FOR UPDATE', [id]);
            if (!book.rowCount)
                throw new NotFoundException('Không tìm thấy sách');
            const result = await client.query('UPDATE books SET release_status=$2,release_at=$3 WHERE id=$1 RETURNING id,release_status,release_at', [id, body.releaseStatus, date]);
            await client.query('COMMIT');
            return result.rows[0];
        }
        catch (e) {
            await client.query('ROLLBACK');
            throw e;
        }
        finally {
            client.release();
        }
    }
}
