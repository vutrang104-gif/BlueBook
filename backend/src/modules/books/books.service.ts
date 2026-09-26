import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { ListBooksDto } from './dto/list-books.dto';
import { SaveBookDto } from './dto/save-book.dto';

const bookSelect = `SELECT b.id,b.title,b.author,b.description,b.price::float8 AS price,b.stock,
  COALESCE((SELECT bi.url FROM book_images bi WHERE bi.book_id=b.id ORDER BY bi.sort_order,bi.id LIMIT 1),b.image_url) AS image_url,
  COALESCE((SELECT json_agg(bi.url ORDER BY bi.sort_order,bi.id) FROM book_images bi WHERE bi.book_id=b.id),'[]'::json) AS images,
  c.name AS category,c.slug AS category_slug
  FROM books b LEFT JOIN categories c ON c.id=b.category_id`;

@Injectable()
export class BooksService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}
  async list({ q, category, page = 1, limit = 24 }: ListBooksDto) {
    const where = `WHERE ($1::text IS NULL OR (b.title ILIKE '%' || $1 || '%' OR b.author ILIKE '%' || $1 || '%'))
      AND ($2::text IS NULL OR c.slug = $2)`;
    const params = [q?.trim() || null, category || null];
    const [records, count] = await Promise.all([
      this.db.query(`${bookSelect} ${where}
        ORDER BY c.name COLLATE "vi-x-icu" ASC NULLS LAST,b.title COLLATE "vi-x-icu" ASC,b.id ASC LIMIT $3 OFFSET $4`,
        [...params, limit, (page - 1) * limit]),
      this.db.query(`SELECT COUNT(*)::int AS total FROM books b LEFT JOIN categories c ON c.id=b.category_id ${where}`, params),
    ]);
    return { items: records.rows, total: count.rows[0].total, page, limit };
  }
  async detail(id: number) {
    const result = await this.db.query(`${bookSelect} WHERE b.id=$1`, [id]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy sách');
    return result.rows[0];
  }
  async create(dto: SaveBookDto) {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const categoryId = await this.categoryId(dto.categorySlug, client);
      const images = this.images(dto);
      const result = await client.query(`INSERT INTO books(title,author,description,price,stock,category_id,image_url)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [dto.title.trim(), dto.author.trim(), dto.description.trim(), dto.price, dto.stock, categoryId, images[0] || null]);
      await this.saveImages(client, result.rows[0].id, images);
      await client.query('COMMIT');
      return this.detail(result.rows[0].id);
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async update(id: number, dto: SaveBookDto) {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const categoryId = await this.categoryId(dto.categorySlug, client);
      const images = this.images(dto);
      const result = await client.query(`UPDATE books SET title=$1,author=$2,description=$3,price=$4,stock=$5,category_id=$6,image_url=$7 WHERE id=$8 RETURNING id`,
        [dto.title.trim(), dto.author.trim(), dto.description.trim(), dto.price, dto.stock, categoryId, images[0] || null, id]);
      if (!result.rows[0]) throw new NotFoundException('Không tìm thấy sách');
      await client.query('DELETE FROM book_images WHERE book_id=$1', [id]);
      await this.saveImages(client, id, images);
      await client.query('COMMIT');
      return this.detail(id);
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async remove(id: number) {
    const result = await this.db.query('DELETE FROM books WHERE id=$1 RETURNING id', [id]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy sách');
    return { success: true };
  }
  private images(dto: SaveBookDto) { return (dto.imageUrls?.length ? dto.imageUrls : dto.imageUrl ? [dto.imageUrl] : []).map(x => x.trim()).filter(Boolean); }
  private async saveImages(client: PoolClient, bookId: number, images: string[]) {
    for (const [index, url] of images.entries()) await client.query('INSERT INTO book_images(book_id,url,sort_order) VALUES($1,$2,$3)', [bookId, url, index]);
  }
  private async categoryId(slug: string, db: Pool | PoolClient = this.db) {
    const result = await db.query('SELECT id FROM categories WHERE slug=$1', [slug]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy thể loại');
    return result.rows[0].id;
  }
}
