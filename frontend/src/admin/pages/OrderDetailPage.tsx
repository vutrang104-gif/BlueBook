import { ArrowLeft,MapPin,UserRound } from 'lucide-react';
import { useEffect,useState } from 'react';
import { Link,useParams } from 'react-router-dom';
import { adminApi } from '../api';
import { ErrorState,Loading,Modal,money,statusLabel } from '../components/Common';
import type { Order } from '../../types/app';

export function OrderDetailPage(){
  const {id}=useParams(),orderId=Number(id),[order,setOrder]=useState<Order|null>(null),[action,setAction]=useState<string|null>(null),[reason,setReason]=useState(''),[error,setError]=useState('');
  const load=()=>adminApi.order(orderId).then(setOrder).catch(e=>setError(e.message));
  useEffect(()=>{if(Number.isInteger(orderId))load();else setError('Mã đơn không hợp lệ')},[orderId]);
  const submit=async()=>{if(!action)return;try{await adminApi.updateOrder(orderId,action,reason);setAction(null);setReason('');load()}catch(cause){setError((cause as Error).message)}};
  if(!order)return <>{error?<ErrorState message={error}/>:<Loading/>}</>;
  const address=[order.shipping_address_line,order.shipping_ward,order.shipping_district,order.shipping_province].filter(Boolean).join(', ')||order.address;
  const terminal=['completed','rejected','cancelled'].includes(order.status);
  return <div className="bo-detail-page">
    <header className="bo-detail-head">
      <div><Link className="bo-back-link" to="/admin/orders"><ArrowLeft/>Quay lại đơn hàng</Link><div className="bo-detail-title"><h1>Đơn #{String(order.id).padStart(4,'0')}</h1><em className={`bo-status ${order.status}`}>{statusLabel[order.status]}</em></div><p>Tạo {new Date(order.created_at).toLocaleString('vi-VN')} · Cập nhật {new Date(order.updated_at||order.created_at).toLocaleString('vi-VN')}</p></div>
    </header>
    {error&&<ErrorState message={error}/>}
    <div className="bo-order-main-grid">
      <section className="bo-panel bo-info-card bo-order-info-card">
        <div className="bo-section-title"><UserRound/><div><span>KHÁCH HÀNG</span><h2>Thông tin người mua</h2></div></div>
        <dl><div><dt>Họ tên</dt><dd>{order.customer_name}</dd></div><div><dt>Email</dt><dd>{order.email}</dd></div><div><dt>Điện thoại</dt><dd>{order.phone}</dd></div></dl>
        <div className="bo-order-section-divider"/>
        <div className="bo-section-title"><MapPin/><div><span>GIAO HÀNG</span><h2>Thông tin giao hàng</h2></div></div>
        <dl><div><dt>Người nhận</dt><dd>{order.shipping_recipient_name||order.customer_name}</dd></div><div><dt>Điện thoại</dt><dd>{order.shipping_phone||order.phone}</dd></div><div><dt>Địa chỉ</dt><dd>{address}</dd></div><div><dt>Ghi chú</dt><dd>{order.shipping_note||order.note||'Không có'}</dd></div></dl>
      </section>
      <section className="bo-panel bo-order-content-card">
        <div className="bo-panel-head"><div><span>SẢN PHẨM</span><h2>{order.items.length} dòng sách</h2></div></div>
        <div className="bo-product-list">{order.items.map((item,index)=><article key={`${item.bookId}-${index}`}>{item.imageUrl?<img src={item.imageUrl} alt=""/>:<span className="bo-product-placeholder">B</span>}<div><b>{item.title}</b><small>{money.format(item.price)} × {item.quantity}</small></div><strong>{money.format(item.price*item.quantity)}</strong></article>)}</div>
        <div className="bo-order-section-divider"/>
        <div className="bo-order-total"><span>Tổng đơn</span><strong>{money.format(order.total)}</strong></div>
        <div className="bo-order-section-divider"/>
        <div className="bo-panel-head bo-order-history-head"><div><span>TRẠNG THÁI</span><h2>Lịch sử đơn hàng</h2></div></div>
        <div className="bo-timeline">{order.status_history?.length?order.status_history.map(entry=><article key={entry.id}><i/><div><b>{entry.from_status?statusLabel[entry.to_status]:'Đã tạo'}</b><small>{new Date(entry.created_at).toLocaleString('vi-VN')}{entry.actor_name?` · ${entry.actor_name}`:''}</small>{entry.reason&&<p><span>Lý do:</span> {entry.reason}</p>}</div></article>):<p className="bo-muted">Chưa có lịch sử trạng thái.</p>}</div>
        {!terminal&&<><div className="bo-order-section-divider"/><div className="bo-order-actions">{order.status==='pending'&&<><button className="bo-primary" onClick={()=>setAction('approved')}>Xác nhận</button><button className="bo-danger-outline" onClick={()=>setAction('rejected')}>Từ chối</button><button className="bo-danger-ghost" onClick={()=>setAction('cancelled')}>Hủy đơn</button></>}{order.status==='approved'&&<><button className="bo-primary" onClick={()=>setAction('completed')}>Hoàn tất</button><button className="bo-danger-outline" onClick={()=>setAction('cancelled')}>Hủy đơn</button></>}</div></>}
      </section>
    </div>
    {action&&<Modal title={`${statusLabel[action]} đơn #${String(order.id).padStart(4,'0')}?`} onClose={()=>setAction(null)}>{['rejected','cancelled'].includes(action)&&<label className="bo-field">Lý do<textarea value={reason} onChange={e=>setReason(e.target.value)} placeholder="Nhập lý do xử lý"/></label>}<div className="bo-modal-actions"><button onClick={()=>setAction(null)}>Quay lại</button><button className={['rejected','cancelled'].includes(action)?'bo-warn-button':'bo-primary'} onClick={submit}>Xác nhận</button></div></Modal>}
  </div>;
}
