import { ArrowLeft, PackageCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Action } from '../../components/Action';
import { OrderThumbnail } from '../../components/books/BookArtwork';
import { formatAddressPhone } from '../../features/addresses/addressText';
import { useOrderShipment } from '../../features/shipping/useOrderShipment';
import type { Order } from '../../types/app';
import { CustomerShipmentStatus } from './CustomerShipmentStatus';
import { cancellationLabels, labels, money, orderDate, orderTone, requestTone, shippingAddress } from './orderPresentation';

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

const paymentLabels = {
  unpaid: 'Chưa thanh toán', pending: 'Chờ thanh toán', paid: 'Đã thanh toán',
  cancelled: 'Đã hủy thanh toán', expired: 'Hết hạn thanh toán', failed: 'Thanh toán không thành công',
};

function OrderBooks({ order }: { order: Order }) {
  return <section className="version-a-order-lines" aria-label="Sách trong đơn">
    {order.items.map((item, index) => <article key={`${item.bookId}-${index}`}>
      <span><OrderThumbnail item={item} fallback={<PackageCheck aria-hidden="true"/>}/></span>
      {item.bookId !== null ? <Link to={`/books/${item.bookId}`}>{item.title}</Link> : <b>{item.title}</b>}
      <small>{item.quantity} cuốn</small>
      <strong>{money.format(item.netLineTotal)}</strong>
    </article>)}
  </section>;
}

function OrderPayment({ order, retryPayment, returned }: { order: Order; retryPayment: () => Promise<void>; returned: boolean }) {
  const paid = order.payment?.status === 'paid';
  const cash = order.cash_payable ?? order.total;
  const cashPaid = order.cash_paid ?? (paid ? order.payment?.amount ?? 0 : 0);
  const method = order.payment_method === 'payos' ? 'Qua payOS' : 'Thanh toán khi nhận hàng';
  const terminal = order.status === 'cancelled' || order.status === 'rejected' || returned;
  const bluk = order.bluk_used ?? 0;
  const restored = ['released', 'restored'].includes(order.bluk_status ?? '');
  const settled = paid || (cash === 0 && order.bluk_status === 'spent');

  return <section className="customer-order-payment" aria-label="Chi tiết thanh toán">
    <h2>{terminal ? 'Thanh toán ban đầu' : settled ? 'Đã thanh toán' : 'Thanh toán'}</h2>
    <dl>
      <div><dt>Tiền sách</dt><dd>{money.format(order.gross_subtotal)}</dd></div>
      {order.promotion_discount > 0 && <div><dt>Voucher {order.promotion?.code}</dt><dd>−{money.format(order.promotion_discount)}</dd></div>}
      {order.vip_discount > 0 && <div><dt>Ưu đãi {order.vip?.tierName}</dt><dd>−{money.format(order.vip_discount)}</dd></div>}
      {bluk > 0 && <div><dt>{restored ? 'Bluk đã hoàn' : order.bluk_status === 'reserved' ? 'Bluk đang tạm giữ' : 'Bluk đã dùng'}</dt><dd>{restored ? '+' : ''}{bluk.toLocaleString('vi-VN')}</dd></div>}
      <div><dt>{paid ? method : cash === 0 && order.bluk_status === 'spent' ? 'Còn phải trả' : 'Cần thanh toán'}</dt><dd>{money.format(paid ? cashPaid : cash)}</dd></div>
    </dl>
    <details className="customer-order-payment-details">
      <summary>Thông tin giao dịch</summary>
      <dl>
        <div><dt>Phương thức</dt><dd>{cash === 0 && bluk > 0 ? 'Bluk' : method}</dd></div>
        <div><dt>Trạng thái</dt><dd>{order.payment ? paymentLabels[order.payment.status] : 'Chưa có thông tin thanh toán'}</dd></div>
        <div><dt>Tiền đã thanh toán</dt><dd>{money.format(cashPaid)}</dd></div>
        <div><dt>Hạng khi đặt</dt><dd>{order.vip?.tierName || 'Chưa có thông tin hạng'}</dd></div>
      </dl>
    </details>
    {order.payment_method === 'payos' && order.status === 'pending' && !paid && <div className="customer-order-payment-retry">
      {order.payment_deadline_at && <p>Hạn thanh toán {orderDate(order.payment_deadline_at)}</p>}
      <Action onClick={() => void retryPayment()}>Thanh toán lại</Action>
    </div>}
    {order.refund && <p>Hoàn tiền {money.format(order.refund.amount)} · <Link to="/account/refunds?tab=history">Xem tình trạng hoàn tiền</Link></p>}
  </section>;
}

export function OrderDetailView({ selected, error, detailLoading, cancelling, onBack, onCancel, onRequestCancellation, retryPayment, openReview, dialogs, onRefreshOrder }: Props) {
  const { state, refresh } = useOrderShipment(selected.id, 'customer', onRefreshOrder);
  const simpleCompleted = selected.status === 'completed' && !state.shipment && !state.error;
  const reviewableItems = Array.from(new Map(selected.items.filter(item => item.bookId !== null).map(item => [item.bookId!, item])).values());
  const reviewAvailable = selected.status === 'completed' && reviewableItems.length > 0;
  const allReviewed = reviewAvailable && reviewableItems.every(item => Boolean(item.review));
  const reviewButtonLabel = allReviewed ? 'Xem đánh giá' : 'Đánh giá sách';
  const recipient = selected.shipping_recipient_name || selected.customer_name;
  const phone = formatAddressPhone(selected.shipping_phone || selected.phone);
  const note = selected.shipping_note || selected.note;

  return <div className={`version-a-orders version-a-order-detail${simpleCompleted ? '' : ' customer-order-tracking'}`}>
    {!simpleCompleted && <button className="customer-order-back" onClick={onBack}><ArrowLeft size={15}/> Đơn hàng của tôi</button>}
    <header className="order-detail-heading">
      <div className="order-detail-title-group">
        <h1>Đơn #{selected.id}</h1>
        {!simpleCompleted && <time dateTime={selected.created_at}>{new Date(selected.created_at).toLocaleDateString('vi-VN')}</time>}
      </div>
      {simpleCompleted && <span className="order-status transaction-status" data-tone={orderTone[selected.status]}>{labels[selected.status]}</span>}
    </header>
    {error && <div className="form-error" role="alert">{error}</div>}
    {detailLoading && <div className="notice">Đang tải chi tiết đơn hàng…</div>}

    {simpleCompleted ? <>
      <OrderBooks order={selected}/>
      <div className="version-a-order-summary">
        <div><strong>{recipient} · {phone}</strong><p>{shippingAddress(selected)}</p>{note && <small>{note}</small>}</div>
        <div><p>Tổng cộng <strong>{money.format(selected.cash_payable ?? selected.total)}</strong></p>
          {reviewAvailable && <button className="version-a-order-primary" onClick={() => openReview(selected)}>{reviewButtonLabel}</button>}
        </div>
      </div>
      <details className="version-a-order-payment"><summary>Chi tiết thanh toán</summary><OrderPayment order={selected} returned={false} retryPayment={retryPayment}/></details>
      <button className="customer-order-back" onClick={onBack}><ArrowLeft size={16}/> Đơn hàng của tôi</button>
    </> : <>
      <div className="customer-order-recipient"><span>{recipient}</span><span>{phone}</span><span>{shippingAddress(selected)}</span>{note && <small>{note}</small>}</div>
      <CustomerShipmentStatus key={selected.id} order={selected} state={state} refresh={refresh}/>
      <div className="customer-order-columns">
        <div><h2>Sách trong đơn</h2><OrderBooks order={selected}/></div>
        <OrderPayment order={selected} returned={state.shipment?.status === 'RETURNED'} retryPayment={retryPayment}/>
      </div>
      {reviewAvailable && <button className="version-a-order-primary" onClick={() => openReview(selected)}>{reviewButtonLabel}</button>}
    </>}
    <div className="account-order-actions">
      {selected.status === 'pending' && <Action variant="danger" loading={cancelling} loadingLabel="Đang hủy…" className="outline-button" onClick={onCancel}>Hủy đơn</Action>}
      {selected.status === 'approved' && !selected.cancellation_request && <Action variant="secondary" className="outline-button" onClick={onRequestCancellation}>Yêu cầu hủy</Action>}
    </div>
    {selected.cancellation_request && <div className="order-state-note">
      <p>Yêu cầu hủy <b className="transaction-status" data-tone={requestTone[selected.cancellation_request.status]}>{cancellationLabels[selected.cancellation_request.status]}</b></p>
      <p>{selected.cancellation_request.reason}</p>
      {selected.cancellation_request.review_note && <p>Phản hồi · {selected.cancellation_request.review_note}</p>}
    </div>}
    {dialogs}
  </div>;
}
