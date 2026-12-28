#!/usr/bin/env node
/**
 * Backup/Restore helper for PostgreSQL BYTEA table `uploaded_files`.
 * Also supports migrating existing local `backend/uploads/*` files into `uploaded_files`.
 *
 * Usage (PowerShell):
 *   $env:DATABASE_URL = "postgresql://..."
 *   $env:DATABASE_SCHEMA = "bluebook_prod"   # optional
 *   node deploy/cloudrun-neon/export-import-uploads.mjs export .\backups\uploads-20261228
 *   node deploy/cloudrun-neon/export-import-uploads.mjs import .\backups\uploads-20261228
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

const EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

const [mode, targetDirArg] = process.argv.slice(2);
if (!['export', 'import'].includes(mode) || !targetDirArg) {
  console.error('Cách dùng: node deploy/cloudrun-neon/export-import-uploads.mjs <export|import> <thư_mục>');
  process.exit(1);
}

const rawUrl = process.env.DATABASE_URL?.trim();
if (!rawUrl) {
  console.error('Thiếu biến môi trường DATABASE_URL.');
  process.exit(1);
}
const schema = process.env.DATABASE_SCHEMA?.trim() || '';
if (schema && !/^[a-z][a-z0-9_]{0,62}$/.test(schema)) {
  console.error('DATABASE_SCHEMA không hợp lệ.');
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

const targetDir = path.resolve(process.cwd(), targetDirArg);

try {
  await client.connect();
  if (mode === 'export') {
    fs.mkdirSync(targetDir, { recursive: true });
    const res = await client.query('SELECT filename, mime_type, size_bytes, data, created_at FROM uploaded_files ORDER BY created_at, filename');
    const manifest = [];
    for (const row of res.rows) {
      const safeName = path.basename(row.filename);
      fs.writeFileSync(path.join(targetDir, safeName), row.data);
      manifest.push({ filename: safeName, mimeType: row.mime_type, sizeBytes: row.size_bytes, createdAt: row.created_at });
    }
    fs.writeFileSync(path.join(targetDir, 'uploads-manifest.json'), JSON.stringify({ exportedAt: new Date().toISOString(), count: manifest.length, files: manifest }, null, 2));
    console.log(`Đã sao lưu ${manifest.length} tệp ảnh từ uploaded_files vào ${targetDir}`);
  } else {
    if (!fs.existsSync(targetDir)) throw new Error(`Không tìm thấy thư mục ${targetDir}`);
    const entries = fs.readdirSync(targetDir).filter((name) => name !== '.gitkeep' && name !== 'uploads-manifest.json');
    let inserted = 0;
    let skipped = 0;
    for (const name of entries) {
      const fullPath = path.join(targetDir, name);
      if (!fs.statSync(fullPath).isFile()) continue;
      const ext = path.extname(name).toLowerCase();
      const mime = EXT_TO_MIME[ext];
      if (!mime) {
        console.warn(`Bỏ qua tệp không phải ảnh hỗ trợ: ${name}`);
        skipped++;
        continue;
      }
      const data = fs.readFileSync(fullPath);
      if (!data.length) { skipped++; continue; }
      const r = await client.query(
        `INSERT INTO uploaded_files(filename, mime_type, size_bytes, data)
         VALUES($1, $2, $3, $4)
         ON CONFLICT (filename) DO NOTHING`,
        [path.basename(name), mime, data.length, data],
      );
      if (r.rowCount) inserted++; else skipped++;
    }
    console.log(`Khôi phục/nhập ảnh hoàn tất: thêm mới ${inserted}, bỏ qua/đã có ${skipped}.`);
  }
} catch (err) {
  console.error('Thao tác thất bại:', err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
