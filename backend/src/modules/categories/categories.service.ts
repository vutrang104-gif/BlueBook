import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';

@Injectable()
export class CategoriesService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}
  async list() {
    const result = await this.db.query(`SELECT c.id,c.name,c.slug,COUNT(b.id)::int AS book_count
      FROM categories c LEFT JOIN books b ON b.category_id=c.id
      GROUP BY c.id ORDER BY c.name COLLATE "vi-x-icu" ASC`);
    return result.rows;
  }
  async create(nameInput: string) {
    const name = nameInput.trim().replace(/\s+/g, ' ');
    const slug = this.slugify(name);
    if (!slug) throw new BadRequestException('Tên thể loại không hợp lệ');
    try {
      const result = await this.db.query(`INSERT INTO categories(name,slug) VALUES($1,$2) RETURNING id,name,slug,0::int AS book_count`, [name, slug]);
      return result.rows[0];
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Tên hoặc mã thể loại đã tồn tại');
      throw error;
    }
  }
  async remove(id: number) {
    const usage = await this.db.query('SELECT COUNT(*)::int AS total FROM books WHERE category_id=$1', [id]);
    if (usage.rows[0].total > 0) throw new BadRequestException('Không thể xóa thể loại đang có sách');
    const result = await this.db.query('DELETE FROM categories WHERE id=$1 RETURNING id', [id]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy thể loại');
    return { success: true };
  }
  private slugify(value: string) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
  }
}
