import { Inject, Injectable, Logger } from '@nestjs/common';
import { basename } from 'path';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { generateUploadFilename } from './upload.config';

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}

  async saveFile(file: Express.Multer.File) {
    const filename = generateUploadFilename(file.mimetype);
    await this.db.query(
      `INSERT INTO uploaded_files(filename, mime_type, size_bytes, data) VALUES($1, $2, $3, $4)`,
      [filename, file.mimetype, file.size, file.buffer],
    );
    return { url: `/api/uploads/${filename}`, filename, name: file.originalname, size: file.size, type: file.mimetype };
  }

  async readFile(filename: string): Promise<{ mime_type: string; size_bytes: number; data: Buffer } | null> {
    if (!filename || basename(filename) !== filename) return null;
    const res = await this.db.query(
      `SELECT mime_type, size_bytes, data FROM uploaded_files WHERE filename=$1`,
      [filename],
    );
    return res.rows[0] || null;
  }

  async removeIfOrphaned(url: string | null | undefined) {
    const file = this.localFilename(url);
    if (!file) return;
    try {
      const referenced = await this.db.query(`SELECT EXISTS(
        SELECT 1 FROM books WHERE image_url=$1 UNION ALL SELECT 1 FROM book_images WHERE url=$1
        UNION ALL SELECT 1 FROM authors WHERE avatar_url=$1 UNION ALL SELECT 1 FROM users WHERE avatar_url=$1
      ) used`, [url]);
      if (referenced.rows[0].used) return;
      await this.db.query(`DELETE FROM uploaded_files WHERE filename=$1`, [file]);
    } catch {
      this.logger.warn(`Không thể dọn ảnh mồ côi ${file}`);
    }
  }

  async removeOrphaned(urls: (string | null | undefined)[]) {
    for (const url of [...new Set(urls.filter(Boolean))]) await this.removeIfOrphaned(url);
  }

  private localFilename(url: string | null | undefined) {
    if (!url?.startsWith('/api/uploads/')) return null;
    const candidate = url.slice('/api/uploads/'.length);
    return candidate && basename(candidate) === candidate ? candidate : null;
  }
}
