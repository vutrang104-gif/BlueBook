-- ============================================================================
-- BlueBook Cloud Test Demo Promotions (OPTIONAL — run AFTER 01-catalog-demo.sql)
-- Generated at: 2026-12-28T04:15:09.560Z
-- Source: bluebook-before-vutrang2.dump (2026-12-26 17:21 +07) -> schema bb_catalog_trial_20261125
-- Included tables: promotions, promotion_books, promotion_categories
-- Excluded data  : user_vouchers, promotion_usages, order_promotions
-- ============================================================================

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;

BEGIN;

DO $$
DECLARE
  blocking_tbl TEXT;
  blocking_cnt BIGINT;
BEGIN
  IF to_regclass('promotions') IS NULL OR to_regclass('promotion_books') IS NULL THEN
    RAISE EXCEPTION 'Target schema is missing promotions tables. Run backend migrations first.';
  END IF;
  FOR blocking_tbl IN SELECT unnest(ARRAY['promotion_usages', 'order_promotions', 'user_vouchers']) LOOP
    IF to_regclass(blocking_tbl) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM %I', blocking_tbl) INTO blocking_cnt;
      IF blocking_cnt > 0 THEN
        RAISE EXCEPTION 'Aborting demo promotions replace: table % already has % row(s).', blocking_tbl, blocking_cnt;
      END IF;
    END IF;
  END LOOP;
END $$;

DELETE FROM promotion_books;
DELETE FROM promotion_categories;
DELETE FROM promotions;

-- Insert promotions (1 rows)
INSERT INTO promotions (id, name, code, description, discount_type, discount_value, maximum_discount, minimum_order_amount, scope, start_at, end_at, is_active, created_at, updated_at, usage_limit_total, usage_limit_per_user, minimum_vip_tier_id) VALUES (1, 'Demo catalogue 10%', 'DEMO_CATALOG_10', '[BlueBook catalogue simulation] 10% for selected imported books; no fake transactions.', 'percentage', '10.00', '50000.00', '0.00', 'book', '2026-11-24T18:22:50.005Z'::timestamptz, '2027-02-22T18:22:50.005Z'::timestamptz, TRUE, '2026-11-24T18:22:50.005Z'::timestamptz, '2026-11-24T18:22:50.005Z'::timestamptz, NULL, NULL, NULL);

-- Insert promotion_books (8 rows)
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 7);
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 8);
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 9);
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 10);
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 11);
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 12);
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 13);
INSERT INTO promotion_books (promotion_id, book_id) VALUES (1, 14);

-- Insert promotion_categories (0 rows)

SELECT setval(pg_get_serial_sequence('promotions', 'id'), COALESCE((SELECT MAX(id) FROM promotions), 1), EXISTS (SELECT 1 FROM promotions));

COMMIT;
