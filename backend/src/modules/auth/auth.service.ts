import { BadRequestException, ConflictException, Inject, Injectable, OnApplicationBootstrap, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { sign, verify } from 'jsonwebtoken';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import type { SessionUser, UserRole } from './auth.types';

interface GoogleProfile { email: string; name: string; picture?: string }

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly googleClient: OAuth2Client;
  constructor(@Inject(DB_POOL) private readonly db: Pool, private readonly config: ConfigService) {
    this.googleClient = new OAuth2Client(this.config.get<string>('GOOGLE_CLIENT_ID'));
  }

  async onApplicationBootstrap() {
    const allowed = this.adminEmails();
    // Migrate admin accounts created by the earlier Google-only schema.
    await this.db.query(`UPDATE users SET auth_provider='google' WHERE email=ANY($1::text[]) AND password_hash IS NULL`, [allowed]);
    await this.db.query(`UPDATE users SET role='customer' WHERE role='admin' AND auth_provider='google' AND NOT email=ANY($1::text[])`, [allowed]);
    await this.db.query(`UPDATE users SET role='admin' WHERE auth_provider='google' AND password_hash IS NULL AND email=ANY($1::text[])`, [allowed]);
  }

  configInfo() { return { clientId: this.config.get<string>('GOOGLE_CLIENT_ID') || '' }; }

  async loginWithGoogle(credential: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) throw new UnauthorizedException('Chưa cấu hình GOOGLE_CLIENT_ID');
    const ticket = await this.googleClient.verifyIdToken({ idToken: credential, audience: clientId });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified) throw new UnauthorizedException('Tài khoản Google chưa được xác minh');
    if (!this.adminEmails().includes(payload.email.toLowerCase())) {
      throw new UnauthorizedException('Tài khoản Google này không được cấp quyền quản trị');
    }
    return this.upsertAdmin({ email: payload.email, name: payload.name || payload.email, picture: payload.picture });
  }

  async register(emailInput: string, name: string, password: string) {
    const email = emailInput.trim().toLowerCase();
    if (this.adminEmails().includes(email)) throw new BadRequestException('Email quản trị chỉ được đăng nhập bằng Google');
    const passwordHash = await hash(password, 12);
    try {
      const result = await this.db.query(`INSERT INTO users(email,name,password_hash,auth_provider,role,last_login_at)
        VALUES($1,$2,$3,'local','customer',NOW()) RETURNING id,email,name,avatar_url,role,status,session_version`,
        [email, name.trim(), passwordHash]);
      return this.mapUser(result.rows[0]);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Email này đã được đăng ký');
      throw error;
    }
  }

  async login(emailInput: string, password: string) {
    const email = emailInput.trim().toLowerCase();
    const result = await this.db.query(`SELECT id,email,name,avatar_url,role,status,password_hash,auth_provider,session_version FROM users WHERE email=$1`, [email]);
    const row = result.rows[0];
    if (!row?.password_hash || row.auth_provider !== 'local' || !(await compare(password, row.password_hash))) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }
    if (row.status !== 'active') throw new UnauthorizedException('Tài khoản đã bị khóa');
    await this.db.query('UPDATE users SET last_login_at=NOW() WHERE id=$1', [row.id]);
    return this.mapUser(row);
  }

  async changePassword(user:SessionUser,currentPassword:string,newPassword:string){
    const result=await this.db.query('SELECT auth_provider,password_hash FROM users WHERE id=$1',[user.id]);
    const row=result.rows[0];
    if(row?.auth_provider!=='local'||!row.password_hash)throw new BadRequestException('Tài khoản Google không sử dụng mật khẩu cục bộ');
    if(!(await compare(currentPassword,row.password_hash)))throw new UnauthorizedException('Mật khẩu hiện tại không đúng');
    if(currentPassword===newPassword)throw new BadRequestException('Mật khẩu mới phải khác mật khẩu hiện tại');
    const updated=await this.db.query(`UPDATE users SET password_hash=$1,session_version=session_version+1
      WHERE id=$2 AND password_hash=$3 RETURNING id,email,name,avatar_url,role,status,session_version`,
      [await hash(newPassword,12),user.id,row.password_hash]);
    if(!updated.rows[0])throw new UnauthorizedException('Mật khẩu hiện tại không đúng');
    return this.mapUser(updated.rows[0]);
  }

  async adminResetPassword(id:number,password:string){
    const result=await this.db.query(`UPDATE users SET password_hash=$2,session_version=session_version+1 WHERE id=$1 AND auth_provider='local' RETURNING id,email`,[id,await hash(password,12)]);
    if(!result.rows[0])throw new BadRequestException('Chỉ có thể đặt lại mật khẩu cho tài khoản nội bộ');
    return {success:true};
  }

  createToken(user: SessionUser) { return sign({ sub: user.id, v: user.sessionVersion ?? 0 }, this.secret(), { expiresIn: '7d' }); }

  async userFromToken(token: string): Promise<SessionUser> {
    try {
      const payload = verify(token, this.secret()) as { sub?: string; v?: number };
      if (!payload.sub) throw new Error('missing subject');
      const result = await this.db.query(`SELECT id,email,name,avatar_url,role,status,session_version FROM users WHERE id=$1`, [Number(payload.sub)]);
      if (!result.rows[0] || result.rows[0].status !== 'active' || (payload.v ?? 0) !== Number(result.rows[0].session_version)) throw new Error('inactive');
      return this.mapUser(result.rows[0]);
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    }
  }

  private async upsertAdmin(profile: GoogleProfile): Promise<SessionUser> {
    const email = profile.email.toLowerCase();
    const result = await this.db.query(`
      INSERT INTO users(email,name,avatar_url,role,auth_provider,last_login_at)
      VALUES($1,$2,$3,'admin','google',NOW())
      ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,
        avatar_url=COALESCE(EXCLUDED.avatar_url,users.avatar_url), role='admin',
        auth_provider='google', password_hash=NULL, last_login_at=NOW()
      RETURNING id,email,name,avatar_url,role,status,session_version`, [email, profile.name, profile.picture || null]);
    if (result.rows[0].status !== 'active') throw new UnauthorizedException('Tài khoản đã bị khóa');
    return this.mapUser(result.rows[0]);
  }

  private mapUser(row: Record<string, unknown>): SessionUser {
    return { id: Number(row.id), email: String(row.email), name: String(row.name), avatarUrl: row.avatar_url ? String(row.avatar_url) : null, role: row.role as UserRole, status: row.status as 'active' | 'disabled', sessionVersion: Number(row.session_version ?? 0) };
  }
  private adminEmails() { return (this.config.get<string>('ADMIN_EMAILS') || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean); }
  private secret() {
    const value = this.config.get<string>('SESSION_SECRET')?.trim();
    if (this.config.get<string>('NODE_ENV') === 'production' && (!value || value.length < 32)) throw new Error('SESSION_SECRET is invalid');
    return value || 'bluebook-development-secret-change-me';
  }
}
