import { Action } from "../../components/Action";
import { OrderShippingSection } from '../../features/shipping/OrderShippingSection';
import { orderTone, cancellationLabels, requestTone } from "./orderPresentation";
import { Link } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, Clock3, MapPin, PackageCheck, ReceiptText, XCircle,
} from "lucide-react";
import type { ReactNode } from "react";
import { Stars } from "../../components/Reviews";
import type { Order } from "../../types/app";
import {
  money,
  labels,
  orderCode,
  orderDate,
  shippingAddress,
} from "./orderPresentation";

type Props = {
  selected: Order;
  error: string;
  detailLoading: boolean;
  cancelling: boolean;
  onBack: () => void;
  onCancel: () => void;
  onRequestCancellation: () => void;
  retryPayment: () => Promise<void>;
  openReview: (order: Order, bookId?: number) => void;
  dialogs: ReactNode;
  onRefreshOrder?: () => Promise<void>;
};

export function OrderDetailView({
  selected,
  error,
  detailLoading,
  cancelling,
  onBack,
  onCancel,
  onRequestCancellation,
  retryPayment,
  openReview,
  dialogs,
  onRefreshOrder,
}: Props) {
  const terminal =
    selected.status === "cancelled" || selected.status === "rejected";
  const steps: Order["status"][] = [
    "pending",
    "approved",
    terminal ? selected.status : "completed",
  ];
  const statusMessages: Record<Order["status"], string> = {
    pending: "BlueBook đang chờ xác nhận đơn hàng của bạn.",
    approved: "Đơn hàng đã được duyệt và đang được chuẩn bị giao đến bạn.",
    completed: "Đơn hàng đã hoàn tất. Bạn có thể đánh giá sản phẩm đã mua.",
    rejected: "Đơn hàng chưa được chấp nhận.",
    cancelled: "Đơn hàng đã hủy và không tiếp tục được xử lý.",
  };
  const statusReason = terminal
    ? [...(selected.status_history ?? [])]
        .reverse()
        .find((event) => event.to_status === selected.status && event.reason)
        ?.reason || selected.cancel_reason
    : null;
  const StatusIcon = terminal ? XCircle : selected.status === "completed" ? CheckCircle2 : Clock3;
  const paymentStatus = selected.payment
    ? {
        unpaid: "Chưa thanh toán",
        pending: "Chờ thanh toán",
        paid: "Đã thanh toán",
        cancelled: "Đã hủy thanh toán",
        expired: "Hết hạn thanh toán",
        failed: "Thanh toán không thành công",
      }[selected.payment.status]
    : "Chưa có thông tin thanh toán";
  return (
    <div className="orders-page orders-detail-page">
      <button className="order-back" onClick={onBack}>
        <ArrowLeft size={16} />
        Đơn hàng của tôi
      </button>
      <div className="order-detail-heading">
        <div>
          <h1>Chi tiết đơn {orderCode(selected.id)}</h1>
          <p>Đặt lúc {orderDate(selected.created_at)}</p>
        </div>
        <span className="order-status transaction-status" data-tone={orderTone[selected.status]}>
          {labels[selected.status]}
        </span>
      </div>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {detailLoading && (
        <div className="notice">Đang tải chi tiết đơn hàng…</div>
      )}
      <div className="account-order-progress">
        {steps.map((status, index) => {
          const current = selected.status === status;
          const reached = index === 0 || current ||
            (status === "approved" && ["approved", "completed"].includes(selected.status)) ||
            Boolean(selected.status_history?.some((event) => event.to_status === status));
          const Icon = terminal && current ? XCircle : status === "pending" && current ? Clock3 : status === "completed" ? PackageCheck : CheckCircle2;
          return (
            <div
              key={status}
              className={`${reached ? "reached" : "future"} ${current ? "is-current" : ""} ${terminal && current ? "terminal" : ""}`}
              aria-current={current ? "step" : undefined}
            >
              <span className="order-milestone-icon"><Icon size={20} aria-hidden="true" /></span>
              <span>{labels[status]}</span>
            </div>
          );
        })}
      </div>
      <div className="order-state-note order-status-message transaction-message" data-tone={orderTone[selected.status]}>
        <StatusIcon size={20} aria-hidden="true" />
        <div>
          <b>{labels[selected.status]}</b>
          <p>{statusReason || statusMessages[selected.status]}</p>
        </div>
      </div>
      <h3 className="account-label order-section-title"><MapPin aria-hidden="true" />ĐỊA CHỈ NHẬN HÀNG</h3>
      <section className="account-order-address">
        <div>
          <b>{selected.shipping_recipient_name || selected.customer_name}</b>
          <span>{selected.shipping_phone || selected.phone}</span>
        </div>
        <p>{shippingAddress(selected)}</p>
        {(selected.shipping_note || selected.note) && (
          <small>{selected.shipping_note || selected.note}</small>
        )}
      </section>
      <OrderShippingSection key={selected.id} order={selected} context="customer" onOrderRefresh={onRefreshOrder} />
      <div className="account-order-columns">
        <section>
          <h3 className="account-label order-section-title"><PackageCheck aria-hidden="true" />SẢN PHẨM</h3>
          <div className="detail-order-products">
            {selected.items.map((item, index) => (
              <article key={`${item.bookId}-${index}`}>
                {item.bookId!==null?<Link to={`/books/${item.bookId}`} aria-label={item.title}><div className="order-item-cover">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} />
                  ) : (
                    <PackageCheck />
                  )}
                </div></Link>:<div className="order-item-cover">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} />
                  ) : (
                    <PackageCheck />
                  )}
                </div>}
                <div>
                  <b>{item.bookId!==null?<Link to={`/books/${item.bookId}`}>{item.title}</Link>:item.title}</b>
                  <p>Số lượng: {item.quantity}</p>
                  <strong>{money.format(item.netLineTotal)}</strong>
                  {item.promotionDiscountAmount > 0 && (
                    <small>
                      Voucher −{money.format(item.promotionDiscountAmount)}
                    </small>
                  )}
                  {item.vipDiscountAmount > 0 && (
                    <small>VIP −{money.format(item.vipDiscountAmount)}</small>
                  )}
                  {selected.status === 'completed' && item.bookId !== null && <div className="order-product-review-state">
                    {item.review&&<Stars value={item.review.rating}/>}
                    <span>{item.review?'Đã đánh giá':'Chưa đánh giá'}</span>
                    <button className="primary-button" onClick={()=>openReview(selected,item.bookId!)}>
                      {!item.review?'Đánh giá':item.review.canEdit?'Sửa đánh giá':'Xem đánh giá'}
                    </button>
                  </div>}
                </div>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h3 className="account-label order-section-title"><ReceiptText aria-hidden="true" />THANH TOÁN</h3>
          <div className="order-pricing-summary">
            <div>
              <span>Phương thức</span>
              <strong>
                {selected.bluk_used && selected.cash_payable === 0 ? "Bluk" : selected.payment_method === "payos"
                  ? "payOS"
                  : "Thanh toán khi nhận hàng"}
              </strong>
            </div>
            <div className="order-payment-status">
              <span>Trạng thái thanh toán</span>
              <strong className={selected.payment?.status === "paid" ? "is-paid" : ""}>{paymentStatus}</strong>
            </div>
            <div>
              <span>Tạm tính</span>
              <strong>{money.format(selected.gross_subtotal)}</strong>
            </div>
            <div>
              <span>Voucher {selected.promotion?.code}</span>
              <strong>−{money.format(selected.promotion_discount)}</strong>
            </div>
            {selected.vip_discount > 0 && (
              <div>
                <span>
                  Ưu đãi {selected.vip?.tierName}{" "}
                  {selected.vip?.discountPercent}%
                </span>
                <strong>−{money.format(selected.vip_discount)}</strong>
              </div>
            )}
            {selected.total_discount > 0 && (
              <div>
                <span>Tổng giảm</span>
                <strong>−{money.format(selected.total_discount)}</strong>
              </div>
            )}
            {!!selected.bluk_used && <div><span>Bluk đã dùng</span><strong>−{money.format(selected.bluk_used)}</strong></div>}
            {['released','restored'].includes(selected.bluk_status || '') && <div><span>Bluk đã hoàn</span><strong>+{money.format(selected.bluk_used || 0)}</strong></div>}
            <div><span>Tiền đã thanh toán</span><strong>{money.format(selected.cash_paid ?? (selected.payment?.status === 'paid' ? selected.payment.amount : 0))}</strong></div>
            <div className="order-total-row">
              <span>Tổng thanh toán</span>
              <strong>{money.format(selected.cash_payable ?? selected.total)}</strong>
            </div>
            <small>
              Hạng khi đặt:{" "}
              {selected.vip?.tierName || "Chưa có thông tin hạng"}
            </small>
          </div>
          <section className="account-order-payment">
            {selected.payment_method === "payos" &&
              selected.status === "pending" &&
              selected.payment?.status !== "paid" && (
                <>
                  <p>
                    Hạn thanh toán:{" "}
                    {selected.payment_deadline_at
                      ? orderDate(selected.payment_deadline_at)
                      : "—"}
                  </p>
                  <Action
                    className="primary-button"
                    onClick={() => void retryPayment()}
                  >
                    Thanh toán lại
                  </Action>
                </>
              )}
            {selected.refund && (
              <p>
                Hoàn tiền: {money.format(selected.refund.amount)} đã cộng vào số dư
                hoàn tiền.
              </p>
            )}
          </section>
        </section>
      </div>
      <div className="account-order-actions">
        {selected.status === "pending" && (
          <Action variant="danger" loading={cancelling} loadingLabel="Đang hủy…"
            className="outline-button"
            disabled={cancelling}
            onClick={onCancel}
          >
            Hủy đơn
          </Action>
        )}
        {selected.status === "approved" && !selected.cancellation_request && (
          <Action variant="secondary" className="outline-button" onClick={onRequestCancellation}>
            Yêu cầu hủy
          </Action>
        )}
      </div>
      {selected.cancellation_request && (
        <div className="order-state-note">
          <p>
            Yêu cầu hủy: <b className="transaction-status" data-tone={requestTone[selected.cancellation_request.status]}>{cancellationLabels[selected.cancellation_request.status]}</b>
          </p>
          <p>{selected.cancellation_request.reason}</p>
          {selected.cancellation_request.review_note && (
            <p>Phản hồi: {selected.cancellation_request.review_note}</p>
          )}
        </div>
      )}
      {dialogs}
    </div>
  );
}
