import { useToast } from '../../components/Toast';
import { OrderShippingSection } from '../../features/shipping/OrderShippingSection';
import { ArrowLeft, MapPin, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { adminApi } from "../api";
import {
  ErrorState,
  Loading,
  Modal,
  money,
  statusLabel,
} from "../components/Common";
import type { Order } from "../../types/app";

export function OrderDetailPage() {
  const toast=useToast();
  const { id } = useParams(),
    orderId = Number(id),
    [order, setOrder] = useState<Order | null>(null),
    [action, setAction] = useState<string | null>(null),
    [reason, setReason] = useState(""),
    [error, setError] = useState("");
  const [formError,setFormError]=useState(''),[busy,setBusy]=useState(false);
  const load = () =>
    adminApi
      .order(orderId)
      .then(setOrder)
      .catch((e) => setError(e.message));
  useEffect(() => {
    if (Number.isInteger(orderId)) load();
    else setError("Mã đơn không hợp lệ");
  }, [orderId]);
  const submit = async () => {
    if (!action || busy) return;
    setBusy(true);setFormError('');
    try {
      await adminApi.updateOrder(orderId, action, reason);
      setAction(null);
      setReason("");
      toast.success('Đã cập nhật đơn hàng.');load();
    } catch (cause) {
      setFormError((cause as Error).message);
    } finally {setBusy(false)}
  };
  const reviewCancellation=async(approve:boolean)=>{if(!order?.cancellation_request||busy)return;const note=approve?'':prompt('Phản hồi cho khách hàng');if(note===null)return;setBusy(true);try{await adminApi.reviewCancellation(order.cancellation_request.id,approve,note);toast.success('Đã xử lý yêu cầu hủy.');await load()}catch(cause){toast.error((cause as Error).message)}finally{setBusy(false)}};
  if (!order)
    return <>{error ? <ErrorState message={error} /> : <Loading />}</>;
  const address =
    [
      order.shipping_address_line,
      order.shipping_ward,
      order.shipping_district,
      order.shipping_province,
    ]
      .filter(Boolean)
      .join(", ") || order.address;
  const terminal = ["completed", "rejected", "cancelled"].includes(
    order.status,
  );
  return (
    <div className="bo-detail-page">
      <header className="bo-detail-head">
        <div>
          <Link className="bo-back-link" to="/admin/orders">
            <ArrowLeft />
            Quay lại đơn hàng
          </Link>
          <div className="bo-detail-title-row">
            <div className="bo-detail-title">
              <h1>Đơn #{String(order.id).padStart(4, "0")}</h1>
              <em className={`bo-status ${order.status}`}>
                {statusLabel[order.status]}
              </em>
            </div>
            <p className="bo-detail-timestamps">
              Tạo {new Date(order.created_at).toLocaleString("vi-VN")} · Cập nhật{" "}
              {new Date(order.updated_at || order.created_at).toLocaleString(
                "vi-VN",
              )}
            </p>
          </div>
        </div>
      </header>
      {error && <ErrorState message={error} />}
      <OrderShippingSection key={order.id} order={order} context="admin" onOrderRefresh={async () => {
        const updated = await adminApi.order(order.id);
        setOrder(current => current?.id === updated.id ? updated : current);
      }} onCreated={() => toast.success('Đã tạo vận đơn.')} />
      <div className="bo-order-main-grid">
        <section className="bo-panel bo-info-card bo-order-info-card">
          <div className="bo-section-title">
            <UserRound />
            <div>
              <span>KHÁCH HÀNG</span>
              <h2>Thông tin người mua</h2>
            </div>
          </div>
          <dl>
            <div>
              <dt>Họ tên</dt>
              <dd>{order.customer_name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{order.email}</dd>
            </div>
            <div>
              <dt>Điện thoại</dt>
              <dd>{order.phone}</dd>
            </div>
          </dl>
          <div className="bo-order-section-divider" />
          <div className="bo-section-title">
            <MapPin />
            <div>
              <span>GIAO HÀNG</span>
              <h2>Thông tin giao hàng</h2>
            </div>
          </div>
          <dl>
            <div>
              <dt>Người nhận</dt>
              <dd>{order.shipping_recipient_name || order.customer_name}</dd>
            </div>
            <div>
              <dt>Điện thoại</dt>
              <dd>{order.shipping_phone || order.phone}</dd>
            </div>
            <div>
              <dt>Địa chỉ</dt>
              <dd>{address}</dd>
            </div>
            <div>
              <dt>Ghi chú</dt>
              <dd>{order.shipping_note || order.note || "Không có"}</dd>
            </div>
          </dl>
        </section>
        <section className="bo-panel bo-order-content-card">
          <div className="bo-panel-head">
            <div>
              <span>SẢN PHẨM</span>
              <h2>{order.items.length} dòng sách</h2>
            </div>
          </div>
          <div className="bo-product-list">
            {order.items.map((item, index) => (
              <article key={`${item.bookId}-${index}`}>
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt="" />
                ) : (
                  <span className="bo-product-placeholder">B</span>
                )}
                <div>
                  <b>{item.title}</b>
                  <small>
                    {money.format(item.price)} × {item.quantity}
                    {item.promotionDiscountAmount > 0
                      ? ` · voucher -${money.format(item.promotionDiscountAmount)}`
                      : ""}
                    {item.vipDiscountAmount > 0
                      ? ` · VIP -${money.format(item.vipDiscountAmount)}`
                      : ""}
                  </small>
                </div>
                <strong>{money.format(item.netLineTotal)}</strong>
              </article>
            ))}
          </div>
          <div className="bo-order-section-divider" />
          <div className="bo-order-total">
            <span>Tạm tính</span>
            <strong>{money.format(order.gross_subtotal)}</strong>
          </div>
          {order.promotion_discount > 0 && (
            <div className="bo-order-total">
              <span>
                Voucher {order.promotion?.code} · {order.promotion?.name}
              </span>
              <strong>-{money.format(order.promotion_discount)}</strong>
            </div>
          )}
          {order.vip_discount > 0 && (
            <div className="bo-order-total">
              <span>
                Ưu đãi {order.vip?.tierName} {order.vip?.discountPercent}%
              </span>
              <strong>-{money.format(order.vip_discount)}</strong>
            </div>
          )}
          {order.total_discount > 0 && (
            <div className="bo-order-total">
              <span>Tổng giảm</span>
              <strong>-{money.format(order.total_discount)}</strong>
            </div>
          )}
          <div className="bo-order-total">
            <span>Tiền cần thanh toán</span>
            <strong>{money.format(order.cash_payable ?? order.total)}</strong>
          </div>
          {!!order.bluk_used && <div className="bo-order-total"><span>Bluk đã dùng</span><strong>-{money.format(order.bluk_used)}</strong></div>}
          <div className="bo-order-total"><span>Tiền đã thanh toán</span><strong>{money.format(order.cash_paid ?? 0)}</strong></div>
          <p className="bo-muted bo-order-vip-note">
            Hạng khi đặt hàng:{" "}
            {order.vip
              ? `${order.vip.tierName} · ${order.vip.discountPercent}%`
              : "Chưa ghi nhận"}
          </p>
        <div className="bo-order-section-divider" />
        <div className="bo-panel-head"><div><span>THANH TOÁN</span><h2>{order.payment?.status === 'paid' ? 'Đã thanh toán' : order.payment ? 'Chưa thanh toán' : 'Chưa có dữ liệu thanh toán'}</h2></div></div>
        <dl className="bo-payment-meta"><div><dt>Phương thức</dt><dd>{order.payment_method === 'payos' ? 'payOS / VietQR' : order.payment_method === 'cod' ? 'COD' : 'Không xác định'}</dd></div><div><dt>Số tiền</dt><dd>{order.payment ? money.format(order.payment.amount) : '—'}</dd></div><div><dt>Thời điểm trả</dt><dd>{order.payment?.paidAt ? new Date(order.payment.paidAt).toLocaleString('vi-VN') : '—'}</dd></div><div><dt>Hoàn tiền</dt><dd>{order.refund ? `${money.format(order.refund.amount)} · ${order.refund.status}` : 'Không'}</dd></div></dl>
        {order.cancellation_request&&<div className="bo-panel"><b>Yêu cầu hủy: {order.cancellation_request.status}</b><p>{order.cancellation_request.reason}</p>{order.cancellation_request.status==='pending'&&<div className="bo-order-actions"><button className="bo-primary" disabled={busy} onClick={()=>void reviewCancellation(true)}>Chấp nhận</button><button className="bo-danger-outline" disabled={busy} onClick={()=>void reviewCancellation(false)}>Từ chối</button></div>}</div>}
        <div className="bo-order-section-divider" />
        <div className="bo-panel-head bo-order-history-head">
            <div>
              <span>TRẠNG THÁI</span>
              <h2>Lịch sử đơn hàng</h2>
            </div>
          </div>
          <div className="bo-timeline">
            {order.status_history?.length ? (
              order.status_history.map((entry) => (
                <article key={entry.id}>
                  <i />
                  <div>
                    <b>
                      {entry.from_status
                        ? statusLabel[entry.to_status]
                        : "Đã tạo"}
                    </b>
                    <small>
                      {new Date(entry.created_at).toLocaleString("vi-VN")}
                      {entry.actor_name ? ` · ${entry.actor_name}` : ""}
                    </small>
                    {entry.reason && (
                      <p>
                        <span>Lý do:</span> {entry.reason}
                      </p>
                    )}
                  </div>
                </article>
              ))
            ) : (
              <p className="bo-muted">Chưa có lịch sử trạng thái.</p>
            )}
          </div>
          {!terminal && (
            <>
              <div className="bo-order-section-divider" />
              <div className="bo-order-actions">
                {order.status === "pending" && (
                  <>
                    <button
                      className="bo-primary"
                      onClick={() => (setFormError(''),setAction("approved"))}
                    >
                      Xác nhận
                    </button>
                    <button
                      className="bo-danger-outline"
                      onClick={() => (setFormError(''),setAction("rejected"))}
                    >
                      Từ chối
                    </button>
                  </>
                )}
                {order.status === "approved" && (
                  <>
                    <button
                      className="bo-danger-outline"
                      onClick={() => (setFormError(''),setAction("cancelled"))}
                    >
                      Hủy đơn
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </div>
      {action && (
        <Modal busy={busy}
          title={`${statusLabel[action]} đơn #${String(order.id).padStart(4, "0")}?`}
          onClose={() => {if(!busy){setAction(null);setFormError('')}}}
        >
          {["rejected", "cancelled"].includes(action) && (
            <label className="bo-field">
              Lý do
              <textarea
                value={reason}
                onChange={(e) => {setReason(e.target.value);setFormError('')}}
                placeholder="Nhập lý do xử lý"
              />
            </label>
          )}
          {formError&&<div className="bo-form-error" role="alert">{formError}</div>}<div className="bo-modal-actions">
            <button disabled={busy} onClick={() => (setFormError(''),setAction(null))}>Quay lại</button>
            <button
              className={
                ["rejected", "cancelled"].includes(action)
                  ? "bo-warn-button"
                  : "bo-primary"
              }
              disabled={busy} onClick={submit}
            >
              Xác nhận
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
