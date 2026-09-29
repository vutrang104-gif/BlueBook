import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { AddressesService } from '../addresses/addresses.service';
import type { SessionUser } from '../auth/auth.types';
import { InventoryService } from '../inventory/inventory.service';
import { RecommendationsService } from '../recommendations/recommendations.service';
import { CreateOrderDto } from './dto/create-order.dto';

type OrderStatus='pending'|'approved'|'rejected'|'completed'|'cancelled';

@Injectable()
export class OrdersService{
  constructor(@Inject(DB_POOL) private readonly db:Pool,private readonly addresses:AddressesService,private readonly inventory:InventoryService,private readonly recommendations:RecommendationsService){}

  async create(user:SessionUser,dto:CreateOrderDto){
    const client=await this.db.connect();
    const requestHash=this.checkoutHash(dto);
    try{
      await client.query('BEGIN');
      const previous=await client.query('SELECT id,idempotency_hash FROM orders WHERE user_id=$1 AND idempotency_key=$2',[user.id,dto.idempotencyKey]);
      if(previous.rows[0]){
        if(previous.rows[0].idempotency_hash!==requestHash)throw new ConflictException('Checkout key Ä‘Ã£ Ä‘Æ°á»£c sá»­ dá»¥ng cho ná»™i dung khÃ¡c');
        await client.query('COMMIT');
        return this.detail(Number(previous.rows[0].id),user);
      }
      const shipping=dto.addressId?await this.addresses.findOwned(user.id,dto.addressId,client):{
        recipientName:(dto.recipientName||dto.customerName||'').trim(),phone:(dto.phone||'').trim(),addressLine:(dto.addressLine||dto.address||'').trim(),
        ward:dto.ward?.trim()||'',district:dto.district?.trim()||'',province:dto.province?.trim()||'',note:dto.shippingNote?.trim()||'',
      };
      if(!shipping.recipientName||!shipping.phone||!shipping.addressLine)throw new BadRequestException('Vui lòng cung cấp đầy đủ thông tin giao hàng');
      const quantities=new Map<number,number>();for(const line of dto.items)quantities.set(line.bookId,(quantities.get(line.bookId)||0)+line.quantity);
      const ids=[...quantities.keys()].sort((a,b)=>a-b);
      const books=await client.query(`SELECT b.id,b.title,b.price::float8 price,b.stock,c.id category_id,c.name category_name
        FROM books b JOIN categories c ON c.id=b.category_id WHERE b.id=ANY($1::int[]) AND b.is_active=TRUE AND c.is_active=TRUE ORDER BY b.id FOR SHARE OF b,c`,[ids]);
      if(books.rowCount!==ids.length)throw new BadRequestException('Một hoặc nhiều sách đã ngừng bán');
      let total=0;for(const book of books.rows){const quantity=quantities.get(book.id)!;if(quantity>book.stock)throw new BadRequestException(`Sách “${book.title}” chỉ còn ${book.stock} cuốn`);total+=Number(book.price)*quantity}
      const fullAddress=[shipping.addressLine,shipping.ward,shipping.district,shipping.province].filter(Boolean).join(', ');
      const order=await client.query(`INSERT INTO orders(user_id,customer_name,phone,address,note,total,shipping_recipient_name,shipping_phone,shipping_address_line,shipping_ward,shipping_district,shipping_province,shipping_note,idempotency_key,idempotency_hash)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,[user.id,shipping.recipientName,shipping.phone,fullAddress,dto.note||'',total,shipping.recipientName,shipping.phone,shipping.addressLine,shipping.ward,shipping.district,shipping.province,shipping.note,dto.idempotencyKey,requestHash]);
      for(const book of books.rows)await client.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity,category_name,category_id_snapshot) VALUES($1,$2,$3,$4,$5,$6,$7)`,[order.rows[0].id,book.id,book.title,book.price,quantities.get(book.id),book.category_name,book.category_id]);
      await this.appendHistory(client,order.rows[0].id,null,'pending','Đơn hàng được tạo',user.id);
      await client.query('COMMIT');
      return this.detail(order.rows[0].id,user);
    }catch(error){
      await client.query('ROLLBACK');
      if((error as {code?:string}).code==='23505'){
        const previous=await this.db.query('SELECT id,idempotency_hash FROM orders WHERE user_id=$1 AND idempotency_key=$2',[user.id,dto.idempotencyKey]);
        if(previous.rows[0]?.idempotency_hash===requestHash)return this.detail(Number(previous.rows[0].id),user);
        if(previous.rows[0])throw new ConflictException('Checkout key Ä‘Ã£ Ä‘Æ°á»£c sá»­ dá»¥ng cho ná»™i dung khÃ¡c');
      }
      throw error;
    }finally{client.release()}
  }

  private checkoutHash(dto:CreateOrderDto){
    const quantities=new Map<number,number>();for(const item of dto.items)quantities.set(Number(item.bookId),(quantities.get(Number(item.bookId))||0)+Number(item.quantity));
    const items=[...quantities].sort(([a],[b])=>a-b).map(([bookId,quantity])=>({bookId,quantity}));
    const normalized={addressId:dto.addressId||null,recipientName:dto.recipientName?.trim()||dto.customerName?.trim()||'',phone:dto.phone?.trim()||'',addressLine:dto.addressLine?.trim()||dto.address?.trim()||'',ward:dto.ward?.trim()||'',district:dto.district?.trim()||'',province:dto.province?.trim()||'',shippingNote:dto.shippingNote?.trim()||'',note:dto.note?.trim()||'',items};
    return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
  }

  listForUser(user:SessionUser){return this.queryOrders('WHERE o.user_id=$1',[user.id])}
  async recentForUser(userId:number,limit=8){return this.queryOrders('WHERE o.user_id=$1',[userId],`LIMIT ${Math.min(20,Math.max(1,limit))}`)}
  async listAll(query:{q?:string;status?:string;sort?:string;from?:string;to?:string;page?:number;limit?:number}={}){
    const page=Math.max(1,query.page||1),limit=Math.min(100,Math.max(1,query.limit||20)),params=[query.q?.trim()||null,query.status||null,query.from||null,query.to||null];
    const where=`WHERE ($1::text IS NULL OR o.id::text=$1 OR o.customer_name ILIKE '%'||$1||'%' OR u.email ILIKE '%'||$1||'%' OR o.phone ILIKE '%'||$1||'%' OR EXISTS(SELECT 1 FROM order_items sx WHERE sx.order_id=o.id AND sx.title ILIKE '%'||$1||'%')) AND ($2::text IS NULL OR o.status=$2) AND ($3::date IS NULL OR o.created_at::date >= $3::date) AND ($4::date IS NULL OR o.created_at::date <= $4::date)`;
    const order=query.sort==='oldest'?'o.created_at ASC':query.sort==='total_desc'?'o.total DESC':query.sort==='total_asc'?'o.total ASC':'o.created_at DESC';
    const [records,count]=await Promise.all([this.queryOrders(where,[...params,limit,(page-1)*limit],`ORDER BY ${order} LIMIT $5 OFFSET $6`),this.db.query(`SELECT COUNT(*)::int total FROM orders o JOIN users u ON u.id=o.user_id ${where}`,params)]);
    return {items:records,total:count.rows[0].total,page,limit};
  }

  async detail(id:number,user:SessionUser){
    const rows=await this.queryOrders(user.role==='admin'?'WHERE o.id=$1':'WHERE o.id=$1 AND o.user_id=$2',user.role==='admin'?[id]:[id,user.id]);
    if(!rows[0])throw new NotFoundException('Không tìm thấy đơn hàng');
    const history=await this.db.query(`SELECT h.id,h.from_status,h.to_status,h.reason,h.created_at,u.name actor_name,u.email actor_email
      FROM order_status_history h LEFT JOIN users u ON u.id=h.changed_by_user_id WHERE h.order_id=$1 ORDER BY h.created_at,h.id`,[id]);
    return {...rows[0],status_history:history.rows};
  }

  setStatus(id:number,status:Exclude<OrderStatus,'pending'>,actorId?:number,reason=''){return this.transition(id,status,actorId,reason)}
  cancelOwned(user:SessionUser,id:number,reason:string){return this.transition(id,'cancelled',user.id,reason,user.id)}

  private async transition(id:number,status:Exclude<OrderStatus,'pending'>,actorId?:number,reason='',ownerId?:number){
    const client=await this.db.connect();
    try{
      await client.query('BEGIN');
      const result=await client.query(`SELECT id,user_id,status FROM orders WHERE id=$1${ownerId?' AND user_id=$2':''} FOR UPDATE`,ownerId?[id,ownerId]:[id]);
      const order=result.rows[0];if(!order)throw new NotFoundException('Không tìm thấy đơn hàng');
      if(order.status===status){await client.query('COMMIT');return this.queryOne(id)}
      if(['rejected','completed','cancelled'].includes(order.status))throw new BadRequestException('Đơn hàng đã kết thúc, không thể đổi trạng thái');
      if(ownerId&&!(order.status==='pending'&&status==='cancelled'))throw new BadRequestException('Bạn chỉ có thể hủy đơn đang chờ xử lý');
      const items=async()=> (await client.query('SELECT book_id,quantity FROM order_items WHERE order_id=$1 AND book_id IS NOT NULL ORDER BY book_id',[id])).rows;
      if(status==='approved'){
        if(order.status!=='pending')throw new BadRequestException('Chỉ có thể duyệt đơn đang chờ');
        await this.inventory.consumeForApproval(client,await items(),id,actorId);
      }else if(status==='rejected'){
        if(order.status!=='pending')throw new BadRequestException('Chỉ có thể từ chối đơn đang chờ');
      }else if(status==='completed'){
        if(order.status!=='approved')throw new BadRequestException('Cần duyệt đơn trước khi hoàn tất');
        await this.recommendations.recordCompletedOrder(client,order.user_id,id);
      }else if(status==='cancelled'){
        if(!['pending','approved'].includes(order.status))throw new BadRequestException('Không thể hủy đơn ở trạng thái này');
        if(order.status==='approved')await this.inventory.restoreForCancellation(client,await items(),id,actorId,reason);
      }
      await client.query(`UPDATE orders SET status=$1,updated_at=NOW(),cancelled_at=CASE WHEN $5::boolean THEN NOW() ELSE cancelled_at END,cancel_reason=CASE WHEN $5::boolean THEN $3 ELSE cancel_reason END,cancelled_by=CASE WHEN $5::boolean THEN $4 ELSE cancelled_by END WHERE id=$2`,[status,id,reason||null,actorId||null,status==='cancelled']);
      await this.appendHistory(client,id,order.status,status,reason||null,actorId);
      await client.query('COMMIT');return this.queryOne(id);
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }

  private appendHistory(client:PoolClient,orderId:number,from:OrderStatus|null,to:OrderStatus,reason:string|null,actorId?:number){return client.query('INSERT INTO order_status_history(order_id,from_status,to_status,reason,changed_by_user_id) VALUES($1,$2,$3,$4,$5)',[orderId,from,to,reason,actorId||null])}
  private async queryOne(id:number){const rows=await this.queryOrders('WHERE o.id=$1',[id]);if(!rows[0])throw new NotFoundException('Không tìm thấy đơn hàng');const history=await this.db.query(`SELECT h.id,h.from_status,h.to_status,h.reason,h.created_at,u.name actor_name,u.email actor_email FROM order_status_history h LEFT JOIN users u ON u.id=h.changed_by_user_id WHERE h.order_id=$1 ORDER BY h.created_at,h.id`,[id]);return {...rows[0],status_history:history.rows}}
  private async queryOrders(where:string,params:unknown[],suffix='ORDER BY o.created_at DESC'){
    const result=await this.db.query(`SELECT o.id,o.user_id,o.customer_name,o.phone,o.address,o.note,o.total::float8 total,o.status,o.created_at,o.updated_at,
      o.shipping_recipient_name,o.shipping_phone,o.shipping_address_line,o.shipping_ward,o.shipping_district,o.shipping_province,o.shipping_note,o.cancelled_at,o.cancel_reason,
      u.email,u.name user_name,COALESCE(json_agg(json_build_object('bookId',oi.book_id,'title',oi.title,'price',oi.price::float8,'quantity',oi.quantity,'imageUrl',COALESCE((SELECT bi.url FROM book_images bi WHERE bi.book_id=oi.book_id ORDER BY bi.sort_order,bi.id LIMIT 1),b.image_url)) ORDER BY oi.id) FILTER(WHERE oi.id IS NOT NULL),'[]') items
      FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN order_items oi ON oi.order_id=o.id LEFT JOIN books b ON b.id=oi.book_id ${where} GROUP BY o.id,u.email,u.name ${suffix}`,params);
    return result.rows;
  }
}
