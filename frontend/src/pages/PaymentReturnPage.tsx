import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';

export function PaymentReturnPage() {
  const [query] = useSearchParams();
  const location = useLocation();
  const id = Number(query.get('orderId') || query.get('orderCode') || 0);
  const cancelReturn = location.pathname === '/payment/cancel';
  const [state, setState] = useState<Awaited<ReturnType<typeof api.paymentStatus>> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!id) { setError('Không xác định được đơn hàng'); return; }
    let active = true, timer: number;
    const poll = () => api.paymentStatus(id).then(next => {
      if (!active) return;
      setState(next);
      if (next.payment?.status === 'pending') timer = window.setTimeout(poll, 2000);
    }).catch(reason => { if (active) setError(reason.message); });
    void poll();
    return () => { active = false; window.clearTimeout(timer); };
  }, [id]);
  const paid = state?.payment?.status === 'paid';
  const cancelled = state?.orderStatus === 'cancelled' && !paid;
  const cancelOrder = async () => {
    setBusy(true); setError('');
    try {
      await api.cancelOrder(id, 'Khách hàng dừng thanh toán online và hủy đơn');
      setState(await api.paymentStatus(id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể hủy đơn'); }
    finally { setBusy(false); }
  };
  return <main className="customer-page"><section className="empty-page-state wrap">
    {paid ? <CheckCircle2/> : cancelled ? <XCircle/> : <Clock3/>}
    <h1>{paid ? 'Thanh toán thành công' : cancelled ? 'Đơn hàng đã hủy.' : cancelReturn ? 'Bạn đã dừng thanh toán' : 'Đang xác nhận thanh toán...'}</h1>
    {paid && <p>Đơn hàng #{id} đã thanh toán và đang chờ cửa hàng xác nhận.</p>}
    {cancelReturn && state?.orderStatus === 'pending' && !paid && <>
      <p>Bạn có thể thanh toán lại trong mục đơn hàng, hoặc hủy đơn để giải phóng Bluk đang giữ chỗ.</p>
      <button className="outline-button" disabled={busy} onClick={() => void cancelOrder()}>{busy ? 'Đang hủy…' : 'Hủy đơn hàng'}</button>
    </>}
    {error && <p role="alert">{error}</p>}
    <Link className="primary-button" to="/orders">Xem đơn hàng</Link>
  </section></main>;
}
