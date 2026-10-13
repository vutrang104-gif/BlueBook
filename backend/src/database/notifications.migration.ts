export const notificationsMigration = {
  id: '017_notifications_v1',
  sql: `
  ALTER TABLE books ADD COLUMN release_at TIMESTAMPTZ;
  ALTER TABLE books ADD COLUMN release_status VARCHAR(20) NOT NULL DEFAULT 'on_sale' CHECK(release_status IN ('on_sale','scheduled','cancelled'));
  ALTER TABLE books ADD CONSTRAINT books_release_schedule CHECK(release_status <> 'scheduled' OR release_at IS NOT NULL);
  CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(12) NOT NULL CHECK(category IN ('ORDER','PAYMENT','PRODUCT')),
    type VARCHAR(60) NOT NULL, title VARCHAR(255) NOT NULL, message TEXT NOT NULL,
    target_url VARCHAR(255) NOT NULL CHECK(target_url ~ '^/(orders|books|account)([/?]|$)'),
    event_key VARCHAR(180) NOT NULL, metadata JSONB, read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(user_id,event_key)
  );
  CREATE INDEX notifications_user_created ON notifications(user_id,created_at DESC,id DESC);
  CREATE INDEX notifications_user_unread ON notifications(user_id) WHERE read_at IS NULL;
  CREATE TABLE product_release_reminders (
    id BIGSERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notified_at TIMESTAMPTZ,UNIQUE(user_id,book_id)
  );
  CREATE INDEX reminders_book_pending ON product_release_reminders(book_id) WHERE notified_at IS NULL;
  CREATE INDEX books_release_due ON books(release_at) WHERE release_status='scheduled';
  -- Persist notifications in the same database transaction as the successful domain event.
  CREATE FUNCTION bluebook_notification_event() RETURNS trigger LANGUAGE plpgsql AS $$
  DECLARE recipient INTEGER; oid INTEGER; kind TEXT; heading TEXT; description TEXT; key TEXT; details JSONB;
  BEGIN
    IF TG_TABLE_NAME='orders' THEN
      IF NEW.status IS NOT DISTINCT FROM OLD.status OR NEW.status NOT IN ('approved','rejected','cancelled','completed') THEN RETURN NEW; END IF;
      recipient:=NEW.user_id; oid:=NEW.id;
      kind:='ORDER_' || CASE NEW.status WHEN 'approved' THEN 'APPROVED' WHEN 'rejected' THEN 'REJECTED' WHEN 'cancelled' THEN 'CANCELLED' ELSE 'COMPLETED' END;
      heading:='Đơn hàng #'||oid||CASE NEW.status WHEN 'approved' THEN ' đã được xác nhận' WHEN 'rejected' THEN ' không được xác nhận' WHEN 'cancelled' THEN ' đã được hủy' ELSE ' đã hoàn tất' END;
      description:=CASE NEW.status WHEN 'approved' THEN 'Đơn hàng của bạn đang được chuẩn bị.' WHEN 'rejected' THEN 'Đơn hàng không thể được xử lý. Bạn có thể xem chi tiết đơn hàng.' WHEN 'cancelled' THEN 'Đơn hàng đã được hủy. Bạn có thể xem chi tiết đơn hàng.' ELSE 'Cảm ơn bạn đã mua sách tại BlueBook.' END;
      key:='ORDER:'||oid||':'||NEW.status; details:=jsonb_build_object('orderId',oid,'status',NEW.status);
    ELSIF TG_TABLE_NAME='payments' THEN
      IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
      SELECT user_id INTO recipient FROM orders WHERE id=NEW.order_id; oid:=NEW.order_id;
      IF NEW.status='paid' THEN
        kind:='PAYMENT_SUCCESS'; heading:='Thanh toán thành công'; description:='Thanh toán cho đơn hàng #'||oid||' đã được ghi nhận.';
      ELSIF NEW.status IN ('failed','expired') AND NEW.provider_payment_link_id IS NOT NULL THEN
        kind:='PAYMENT_FAILED'; heading:=CASE WHEN NEW.status='expired' THEN 'Phiên thanh toán đã hết hạn' ELSE 'Thanh toán không thành công' END;
        description:='Thanh toán cho đơn hàng #'||oid||' chưa được ghi nhận. Vui lòng xem chi tiết đơn hàng.';
      ELSE RETURN NEW; END IF;
      key:='PAYMENT:'||NEW.id||':'||kind; details:=jsonb_build_object('orderId',oid,'paymentId',NEW.id,'status',NEW.status);
    ELSE
      IF NEW.type <> 'ORDER_REFUND_CREDIT' THEN RETURN NEW; END IF;
      recipient:=NEW.user_id; oid:=NEW.order_id; kind:='REFUND_COMPLETED'; heading:='Hoàn tiền thành công';
      description:='Khoản hoàn tiền của đơn hàng #'||oid||' đã được ghi có vào ví hoàn tiền.';
      key:='REFUND:'||NEW.refund_id; details:=jsonb_build_object('orderId',oid,'refundId',NEW.refund_id,'amount',NEW.available_delta);
    END IF;
    INSERT INTO notifications(user_id,category,type,title,message,target_url,event_key,metadata)
      SELECT recipient,CASE WHEN TG_TABLE_NAME='orders' THEN 'ORDER' ELSE 'PAYMENT' END,kind,heading,description,'/orders?orderId='||oid,key,details
      FROM users WHERE id=recipient AND role='customer' ON CONFLICT(user_id,event_key) DO NOTHING;
    RETURN NEW;
  END $$;
  CREATE TRIGGER notification_order AFTER UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION bluebook_notification_event();
  CREATE TRIGGER notification_payment AFTER UPDATE OF status ON payments FOR EACH ROW EXECUTE FUNCTION bluebook_notification_event();
  CREATE TRIGGER notification_refund AFTER INSERT ON refund_wallet_transactions FOR EACH ROW EXECUTE FUNCTION bluebook_notification_event();
  `,
};
