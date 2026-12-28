import { Global, Inject, Injectable, Logger, Module, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { migrations } from './migrations';

export const DB_POOL = Symbol('DB_POOL');

@Injectable()
class DatabaseMigrationService implements OnModuleInit {
  constructor(@Inject(DB_POOL) private readonly pool: Pool, private readonly config: ConfigService) {}
  async onModuleInit() {
    const schema = this.config.get<string>('DATABASE_SCHEMA')?.trim();
    if (schema) {
      if (!/^[a-z][a-z0-9_]{0,62}$/.test(schema)) throw new Error('Invalid DATABASE_SCHEMA');
      await this.pool.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
    }
    await this.pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations(id VARCHAR(180) PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    for (const migration of migrations) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT pg_advisory_xact_lock(hashtext('bluebook_schema_migrations'))`);
        const applied = await client.query('SELECT 1 FROM schema_migrations WHERE id=$1', [migration.id]);
        if (!applied.rowCount) {
          await client.query(migration.sql);
          await client.query('INSERT INTO schema_migrations(id) VALUES($1)', [migration.id]);
        }
        await client.query('COMMIT');
      } catch (error) { await client.query('ROLLBACK'); throw error; }
      finally { client.release(); }
    }
  }
}

@Global()
@Module({
  providers: [{ provide: DB_POOL, inject: [ConfigService], useFactory: (config: ConfigService) => {
    let connectionString = config.getOrThrow<string>('DATABASE_URL');
    const host = config.get<string>('DATABASE_HOST_OVERRIDE');
    const port = config.get<string>('DATABASE_PORT_OVERRIDE');
    const schema = config.get<string>('DATABASE_SCHEMA')?.trim();
    const url = new URL(connectionString);
    if (host) url.hostname = host;
    if (port) url.port = port;
    const isLocal = ['localhost', '127.0.0.1', '::1', 'db'].includes(url.hostname);
    if (!isLocal) {
      url.searchParams.delete('sslmode');
      url.searchParams.delete('uselibpqcompat');
    }
    connectionString = url.toString();
    const pool = new Pool({
      connectionString,
      ssl: isLocal ? undefined : { rejectUnauthorized: true },
      options: schema ? `-c search_path=${schema}` : undefined,
      connectionTimeoutMillis: 20000,
    });
    const logger = new Logger(DatabaseModule.name);
    pool.on('error', error => logger.warn(`Idle PostgreSQL connection closed: ${error.message}`));
    return pool;
  } }, DatabaseMigrationService],
  exports: [DB_POOL],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}
  async onModuleDestroy() { await this.pool.end(); }
}
