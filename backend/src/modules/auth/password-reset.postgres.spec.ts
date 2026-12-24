import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { migrations } from '../../database/migrations';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';

class CapturedMail extends PasswordResetService {
  readonly sent: { recipient: string; link: URL }[] = [];
  fail = false;
  protected override async sendMail(_config: unknown, recipient: string, link: URL) {
    if (this.fail) throw new Error('Isolated SMTP failure');
    this.sent.push({ recipient, link });
  }
}

test('Password recovery: provider contract, one-time tokens, PostgreSQL and session revocation', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert(connectionString, 'Set TEST_DATABASE_URL');
  const schema = `bb_password_test_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString });
  const db = new Pool({ connectionString, options:`-c search_path=${schema}` });
  const config = new ConfigService({ NODE_ENV:'test', SESSION_SECRET:'isolated-password-recovery-test', SMTP_HOST:'qa.local', SMTP_FROM:'reset@qa.local', PASSWORD_RESET_BASE_URL:'http://localhost:5173' });
  const mail = new CapturedMail(db,config);
  const auth = new AuthService(db,config);
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    await db.query(`CREATE TABLE users(id SERIAL PRIMARY KEY,email TEXT UNIQUE,name TEXT,avatar_url TEXT,role TEXT,status TEXT DEFAULT 'active',auth_provider TEXT,password_hash TEXT,last_login_at TIMESTAMPTZ)`);
    await db.query(migrations.find(item=>item.id==='version_a_password_recovery')!.sql);
    const user = await auth.register('reader@qa.local','QA Reader','Original!1');
    const oldToken = auth.createToken(user);
    const other = await auth.register('other@qa.local','QA Other','Original!1');

    await t.test('missing SMTP fails closed and unknown email delivers nothing', async()=>{
      const unavailable = new PasswordResetService(db,new ConfigService({SMTP_HOST:'',SMTP_FROM:''}));
      await assert.rejects(unavailable.request(user.email,'test-no-mail'),/chưa khả dụng/);
      assert.deepEqual(await mail.request('unknown@qa.local','test'),{accepted:true});
      assert.equal(mail.sent.length,0);
    });
    let token = '';
    await t.test('email carries a fragment token while database stores its digest',async()=>{
      assert.deepEqual(await mail.request(user.email,'test'),{accepted:true});
      assert.equal(mail.sent[0].recipient,user.email);
      assert.equal(mail.sent[0].link.pathname,'/reset-password');
      token = new URLSearchParams(mail.sent[0].link.hash.slice(1)).get('token')!;
      assert.match(token,/^[A-Za-z0-9_-]{43}$/);
      const stored = (await db.query('SELECT token_hash FROM customer_password_resets WHERE user_id=$1',[user.id])).rows[0].token_hash;
      assert.equal(stored.length,64); assert.notEqual(stored,token);
    });
    await t.test('concurrent completion succeeds once and revokes the old session',async()=>{
      const results = await Promise.allSettled([mail.reset(token,'NewPass!1','test'),mail.reset(token,'NewPass!1','test')]);
      assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
      await assert.rejects(auth.userFromToken(oldToken),/Phiên đăng nhập/);
      await assert.rejects(auth.login(user.email,'Original!1'),/không đúng/);
      const updated = await auth.login(user.email,'NewPass!1');
      assert.equal((await auth.userFromToken(auth.createToken(updated))).id,user.id);
    });
    await t.test('expired tokens and failed delivery cannot reset an account',async()=>{
      await mail.request(other.email,'test');
      const expired = new URLSearchParams(mail.sent.at(-1)!.link.hash.slice(1)).get('token')!;
      await db.query("UPDATE customer_password_resets SET expires_at=NOW()-INTERVAL '1 minute' WHERE user_id=$1",[other.id]);
      await assert.rejects(mail.reset(expired,'NewPass!1','test'),/hết hạn/);
      mail.fail=true;
      await assert.rejects(mail.request(other.email,'test'),/chưa khả dụng/);
      assert.equal((await db.query('SELECT id FROM users WHERE id=$1 AND session_version=0',[other.id])).rowCount,1);
      assert.equal((await db.query('SELECT user_id FROM customer_password_resets WHERE user_id=$1',[other.id])).rowCount,0);
    });
  } finally { await db.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await admin.end(); }
});
