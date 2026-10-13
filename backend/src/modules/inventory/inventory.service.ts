import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';

type StockLine={book_id:number;quantity:number};
type InventoryQuery={q?:string;category?:string;stock?:string;sort?:string;page?:number;limit?:number};

@Injectable()
export class InventoryService {
  constructor(@Inject(DB_POOL) private readonly db:Pool) {}

  async list(query:InventoryQuery={}){
    const page=Math.max(1,query.page||1),limit=Math.min(100,Math.max(1,query.limit||20));
    const params=[query.q?.trim()||null,query.category||null,query.stock||null];
    const where=`WHERE ($1::text IS NULL OR b.title ILIKE '%'||$1||'%' OR EXISTS(SELECT 1 FROM book_authors sba JOIN authors sa ON sa.id=sba.author_id WHERE sba.book_id=b.id AND sa.name ILIKE '%'||$1||'%'))
      AND ($2::text IS NULL OR c.slug=$2)
      AND ($3::text IS NULL OR ($3='out' AND b.stock=0) OR ($3='low' AND b.stock>0 AND b.stock<=b.low_stock_threshold) OR ($3='in_stock' AND b.stock>b.low_stock_threshold) OR ($3='attention' AND b.is_active AND b.stock<=b.low_stock_threshold))`;
    const order=query.sort==='stock_desc'?'b.stock DESC':query.sort==='title_asc'?'b.title COLLATE "vi-x-icu" ASC':'b.stock ASC';
    const [rows,count,summary]=await Promise.all([
      this.db.query(`SELECT b.id,b.title,b.stock,b.low_stock_threshold,b.is_active,c.name category,c.slug category_slug,
        COALESCE((SELECT STRING_AGG(a.name,', ' ORDER BY a.name COLLATE "vi-x-icu") FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id),b.author) author,
        CASE WHEN b.stock=0 THEN 'out' WHEN b.stock<=b.low_stock_threshold THEN 'low' ELSE 'in_stock' END stock_status
        FROM books b LEFT JOIN categories c ON c.id=b.category_id ${where} ORDER BY ${order},b.id LIMIT $4 OFFSET $5`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total FROM books b LEFT JOIN categories c ON c.id=b.category_id ${where}`,params),
      this.db.query(`SELECT COUNT(*)::int total_books,COALESCE(SUM(stock),0)::int total_units,
        COUNT(*) FILTER(WHERE stock>0 AND stock<=low_stock_threshold)::int low_stock,
        COUNT(*) FILTER(WHERE stock=0)::int out_of_stock FROM books`),
    ]);
    return {items:rows.rows,total:count.rows[0].total,page,limit,summary:summary.rows[0]};
  }

  async history(bookId:number,page=1,limit=30){
    const safePage=Math.max(1,page),safeLimit=Math.min(100,Math.max(1,limit));
    const [book,rows,count]=await Promise.all([
      this.db.query('SELECT id,title,stock,low_stock_threshold FROM books WHERE id=$1',[bookId]),
      this.db.query(`SELECT m.id,m.delta,m.stock_before,m.stock_after,m.source,m.reason,m.related_order_id,m.created_at,u.name actor_name
        FROM inventory_movements m LEFT JOIN users u ON u.id=m.created_by WHERE m.book_id=$1 ORDER BY m.created_at DESC,m.id DESC LIMIT $2 OFFSET $3`,[bookId,safeLimit,(safePage-1)*safeLimit]),
      this.db.query('SELECT COUNT(*)::int total FROM inventory_movements WHERE book_id=$1',[bookId]),
    ]);
    if(!book.rows[0])throw new NotFoundException('Không tìm thấy sách');
    return {book:book.rows[0],items:rows.rows,total:count.rows[0].total,page:safePage,limit:safeLimit};
  }

  async adjust(bookId:number,delta:number,operation:'restock'|'manual_adjustment',reason:string,actorId:number){
    if(delta===0)throw new BadRequestException('Số lượng điều chỉnh phải khác 0');
    if(operation==='restock'&&delta<1)throw new BadRequestException('Nhập thêm phải là số lượng dương');
    const client=await this.db.connect();
    try{await client.query('BEGIN');const result=await this.applyDelta(client,bookId,delta,operation,reason,actorId);await client.query('COMMIT');return result}
    catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }

  async setThreshold(bookId:number,threshold:number){
    const result=await this.db.query('UPDATE books SET low_stock_threshold=$2 WHERE id=$1 RETURNING id,stock,low_stock_threshold',[bookId,threshold]);
    if(!result.rows[0])throw new NotFoundException('Không tìm thấy sách');
    return result.rows[0];
  }

  async consumeForApproval(client:PoolClient,lines:StockLine[],orderId:number,actorId?:number){
    const quantities=this.quantities(lines),ids=[...quantities.keys()].sort((a,b)=>a-b);
    const locked=await client.query('SELECT id,title,stock FROM books WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE',[ids]);
    if(locked.rows.length!==ids.length)throw new BadRequestException('Một hoặc nhiều sách không còn tồn tại');
    for(const book of locked.rows){const quantity=quantities.get(book.id)!;if(quantity>book.stock)throw new BadRequestException(`Không đủ tồn kho cho sách “${book.title}”`)}
    for(const book of locked.rows)await this.applyDelta(client,book.id,-quantities.get(book.id)!,'order',`Duyệt đơn #${orderId}`,actorId,orderId,book.stock);
  }

  async reserveForOrder(client:PoolClient,lines:StockLine[],orderId:number,actorId?:number){
    const quantities=this.quantities(lines),ids=[...quantities.keys()].sort((a,b)=>a-b);
    const locked=await client.query('SELECT id,title,stock FROM books WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE',[ids]);
    if(locked.rows.length!==ids.length)throw new BadRequestException('Một hoặc nhiều sách không còn tồn tại');
    for(const book of locked.rows){const quantity=quantities.get(book.id)!;if(quantity>book.stock)throw new BadRequestException(`Không đủ tồn kho cho sách “${book.title}”`)}
    for(const book of locked.rows)await this.applyDelta(client,book.id,-quantities.get(book.id)!,'order',`Giữ hàng cho đơn #${orderId}`,actorId,orderId,book.stock);
  }

  async restoreForCancellation(client:PoolClient,lines:StockLine[],orderId:number,actorId?:number,reason=''){
    const quantities=this.quantities(lines),ids=[...quantities.keys()].sort((a,b)=>a-b);
    const locked=await client.query('SELECT id,stock FROM books WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE',[ids]);
    for(const book of locked.rows)await this.applyDelta(client,book.id,quantities.get(book.id)!,'cancellation',`Hủy đơn #${orderId}${reason?`: ${reason}`:''}`.slice(0,500),actorId,orderId,book.stock);
  }

  private quantities(lines:StockLine[]){const map=new Map<number,number>();for(const line of lines)if(line.book_id)map.set(Number(line.book_id),(map.get(Number(line.book_id))||0)+Number(line.quantity));return map}
  private async applyDelta(client:PoolClient,bookId:number,delta:number,source:'restock'|'manual_adjustment'|'order'|'cancellation',reason:string,actorId?:number,orderId?:number,knownStock?:number){
    let before=knownStock;
    if(before===undefined){const current=await client.query('SELECT stock FROM books WHERE id=$1 FOR UPDATE',[bookId]);if(!current.rows[0])throw new NotFoundException('Không tìm thấy sách');before=Number(current.rows[0].stock)}
    const after=before+delta;if(after<0)throw new BadRequestException('Tồn kho không thể âm');
    await client.query('UPDATE books SET stock=$2 WHERE id=$1',[bookId,after]);
    await client.query(`INSERT INTO inventory_movements(book_id,delta,reason,source,created_by,related_order_id,stock_before,stock_after) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[bookId,delta,reason.trim(),source,actorId||null,orderId||null,before,after]);
    return {id:bookId,stock:after,delta,stock_before:before,stock_after:after};
  }
}
