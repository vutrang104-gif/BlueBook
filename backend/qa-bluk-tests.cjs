const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
require('ts-node/register');
const { Pool } = require('pg');
const { migrations } = require('./src/database/migrations');
const env = require('dotenv').parse(fs.readFileSync(path.join(__dirname, '.env')));
const url = new URL(process.env.TEST_DATABASE_URL || env.DATABASE_URL);
if (!process.env.TEST_DATABASE_URL && url.pathname === '/bluebook') url.pathname = '/bluebook_preview';
if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) throw new Error('Tests require a local database');
const schema = `bb_bluk_regression_${randomBytes(8).toString('hex')}`;
const admin = new Pool({ connectionString: url.toString() });
const testUrl = url.toString();
url.searchParams.set('options', `-c search_path=${schema}`);
const db = new Pool({ connectionString: url.toString() });
const files = process.argv.slice(2);
const discover = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(x => x.isDirectory() ? discover(path.join(dir, x.name)) : x.name.endsWith('.spec.ts') ? [path.join(dir, x.name)] : []);
(async () => {
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    for (const migration of migrations) await db.query(migration.sql);
    const child = spawn(process.execPath, ['--test', '--test-concurrency=1', '-r', 'ts-node/register', ...(files.length ? files : discover('src'))], {
      cwd: __dirname, windowsHide: true, stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: url.toString(), TEST_DATABASE_URL: testUrl },
    });
    process.exitCode = await new Promise(resolve => child.on('exit', resolve));
  } finally { await db.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await admin.end(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
