import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { UploadsService } from '../uploads/uploads.service';

type AuthorInput = { name: string; bio?: string; avatarUrl?: string };

@Injectable()
export class AuthorsService {
  constructor(@Inject(DB_POOL) private readonly db: Pool,private readonly uploads:UploadsService) {}

  async search(search = '', page = 1, limit = 20, includeInactive = false) {
    const safePage = Math.max(1, page), safeLimit = Math.min(100, Math.max(1, limit));
    const query = search.trim() || null;
    const where = `WHERE ($1::text IS NULL OR a.name ILIKE '%'||$1||'%' OR a.slug ILIKE '%'||$1||'%') AND ($2::boolean OR a.is_active)`;
    const [rows, count] = await Promise.all([
      this.db.query(`SELECT a.id,a.name,a.slug,a.avatar_url,a.bio,a.is_active,a.created_at,a.updated_at,
        COUNT(DISTINCT ba.book_id)::int book_count
        FROM authors a LEFT JOIN book_authors ba ON ba.author_id=a.id ${where}
        GROUP BY a.id ORDER BY a.name COLLATE "vi-x-icu" LIMIT $3 OFFSET $4`, [query, includeInactive, safeLimit, (safePage - 1) * safeLimit]),
      this.db.query(`SELECT COUNT(*)::int total FROM authors a ${where}`, [query, includeInactive]),
    ]);
    return { items: rows.rows, total: count.rows[0].total, page: safePage, limit: safeLimit };
  }

  async adminList(search = '', status = '', page = 1, limit = 20) {
    const safePage = Math.max(1, page), safeLimit = Math.min(100, Math.max(1, limit));
    const params = [search.trim() || null, status || null];
    const where = `WHERE ($1::text IS NULL OR a.name ILIKE '%'||$1||'%' OR a.slug ILIKE '%'||$1||'%')
      AND ($2::text IS NULL OR ($2='active' AND a.is_active) OR ($2='inactive' AND NOT a.is_active))`;
    const [rows, count] = await Promise.all([
      this.db.query(`SELECT a.id,a.name,a.slug,a.avatar_url,a.bio,a.is_active,a.created_at,a.updated_at,
        COUNT(DISTINCT ba.book_id)::int book_count
        FROM authors a LEFT JOIN book_authors ba ON ba.author_id=a.id
        ${where} GROUP BY a.id ORDER BY a.name COLLATE "vi-x-icu" LIMIT $3 OFFSET $4`, [...params, safeLimit, (safePage - 1) * safeLimit]),
      this.db.query(`SELECT COUNT(*)::int total FROM authors a ${where}`, params),
    ]);
    return { items: rows.rows, total: count.rows[0].total, page: safePage, limit: safeLimit };
  }

  async detail(id: number, includeInactive = false) {
    const result = await this.db.query(`SELECT a.id,a.name,a.slug,a.avatar_url,a.bio,a.is_active,a.created_at,a.updated_at,
      COUNT(DISTINCT ba.book_id)::int book_count FROM authors a LEFT JOIN book_authors ba ON ba.author_id=a.id
      WHERE a.id=$1 AND ($2::boolean OR a.is_active) GROUP BY a.id`, [id, includeInactive]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy tác giả');
    const books = await this.db.query(`SELECT b.id,b.title,b.is_active,b.stock FROM book_authors ba JOIN books b ON b.id=ba.book_id WHERE ba.author_id=$1 AND ($2::boolean OR b.is_active) ORDER BY b.title COLLATE "vi-x-icu"`, [id, includeInactive]);
    return { ...result.rows[0], books: books.rows };
  }

  async create(input: AuthorInput) {
    const name = this.cleanName(input.name), normalized = this.normalizeName(name);
    const existing = await this.db.query('SELECT id,name,slug,avatar_url,bio,is_active,created_at,updated_at FROM authors WHERE normalized_name=$1', [normalized]);
    if (existing.rows[0]) return { ...existing.rows[0], was_existing: true };
    const slug = await this.uniqueSlug(name);
    try {
      const result = await this.db.query(`INSERT INTO authors(name,normalized_name,slug,bio,avatar_url)
        VALUES($1,$2,$3,$4,$5) RETURNING id,name,slug,avatar_url,bio,is_active,created_at,updated_at`,
      [name, normalized, slug, input.bio?.trim() || '', input.avatarUrl?.trim() || null]);
      return { ...result.rows[0], was_existing: false };
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        const raced = await this.db.query('SELECT id,name,slug,avatar_url,bio,is_active,created_at,updated_at FROM authors WHERE normalized_name=$1', [normalized]);
        if (raced.rows[0]) return { ...raced.rows[0], was_existing: true };
        throw new ConflictException('Tên tác giả đã tồn tại');
      }
      throw error;
    }
  }

  async update(id: number, input: Partial<AuthorInput>) {
    const current = await this.db.query('SELECT * FROM authors WHERE id=$1', [id]);
    if (!current.rows[0]) throw new NotFoundException('Không tìm thấy tác giả');
    const name = input.name === undefined ? current.rows[0].name : this.cleanName(input.name);
    const normalized = this.normalizeName(name);
    try {
      const result = await this.db.query(`UPDATE authors SET name=$2,normalized_name=$3,
        bio=COALESCE($4,bio),avatar_url=CASE WHEN $5::boolean THEN $6 ELSE avatar_url END,updated_at=NOW()
        WHERE id=$1 RETURNING id,name,slug,avatar_url,bio,is_active,created_at,updated_at`,
      [id, name, normalized, input.bio === undefined ? null : input.bio.trim(), input.avatarUrl !== undefined, input.avatarUrl?.trim() || null]);
      if(input.avatarUrl!==undefined)await this.uploads.removeIfOrphaned(current.rows[0].avatar_url);
      return result.rows[0];
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Tên tác giả đã tồn tại');
      throw error;
    }
  }

  async setActive(id: number, isActive: boolean) {
    const result = await this.db.query('UPDATE authors SET is_active=$2,updated_at=NOW() WHERE id=$1 RETURNING id,name,is_active', [id, isActive]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy tác giả');
    return result.rows[0];
  }

  private cleanName(value: string) {
    const name = value.trim().replace(/\s+/g, ' ').normalize('NFC');
    if (name.length < 2) throw new ConflictException('Tên tác giả phải có ít nhất 2 ký tự');
    return name;
  }
  private normalizeName(value: string) { return this.cleanName(value).toLocaleLowerCase('vi'); }
  private slugify(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 160) || 'tac-gia'; }
  private async uniqueSlug(name: string) {
    const base = this.slugify(name);
    for (let index = 0; index < 100; index += 1) {
      const slug = index ? `${base}-${index + 1}` : base;
      const exists = await this.db.query('SELECT 1 FROM authors WHERE slug=$1', [slug]);
      if (!exists.rowCount) return slug;
    }
    return `${base}-${Date.now()}`;
  }
}
