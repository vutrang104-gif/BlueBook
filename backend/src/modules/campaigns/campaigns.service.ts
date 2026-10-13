import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { bookAvailabilitySelect } from '../books/book-availability';
import { effectiveStatus, ManagementStatus, ProductLaunchInput } from './campaigns.types';
import { ListCampaignsDto } from './dto/list-campaigns.dto';
import { creativeCatalog, resolveCreative, validateCreative } from './creative-registry';
import { ListCreativesDto } from './dto/list-creatives.dto';

const select = `SELECT c.*,p.book_id,p.creative_key,p.reminder_enabled,book_summary.book,clock_timestamp() AS evaluated_at
  FROM campaigns c LEFT JOIN product_launch_campaigns p ON p.campaign_id=c.id
  LEFT JOIN LATERAL (
    SELECT jsonb_build_object('id',b.id,'title',b.title,'image_url',
      COALESCE((SELECT bi.url FROM book_images bi WHERE bi.book_id=b.id ORDER BY bi.sort_order,bi.id LIMIT 1),b.image_url),
      'stock',b.stock,'release_status',availability.release_status,'release_at',availability.release_at,
      'is_active',availability.is_active,'category_is_active',availability.category_is_active,
      'is_upcoming',availability.is_upcoming,'is_purchasable',availability.is_purchasable) AS book
    FROM books b LEFT JOIN categories c ON c.id=b.category_id
    CROSS JOIN LATERAL (SELECT ${bookAvailabilitySelect}) availability
    WHERE b.id=p.book_id
  ) book_summary ON TRUE`;
const editable = ['code','name','type','placement','startAt','endAt','bookId','creativeKey','reminderEnabled','displayConfig'];

@Injectable()
export class CampaignsService {
  constructor(@Inject(DB_POOL) private readonly db:Pool) {}

  async creatives(filters:ListCreativesDto) {
    if(filters.bookId!==undefined) {
      const book=await this.db.query('SELECT id FROM books WHERE id=$1',[filters.bookId]);
      if(!book.rowCount) throw new BadRequestException('Book không tồn tại');
    }
    return creativeCatalog(filters);
  }

  private response(row:any) {
    return {id:row.id,code:row.code,name:row.name,type:row.type,placement:row.placement,
      managementStatus:row.status,effectiveStatus:effectiveStatus(row.status,row.start_at,row.end_at,row.evaluated_at),
      startAt:row.start_at,endAt:row.end_at,displayConfig:row.display_config,createdBy:row.created_by,
      createdAt:row.created_at,updatedAt:row.updated_at,bookId:row.book_id,
      creativeKey:row.creative_key,creativeLabel:resolveCreative(row.creative_key)?.label??null,
      reminderEnabled:row.reminder_enabled,book:row.book??null};
  }

  async list({q,status,effectiveStatus:filterStatus,type,placement,page=1,limit=20}:ListCampaignsDto) {
    const where=`WHERE ($1::text IS NULL OR c.name ILIKE '%'||$1||'%' OR c.code ILIKE '%'||$1||'%')
      AND ($2::text IS NULL OR c.status=$2) AND ($3::text IS NULL OR c.type=$3) AND ($4::text IS NULL OR c.placement=$4)
      AND ($5::text IS NULL OR (CASE WHEN c.status<>'PUBLISHED' THEN c.status
        WHEN NOW()<c.start_at THEN 'SCHEDULED' WHEN NOW()<c.end_at THEN 'ACTIVE' ELSE 'ENDED' END)=$5)`;
    const params=[q?.trim()||null,status||null,type||null,placement||null,filterStatus||null];
    const [result,count]=await Promise.all([
      this.db.query(`${select} ${where} ORDER BY c.created_at DESC,c.id DESC LIMIT $6 OFFSET $7`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total FROM campaigns c ${where}`,params),
    ]);
    return {items:result.rows.map(row=>this.response(row)),total:count.rows[0].total,page,limit};
  }

  private async row(db:Pool|PoolClient,id:number,lock=false) {
    const result=await db.query(`${select} WHERE c.id=$1${lock?' FOR UPDATE OF c':''}`,[id]);
    if(!result.rows[0]) throw new NotFoundException('Không tìm thấy chiến dịch');
    return result.rows[0];
  }
  async detail(id:number) { return this.response(await this.row(this.db,id)); }

  private validate(input:ProductLaunchInput) {
    validateCreative(input);
    if(input.type!=='PRODUCT_LAUNCH' || input.placement!=='HOME_CINEMATIC')
      throw new BadRequestException('Phase 1 chỉ hỗ trợ PRODUCT_LAUNCH tại HOME_CINEMATIC');
    if(typeof input.code!=='string'||!/^\s*[A-Za-z0-9_-]+\s*$/.test(input.code)||input.code.trim().length>100)
      throw new BadRequestException('Mã chiến dịch không hợp lệ');
    if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>180||
      typeof input.creativeKey!=='string'||!input.creativeKey.trim()||input.creativeKey.trim().length>100)
      throw new BadRequestException('Tên và creativeKey phải hợp lệ');
    for(const value of [input.startAt,input.endAt]) {
      if(typeof value!=='string'||!/(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(Date.parse(value)))
        throw new BadRequestException('Thời gian phải là ISO timestamp có timezone');
    }
    if(Date.parse(input.endAt)<=Date.parse(input.startAt)) throw new BadRequestException('endAt phải sau startAt');
    if(!Number.isInteger(input.bookId)||input.bookId<1||typeof input.reminderEnabled!=='boolean')
      throw new BadRequestException('Book và reminderEnabled không hợp lệ');
    const config=input.displayConfig??{};
    if(config===null||typeof config!=='object'||Array.isArray(config)||Buffer.byteLength(JSON.stringify(config))>16384)
      throw new BadRequestException('displayConfig phải là object tối đa 16KB');
    return {...input,code:input.code.trim().toUpperCase(),name:input.name.trim(),creativeKey:input.creativeKey.trim(),displayConfig:config};
  }

  private async book(db:PoolClient,input:ProductLaunchInput,validateReminder=true) {
    const result=await db.query(`SELECT b.id,b.release_status,b.release_at,
      (b.is_active AND COALESCE(c.is_active,FALSE)) AS visible,clock_timestamp() AS evaluated_at
      FROM books b LEFT JOIN categories c ON c.id=b.category_id WHERE b.id=$1 FOR SHARE OF b`,[input.bookId]);
    const book=result.rows[0];
    if(!book) throw new BadRequestException('Book không tồn tại');
    if(validateReminder&&input.reminderEnabled&&!(book.visible&&book.release_status==='scheduled'&&book.release_at>book.evaluated_at))
      throw new BadRequestException('Nhắc mở bán yêu cầu Book/category active, scheduled và release_at trong tương lai');
  }

  private async transaction<T>(work:(client:PoolClient)=>Promise<T>) {
    const client=await this.db.connect();
    try { await client.query('BEGIN'); const result=await work(client); await client.query('COMMIT'); return result; }
    catch(error) {
      await client.query('ROLLBACK');
      if((error as any).code==='23505') throw new ConflictException('Mã chiến dịch đã tồn tại');
      throw error;
    } finally {client.release();}
  }

  // Every lifecycle mutation locks the same placement BEFORE locking a campaign row.
  // The overlap query runs in a subsequent READ COMMITTED statement, seeing the preceding publisher's commit.
  private async lockPlacement(db:PoolClient) {
    await db.query(`SELECT pg_advisory_xact_lock(hashtext('bluebook_campaign_placement:HOME_CINEMATIC'))`);
  }
  private async overlap(db:PoolClient,id:number,input:ProductLaunchInput) {
    const result=await db.query(`SELECT id FROM campaigns WHERE id<>$1 AND status='PUBLISHED' AND placement=$2
      AND start_at<$4::timestamptz AND end_at>$3::timestamptz LIMIT 1`,[id,input.placement,input.startAt,input.endAt]);
    if(result.rowCount) throw new ConflictException('Đã có chiến dịch published trùng placement và thời gian');
  }

  private input(row:any):ProductLaunchInput {
    return {code:row.code,name:row.name,type:row.type,placement:row.placement,startAt:row.start_at.toISOString(),
      endAt:row.end_at.toISOString(),bookId:row.book_id,creativeKey:row.creative_key,
      reminderEnabled:row.reminder_enabled,displayConfig:row.display_config};
  }

  async create(adminId:number,dto:ProductLaunchInput) {
    const input=this.validate(dto);
    return this.transaction(async db=>{
      await this.book(db,input);
      const result=await db.query(`INSERT INTO campaigns(code,name,type,placement,start_at,end_at,display_config,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [input.code,input.name,input.type,input.placement,input.startAt,input.endAt,input.displayConfig,adminId]);
      const id=result.rows[0].id;
      await db.query(`INSERT INTO product_launch_campaigns(campaign_id,book_id,creative_key,reminder_enabled) VALUES($1,$2,$3,$4)`,
        [id,input.bookId,input.creativeKey,input.reminderEnabled]);
      return this.response(await this.row(db,id));
    });
  }

  async update(id:number,patch:Partial<ProductLaunchInput>) {
    // class-transformer instantiates optional DTO class fields as own undefined properties.
    // Only fields actually supplied by the client participate in PATCH/edit rules.
    patch=Object.fromEntries(Object.entries(patch).filter(([,value])=>value!==undefined));
    return this.transaction(async db=>{
      await this.lockPlacement(db);
      const row=await this.row(db,id,true);
      const state=effectiveStatus(row.status,row.start_at,row.end_at,row.evaluated_at);
      const allowed=state==='DRAFT'?editable:state==='SCHEDULED'
        ?['name','startAt','endAt','bookId','creativeKey','reminderEnabled','displayConfig']
        :state==='ACTIVE'?['name','endAt','displayConfig']:state==='ENDED'?['name']:[];
      if(!allowed.length) throw new ConflictException('Chiến dịch này chỉ đọc');
      if(Object.keys(patch).some(key=>!allowed.includes(key))) throw new ConflictException('Không được đổi field này ở trạng thái hiện tại');
      const input=this.validate({...this.input(row),...patch});
      if(state==='ACTIVE'&&Date.parse(input.endAt)<=row.evaluated_at.getTime())
        throw new BadRequestException('endAt của chiến dịch active phải ở tương lai');
      await this.book(db,input,patch.bookId!==undefined||patch.reminderEnabled!==undefined);
      if(row.status==='PUBLISHED') await this.overlap(db,id,input);
      await db.query(`UPDATE campaigns SET code=$2,name=$3,type=$4,placement=$5,start_at=$6,end_at=$7,display_config=$8,updated_at=clock_timestamp() WHERE id=$1`,
        [id,input.code,input.name,input.type,input.placement,input.startAt,input.endAt,input.displayConfig]);
      await db.query(`UPDATE product_launch_campaigns SET book_id=$2,creative_key=$3,reminder_enabled=$4 WHERE campaign_id=$1`,
        [id,input.bookId,input.creativeKey,input.reminderEnabled]);
      return this.response(await this.row(db,id));
    });
  }

  async endEarly(id:number) {
    return this.transaction(async db=>{
      await this.lockPlacement(db);
      await this.row(db,id,true);
      // Capture actual database time after locks, rather than transaction-start NOW().
      // Retain PUBLISHED: ENDED continues to be derived from the shortened window.
      const ended=await db.query(`WITH instant AS MATERIALIZED (SELECT clock_timestamp() AS at)
        UPDATE campaigns c SET end_at=instant.at,updated_at=instant.at FROM instant
        WHERE c.id=$1 AND c.type='PRODUCT_LAUNCH' AND c.status='PUBLISHED'
          AND c.start_at<instant.at AND instant.at<c.end_at RETURNING c.id`,[id]);
      if(!ended.rowCount) throw new ConflictException('Chỉ kết thúc sớm chiến dịch đang diễn ra');
      return this.response(await this.row(db,id));
    });
  }

  async transition(id:number,status:Exclude<ManagementStatus,'DRAFT'>) {
    return this.transaction(async db=>{
      await this.lockPlacement(db);
      const row=await this.row(db,id,true);
      if(row.status===status) return this.response(row);
      if(row.status==='ARCHIVED'||(row.status==='CANCELLED'&&status!=='ARCHIVED'))
        throw new ConflictException('Không thể kích hoạt lại chiến dịch cancelled/archived');
      const state=effectiveStatus(row.status,row.start_at,row.end_at,row.evaluated_at);
      if(status==='PUBLISHED') {
        if(row.status!=='DRAFT'||row.end_at<=row.evaluated_at) throw new ConflictException('Chỉ publish draft chưa kết thúc');
        const input=this.validate(this.input(row));
        await this.book(db,input);
        await this.overlap(db,id,input);
      }
      if(status==='ARCHIVED'&&state==='ACTIVE') throw new ConflictException('Không archive chiến dịch đang active');
      await db.query(`UPDATE campaigns SET status=$2,updated_at=clock_timestamp() WHERE id=$1`,[id,status]);
      return this.response(await this.row(db,id));
    });
  }

  async placement(placement:string) {
    if(!['HOME_CINEMATIC','REWARDS_MINIGAME'].includes(placement)) throw new BadRequestException('Placement không hợp lệ');
    // MINIGAME management is deliberately not connected to legacy Rewards in Phase 1.
    const result=await this.db.query(`SELECT c.*,p.creative_key,p.reminder_enabled,clock_timestamp() AS evaluated_at,
      jsonb_build_object('id',book.id,'title',book.title,'stock',book.stock,
        'release_status',book.release_status,'release_at',book.release_at,'is_upcoming',book.is_upcoming,
        'is_purchasable',book.is_purchasable,'is_active',book.is_active,'category_is_active',book.category_is_active) AS book
      FROM campaigns c JOIN product_launch_campaigns p ON p.campaign_id=c.id
      JOIN LATERAL (SELECT b.id,b.title,b.stock,${bookAvailabilitySelect} FROM books b
        LEFT JOIN categories c ON c.id=b.category_id WHERE b.id=p.book_id) book ON TRUE
      WHERE c.type='PRODUCT_LAUNCH' AND c.placement=$1 AND c.status='PUBLISHED'
        AND c.start_at<=NOW() AND NOW()<c.end_at
        AND book.is_active AND COALESCE(book.category_is_active,FALSE) AND book.release_status<>'cancelled'
      ORDER BY c.id LIMIT 1`,[placement]);
    if(!result.rows[0]) return null;
    const row=result.rows[0];
    const {createdBy,createdAt,updatedAt,bookId,creativeLabel,...campaign}=this.response(row);
    return {...campaign,book:row.book};
  }
}
