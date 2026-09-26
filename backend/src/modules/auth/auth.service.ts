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
    await this.db.query(`UPDATE users SET role='customer' WHERE role='admin' AND (NOT (email=ANY($1::text[])) OR auth_provider<>'google')`, [allowed]);
    await this.db.query(`UPDATE users SET role='admin' WHERE email=ANY($1::text[]) AND auth_provider='google'`, [allowed]);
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
        VALUES($1,$2,$3,'local','customer',NOW()) RETURNING id,email,name,avatar_url,role,status`,
        [email, name.trim(), passwordHash]);
      return this.mapUser(result.rows[0]);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Email này đã được đăng ký');
      throw error;
    }
  }

  async login(emailInput: string, password: string) {
    const email = emailInput.trim().toLowerCase();
    const result = await this.db.query(`SELECT id,email,name,avatar_url,role,status,password_hash,auth_provider FROM users WHERE email=$1`, [email]);
    const row = result.rows[0];
    if (!row?.password_hash || row.auth_provider !== 'local' || !(await compare(password, row.password_hash))) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }
    if (row.status !== 'active') throw new UnauthorizedException('Tài khoản đã bị khóa');
    await this.db.query('UPDATE users SET last_login_at=NOW() WHERE id=$1', [row.id]);
    return this.mapUser(row);
  }

  createToken(user: SessionUser) { return sign({ sub: user.id }, this.secret(), { expiresIn: '7d' }); }

  async userFromToken(token: string): Promise<SessionUser> {
    try {
      const payload = verify(token, this.secret()) as { sub?: string };
      if (!payload.sub) throw new Error('missing subject');
      const result = await this.db.query(`SELECT id,email,name,avatar_url,role,status FROM users WHERE id=$1`, [Number(payload.sub)]);
      if (!result.rows[0] || result.rows[0].status !== 'active') throw new Error('inactive');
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
      RETURNING id,email,name,avatar_url,role,status`, [email, profile.name, profile.picture || null]);
    if (result.rows[0].status !== 'active') throw new UnauthorizedException('Tài khoản đã bị khóa');
    return this.mapUser(result.rows[0]);
  }

  private mapUser(row: Record<string, unknown>): SessionUser {
    return { id: Number(row.id), email: String(row.email), name: String(row.name), avatarUrl: row.avatar_url ? String(row.avatar_url) : null, role: row.role as UserRole, status: row.status as 'active' | 'disabled' };
  }
  private adminEmails() { return (this.config.get<string>('ADMIN_EMAILS') || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean); }
  private secret() { return this.config.get<string>('SESSION_SECRET') || 'bluebook-development-secret-change-me'; }
}
