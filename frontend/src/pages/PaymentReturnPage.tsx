import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Action } from '../components/Action';
import { paymentPresentation } from './paymentPresentation';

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
  const presentation = paymentPresentation(id, state, error, cancelReturn);
  const cancelOrder = async () => {
    setBusy(true); setError('');
    try {
      await api.cancelOrder(id, 'Khách hàng dừng thanh toán online và hủy đơn');
      setState(await api.paymentStatus(id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể hủy đơn'); }
    finally { setBusy(false); }
  };
  return <main className="customer-page payment-page"><section className="empty-page-state wrap transaction-result" data-result={presentation.kind} data-tone={presentation.tone}>
    <img className="payment-result-art" src={cancelReturn?'/figma-assets/18-7-IllustrationShipping.png':'/figma-assets/18-6-IllustrationGifting.png'} alt="" width="180" height="150"/>
    {presentation.tone === 'success' ? <CheckCircle2 aria-hidden="true"/> : ['danger', 'neutral'].includes(presentation.tone) ? <XCircle aria-hidden="true"/> : <Clock3 aria-hidden="true"/>}
    <div aria-live="polite" aria-atomic="true"><h1>{presentation.title}</h1><p>{presentation.description}</p></div>
    {cancelReturn && state?.orderStatus === 'pending' && !paid && <>
      <p>Bạn có thể thanh toán lại trong mục đơn hàng, hoặc hủy đơn để giải phóng Bluk đang giữ chỗ.</p>
      <Action variant="danger" className="outline-button" loading={busy} loadingLabel="Đang hủy…" onClick={() => void cancelOrder()}>Hủy đơn hàng</Action>
    </>}
    {error && <p role="alert">{error}</p>}
    <Link data-action="" data-variant="primary" data-density="comfortable" className="primary-button" to="/orders">Xem đơn hàng</Link>
  </section></main>;
}
