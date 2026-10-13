import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import type { SessionUser } from '../auth/auth.types';
import type { AdminReviewPageDto, SaveReviewDto } from './dto/review.dto';

const publicSelect = `SELECT r.id,r.book_id "bookId",r.rating,r.comment,r.created_at "createdAt",r.updated_at "updatedAt",r.edit_count "editCount",(r.edit_count=0) "canEdit",r.edited_at "editedAt",r.is_hidden "isHidden",u.name "userName",u.avatar_url "avatarUrl"
  FROM reviews r JOIN users u ON u.id=r.user_id`;

@Injectable()
export class ReviewsService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}

  async listBook(bookId:number,page=1,limit=20) {
    await this.requireBook(bookId);
    const [rows,summary]=await Promise.all([
      this.db.query(`${publicSelect} WHERE r.book_id=$1 AND NOT r.is_hidden ORDER BY r.created_at DESC,r.id DESC LIMIT $2 OFFSET $3`,[bookId,limit,(page-1)*limit]),
      this.db.query('SELECT COUNT(*)::int count,COALESCE(AVG(rating),0)::float8 average FROM reviews WHERE book_id=$1 AND NOT is_hidden',[bookId]),
    ]);
    return {items:rows.rows,count:summary.rows[0].count,average:summary.rows[0].average,page,limit};
  }

  async state(bookId:number,user:SessionUser) {
    await this.requireCustomer(user);
    await this.requireBook(bookId);
    const [eligible,review]=await Promise.all([
      this.db.query(`SELECT EXISTS(SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.user_id=$1 AND o.status='completed' AND oi.book_id=$2) eligible`,[user.id,bookId]),
      this.db.query(`${publicSelect} WHERE r.user_id=$1 AND r.book_id=$2`,[user.id,bookId]),
    ]);
    return {eligible:eligible.rows[0].eligible,review:review.rows[0]||null};
  }

  async create(bookId:number,dto:SaveReviewDto,user:SessionUser) {
    await this.requireCustomer(user);
    await this.requireBook(bookId);
    const eligible=await this.db.query(`SELECT EXISTS(SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.user_id=$1 AND o.status='completed' AND oi.book_id=$2) eligible`,[user.id,bookId]);
    if(!eligible.rows[0].eligible) throw new ForbiddenException({code:'REVIEW_PURCHASE_REQUIRED',message:'Chỉ khách hàng có đơn hoàn tất chứa sách này mới có thể đánh giá'});
    try {
      const result=await this.db.query('INSERT INTO reviews(user_id,book_id,rating,comment) VALUES($1,$2,$3,$4) RETURNING id',[user.id,bookId,dto.rating,this.comment(dto.comment)]);
      return this.owned(result.rows[0].id,user.id);
    } catch(error) {
      if((error as {code?:string}).code==='23505') throw new ConflictException({code:'REVIEW_ALREADY_EXISTS',message:'Bạn đã đánh giá sách này'});
      throw error;
    }
  }

  async update(id:number,dto:SaveReviewDto,user:SessionUser) {
    await this.requireCustomer(user);
    const result=await this.db.query('UPDATE reviews SET rating=$1,comment=$2,updated_at=NOW(),edit_count=edit_count+1,edited_at=NOW() WHERE id=$3 AND user_id=$4 AND edit_count=0 RETURNING id',[dto.rating,this.comment(dto.comment),id,user.id]);
    if(!result.rows[0]){const owned=await this.owned(id,user.id);if(owned)throw new ConflictException({code:'REVIEW_EDIT_LIMIT_REACHED',message:'Đánh giá này đã được chỉnh sửa một lần và không thể sửa thêm.'});throw new NotFoundException('Không tìm thấy đánh giá thuộc tài khoản của bạn')}
    return this.owned(id,user.id);
  }

  async remove(id:number,user:SessionUser) {
    await this.requireCustomer(user);
    throw new ForbiddenException({code:'REVIEW_DELETE_NOT_ALLOWED',message:'Đánh giá đã gửi không thể xóa. Bạn có thể chỉnh sửa một lần sau khi đăng.'});
  }

  async adminList(page=1,limit=20,filters:Pick<AdminReviewPageDto,'q'|'bookId'|'rating'|'visibility'>={}) {
    const params=[filters.q?.trim()||null,filters.bookId||null,filters.rating||null,filters.visibility==='hidden'?true:filters.visibility==='visible'?false:null];
    const from=`FROM reviews r JOIN books b ON b.id=r.book_id JOIN users u ON u.id=r.user_id`;
    const where=`WHERE ($1::text IS NULL OR u.name ILIKE '%'||$1||'%' OR u.email ILIKE '%'||$1||'%' OR r.comment ILIKE '%'||$1||'%' OR b.title ILIKE '%'||$1||'%' OR b.id::text=$1) AND ($2::int IS NULL OR r.book_id=$2) AND ($3::int IS NULL OR r.rating=$3) AND ($4::boolean IS NULL OR r.is_hidden=$4)`;
    const [rows,count]=await Promise.all([
      this.db.query(`SELECT r.id,r.rating,r.comment,r.created_at "createdAt",r.updated_at "updatedAt",r.edit_count "editCount",(r.edit_count=0) "canEdit",r.edited_at "editedAt",r.is_hidden "isHidden",b.id "bookId",b.title "bookTitle",u.id "userId",u.name "userName",u.email "userEmail" ${from} ${where} ORDER BY r.created_at DESC,r.id DESC LIMIT $5 OFFSET $6`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total ${from} ${where}`,params),
    ]);
    return {items:rows.rows,total:count.rows[0].total,page,limit};
  }

  async adminSetVisibility(id:number,isHidden:boolean) {
    const result=await this.db.query('UPDATE reviews SET is_hidden=$2 WHERE id=$1 RETURNING id,is_hidden "isHidden",edit_count "editCount"',[id,isHidden]);
    if(!result.rows[0]) throw new NotFoundException('Không tìm thấy đánh giá');
    return result.rows[0];
  }

  async adminRemove(id:number) {
    const result=await this.db.query('DELETE FROM reviews WHERE id=$1 RETURNING id',[id]);
    if(!result.rows[0]) throw new NotFoundException('Không tìm thấy đánh giá');
    return {success:true};
  }

  private async requireBook(id:number) { const row=await this.db.query('SELECT id FROM books WHERE id=$1',[id]); if(!row.rows[0]) throw new NotFoundException('Không tìm thấy sách'); }
  private requireCustomer(user:SessionUser) { if(user.role!=='customer') throw new ForbiddenException('Chỉ khách hàng mới có thể đánh giá'); }
  private comment(value?:string) { const trimmed=value?.trim(); return trimmed||null; }
  private async owned(id:number,userId:number) { const result=await this.db.query(`${publicSelect} WHERE r.id=$1 AND r.user_id=$2`,[id,userId]); return result.rows[0]; }
}
