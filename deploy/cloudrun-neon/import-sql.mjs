#!/usr/bin/env node
/**
 * Cross-platform strict-TLS SQL importer for Neon PostgreSQL using backend/node_modules/pg.
 * Works on Windows PowerShell, macOS, and Linux without requiring psql to be installed.
 *
 * Usage (PowerShell):
 *   $env:DATABASE_URL = "postgresql://..."
 *   $env:DATABASE_SCHEMA = "bluebook_prod"   # optional; omit for default public schema
 *   node deploy/cloudrun-neon/import-sql.mjs database/demo/01-catalog-demo.sql database/demo/02-promotions-demo-optional.sql
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pgPath = path.resolve(process.cwd(), 'backend', 'node_modules', 'pg');
if (!fs.existsSync(pgPath)) {
  console.error('Không tìm thấy backend/node_modules/pg. Hãy chạy "npm --prefix backend ci" trước.');
  process.exit(1);
}
const { Client } = require(pgPath);

const rawUrl = process.env.DATABASE_URL?.trim();
if (!rawUrl) {
  console.error('Thiếu biến môi trường DATABASE_URL.');
  process.exit(1);
}
const schema = process.env.DATABASE_SCHEMA?.trim() || '';
if (schema && !/^[a-z][a-z0-9_]{0,62}$/.test(schema)) {
  console.error('DATABASE_SCHEMA không hợp lệ (chỉ cho phép [a-z][a-z0-9_]{0,62}).');
  process.exit(1);
}

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Cách dùng: node deploy/cloudrun-neon/import-sql.mjs <file1.sql> [file2.sql ...]');
  process.exit(1);
}

const parsed = new URL(rawUrl);
const isLocal = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
if (!isLocal) {
  parsed.searchParams.delete('sslmode');
  parsed.searchParams.delete('uselibpqcompat');
}

const client = new Client({
  connectionString: parsed.toString(),
  ssl: isLocal ? undefined : { rejectUnauthorized: true },
  options: schema ? `-c search_path=${schema}` : undefined,
  connectionTimeoutMillis: 20000,
});

try {
  await client.connect();
  const activeSchema = (await client.query('SELECT current_schema() AS s')).rows[0].s;
  console.log(`Đã kết nối TLS nghiêm ngặt. Schema đang thao tác: ${activeSchema}`);

  for (const relPath of files) {
    const absPath = path.resolve(process.cwd(), relPath);
    const sql = fs.readFileSync(absPath, 'utf8');
    console.log(`Đang chạy ${relPath} (${sql.length} bytes)...`);
    await client.query(sql);
    console.log(`  -> Thành công: ${relPath}`);
  }
} catch (err) {
  console.error('Import thất bại:', err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
