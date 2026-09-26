import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import type { SessionUser } from '../auth/auth.types';
import { CreateOrderDto } from './dto/create-order.dto';

@Injectable()
export class OrdersService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}

  async create(user: SessionUser, dto: CreateOrderDto) {
    const quantities = new Map<number, number>();
    for (const line of dto.items) quantities.set(line.bookId, (quantities.get(line.bookId) || 0) + line.quantity);
    const ids = [...quantities.keys()];
    const books = await this.db.query('SELECT id,title,price::float8 AS price,stock FROM books WHERE id=ANY($1::int[])', [ids]);
    if (books.rowCount !== ids.length) throw new BadRequestException('Một hoặc nhiều sách không còn tồn tại');
    let total = 0;
    for (const book of books.rows) {
      const quantity = quantities.get(book.id)!;
      if (quantity > book.stock) throw new BadRequestException(`Sách “${book.title}” chỉ còn ${book.stock} cuốn`);
      total += Number(book.price) * quantity;
    }
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const order = await client.query(`INSERT INTO orders(user_id,customer_name,phone,address,note,total)
        VALUES($1,$2,$3,$4,$5,$6) RETURNING id`, [user.id, dto.customerName, dto.phone, dto.address, dto.note || '', total]);
      for (const book of books.rows) await client.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity) VALUES($1,$2,$3,$4,$5)`,
        [order.rows[0].id, book.id, book.title, book.price, quantities.get(book.id)]);
      await client.query(`INSERT INTO user_book_events(user_id,book_id,event_type)
        SELECT $1,book_id,'order' FROM order_items WHERE order_id=$2 AND book_id IS NOT NULL`, [user.id, order.rows[0].id]);
      await client.query('COMMIT');
      return this.detail(order.rows[0].id, user);
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }

  listForUser(user: SessionUser) { return this.queryOrders('WHERE o.user_id=$1', [user.id]); }
  listAll(status?: string) { return this.queryOrders(status ? 'WHERE o.status=$1' : '', status ? [status] : []); }

  async detail(id: number, user: SessionUser) {
    const orders = await this.queryOrders(user.role === 'admin' ? 'WHERE o.id=$1' : 'WHERE o.id=$1 AND o.user_id=$2', user.role === 'admin' ? [id] : [id, user.id]);
    if (!orders[0]) throw new NotFoundException('Không tìm thấy đơn hàng');
    return orders[0];
  }

  async setStatus(id: number, status: 'approved' | 'rejected' | 'completed') {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const orderResult = await client.query('SELECT id,status FROM orders WHERE id=$1 FOR UPDATE', [id]);
      const order = orderResult.rows[0];
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (order.status === status) { await client.query('COMMIT'); return this.queryOne(id); }
      if (order.status === 'rejected' || order.status === 'completed') throw new BadRequestException('Đơn hàng đã kết thúc, không thể đổi trạng thái');
      if (status === 'approved') {
        if (order.status !== 'pending') throw new BadRequestException('Chỉ có thể duyệt đơn đang chờ');
        const items = await client.query(`SELECT oi.book_id,oi.quantity,b.title,b.stock FROM order_items oi JOIN books b ON b.id=oi.book_id WHERE oi.order_id=$1 FOR UPDATE OF b`, [id]);
        for (const item of items.rows) if (item.quantity > item.stock) throw new BadRequestException(`Không đủ tồn kho cho sách “${item.title}”`);
        for (const item of items.rows) await client.query('UPDATE books SET stock=stock-$1 WHERE id=$2', [item.quantity, item.book_id]);
      } else if (status === 'rejected' && order.status !== 'pending') throw new BadRequestException('Chỉ có thể từ chối đơn đang chờ');
      else if (status === 'completed' && order.status !== 'approved') throw new BadRequestException('Cần duyệt đơn trước khi hoàn tất');
      await client.query('UPDATE orders SET status=$1,updated_at=NOW() WHERE id=$2', [status, id]);
      await client.query('COMMIT');
      return this.queryOne(id);
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }

  private async queryOne(id: number) { return (await this.queryOrders('WHERE o.id=$1', [id]))[0]; }
  private async queryOrders(where: string, params: unknown[]) {
    const result = await this.db.query(`SELECT o.id,o.user_id,o.customer_name,o.phone,o.address,o.note,o.total::float8 AS total,o.status,o.created_at,o.updated_at,
      u.email,u.name AS user_name,COALESCE(json_agg(json_build_object('bookId',oi.book_id,'title',oi.title,'price',oi.price::float8,'quantity',oi.quantity) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL),'[]') AS items
      FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN order_items oi ON oi.order_id=o.id ${where}
      GROUP BY o.id,u.email,u.name ORDER BY o.created_at DESC`, params);
    return result.rows;
  }
}
