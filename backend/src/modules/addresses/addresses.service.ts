import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';

@Injectable()
export class AddressesService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}

  async list(userId: number) {
    const result = await this.db.query('SELECT * FROM user_addresses WHERE user_id=$1 ORDER BY is_default DESC,created_at ASC', [userId]);
    return result.rows.map(row => this.map(row));
  }

  async create(userId: number, dto: CreateAddressDto) {
    return this.transaction(async client => {
      await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [userId]);
      const current = await client.query('SELECT id FROM user_addresses WHERE user_id=$1 FOR UPDATE', [userId]);
      const makeDefault = current.rowCount === 0 || Boolean(dto.isDefault);
      if (makeDefault) await client.query('UPDATE user_addresses SET is_default=FALSE,updated_at=NOW() WHERE user_id=$1', [userId]);
      const result = await client.query(`INSERT INTO user_addresses(user_id,recipient_name,phone,address_line,ward,district,province,note,is_default)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, [userId, dto.recipientName.trim(), dto.phone.trim(), dto.addressLine.trim(), dto.ward?.trim() || '', dto.district?.trim() || '', dto.province?.trim() || '', dto.note?.trim() || '', makeDefault]);
      return this.map(result.rows[0]);
    });
  }

  async update(userId: number, id: number, dto: UpdateAddressDto) {
    return this.transaction(async client => {
      const current = await this.owned(client, userId, id, true);
      if (dto.isDefault) await client.query('UPDATE user_addresses SET is_default=FALSE,updated_at=NOW() WHERE user_id=$1', [userId]);
      const result = await client.query(`UPDATE user_addresses SET
        recipient_name=$1,phone=$2,address_line=$3,ward=$4,district=$5,province=$6,note=$7,
        is_default=$8,updated_at=NOW() WHERE id=$9 AND user_id=$10 RETURNING *`, [
        dto.recipientName?.trim() ?? current.recipient_name, dto.phone?.trim() ?? current.phone,
        dto.addressLine?.trim() ?? current.address_line, dto.ward?.trim() ?? current.ward,
        dto.district?.trim() ?? current.district, dto.province?.trim() ?? current.province,
        dto.note?.trim() ?? current.note, dto.isDefault ? true : current.is_default, id, userId,
      ]);
      return this.map(result.rows[0]);
    });
  }

  async setDefault(userId: number, id: number) {
    return this.transaction(async client => {
      await this.owned(client, userId, id, true);
      await client.query('UPDATE user_addresses SET is_default=FALSE,updated_at=NOW() WHERE user_id=$1', [userId]);
      const result = await client.query('UPDATE user_addresses SET is_default=TRUE,updated_at=NOW() WHERE id=$1 AND user_id=$2 RETURNING *', [id, userId]);
      return this.map(result.rows[0]);
    });
  }

  async remove(userId: number, id: number) {
    return this.transaction(async client => {
      const current = await this.owned(client, userId, id, true);
      await client.query('DELETE FROM user_addresses WHERE id=$1 AND user_id=$2', [id, userId]);
      if (current.is_default) await client.query(`UPDATE user_addresses SET is_default=TRUE,updated_at=NOW()
        WHERE id=(SELECT id FROM user_addresses WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1)`, [userId]);
      return { success: true };
    });
  }

  async findOwned(userId: number, id: number, db:Pool|PoolClient=this.db) { return this.map(await this.owned(db, userId, id)); }

  async findForCheckout(userId: number, id: number, db: Pool | PoolClient = this.db) {
    const result = await db.query('SELECT * FROM user_addresses WHERE id=$1', [id]);
    const row = result.rows[0];
    if (!row)
      throw new BadRequestException({
        code: 'SHIPPING_ADDRESS_INVALID',
        message: 'Địa chỉ giao hàng không tồn tại hoặc không còn khả dụng.',
      });
    if (Number(row.user_id) !== userId)
      throw new BadRequestException({
        code: 'SHIPPING_ADDRESS_NOT_OWNED',
        message: 'Địa chỉ giao hàng không thuộc tài khoản của bạn.',
      });
    const address = this.map(row);
    if (!address.recipientName.trim() || !address.phone.trim() || !address.addressLine.trim())
      throw new BadRequestException({
        code: 'SHIPPING_ADDRESS_INVALID',
        message: 'Địa chỉ giao hàng chưa có đủ thông tin bắt buộc.',
      });
    return address;
  }

  private async owned(db: Pool | PoolClient, userId: number, id: number, lock = false) {
    const result = await db.query(`SELECT * FROM user_addresses WHERE id=$1 AND user_id=$2${lock ? ' FOR UPDATE' : ''}`, [id, userId]);
    if (!result.rows[0]) throw new NotFoundException('Không tìm thấy địa chỉ');
    return result.rows[0];
  }

  private async transaction<T>(work: (client: PoolClient) => Promise<T>) {
    const client = await this.db.connect();
    try { await client.query('BEGIN'); const value = await work(client); await client.query('COMMIT'); return value; }
    catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }

  private map(row: Record<string, unknown>) {
    return {
      id: Number(row.id), recipientName: String(row.recipient_name), phone: String(row.phone),
      addressLine: String(row.address_line), ward: String(row.ward || ''), district: String(row.district || ''),
      province: String(row.province || ''), note: String(row.note || ''), isDefault: Boolean(row.is_default),
      createdAt: row.created_at, updatedAt: row.updated_at,
    };
  }
}
