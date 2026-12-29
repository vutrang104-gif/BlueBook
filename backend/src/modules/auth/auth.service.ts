import { BadRequestException, ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { sign, verify } from 'jsonwebtoken';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import type { SessionUser, UserRole } from './auth.types';

@Injectable()
export class AuthService {
  private readonly googleClient: OAuth2Client;
  constructor(@Inject(DB_POOL) private readonly db: Pool, private readonly config: ConfigService) {
    this.googleClient = new OAuth2Client(this.config.get<string>('GOOGLE_CLIENT_ID'));
  }

  configInfo() { return { clientId: this.config.get<string>('GOOGLE_CLIENT_ID') || '' }; }

  async loginWithGoogle(credential: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) throw new UnauthorizedException('Chưa cấu hình GOOGLE_CLIENT_ID');
    let payload;
    try {
      const ticket = await this.googleClient.verifyIdToken({ idToken: credential, audience: clientId });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Token Google không hợp lệ hoặc đã hết hạn');
    }
    const email = payload?.email?.trim().toLowerCase();
    if (!email || payload?.email_verified !== true || typeof payload.sub !== 'string' || !payload.sub.trim()) {
      throw new UnauthorizedException('Tài khoản Google chưa được xác minh');
    }
    const sub = payload.sub;
    const allowedAdmin = this.adminEmails().includes(email);
    // A verified third-party email can change owners outside Google's control.
    const googleHosted = email.endsWith('@gmail.com') || Boolean(payload.hd);
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      // Unique email and subject serialize concurrent first logins, including local registration.
      const created = await client.query(`INSERT INTO users(email,name,avatar_url,google_sub,auth_provider,password_hash,role,last_login_at)
        SELECT $1::text,$2,$3,$4,'google',NULL,$5,NOW()
        WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email)=$1 OR google_sub=$4)
        ON CONFLICT DO NOTHING RETURNING id,email,name,avatar_url,role,status,session_version`,
        [email, (payload.name?.trim() || email).slice(0,180), payload.picture || null, sub, allowedAdmin ? 'admin' : 'customer']);
      let row = created.rows[0];
      if (row && allowedAdmin && !googleHosted) {
        throw new UnauthorizedException('Vui lòng liên hệ quản trị viên để xác minh email quản trị');
      }
      if (!row) {
        const existing = await client.query(`SELECT id,role,status,google_sub,auth_provider,password_hash IS NOT NULL AS has_password
          FROM users WHERE google_sub=$1 OR lower(email)=$2 ORDER BY id FOR UPDATE`, [sub,email]);
        if (existing.rows.some(user => user.has_password || user.auth_provider !== 'google')) {
          throw new ConflictException('Email này đã đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng email và mật khẩu.');
        }
        row = existing.rows[0];
        if (existing.rowCount !== 1 || (row.google_sub !== null && row.google_sub !== sub)) {
          throw new UnauthorizedException('Danh tính Google không khớp với tài khoản');
        }
        if (row.status !== 'active') throw new UnauthorizedException('Tài khoản đã bị khóa');
        // Legacy Google admins have no subject. Require the original allowlist for first binding.
        if (row.google_sub === null && (!googleHosted || (row.role === 'admin' && !allowedAdmin))) {
          throw new UnauthorizedException('Vui lòng liên hệ quản trị viên để xác minh tài khoản Google');
        }
        const updated = await client.query(`UPDATE users SET google_sub=$2,email=$3,last_login_at=NOW()
          WHERE id=$1 RETURNING id,email,name,avatar_url,role,status,session_version`, [row.id,sub,email]);
        row = updated.rows[0];
      }
      await client.query('COMMIT');
      return this.mapUser(row);
    } catch (error) {
      await client.query('ROLLBACK');
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Danh tính Google đã được sử dụng');
      throw error;
    } finally {
      client.release();
    }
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
