import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { ListPromotionsDto } from './dto/list-promotions.dto';
import { SavePromotionDto } from './dto/save-promotion.dto';

type Scope='order'|'book'|'category';
type NormalizedPromotion={name:string;code:string;description:string;discountType:'percentage'|'fixed';discountValue:number;maximumDiscount:number|null;minimumOrderAmount:number;usageLimitTotal:number|null;usageLimitPerUser:number|null;minimumVipTier:string|null;scope:Scope;startAt:Date;endAt:Date;isActive:boolean;bookIds:number[];categoryIds:number[]};

const statusSql=`CASE WHEN NOT p.is_active THEN 'disabled' WHEN NOW()<p.start_at THEN 'scheduled' WHEN NOW()>=p.end_at THEN 'expired' ELSE 'active' END`;
const selectSql=`SELECT p.id,p.name,p.code,p.description,p.discount_type AS "discountType",p.discount_value::float8 AS "discountValue",
  p.maximum_discount::float8 AS "maximumDiscount",p.minimum_order_amount::float8 AS "minimumOrderAmount",p.usage_limit_total AS "usageLimitTotal",p.usage_limit_per_user AS "usageLimitPerUser",(SELECT COUNT(*)::int FROM promotion_usages pu WHERE pu.promotion_id=p.id) AS "usageCount",p.scope,
  p.start_at AS "startAt",p.end_at AS "endAt",p.is_active AS "isActive",CASE WHEN vt.id IS NULL THEN NULL ELSE json_build_object('code',vt.code,'name',vt.name,'level',vt.level) END AS "minimumVipTier",${statusSql} AS status,p.created_at AS "createdAt",p.updated_at AS "updatedAt" FROM promotions p LEFT JOIN vip_tiers vt ON vt.id=p.minimum_vip_tier_id`;

@Injectable()
export class PromotionsService {
  constructor(@Inject(DB_POOL) private readonly db:Pool) {}

  async discover(){
    const result=await this.db.query(`SELECT p.id,p.code,p.name,p.description,p.discount_type AS "discountType",p.discount_value::float8 AS "discountValue",p.maximum_discount::float8 AS "maximumDiscount",p.minimum_order_amount::float8 AS "minimumOrderAmount",p.scope,p.start_at AS "startAt",p.end_at AS "endAt",CASE WHEN vt.id IS NULL THEN NULL ELSE json_build_object('code',vt.code,'name',vt.name,'level',vt.level) END AS "minimumVipTier",CASE WHEN NOW()<p.start_at THEN 'scheduled' ELSE 'active' END status FROM promotions p LEFT JOIN vip_tiers vt ON vt.id=p.minimum_vip_tier_id WHERE p.is_active=TRUE AND p.end_at>NOW() AND (p.usage_limit_total IS NULL OR (SELECT COUNT(*) FROM promotion_usages pu WHERE pu.promotion_id=p.id)<p.usage_limit_total) ORDER BY CASE WHEN NOW()>=p.start_at THEN 0 ELSE 1 END,p.end_at ASC,p.start_at ASC,p.id ASC`);
    return result.rows;
  }

  async list(query:ListPromotionsDto){
    const page=query.page||1,limit=query.limit||20,params=[query.q?.trim()||null,query.scope||null,query.status||null];
    const where=`WHERE ($1::text IS NULL OR p.name ILIKE '%'||$1||'%' OR p.code ILIKE '%'||$1||'%') AND ($2::text IS NULL OR p.scope=$2) AND ($3::text IS NULL OR ${statusSql}=$3)`;
    const [rows,count]=await Promise.all([
      this.db.query(`${selectSql} ${where} ORDER BY p.created_at DESC,p.id DESC LIMIT $4 OFFSET $5`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total FROM promotions p ${where}`,params),
    ]);
    return {items:rows.rows,total:count.rows[0].total,page,limit};
  }

  async detail(id:number,db:Pool|PoolClient=this.db){
    const result=await db.query(`${selectSql} WHERE p.id=$1`,[id]);
    if(!result.rows[0])throw new NotFoundException('Không tìm thấy mã khuyến mãi');
    const [books,categories]=await Promise.all([
      db.query(`SELECT b.id,b.title,b.price::float8 price,b.is_active AS "isActive" FROM promotion_books pb JOIN books b ON b.id=pb.book_id WHERE pb.promotion_id=$1 ORDER BY b.title COLLATE "vi-x-icu",b.id`,[id]),
      db.query(`SELECT c.id,c.name,c.slug,c.is_active AS "isActive" FROM promotion_categories pc JOIN categories c ON c.id=pc.category_id WHERE pc.promotion_id=$1 ORDER BY c.name COLLATE "vi-x-icu",c.id`,[id]),
    ]);
    return {...result.rows[0],books:books.rows,categories:categories.rows};
  }

  async create(dto:SavePromotionDto){
    const value=this.normalize(dto),client=await this.db.connect();
    try{
      await client.query('BEGIN');await this.validateTargets(client,value);
      const inserted=await client.query(`INSERT INTO promotions(name,code,description,discount_type,discount_value,maximum_discount,minimum_order_amount,usage_limit_total,usage_limit_per_user,minimum_vip_tier_id,scope,start_at,end_at,is_active)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,(SELECT id FROM vip_tiers WHERE code=$10),$11,$12,$13,$14) RETURNING id`,this.values(value));
      await this.replaceTargets(client,inserted.rows[0].id,value);await client.query('COMMIT');return this.detail(inserted.rows[0].id);
    }catch(error){await client.query('ROLLBACK');this.rethrow(error)}finally{client.release()}
  }

  async update(id:number,dto:SavePromotionDto){
    const value=this.normalize(dto),client=await this.db.connect();
    try{
      await client.query('BEGIN');
      const locked=await client.query('SELECT id FROM promotions WHERE id=$1 FOR UPDATE',[id]);if(!locked.rows[0])throw new NotFoundException('Không tìm thấy mã khuyến mãi');
      await this.validateTargets(client,value);
      await client.query(`UPDATE promotions SET name=$2,code=$3,description=$4,discount_type=$5,discount_value=$6,maximum_discount=$7,minimum_order_amount=$8,usage_limit_total=$9,usage_limit_per_user=$10,minimum_vip_tier_id=(SELECT id FROM vip_tiers WHERE code=$11),scope=$12,start_at=$13,end_at=$14,is_active=$15,updated_at=NOW() WHERE id=$1`,[id,...this.values(value)]);
      await client.query('DELETE FROM promotion_books WHERE promotion_id=$1',[id]);await client.query('DELETE FROM promotion_categories WHERE promotion_id=$1',[id]);
      await this.replaceTargets(client,id,value);await client.query('COMMIT');return this.detail(id);
    }catch(error){await client.query('ROLLBACK');this.rethrow(error)}finally{client.release()}
  }

  async setActive(id:number,isActive:boolean){
    const result=await this.db.query('UPDATE promotions SET is_active=$2,updated_at=NOW() WHERE id=$1 RETURNING id',[id,isActive]);
    if(!result.rows[0])throw new NotFoundException('Không tìm thấy mã khuyến mãi');return this.detail(id);
  }

  private normalize(dto:SavePromotionDto):NormalizedPromotion{
    const name=dto.name.trim().replace(/\s+/g,' '),code=dto.code.trim().toUpperCase(),description=(dto.description||'').trim();
    if(!name)throw new BadRequestException('Tên khuyến mãi không được để trống');
    if(!code||!/^[A-Z0-9_-]+$/.test(code))throw new BadRequestException('Mã khuyến mãi chỉ gồm A-Z, 0-9, dấu gạch ngang hoặc gạch dưới');
    if(dto.discountType==='percentage'&&dto.discountValue>100)throw new BadRequestException('Phần trăm giảm giá không được vượt quá 100');
    if(dto.discountType==='fixed'&&dto.maximumDiscount!=null)throw new BadRequestException('Giảm giá cố định không sử dụng mức giảm tối đa');
    const startAt=new Date(dto.startAt),endAt=new Date(dto.endAt);if(startAt>=endAt)throw new BadRequestException('Thời gian bắt đầu phải trước thời gian kết thúc');
    const bookIds=[...new Set(dto.bookIds||[])],categoryIds=[...new Set(dto.categoryIds||[])];
    if(dto.scope==='order'&&(bookIds.length||categoryIds.length))throw new BadRequestException('Khuyến mãi toàn đơn không được có book/category target');
    if(dto.scope==='book'&&(!bookIds.length||categoryIds.length))throw new BadRequestException('Khuyến mãi theo sách cần ít nhất một book target và không có category target');
    if(dto.scope==='category'&&(!categoryIds.length||bookIds.length))throw new BadRequestException('Khuyến mãi theo thể loại cần ít nhất một category target và không có book target');
    return {name,code,description,discountType:dto.discountType,discountValue:dto.discountValue,maximumDiscount:dto.maximumDiscount??null,minimumOrderAmount:dto.minimumOrderAmount??0,usageLimitTotal:dto.usageLimitTotal??null,usageLimitPerUser:dto.usageLimitPerUser??null,minimumVipTier:dto.minimumVipTier?.trim().toUpperCase()||null,scope:dto.scope,startAt,endAt,isActive:dto.isActive??false,bookIds,categoryIds};
  }
  private values(v:NormalizedPromotion){return [v.name,v.code,v.description,v.discountType,v.discountValue,v.maximumDiscount,v.minimumOrderAmount,v.usageLimitTotal,v.usageLimitPerUser,v.minimumVipTier,v.scope,v.startAt,v.endAt,v.isActive]}
  private async validateTargets(client:PoolClient,v:NormalizedPromotion){
    if(v.minimumVipTier){const tier=await client.query('SELECT 1 FROM vip_tiers WHERE code=$1',[v.minimumVipTier]);if(!tier.rowCount)throw new BadRequestException('Hạng VIP tối thiểu không tồn tại')}
    if(v.bookIds.length){const found=await client.query('SELECT id FROM books WHERE id=ANY($1::int[])',[v.bookIds]);if(found.rowCount!==v.bookIds.length)throw new BadRequestException('Một hoặc nhiều book target không tồn tại')}
    if(v.categoryIds.length){const found=await client.query('SELECT id FROM categories WHERE id=ANY($1::int[])',[v.categoryIds]);if(found.rowCount!==v.categoryIds.length)throw new BadRequestException('Một hoặc nhiều category target không tồn tại')}
  }
  private async replaceTargets(client:PoolClient,id:number,v:NormalizedPromotion){
    for(const bookId of v.bookIds)await client.query('INSERT INTO promotion_books(promotion_id,book_id) VALUES($1,$2)',[id,bookId]);
    for(const categoryId of v.categoryIds)await client.query('INSERT INTO promotion_categories(promotion_id,category_id) VALUES($1,$2)',[id,categoryId]);
  }
  private rethrow(error:unknown):never{
    const code=(error as {code?:string}).code;
    if(code==='23505')throw new ConflictException('Mã khuyến mãi đã tồn tại');
    if(code==='23503')throw new BadRequestException('Book/category target không tồn tại');
    if(code==='23514')throw new BadRequestException('Dữ liệu khuyến mãi không hợp lệ');
    throw error;
  }
}
