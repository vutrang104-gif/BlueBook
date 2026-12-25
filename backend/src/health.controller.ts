import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from './database/database.module';
@Controller('health')
export class HealthController {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}
  @Get() status() { return { status: 'ok', service: 'bluebook-api' }; }

  @Get('ready') async ready() {
    try {
      await this.db.query('SELECT 1');
      return { status: 'ok', service: 'bluebook-api', database: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Database is unavailable');
    }
  }
}
