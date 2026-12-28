import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { Pool } from 'pg';
import { migrations } from '../../database/migrations';
import { AccountController } from '../account/account.controller';
import { AuthService } from './auth.service';

test('password changes rotate the current cookie and revoke old sessions; admin reset revokes all', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert(connectionString, 'Set TEST_DATABASE_URL to an isolated local QA database');
  assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const schema = `bb_password_change_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString });
  const db = new Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    for (const migration of migrations) await db.query(migration.sql);
    const auth = new AuthService(db,new ConfigService({NODE_ENV:'test',SESSION_SECRET:randomBytes(32).toString('hex'),ADMIN_EMAILS:''}));
    const user = await auth.register('password-change@qa.local','QA Reader','Original@123');
    const oldToken = auth.createToken(user);
    const controller = new AccountController(null as any,auth,null as any);
    let cookie = '';
    const response = {cookie(name: string, value: string, options: Record<string,unknown>) {
      assert.equal(name,'bluebook_session');
      assert.equal(options.httpOnly,true);
      assert.equal(options.sameSite,'lax');
      assert.equal(options.path,'/');
      assert.equal(options.maxAge,7*24*60*60*1000);
      cookie = value;
    }} as Response;
    await t.test('a failed password check neither issues a cookie nor revokes a valid session',async()=>{
      await assert.rejects(controller.changePassword(user,{currentPassword:'Wrong@123',newPassword:'Changed@123'},response));
      assert.equal(cookie,'');
      assert.equal((await auth.userFromToken(oldToken)).sessionVersion,0);
    });
    await t.test('successful change rotates the cookie using the persisted version and preserves the response body',async()=>{
      assert.deepEqual(await controller.changePassword(user,{currentPassword:'Original@123',newPassword:'Changed@123'},response),{success:true});
      assert(cookie);
      assert.notEqual(cookie,oldToken);
      await assert.rejects(auth.userFromToken(oldToken));
      assert.equal((await auth.userFromToken(cookie)).sessionVersion,1);
      await assert.rejects(auth.login(user.email,'Original@123'));
      assert.equal((await auth.login(user.email,'Changed@123')).sessionVersion,1);
    });
    await t.test('admin reset invalidates the newly issued current cookie as well',async()=>{
      assert.deepEqual(await auth.adminResetPassword(user.id,'AdminReset@123'),{success:true});
      await assert.rejects(auth.userFromToken(oldToken));
      await assert.rejects(auth.userFromToken(cookie));
      assert.equal((await auth.login(user.email,'AdminReset@123')).sessionVersion,2);
    });
    await t.test('concurrent changes using the same old password cannot overwrite each other',async()=>{
      const results=await Promise.allSettled([
        auth.changePassword(user,'AdminReset@123','ConcurrentA@123'),
        auth.changePassword(user,'AdminReset@123','ConcurrentB@123'),
      ]);
      assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
      assert.equal(results.filter(result=>result.status==='rejected').length,1);
      const saved=(await db.query('SELECT session_version FROM users WHERE id=$1',[user.id])).rows[0];
      assert.equal(saved.session_version,3);
    });
  } finally {
    await db.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
});
