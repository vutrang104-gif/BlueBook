import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';

@Injectable()
export class CategoriesService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}
  async list() {
    const result = await this.db.query(`SELECT c.id,c.name,c.slug,c.parent_id,COUNT(b.id)::int AS book_count
      FROM categories c LEFT JOIN books b ON (b.category_id=c.id OR b.category_id IN (SELECT child.id FROM categories child WHERE child.parent_id=c.id AND child.is_active=TRUE)) AND b.is_active=TRUE
      WHERE c.is_active=TRUE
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
  async rename(id: number, nameInput: string) {
    const name = nameInput.trim().replace(/\s+/g, ' ');
    const slug = this.slugify(name);
    if (!slug) throw new BadRequestException('Tên thể loại không hợp lệ');
    try {
      const result = await this.db.query(`UPDATE categories SET name=$2,slug=$3,updated_at=NOW()
        WHERE id=$1 RETURNING id,name,slug,is_active,created_at,updated_at`, [id, name, slug]);
      if (!result.rows[0]) throw new NotFoundException('Không tìm thấy thể loại');
      return result.rows[0];
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Tên thể loại đã tồn tại');
      throw error;
    }
  }
  async setActive(id: number, isActive: boolean) {
    const result = await this.db.query(`UPDATE categories SET is_active=$2,updated_at=NOW()
      WHERE id=$1 RETURNING id,name,slug,is_active,created_at,updated_at`, [id, isActive]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy thể loại');
    return result.rows[0];
  }
  private slugify(value: string) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
  }
}
