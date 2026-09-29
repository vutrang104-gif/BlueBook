import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import type { SessionUser } from '../auth/auth.types';
import { UploadsService } from '../uploads/uploads.service';

@Injectable()
export class AccountService{
  constructor(@Inject(DB_POOL) private readonly db:Pool,private readonly uploads:UploadsService){}

  async profile(userId:number){
    const result=await this.db.query('SELECT id,email,name,avatar_url,role,status,auth_provider,created_at FROM users WHERE id=$1',[userId]);
    if(!result.rows[0])throw new NotFoundException('Không tìm thấy tài khoản');
    return this.mapProfile(result.rows[0]);
  }
  async updateProfile(user:SessionUser,name:string){await this.db.query('UPDATE users SET name=$1 WHERE id=$2',[name.trim(),user.id]);return this.profile(user.id)}
  async updateAvatar(user:SessionUser,avatarUrl:string){
    const previous=await this.db.query('SELECT avatar_url FROM users WHERE id=$1',[user.id]);
    await this.db.query('UPDATE users SET avatar_url=$1 WHERE id=$2',[avatarUrl,user.id]);
    await this.uploads.removeIfOrphaned(previous.rows[0]?.avatar_url);
    return this.profile(user.id);
  }
  async adminList(query:{q?:string;status?:string;role?:string;provider?:string;from?:string;to?:string;sort?:string;page?:number;limit?:number}={}){
    const page=Math.max(1,query.page||1),limit=Math.min(100,Math.max(1,query.limit||20));
    const params=[query.q?.trim()||null,query.status||null,query.role||null,query.provider||null,query.from||null,query.to||null];
    const where=`WHERE ($1::text IS NULL OR name ILIKE '%'||$1||'%' OR email ILIKE '%'||$1||'%') AND ($2::text IS NULL OR status=$2) AND ($3::text IS NULL OR role=$3) AND ($4::text IS NULL OR auth_provider=$4) AND ($5::date IS NULL OR created_at::date >= $5::date) AND ($6::date IS NULL OR created_at::date <= $6::date)`;
    const order=query.sort==='oldest'?'created_at ASC':query.sort==='login'?'last_login_at DESC':'created_at DESC';
    const [rows,count]=await Promise.all([
      this.db.query(`SELECT id,email,name,avatar_url,auth_provider,role,status,created_at,last_login_at FROM users ${where} ORDER BY ${order} LIMIT $7 OFFSET $8`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total FROM users ${where}`,params),
    ]);
    return {items:rows.rows,total:count.rows[0].total,page,limit};
  }
  async adminDetail(id:number){const result=await this.db.query('SELECT id,email,name,avatar_url,auth_provider,role,status,created_at,last_login_at FROM users WHERE id=$1',[id]);if(!result.rows[0])throw new NotFoundException('Không tìm thấy người dùng');return result.rows[0]}
  async adminUpdate(id:number,changes:{name?:string;avatarUrl?:string;status?:'active'|'disabled'},actorId:number){
    if(id===actorId&&changes.status==='disabled')throw new BadRequestException('Bạn không thể tự khóa tài khoản đang dùng');
    const previous=await this.db.query('SELECT avatar_url FROM users WHERE id=$1',[id]);
    const result=await this.db.query(`UPDATE users SET name=COALESCE($2,name),avatar_url=CASE WHEN $3::boolean THEN $4 ELSE avatar_url END,status=COALESCE($5,status) WHERE id=$1 RETURNING id,email,name,avatar_url,auth_provider,role,status,created_at,last_login_at`,[id,changes.name?.trim()||null,changes.avatarUrl!==undefined,changes.avatarUrl?.trim()||null,changes.status||null]);
    if(!result.rows[0])throw new NotFoundException('Không tìm thấy người dùng');
    if(changes.avatarUrl!==undefined)await this.uploads.removeIfOrphaned(previous.rows[0]?.avatar_url);
    return result.rows[0];
  }
  async customerCount(){return Number((await this.db.query("SELECT COUNT(*)::int total FROM users WHERE role='customer'")).rows[0].total)}
  private mapProfile(row:Record<string,unknown>){return {id:Number(row.id),email:String(row.email),name:String(row.name),avatarUrl:row.avatar_url?String(row.avatar_url):null,role:row.role,status:row.status,authProvider:row.auth_provider,createdAt:row.created_at}}
}
