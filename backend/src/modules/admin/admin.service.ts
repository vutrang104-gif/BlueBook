import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';

@Injectable()
export class AdminService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}
  async dashboard() {
    const result = await this.db.query(`SELECT
      (SELECT COUNT(*)::int FROM users) AS users,
      (SELECT COUNT(*)::int FROM books) AS books,
      (SELECT COUNT(*)::int FROM orders WHERE status='pending') AS pending_orders,
      (SELECT COALESCE(SUM(total),0)::float8 FROM orders WHERE status IN ('approved','completed')) AS revenue`);
    return result.rows[0];
  }
  async users() {
    const result = await this.db.query(`SELECT id,email,name,avatar_url,role,status,created_at,last_login_at FROM users ORDER BY created_at DESC`);
    return result.rows;
  }
  async updateUser(id: number, changes: { status?: 'active' | 'disabled' }, actingUserId: number) {
    if (id === actingUserId && changes.status === 'disabled') throw new BadRequestException('Bạn không thể tự khóa tài khoản đang dùng');
    const current = await this.db.query('SELECT id FROM users WHERE id=$1', [id]);
    if (!current.rows[0]) throw new NotFoundException('Không tìm thấy người dùng');
    const result = await this.db.query(`UPDATE users SET status=COALESCE($1,status) WHERE id=$2
      RETURNING id,email,name,avatar_url,role,status,created_at,last_login_at`, [changes.status || null, id]);
    return result.rows[0];
  }
}
