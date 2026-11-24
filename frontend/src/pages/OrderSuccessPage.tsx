import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import type { Order } from '../types/app';
import { labels, money, orderCode, shippingAddress } from './account/orderPresentation';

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
  const received = !['cancelled','rejected'].includes(order.status);
  return <main className="customer-page order-success-page"><div className="wrap"><nav className="bb-breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><span>Đơn hàng của bạn</span></nav><section className="order-confirmation-banner"><div><span><Check size={18}/>{received?'Đã tiếp nhận đơn hàng':labels[order.status]}</span><h1>{received?'Đặt hàng thành công!':`Đơn hàng ${labels[order.status].toLocaleLowerCase('vi')}`}</h1><p>Cảm ơn bạn đã chọn BlueBook.<br/>Bạn có thể theo dõi quá trình xử lý trong chi tiết đơn hàng.</p></div><img src="/figma-assets/59-454-HomepageSculpturalBookStack.png" alt="" width="192" height="142"/></section><div className="order-confirmation-grid"><section><header><h2>Đơn hàng {orderCode(order.id)}</h2><span>{labels[order.status]}</span></header><div className="confirmation-books">{order.items.map((item,index)=><div key={`${item.bookId}-${index}`}>{item.imageUrl&&<img src={item.imageUrl} alt=""/>}<span>{item.title}<small>{item.quantity} cuốn sách</small></span></div>)}</div><div className="confirmation-delivery"><small>Giao đến</small><p><strong>{order.shipping_recipient_name || order.customer_name}</strong> · {order.shipping_phone || order.phone}</p><p>{shippingAddress(order) || order.address}</p></div></section><aside><h2>{order.payment_method==='payos'?'Thanh toán online':'Thanh toán khi nhận hàng'}</h2><p>{order.payment?.status==='paid'?'Đã thanh toán':order.payment_method==='payos'?'Kiểm tra trạng thái trong đơn hàng':'Chưa thanh toán · COD'}</p><div><span>Tiền sách sau ưu đãi</span><strong>{money.format(order.total)}</strong></div>{!!order.bluk_used&&<p>Đã sử dụng {order.bluk_used.toLocaleString('vi-VN')} Bluk</p>}<small>Phí giao hàng sẽ được xác nhận sau.</small></aside></div><div className="confirmation-actions"><Link className="bb-pill" to="/orders">Theo dõi đơn hàng</Link><Link to="/books">Tiếp tục khám phá sách →</Link></div></div></main>;
}
