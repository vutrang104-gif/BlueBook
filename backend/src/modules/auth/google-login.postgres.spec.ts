import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { Pool } from 'pg';
import { migrations } from '../../database/migrations';
import { AuthService } from './auth.service';

test('Google login uses verified subjects and preserves database roles', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert(connectionString && ['localhost','127.0.0.1','[::1]'].includes(new URL(connectionString).hostname));
  const schema = 'google_test_' + randomBytes(8).toString('hex');
  const db = new Pool({ connectionString, options: `-c search_path=${schema}` });
  const auth = new AuthService(db, new ConfigService({
    GOOGLE_CLIENT_ID: 'test-client', ADMIN_EMAILS: 'admin@test.local,legacy@test.local,reader@test.local',
  }));
  const profile = { email: 'New@test.local', name: 'Reader', picture: 'avatar', hd: '', email_verified: true, sub: 'first' };
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ audience, idToken }: { audience: string; idToken: string }) => {
    assert.equal(audience, 'test-client');
    if (idToken !== 'valid') throw new Error('invalid signature');
    return { getPayload: () => ({ ...profile }) };
  });
  const login = () => auth.loginWithGoogle('valid');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    for (const migration of migrations) await db.query(migration.sql);
    await t.test('invalid, unverified and missing subject are rejected before writes', async () => {
      await assert.rejects(auth.loginWithGoogle('invalid'), { status: 401 });
      profile.email_verified = false;
      await assert.rejects(login(), { status: 401 });
      profile.email_verified = true;
      profile.sub = '';
      await assert.rejects(login(), { status: 401 });
      profile.sub = 'first';
      assert.equal((await db.query('SELECT * FROM users')).rowCount, 0);
    });
    await t.test('concurrent registration, repeat login, subject mismatch and changed email', async () => {
      const users = await Promise.all(Array.from({ length: 8 }, login));
      assert.equal(new Set(users.map(u => u.id)).size, 1);
      assert.equal(users[0].role, 'customer');
      assert.deepEqual((await db.query('SELECT email,name,avatar_url,google_sub,password_hash,auth_provider FROM users')).rows,
        [{ email: 'new@test.local', name: 'Reader', avatar_url: 'avatar', google_sub: 'first', password_hash: null, auth_provider: 'google' }]);
      profile.sub = 'different';
      await assert.rejects(login(), { status: 401 });
      profile.sub = 'first';
      profile.email = 'reader@test.local';
      const reader = await login();
      assert.equal(reader.id, users[0].id);
      assert.equal(reader.role, 'customer');
      await db.query("UPDATE users SET status='disabled' WHERE id=$1", [reader.id]);
      await assert.rejects(login(), { status: 401 });
    });
    await t.test('local password remains usable after email collision', async () => {
      profile.email = 'local@test.local';
      profile.sub = 'local';
      const local = await auth.register(profile.email, 'Local', 'Test-only-123');
      await assert.rejects(login(), /mật khẩu/);
      assert.equal((await auth.login(profile.email, 'Test-only-123')).id, local.id);
    });
    await t.test('legacy Google binding, new admin and subsequent demotion', async () => {
      await db.query("INSERT INTO users(email,name,auth_provider,role) VALUES('legacy@test.local','Legacy','google','admin')");
      profile.email = 'legacy@test.local';
      profile.sub = 'old-admin';
      await assert.rejects(login(), { status: 401 });
      profile.hd = 'test.local';
      assert.equal((await login()).role, 'admin');
      profile.sub = 'new-admin';
      await assert.rejects(login(), { status: 401 });
      profile.email = 'admin@test.local';
      profile.hd = '';
      await assert.rejects(login(), { status: 401 });
      profile.hd = 'test.local';
      const admin = await login();
      assert.equal(admin.role, 'admin');
      await db.query("UPDATE users SET role='customer' WHERE id=$1", [admin.id]);
      assert.equal((await login()).role, 'customer');
    });
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
