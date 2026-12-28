const { Pool } = require('pg');

async function openDatabase(config) {
  const parsedUrl = new URL(config.databaseUrl);
  const isLocalDb = ["localhost", "127.0.0.1", "::1"].includes(parsedUrl.hostname);
  if (!isLocalDb) { parsedUrl.searchParams.delete("sslmode"); parsedUrl.searchParams.delete("uselibpqcompat"); }
  const db = new Pool({ connectionString: parsedUrl.toString(), ssl: isLocalDb ? undefined : { rejectUnauthorized: true }, options: `-c search_path=${config.schema}`, connectionTimeoutMillis: 20000, max: 8 });
  db.on('error', error => console.warn(`Idle PostgreSQL connection closed: ${error.code || error.message}`));
  try {
    await transaction(db, async client => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`mock-carrier-migrations:${config.schema}`]);
      const namespace = (await client.query('SELECT pg_get_userbyid(nspowner)=current_user AS owned FROM pg_namespace WHERE nspname=$1', [config.schema])).rows[0];
      if (namespace && !namespace.owned) throw new Error('Mock schema must be owned by the configured database role');
      if (!namespace) await client.query(`CREATE SCHEMA "${config.schema}"`);
      await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(id VARCHAR(100) PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
      if ((await client.query("SELECT id FROM schema_migrations WHERE id='001_mock_carrier'")).rowCount) return;
      await client.query(`
        CREATE TABLE mock_shipments (
          id BIGSERIAL PRIMARY KEY,external_shipment_id VARCHAR(180) NOT NULL UNIQUE,
          tracking_code VARCHAR(120) NOT NULL UNIQUE,reference_order_id INTEGER NOT NULL CHECK(reference_order_id>0),
          idempotency_key VARCHAR(180) NOT NULL UNIQUE,request_hash CHAR(64) NOT NULL,
          destination JSONB NOT NULL,cod_amount BIGINT NOT NULL CHECK(cod_amount>=0),
          status VARCHAR(30) NOT NULL CHECK(status IN('CREATED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','DELIVERY_FAILED','RETURNED')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE mock_shipment_events (
          id BIGSERIAL PRIMARY KEY,event_id UUID NOT NULL UNIQUE,
          shipment_id BIGINT NOT NULL REFERENCES mock_shipments(id) ON DELETE CASCADE,
          status VARCHAR(30) NOT NULL CHECK(status IN('CREATED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','DELIVERY_FAILED','RETURNED')),
          description VARCHAR(500) NOT NULL,occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
          delivery_state VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK(delivery_state IN('NOT_REQUIRED','PENDING','SUCCEEDED','FAILED')),
          attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),last_attempt_at TIMESTAMPTZ,
          delivered_at TIMESTAMPTZ,last_http_status INTEGER,last_error_code VARCHAR(40),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX mock_events_timeline ON mock_shipment_events(shipment_id,id);
        INSERT INTO schema_migrations(id) VALUES('001_mock_carrier');
      `);
    });
    return db;
  } catch (error) { await db.end(); throw error; }
}
async function transaction(db, work) {
  const client = await db.connect();
  try { await client.query('BEGIN'); const value = await work(client); await client.query('COMMIT'); return value; }
  catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
module.exports = { openDatabase, transaction };
