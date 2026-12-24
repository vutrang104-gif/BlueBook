import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Action } from '../components/Action';
import type { Order } from '../types/app';
import { CommerceReceipt } from './CommerceReceipt';
import { paymentPresentation } from './paymentPresentation';

export function PaymentReturnPage() {
  const [query] = useSearchParams();
  const location = useLocation();
  const parsed = Number(query.get('orderId') || query.get('orderCode') || 0);
  const id = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
  const cancelReturn = location.pathname === '/payment/cancel';
  const [state, setState] = useState<Awaited<ReturnType<typeof api.paymentStatus>> | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setState(null);
    setOrder(null);
    setError('');
    if (!id) return;
    let active = true;
    let timer: number | undefined;
    let lastStatus = '';
    const poll = async () => {
      try {
        const next = await api.paymentStatus(id);
        if (!active) return;
        setState(next);
        const status = `${next.orderStatus}:${next.payment?.status ?? ''}`;
        if (status !== lastStatus) {
          const details = await api.orderDetail(id);
          if (!active) return;
          setOrder(details);
          lastStatus = status;
        }
        if (next.orderStatus === 'pending' && next.payment?.status === 'pending') {
          timer = window.setTimeout(poll, 2000);
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Không thể kiểm tra thanh toán.');
      }
    };
    void poll();
    return () => { active = false; window.clearTimeout(timer); };
  }, [id, attempt]);

  const paid = state?.payment?.status === 'paid';
  const presentation = paymentPresentation(id, state, error, cancelReturn);
  const cancelOrder = async () => {
    setBusy(true);
    setError('');
    try {
      await api.cancelOrder(id, 'Khách hàng dừng thanh toán online và hủy đơn');
      setAttempt(value => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể hủy đơn');
    } finally {
      setBusy(false);
    }
  };

  return <main className="commerce-receipt commerce-wrap" data-result={presentation.kind} data-tone={presentation.tone}>
    <div className="commerce-receipt-heading" aria-live="polite" aria-atomic="true">
      <h1>{presentation.title}</h1><p>{presentation.description}</p>
    </div>
    {order?.id === id && <CommerceReceipt order={order} amount={state?.payment?.amount ?? order.cash_payable ?? order.total}
      amountLabel={paid ? 'Đã trả qua payOS' : presentation.kind === 'pending' ? 'Chờ xác nhận' : presentation.kind === 'failed' ? 'Giao dịch chưa hoàn tất' : 'Chưa thanh toán'}
      statusLabel={paid ? 'Đã ghi nhận thanh toán' : 'Chuyển khoản qua payOS'}/>}
    {error && <p className="commerce-payment-feedback" role="alert">{error}</p>}
    <div className="commerce-receipt-actions">
      <Link className="commerce-primary" to={id ? `/orders?orderId=${id}` : '/orders'}>{presentation.kind === 'pending' ? 'Kiểm tra đơn hàng' : presentation.kind === 'failed' || presentation.kind === 'payment-cancelled' ? 'Kiểm tra và đặt lại' : 'Xem đơn hàng'}</Link>
      {error && !!id && <button type="button" className="outline-button" onClick={() => setAttempt(value => value + 1)}>Kiểm tra lại</button>}
      {cancelReturn && state?.orderStatus === 'pending' && !paid && <Action variant="danger" className="outline-button" loading={busy}
        loadingLabel="Đang hủy…" onClick={() => void cancelOrder()}>Hủy đơn hàng</Action>}
      <Link to="/books">Tiếp tục chọn sách →</Link>
    </div>
  </main>;
}
