import { BadRequestException, HttpException, HttpStatus, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { hash } from 'bcryptjs';
import { createTransport } from 'nodemailer';
import type { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const unavailable = () => new ServiceUnavailableException('Tính năng gửi email đặt lại mật khẩu hiện chưa khả dụng.');
const invalidToken = () => new BadRequestException('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
type MailConfig = { host: string; from: string; port: number; user?: string; pass?: string; url: URL };

@Injectable()
export class PasswordResetService {
  constructor(@Inject(DB_POOL) private readonly db: Pool, private readonly config: ConfigService) {}

  private mailConfig(): MailConfig {
    const host = this.config.get<string>('SMTP_HOST')?.trim();
    const from = this.config.get<string>('SMTP_FROM')?.trim();
    const port = Number(this.config.get<string>('SMTP_PORT') || 587);
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');
    const origin = this.config.get<string>('PASSWORD_RESET_BASE_URL') || this.config.get<string>('FRONTEND_ORIGIN');
    if (!host || !from || !origin || !Number.isInteger(port) || port < 1 || port > 65535 || !!user !== !!pass) throw unavailable();
    let url: URL;
    try { url = new URL(origin); } catch { throw unavailable(); }
    if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname) && this.config.get<string>('NODE_ENV') !== 'production'))) throw unavailable();
    return { host, from, port, user, pass, url };
  }

  private async takeLimit(key: string, maximum: number) {
    const result = await this.db.query(`INSERT INTO password_reset_limits(key_hash,window_start,attempts)
      VALUES($1,NOW(),1) ON CONFLICT(key_hash) DO UPDATE SET
        attempts=CASE WHEN password_reset_limits.window_start<NOW()-INTERVAL '15 minutes' THEN 1 ELSE password_reset_limits.attempts+1 END,
        window_start=CASE WHEN password_reset_limits.window_start<NOW()-INTERVAL '15 minutes' THEN NOW() ELSE password_reset_limits.window_start END
      WHERE password_reset_limits.window_start<NOW()-INTERVAL '15 minutes' OR password_reset_limits.attempts<$2
      RETURNING attempts`, [digest(key),maximum]);
    return result.rowCount === 1;
  }

  async request(emailInput: string, ip: string) {
    const mail = this.mailConfig();
    const email = emailInput.trim().toLowerCase();
    if (!(await this.takeLimit(`request-ip:${ip}`,20))) throw new HttpException('Vui lòng thử lại sau 15 phút.',HttpStatus.TOO_MANY_REQUESTS);
    if (!(await this.takeLimit(`request-email:${email}`,3))) return { accepted: true };
    await this.db.query("DELETE FROM password_reset_limits WHERE window_start<NOW()-INTERVAL '1 day'");
    const token = randomBytes(32).toString('base64url');
    const tokenHash = digest(token);
    const client = await this.db.connect();
    let recipient: string | undefined;
    try {
      await client.query('BEGIN');
      const row = (await client.query(`SELECT id,email,password_hash FROM users
        WHERE email=$1 AND role='customer' AND auth_provider='local' AND status='active' AND password_hash IS NOT NULL FOR UPDATE`,[email])).rows[0];
      if (row) {
        await client.query(`INSERT INTO customer_password_resets(user_id,token_hash,credential_hash,expires_at)
          VALUES($1,$2,$3,NOW()+INTERVAL '30 minutes') ON CONFLICT(user_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,credential_hash=EXCLUDED.credential_hash,expires_at=EXCLUDED.expires_at`,
          [row.id,tokenHash,digest(row.password_hash)]);
        recipient = row.email;
      }
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
    if (!recipient) return { accepted: true };
    const link = new URL('/reset-password', mail.url);
    link.hash = `token=${token}`;
    try {
      await this.sendMail(mail,recipient,link);
    } catch {
      await this.db.query('DELETE FROM customer_password_resets WHERE token_hash=$1',[tokenHash]);
      throw unavailable();
    }
    return { accepted: true };
  }

  protected async sendMail(mail: MailConfig, recipient: string, link: URL) {
    const transport = createTransport({ host:mail.host,port:mail.port,secure:mail.port===465,requireTLS:mail.port!==465,
      auth:mail.user&&mail.pass?{user:mail.user,pass:mail.pass}:undefined,connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000 });
    try {
      const result = await transport.sendMail({ from:mail.from,to:recipient,subject:'Bluebook – Đặt lại mật khẩu',
        text:`Mở liên kết sau để đặt lại mật khẩu Bluebook. Liên kết chỉ dùng một lần và hết hạn sau 30 phút.\n\n${link.href}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.` });
      if (!result.accepted.length) throw new Error('SMTP did not accept recipient');
    } finally { transport.close(); }
  }

  async reset(token: string, password: string, ip: string) {
    if (!(await this.takeLimit(`reset-ip:${ip}`,20))) throw new HttpException('Vui lòng thử lại sau 15 phút.',HttpStatus.TOO_MANY_REQUESTS);
    const tokenHash = digest(token);
    const candidate = (await this.db.query('SELECT user_id FROM customer_password_resets WHERE token_hash=$1 AND expires_at>NOW()',[tokenHash])).rows[0];
    if (!candidate) throw invalidToken();
    const passwordHash = await hash(password,12);
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const row = (await client.query(`SELECT password_hash FROM users WHERE id=$1 AND role='customer' AND auth_provider='local' AND status='active' FOR UPDATE`,[candidate.user_id])).rows[0];
      const reset = (await client.query('SELECT credential_hash FROM customer_password_resets WHERE user_id=$1 AND token_hash=$2 AND expires_at>NOW() FOR UPDATE',[candidate.user_id,tokenHash])).rows[0];
      if (!row?.password_hash || !reset || reset.credential_hash !== digest(row.password_hash)) throw invalidToken();
      await client.query('UPDATE users SET password_hash=$2,session_version=session_version+1 WHERE id=$1',[candidate.user_id,passwordHash]);
      await client.query('DELETE FROM customer_password_resets WHERE user_id=$1',[candidate.user_id]);
      await client.query('COMMIT');
      return { success:true };
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
}
