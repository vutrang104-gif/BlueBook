import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import type { Order } from '../types/app';
import { labels } from './account/orderPresentation';
import { CommerceReceipt } from './CommerceReceipt';

export function OrderSuccessPage() {
  const [params] = useSearchParams();
  const id = Number(params.get('orderId'));
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true; setOrder(null); setError('');
    if (!Number.isInteger(id) || id<=0) { setError('Liên kết không có mã đơn hợp lệ.'); return; }
    api.orderDetail(id).then(value=>{if(active)setOrder(value);}).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Không thể tải đơn hàng.');});
    return ()=>{active=false;};
  }, [id]);
  if (!order) return <main className="customer-page"><section className="wrap notice" role={error?'alert':'status'}><h1>{error?'Không thể hiển thị đơn hàng':'Đang tải đơn hàng…'}</h1>{error&&<p>{error}</p>}<Link to="/orders">Xem đơn hàng của tôi</Link></section></main>;
  const received = order.status !== 'cancelled' && order.status !== 'rejected';
  const cashPayable = order.cash_payable ?? order.total;
  const paid = order.payment?.status === 'paid';
  const online = order.payment_method === 'payos';
  const awaitingPayment = received && online && cashPayable > 0 && !paid && order.status === 'pending';
  const settledByBluk = received && cashPayable === 0 && order.bluk_status === 'spent';
  const cod = received && order.payment_method === 'cod' && !settledByBluk;
  const title = !received ? `Đơn hàng ${labels[order.status].toLocaleLowerCase('vi')}`
    : awaitingPayment ? 'Đơn hàng chờ thanh toán' : settledByBluk ? 'Đã thanh toán bằng Bluk' : cod ? 'Đã nhận đơn hàng' : 'Đặt hàng thành công';
  const paymentLabel = paid ? 'Đã thanh toán qua payOS' : settledByBluk ? 'Thanh toán bằng Bluk'
    : online ? 'Chuyển khoản qua payOS' : 'Thanh toán khi nhận hàng (COD)';

  return <main className="commerce-receipt commerce-wrap" data-tone={!received ? 'danger' : awaitingPayment ? 'warning' : 'success'}>
    <section aria-labelledby="commerce-receipt-title">
      <div className="commerce-receipt-heading">
        <h1 id="commerce-receipt-title">{title}</h1>
        <p>{!received || awaitingPayment ? 'Xem đơn hàng để theo dõi trạng thái mới nhất.' : cod && order.status !== 'completed' ? 'Bạn sẽ thanh toán cho người giao hàng khi nhận sách.' : 'Cảm ơn bạn đã chọn sách. Bạn có thể theo dõi quá trình xử lý trong đơn hàng.'}</p>
      </div>
      <CommerceReceipt order={order} amount={cashPayable}
        amountLabel={paid ? 'Đã trả qua payOS' : !received ? 'Tiền sách sau ưu đãi' : settledByBluk ? 'Còn phải trả' : online ? 'Số tiền cần thanh toán' : 'Trả khi nhận sách'}
        statusLabel={paymentLabel}/>
      <div className="commerce-receipt-actions">
        <Link className="commerce-primary" to={`/orders?orderId=${order.id}`}>Xem đơn hàng</Link>
        <Link to="/books">Tiếp tục chọn sách →</Link>
      </div>
    </section>
  </main>;
}
