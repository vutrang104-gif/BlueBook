import { useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import type { CartLine, User } from '../types/app';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export function CartDrawer({ user, lines, onChange, onClose, onOrdered }: { user: User; lines: CartLine[]; onChange: (lines: CartLine[]) => void; onClose: () => void; onOrdered: () => void }) {
  const [checkout, setCheckout] = useState(false);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ customerName: user.name, phone: '', address: '', note: '' });
  const total = useMemo(() => lines.reduce((sum, line) => sum + line.book.price * line.quantity, 0), [lines]);
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const update = (id: number, delta: number) => onChange(lines.map(line => line.book.id === id ? { ...line, quantity: Math.min(line.book.stock, line.quantity + delta) } : line).filter(line => line.quantity > 0));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.checkout({ ...form, items: lines.map(line => ({ bookId: line.book.id, quantity: line.quantity })) }); onChange([]); setSuccess(true); onOrdered(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể tạo đơn hàng'); } finally { setBusy(false); }
  };
  return <div className="drawer-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><aside className="cart-drawer">
    <div className="drawer-head"><div><span className="eyebrow">GIỎ HÀNG CỦA BẠN</span><h2>{quantity} sản phẩm</h2></div><button className="close-button static" onClick={onClose}><X size={20}/></button></div>
    {success ? <div className="order-success"><CheckCircle2 size={48}/><h3>Đã gửi đơn hàng</h3><p>Đơn đang chờ quản trị viên xác nhận. Bạn có thể theo dõi trong mục “Đơn của tôi”.</p><button className="primary-button" onClick={onClose}>Tiếp tục xem sách</button></div> : lines.length === 0 ? <div className="empty-cart"><ShoppingBag size={44}/><h3>Giỏ hàng đang trống</h3><p>Hãy chọn một cuốn sách bạn yêu thích.</p></div> : <>
      <div className="cart-lines">{lines.map(line => <div className="cart-line" key={line.book.id}><div className="mini-cover">{line.book.title.slice(0, 1)}</div><div className="cart-line-info"><strong>{line.book.title}</strong><span>{money.format(line.book.price)}</span><div className="quantity"><button onClick={() => update(line.book.id, -1)}><Minus size={13}/></button><b>{line.quantity}</b><button onClick={() => update(line.book.id, 1)}><Plus size={13}/></button><button className="trash" onClick={() => onChange(lines.filter(x => x.book.id !== line.book.id))}><Trash2 size={15}/></button></div></div></div>)}</div>
      {!checkout ? <div className="cart-summary"><div><span>Tạm tính</span><strong>{money.format(total)}</strong></div><p>Thanh toán khi nhận hàng. Đơn sẽ được admin xét duyệt.</p><button className="primary-button" onClick={() => setCheckout(true)}>Tiến hành đặt hàng</button></div> : <form className="checkout-form" onSubmit={submit}><h3>Thông tin nhận sách</h3><label>Người nhận<input required value={form.customerName} onChange={e => setForm({ ...form, customerName: e.target.value })}/></label><label>Số điện thoại<input required pattern="[0-9+ ]{8,15}" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}/></label><label>Địa chỉ<textarea required value={form.address} onChange={e => setForm({ ...form, address: e.target.value })}/></label><label>Ghi chú<textarea value={form.note} onChange={e => setForm({ ...form, note: e.target.value })}/></label>{error && <div className="form-error">{error}</div>}<button className="primary-button" disabled={busy}>{busy ? 'Đang gửi...' : `Đặt đơn · ${money.format(total)}`}</button><button type="button" className="text-button" onClick={() => setCheckout(false)}>Quay lại giỏ hàng</button></form>}
    </>}
  </aside></div>;
}
