import type { Migration } from './migrations';

export const shippingMigration: Migration = {
  id: '019_shipping_foundation',
  sql: `
    CREATE TABLE shipments (
      id BIGSERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
      provider VARCHAR(40) NOT NULL,
      external_shipment_id VARCHAR(180),
      tracking_code VARCHAR(120) NOT NULL UNIQUE,
      status VARCHAR(30) NOT NULL CHECK(status IN
        ('CREATED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','DELIVERY_FAILED','RETURNED')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE shipment_events (
      id BIGSERIAL PRIMARY KEY,
      shipment_id BIGINT NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
      external_event_id VARCHAR(180) NOT NULL,
      status VARCHAR(30) NOT NULL CHECK(status IN
        ('CREATED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','DELIVERY_FAILED','RETURNED')),
      description VARCHAR(500),
      occurred_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(shipment_id,external_event_id)
    );
    CREATE INDEX shipment_events_timeline ON shipment_events(shipment_id,occurred_at,id);
  `,
};
