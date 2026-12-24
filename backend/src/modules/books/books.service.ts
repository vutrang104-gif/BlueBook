import { bookAvailabilitySelect, bookBadgeSelect } from './book-availability';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { ListBooksDto } from './dto/list-books.dto';
import { SaveBookDto } from './dto/save-book.dto';
import { UploadsService } from '../uploads/uploads.service';

const authorSelect = `
  COALESCE((SELECT STRING_AGG(a.name,', ' ORDER BY a.name COLLATE "vi-x-icu") FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id),b.author) AS author,
  COALESCE((SELECT JSON_AGG(JSON_BUILD_OBJECT('id',a.id,'name',a.name,'slug',a.slug,'avatar_url',a.avatar_url,'is_active',a.is_active) ORDER BY a.name COLLATE "vi-x-icu") FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id),'[]'::json) AS authors,
  COALESCE((SELECT ARRAY_AGG(a.id ORDER BY a.name COLLATE "vi-x-icu") FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id),ARRAY[]::int[]) AS author_ids`;
const bookSelect = `SELECT b.id,b.title,${authorSelect},b.description,b.price::float8 AS price,b.stock,b.low_stock_threshold,
  b.publication_language,b.publication_pages,b.publication_format,
  COALESCE((SELECT bi.url FROM book_images bi WHERE bi.book_id=b.id ORDER BY bi.sort_order,bi.id LIMIT 1),b.image_url) AS image_url,
  COALESCE((SELECT json_agg(bi.url ORDER BY bi.sort_order,bi.id) FROM book_images bi WHERE bi.book_id=b.id),'[]'::json) AS images,
  c.name AS category,c.slug AS category_slug,b.created_at,
  ${bookBadgeSelect},
  ${bookAvailabilitySelect}
  FROM books b LEFT JOIN categories c ON c.id=b.category_id`;

@Injectable()
export class BooksService {
  constructor(@Inject(DB_POOL) private readonly db: Pool,private readonly uploads:UploadsService) {}

  async savedBooks(userId: number) {
    const result = await this.db.query(`${bookSelect}
      JOIN user_saved_books saved ON saved.book_id=b.id
      WHERE saved.user_id=$1
      ORDER BY saved.saved_at DESC,b.id DESC`, [userId]);
    return result.rows;
  }

  async saveBook(userId: number, bookId: number) {
    const book = await this.detail(bookId);
    await this.db.query(`
      INSERT INTO user_saved_books(user_id,book_id)
      VALUES($1,$2) ON CONFLICT(user_id,book_id) DO NOTHING`, [userId, bookId]);
    return book;
  }

  async removeSavedBook(userId: number, bookId: number) {
    await this.db.query('DELETE FROM user_saved_books WHERE user_id=$1 AND book_id=$2', [userId, bookId]);
  }

  async quotes(ids: number[]) {
    const unique = [...new Set(ids)];
    const result = await this.db.query(`${bookSelect} WHERE b.id=ANY($1::int[]) ORDER BY b.id`, [unique]);
    return { items: result.rows, unavailableIds: unique.filter(id => !result.rows.some(row => Number(row.id) === id)) };
  }

  async list({ q, category, belowPrice, minPrice, maxPrice, sort, page = 1, limit = 24 }: ListBooksDto) {
    const where = `WHERE b.is_active=TRUE AND c.is_active=TRUE
      AND ($1::text IS NULL OR b.title ILIKE '%'||$1||'%' OR b.author ILIKE '%'||$1||'%'
        OR c.name ILIKE '%'||$1||'%'
        OR EXISTS(SELECT 1 FROM book_authors sba JOIN authors sa ON sa.id=sba.author_id WHERE sba.book_id=b.id AND sa.name ILIKE '%'||$1||'%'))
      AND ($2::text IS NULL OR c.slug=$2 OR c.parent_id IN (SELECT parent.id FROM categories parent WHERE parent.slug=$2 AND parent.is_active=TRUE))
      AND ($3::numeric IS NULL OR b.price<$3)
      AND ($4::numeric IS NULL OR b.price >= $4)
      AND ($5::numeric IS NULL OR b.price <= $5)`;
    const params = [q?.trim() || null, category || null, belowPrice ?? null, minPrice ?? null, maxPrice ?? null];
    const sortOrders = {
      newest: 'b.created_at DESC, b.id DESC',
      bestselling: 'sales.units DESC, b.id DESC',
      price_asc: 'b.price ASC, b.id ASC',
      price_desc: 'b.price DESC, b.id ASC',
    };
    const order = sort ? sortOrders[sort] : 'c.name COLLATE "vi-x-icu" ASC NULLS LAST, b.title COLLATE "vi-x-icu" ASC, b.id ASC';
    const sales = sort === 'bestselling' ? `JOIN (
      SELECT item.book_id, SUM(item.quantity) AS units
      FROM order_items item JOIN orders placed ON placed.id=item.order_id
      WHERE placed.status='completed'
      GROUP BY item.book_id
    ) sales ON sales.book_id=b.id` : '';
    const [records, count] = await Promise.all([
      this.db.query(`${bookSelect} ${sales} ${where} ORDER BY ${order} LIMIT $6 OFFSET $7`, [...params, limit, (page - 1) * limit]),
      this.db.query(`SELECT COUNT(*)::int AS total FROM books b LEFT JOIN categories c ON c.id=b.category_id ${sales} ${where}`, params),
    ]);
    return { items: records.rows, total: count.rows[0].total, page, limit };
  }

  async adminList(query: { q?:string;category?:string;status?:string;stock?:string;sort?:string;page?:number;limit?:number } = {}) {
    const page=Math.max(1,query.page||1),limit=Math.min(100,Math.max(1,query.limit||20));
    const params=[query.q?.trim()||null,query.category||null,query.status||null,query.stock||null];
    const where=`WHERE ($1::text IS NULL OR b.title ILIKE '%'||$1||'%' OR EXISTS(SELECT 1 FROM book_authors sba JOIN authors sa ON sa.id=sba.author_id WHERE sba.book_id=b.id AND sa.name ILIKE '%'||$1||'%'))
      AND ($2::text IS NULL OR c.slug=$2) AND ($3::text IS NULL OR ($3='active' AND b.is_active) OR ($3='inactive' AND NOT b.is_active))
      AND ($4::text IS NULL OR ($4='out' AND b.stock=0) OR ($4='low' AND b.stock>0 AND b.stock<=b.low_stock_threshold) OR ($4='in_stock' AND b.stock>b.low_stock_threshold))`;
    const order=({newest:'b.created_at DESC',oldest:'b.created_at ASC',price_desc:'b.price DESC',price_asc:'b.price ASC',stock_desc:'b.stock DESC',stock_asc:'b.stock ASC'} as Record<string,string>)[query.sort||'newest']||'b.created_at DESC';
    const [rows,count]=await Promise.all([
      this.db.query(`${bookSelect} ${where} ORDER BY ${order},b.id DESC LIMIT $5 OFFSET $6`,[...params,limit,(page-1)*limit]),
      this.db.query(`SELECT COUNT(*)::int total FROM books b LEFT JOIN categories c ON c.id=b.category_id ${where}`,params),
    ]);
    return {items:rows.rows,total:count.rows[0].total,page,limit};
  }

  detail(id: number) { return this.findById(id, false); }

  async related(id:number) {
    const reference=await this.db.query(`SELECT b.id FROM books b JOIN categories c ON c.id=b.category_id WHERE b.id=$1 AND b.is_active=TRUE AND c.is_active=TRUE`,[id]);
    if(!reference.rows[0]) throw new NotFoundException('Không tìm thấy sách');
    const result=await this.db.query(`
      WITH reference AS (
        SELECT b.id,b.category_id FROM books b WHERE b.id=$1
      ), reference_authors AS (
        SELECT author_id FROM book_authors WHERE book_id=$1
      ), sales AS (
        SELECT oi.book_id,SUM(oi.quantity)::int completed_sales_count
        FROM order_items oi JOIN orders o ON o.id=oi.order_id
        WHERE o.status='completed' AND oi.book_id IS NOT NULL GROUP BY oi.book_id
      ), ratings AS (
        SELECT book_id,AVG(rating)::float8 average_rating,COUNT(*)::int review_count
        FROM reviews WHERE NOT is_hidden GROUP BY book_id
      ), candidates AS (
        SELECT b.id,
          (CASE WHEN EXISTS(SELECT 1 FROM book_authors ba JOIN reference_authors ra ON ra.author_id=ba.author_id WHERE ba.book_id=b.id) THEN 2 ELSE 0 END
           + CASE WHEN b.category_id=r.category_id THEN 1 ELSE 0 END) relevance_score
        FROM books b CROSS JOIN reference r JOIN categories c ON c.id=b.category_id
        WHERE b.id<>r.id AND b.is_active=TRUE AND c.is_active=TRUE
      )
      SELECT b.id,b.title,${authorSelect},b.description,b.price::float8 price,b.stock,b.low_stock_threshold,
        COALESCE((SELECT bi.url FROM book_images bi WHERE bi.book_id=b.id ORDER BY bi.sort_order,bi.id LIMIT 1),b.image_url) image_url,
        COALESCE((SELECT json_agg(bi.url ORDER BY bi.sort_order,bi.id) FROM book_images bi WHERE bi.book_id=b.id),'[]'::json) images,
        c.name category,c.slug category_slug,b.created_at,${bookBadgeSelect},${bookAvailabilitySelect},x.relevance_score,
        COALESCE(s.completed_sales_count,0) completed_sales_count,COALESCE(rt.average_rating,0) average_rating,COALESCE(rt.review_count,0) review_count
      FROM candidates x JOIN books b ON b.id=x.id JOIN categories c ON c.id=b.category_id
      LEFT JOIN sales s ON s.book_id=b.id LEFT JOIN ratings rt ON rt.book_id=b.id
      WHERE x.relevance_score>0
      ORDER BY x.relevance_score DESC,COALESCE(s.completed_sales_count,0) DESC,COALESCE(rt.average_rating,0) DESC,b.id ASC
      LIMIT 5`,[id]);
    return result.rows;
  }

  async create(dto: SaveBookDto) {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const categoryId = await this.categoryId(dto.categorySlug, client);
      const authors = await this.authorRows(dto.authorIds, client);
      const images = this.images(dto);
      const legacyAuthor = authors.map(author => author.name).join(', ');
      const result = await client.query(`INSERT INTO books(title,author,description,price,category_id,image_url,publication_language,publication_pages,publication_format)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [dto.title.trim(), legacyAuthor, dto.description.trim(), dto.price,
        categoryId, images[0] || null, dto.publicationLanguage?.trim() || null, dto.publicationPages ?? null, dto.publicationFormat?.trim() || null]);
      await this.saveAuthors(client, result.rows[0].id, dto.authorIds);
      await this.saveImages(client, result.rows[0].id, images);
      await client.query('COMMIT');
      return this.findById(result.rows[0].id, true);
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }

  async update(id: number, dto: SaveBookDto) {
    const client = await this.db.connect();
    let removedImages:string[]=[];
    try {
      await client.query('BEGIN');
      const previous=await client.query(`SELECT image_url url FROM books WHERE id=$1 UNION SELECT url FROM book_images WHERE book_id=$1`,[id]);
      const categoryId = await this.categoryId(dto.categorySlug, client);
      const authors = await this.authorRows(dto.authorIds, client, id);
      const images = this.images(dto);
      const legacyAuthor = authors.map(author => author.name).join(', ');
      const result = await client.query(`UPDATE books SET title=$1,author=$2,description=$3,price=$4,category_id=$5,image_url=$6,
        publication_language=CASE WHEN $8 THEN $9 ELSE publication_language END,
        publication_pages=CASE WHEN $10 THEN $11 ELSE publication_pages END,
        publication_format=CASE WHEN $12 THEN $13 ELSE publication_format END
        WHERE id=$7 RETURNING id`, [
        dto.title.trim(), legacyAuthor, dto.description.trim(), dto.price, categoryId, images[0] || null, id,
        dto.publicationLanguage !== undefined, dto.publicationLanguage?.trim() || null,
        dto.publicationPages !== undefined, dto.publicationPages ?? null,
        dto.publicationFormat !== undefined, dto.publicationFormat?.trim() || null,
      ]);
      if (!result.rows[0]) throw new NotFoundException('Không tìm thấy sách');
      await client.query('DELETE FROM book_authors WHERE book_id=$1', [id]);
      await this.saveAuthors(client, id, dto.authorIds);
      await client.query('DELETE FROM book_images WHERE book_id=$1', [id]);
      await this.saveImages(client, id, images);
      await client.query('COMMIT');
      removedImages=previous.rows.map(row=>row.url).filter((url:string)=>url&&!images.includes(url));
      await this.uploads.removeOrphaned(removedImages);
      return this.findById(id, true);
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }

  async setActive(id: number, isActive: boolean) {
    const result = await this.db.query('UPDATE books SET is_active=$2 WHERE id=$1 RETURNING id,is_active', [id, isActive]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy sách');
    return result.rows[0];
  }

  private async findById(id: number, includeInactive: boolean) {
    const result = await this.db.query(`${bookSelect} WHERE b.id=$1 AND ($2::boolean OR (b.is_active=TRUE AND c.is_active=TRUE))`, [id, includeInactive]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy sách');
    return result.rows[0];
  }
  private images(dto: SaveBookDto) { return (dto.imageUrls?.length ? dto.imageUrls : dto.imageUrl ? [dto.imageUrl] : []).map(value => value.trim()).filter(Boolean); }
  private async authorRows(ids: number[], db: PoolClient, bookId?: number) {
    const uniqueIds = [...new Set(ids)];
    if (!uniqueIds.length) throw new BadRequestException('Vui lòng chọn ít nhất một tác giả');
    const result = await db.query(`SELECT id,name,is_active FROM authors a WHERE id=ANY($1::int[])
      AND (a.is_active OR ($2::int IS NOT NULL AND EXISTS(SELECT 1 FROM book_authors ba WHERE ba.book_id=$2 AND ba.author_id=a.id)))
      ORDER BY a.name COLLATE "vi-x-icu"`, [uniqueIds, bookId || null]);
    if (result.rows.length !== uniqueIds.length) throw new BadRequestException('Một hoặc nhiều tác giả không tồn tại hoặc đã được lưu trữ');
    return result.rows as { id: number; name: string }[];
  }
  private async saveAuthors(client: PoolClient, bookId: number, ids: number[]) {
    for (const authorId of [...new Set(ids)]) await client.query('INSERT INTO book_authors(book_id,author_id) VALUES($1,$2)', [bookId, authorId]);
  }
  private async saveImages(client: PoolClient, bookId: number, images: string[]) {
    for (const [index, url] of images.entries()) await client.query('INSERT INTO book_images(book_id,url,sort_order) VALUES($1,$2,$3)', [bookId, url, index]);
  }
  private async categoryId(slug: string, db: Pool | PoolClient = this.db) {
    const result = await db.query('SELECT id FROM categories WHERE slug=$1 AND is_active=TRUE', [slug]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy thể loại');
    return result.rows[0].id;
  }
}
