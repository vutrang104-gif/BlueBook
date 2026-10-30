const { randomUUID } = require('node:crypto');
const { transaction } = require('./database.cjs');
const { ApiError, text, normalizeCreate, normalizeStatus, assertTransition, hashRequest } = require('./domain.cjs');

class CarrierService {
  constructor(db, config) { this.db = db; this.config = config; }

  async create(body, idempotencyKey) {
    const key = text(idempotencyKey, 'Idempotency-Key', 180, true), input = normalizeCreate(body), hash = hashRequest(input);
    return transaction(this.db, async client => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))', ['mock-carrier-create', key]);
      let row = (await client.query('SELECT * FROM mock_shipments WHERE idempotency_key=$1', [key])).rows[0];
      if (row && row.request_hash !== hash) throw new ApiError(409, 'Idempotency key already used for another request');
      if (!row) {
        row = (await client.query(`INSERT INTO mock_shipments(external_shipment_id,tracking_code,reference_order_id,idempotency_key,request_hash,destination,cod_amount,status)
          VALUES($1,$2,$3,$4,$5,$6,$7,'CREATED') RETURNING *`, [`MC-${randomUUID()}`, `BB-${randomUUID().replaceAll('-', '').toUpperCase()}`, input.orderId, key, hash, input.destination, input.codAmount])).rows[0];
        await client.query(`INSERT INTO mock_shipment_events(event_id,shipment_id,status,description,occurred_at,delivery_state) VALUES($1,$2,'CREATED','Shipment created',$3,'NOT_REQUIRED')`, [randomUUID(), row.id, row.created_at]);
      }
      // Immutable creation receipt, even when replayed after physical status advances.
      return { externalShipmentId: row.external_shipment_id, trackingCode: row.tracking_code, status: 'CREATED', occurredAt: row.created_at };
    });
  }

  async shipment(client, trackingCode, lock = false) {
    const row = (await client.query(`SELECT * FROM mock_shipments WHERE tracking_code=$1${lock ? ' FOR UPDATE' : ''}`, [trackingCode])).rows[0];
    if (!row) throw new ApiError(404, 'Shipment not found');
    return row;
  }

  async read(trackingCode) {
    // A consistent view of physical status and its event timeline.
    return transaction(this.db, async client => {
      await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const row = await this.shipment(client, trackingCode);
      const events = (await client.query(`SELECT event_id AS "eventId",status,description,occurred_at AS "occurredAt",delivery_state AS "deliveryState",attempts,
        last_attempt_at AS "lastAttemptAt",delivered_at AS "deliveredAt",last_http_status AS "lastHttpStatus",last_error_code AS "lastErrorCode"
        FROM mock_shipment_events WHERE shipment_id=$1 ORDER BY id`, [row.id])).rows;
      return { externalShipmentId: row.external_shipment_id, trackingCode: row.tracking_code, orderId: row.reference_order_id,
        codAmount: Number(row.cod_amount), destination: row.destination, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at, events };
    });
  }

  async changeStatus(trackingCode, body) {
    const input = normalizeStatus(body);
    const eventId = await transaction(this.db, async client => {
      const shipment = await this.shipment(client, trackingCode, true);
      assertTransition(shipment.status, input.status);
      await client.query('UPDATE mock_shipments SET status=$2,updated_at=clock_timestamp() WHERE id=$1', [shipment.id, input.status]);
      const id = randomUUID();
      await client.query('INSERT INTO mock_shipment_events(event_id,shipment_id,status,description) VALUES($1,$2,$3,$4)', [id, shipment.id, input.status, input.description]);
      return id;
    });
    // Delivery is deliberately after the physical state transaction has committed.
    const delivery = await this.deliver(trackingCode, eventId);
    return { shipment: await this.read(trackingCode), eventId, delivery };
  }

  async deliver(trackingCode, eventId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId)) throw new ApiError(400, 'Invalid event ID');
    return transaction(this.db, async client => {
      // Serialize deliveries per shipment. Metadata is separate from immutable payload fields.
      const shipment = await this.shipment(client, trackingCode, true);
      const event = (await client.query('SELECT * FROM mock_shipment_events WHERE shipment_id=$1 AND event_id=$2', [shipment.id, eventId])).rows[0];
      if (!event) throw new ApiError(404, 'Event not found');
      if (event.delivery_state === 'NOT_REQUIRED') throw new ApiError(409, 'Creation receipt does not require a webhook');
      const previous = (await client.query(`SELECT event_id FROM mock_shipment_events WHERE shipment_id=$1 AND id<$2 AND delivery_state IN('PENDING','FAILED') ORDER BY id LIMIT 1`, [shipment.id, event.id])).rows[0];
      if (previous) return { state: event.delivery_state, blockedByEventId: previous.event_id, attempts: event.attempts };
      let httpStatus = null, errorCode = null;
      try {
        const response = await fetch(this.config.webhookUrl, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(this.config.timeout),
          headers: { 'Content-Type': 'application/json', 'X-Shipping-Webhook-Secret': this.config.webhookSecret },
          body: JSON.stringify({ eventId: event.event_id, trackingCode, status: event.status, description: event.description, occurredAt: event.occurred_at.toISOString() }),
        });
        httpStatus = response.status;
        await response.body?.cancel();
        if (!response.ok) errorCode = 'HTTP_REJECTED';
      } catch { errorCode = 'NETWORK_OR_TIMEOUT'; }
      const state = errorCode ? 'FAILED' : 'SUCCEEDED';
      const saved = (await client.query(`UPDATE mock_shipment_events SET delivery_state=$2,attempts=attempts+1,last_attempt_at=NOW(),last_http_status=$3,last_error_code=$4,
        delivered_at=CASE WHEN $2::varchar='SUCCEEDED' THEN NOW() ELSE delivered_at END WHERE id=$1 RETURNING attempts`, [event.id, state, httpStatus, errorCode])).rows[0];
      return { state, attempts: saved.attempts, httpStatus };
    });
  }
}
module.exports = { CarrierService };
