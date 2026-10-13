import type { Migration } from './migrations';

export const campaignsMigration: Migration = {
  id: '018_campaign_management_v1',
  sql: `
    CREATE TABLE campaigns (
      id SERIAL PRIMARY KEY,
      code VARCHAR(100) NOT NULL UNIQUE CHECK(code ~ '^[A-Z0-9_-]+$'),
      name VARCHAR(180) NOT NULL CHECK(length(trim(name)) > 0),
      type VARCHAR(40) NOT NULL CHECK(type IN('PRODUCT_LAUNCH','MINIGAME')),
      placement VARCHAR(40) NOT NULL CHECK(placement IN('HOME_CINEMATIC','REWARDS_MINIGAME')),
      status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK(status IN('DRAFT','PUBLISHED','CANCELLED','ARCHIVED')),
      start_at TIMESTAMPTZ NOT NULL,
      end_at TIMESTAMPTZ NOT NULL CHECK(end_at > start_at),
      display_config JSONB NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(display_config)='object'),
      created_by INTEGER NOT NULL REFERENCES users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK((type='PRODUCT_LAUNCH' AND placement='HOME_CINEMATIC') OR (type='MINIGAME' AND placement='REWARDS_MINIGAME'))
    );
    CREATE INDEX idx_campaigns_published_placement ON campaigns(placement,start_at,end_at) WHERE status='PUBLISHED';
    CREATE TABLE product_launch_campaigns (
      campaign_id INTEGER PRIMARY KEY REFERENCES campaigns(id),
      book_id INTEGER NOT NULL REFERENCES books(id),
      creative_key VARCHAR(100) NOT NULL CHECK(length(trim(creative_key)) > 0),
      reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE
    );
    CREATE INDEX idx_product_launch_campaigns_book ON product_launch_campaigns(book_id);
  `,
};
