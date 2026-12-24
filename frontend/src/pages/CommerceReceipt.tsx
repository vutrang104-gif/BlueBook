import type { Order } from '../types/app';
import { money, shippingAddress } from './account/orderPresentation';
import { Link } from 'react-router-dom';
import { formatAddressPhone } from '../features/addresses/addressText';
import { OrderThumbnail } from '../components/books/BookArtwork';

const price = (value: number) => money.format(value).replace(/\s+₫/, '₫');

export function CommerceReceipt({ order, amount, amountLabel, statusLabel }: {
  order: Order;
  amount: number;
  amountLabel: string;
  statusLabel: string;
}) {
  return <div className="commerce-receipt-card">
    <header>
      <div><span>Mã đơn hàng</span><strong>BB-{String(order.id).padStart(4, '0')}</strong></div>
      <div><span>{amountLabel}</span><strong>{price(amount)}</strong></div>
    </header>
    <div className="commerce-receipt-body">
      {order.items.length > 0 && <ul>{order.items.map((item, index) => <li key={`${item.bookId}-${index}`}>
        <OrderThumbnail item={item} fallback={<span className="commerce-receipt-cover" aria-hidden="true"/>}/>
        <div><strong>{item.title}</strong>{item.author && <small>{item.author}</small>}</div>
        <span aria-label={`Số lượng ${item.quantity}`}>{item.quantity} cuốn</span>
        <b>{price(item.grossLineTotal ?? item.price * item.quantity)}</b>
      </li>)}</ul>}
      <div className="commerce-receipt-delivery">
        <div><p><strong>{order.shipping_recipient_name || order.customer_name} · {formatAddressPhone(order.shipping_phone || order.phone)}</strong></p><p>{shippingAddress(order)}</p></div>
        <div>
          {order.promotion && <strong>{order.promotion.code} · −{price(order.promotion.discountAmount)}</strong>}
          {order.vip_discount > 0 && <small>Ưu đãi thành viên · −{price(order.vip_discount)}</small>}
          {!!order.bluk_used && <small><Link to="/rewards?view=history">{order.bluk_status === 'reserved' ? 'Tạm giữ' : ['released', 'restored'].includes(order.bluk_status ?? '') ? 'Bluk đã hoàn' : 'Bluk dùng cho đơn'} {order.bluk_used.toLocaleString('vi-VN')} Bluk</Link></small>}
          <small>{statusLabel}</small>
        </div>
      </div>
    </div>
  </div>;
}
