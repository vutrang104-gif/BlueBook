import { ArrowLeft, CheckCircle2, ChevronRight, Eye, PackageCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../services/api';
import type { Order } from '../types/app';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const labels: Record<Order['status'], string> = {
  pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Đã từ chối', completed: 'Hoàn tất', cancelled: 'Đã hủy',
};
const orderCode = (id: number) => `#${String(id).padStart(4, '0')}`;
const orderDate = (value: string) => new Date(value).toLocaleString('vi-VN');
const shippingAddress = (order: Order) => [order.shipping_address_line, order.shipping_ward, order.shipping_district, order.shipping_province].filter(Boolean).join(', ') || order.address;

export function OrdersPage() {
  const location = useLocation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.myOrders().then(setOrders).catch(reason => setError(reason instanceof Error ? reason.message : 'Không tải được đơn hàng')).finally(() => setLoading(false));
  }, []);

  const openOrder = async (order: Order) => {
    setSelected(order); setDetailLoading(true); setError('');
    try { setSelected(await api.orderDetail(order.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Không tải được chi tiết đơn hàng'); }
    finally { setDetailLoading(false); }
  };

  const cancel = async () => {
    if (!selected || selected.status !== 'pending' || !window.confirm('Hủy đơn đang chờ xử lý này?')) return;
    setCancelling(true); setError('');
    try {
      const updated = await api.cancelOrder(selected.id, 'Khách hàng yêu cầu hủy');
      setSelected(updated);
      setOrders(current => current.map(order => order.id === updated.id ? updated : order));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể hủy đơn'); }
    finally { setCancelling(false); }
  };

  if (selected) return <main className="customer-page orders-page orders-detail-page"><div className="wrap">
    <nav className="detail-breadcrumb" aria-label="Điều hướng đơn hàng"><button onClick={() => { setSelected(null); setError(''); }}><ArrowLeft/>Đơn mua sách</button><ChevronRight/><span>Đơn {orderCode(selected.id)}</span></nav>
    <div className="order-detail-heading"><div><span className="eyebrow">CHI TIẾT ĐƠN HÀNG</span><h1>Đơn {orderCode(selected.id)}</h1><p>Đặt lúc {orderDate(selected.created_at)}</p></div><span className={`order-status ${selected.status}`}>{labels[selected.status]}</span></div>
    {error && <div className="notice error">{error}</div>}
    {detailLoading && <div className="order-detail-loading">Đang đồng bộ lịch sử đơn hàng…</div>}
    <div className="order-detail-layout">
      <aside className="order-detail-main-card order-detail-meta">
        <section><span className="order-section-label">THÔNG TIN NGƯỜI MUA</span><dl><div><dt>Họ tên</dt><dd>{selected.user_name || selected.customer_name}</dd></div><div><dt>Email</dt><dd>{selected.email}</dd></div><div><dt>Điện thoại</dt><dd>{selected.phone || selected.shipping_phone}</dd></div></dl></section>
        <section><span className="order-section-label">THÔNG TIN GIAO HÀNG</span><dl><div><dt>Người nhận</dt><dd>{selected.shipping_recipient_name || selected.customer_name}</dd></div><div><dt>Điện thoại</dt><dd>{selected.shipping_phone || selected.phone}</dd></div><div><dt>Địa chỉ</dt><dd>{shippingAddress(selected)}</dd></div>{(selected.shipping_note || selected.note) && <div><dt>Ghi chú</dt><dd>{selected.shipping_note || selected.note}</dd></div>}</dl></section>
      </aside>
      <section className="order-detail-main-card order-detail-content">
        <section><div className="order-section-heading"><span className="order-section-label">SẢN PHẨM</span><small>{selected.items.length} đầu sách</small></div><div className="detail-order-products">{selected.items.map((item, index) => <div key={`${item.bookId}-${index}`}><div className="order-item-cover" style={{ backgroundImage: item.imageUrl ? `url(${item.imageUrl})` : undefined }}>{!item.imageUrl && item.title.slice(0, 1)}</div><span><b>{item.title}</b><small>{money.format(item.price)} × {item.quantity}</small></span><strong>{money.format(item.price * item.quantity)}</strong></div>)}</div><div className="order-total-row"><span>Tổng đơn</span><strong>{money.format(selected.total)}</strong></div></section>
        <section className="order-history-section"><span className="order-section-label">LỊCH SỬ ĐƠN HÀNG</span>{selected.status_history?.length ? <ol className="order-timeline">{selected.status_history.map(event => <li key={event.id}><i aria-hidden="true"/><div><b>{labels[event.to_status]}</b><time>{orderDate(event.created_at)}</time>{event.reason && <p>{event.reason}</p>}</div></li>)}</ol> : <p className="order-history-empty">Lịch sử trạng thái đang được đồng bộ.</p>}</section>
        {selected.status === 'pending' && <section className="order-detail-actions"><p>Đơn đang chờ BlueBook xác nhận. Bạn vẫn có thể hủy trong giai đoạn này.</p><button className="secondary-button" disabled={cancelling} onClick={() => void cancel()}>{cancelling ? 'Đang hủy…' : 'Hủy đơn'}</button></section>}
      </section>
    </div>
  </div></main>;

  return <main className="customer-page orders-page"><div className="wrap">
    <div className="orders-heading"><span className="eyebrow">LỊCH SỬ MUA SÁCH</span><h1>Đơn của tôi</h1><p>Theo dõi trạng thái xác nhận và giao sách.</p></div>
    {location.state?.ordered && <div className="success-banner"><CheckCircle2/>Đơn hàng đã được gửi và đang chờ BlueBook xác nhận.</div>}
    {error ? <div className="notice error">{error}</div> : loading ? <div className="notice">Đang tải đơn hàng…</div> : orders.length === 0 ? <section className="empty-page-state order-empty-state"><PackageCheck/><span className="eyebrow">TỦ SÁCH ĐANG CHỜ</span><h2>Bạn chưa có đơn hàng nào</h2><p>Những cuốn sách bạn đặt sẽ xuất hiện tại đây để bạn theo dõi.</p><Link className="primary-button" to="/books">Khám phá tủ sách</Link></section> : <div className="order-list">{orders.map(order => <article className="order-card" key={order.id}><div className="order-card-code"><b>Đơn {orderCode(order.id)}</b><small>{orderDate(order.created_at)}</small></div><div className="order-card-books"><b>{order.items[0]?.title || 'Đơn sách BlueBook'}</b><small>{order.items.length > 1 ? `và ${order.items.length - 1} đầu sách khác` : `${order.items.reduce((sum, item) => sum + item.quantity, 0)} sản phẩm`}</small></div><span className={`order-status ${order.status}`}>{labels[order.status]}</span><strong className="order-card-total">{money.format(order.total)}</strong><button className="view-order-button" onClick={() => void openOrder(order)}><Eye/>Xem chi tiết</button></article>)}</div>}
  </div></main>;
}
