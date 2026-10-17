import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CartLine } from '../types/app';
import { useRef } from 'react';
import { useModalLifecycle } from './useModalLifecycle';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function CartDrawer({ lines, onChange, onClose }: { lines: CartLine[]; onChange: (lines: CartLine[]) => void; onClose: () => void }) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLElement>(null);
  useModalLifecycle(dialog, onClose, { initialFocus: 'button[aria-label="Đóng"]', fallbackFocus: '.site-header .cart-button' });
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = lines.reduce((sum, line) => sum + line.book.price * line.quantity, 0);
  const update = (id: number, delta: number) => onChange(lines.map(line => line.book.id === id ? { ...line, quantity: Math.min(line.book.stock, line.quantity + delta) } : line).filter(line => line.quantity > 0));
  const viewCart = () => { onClose(); navigate('/cart'); };
  return <div className="drawer-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}><aside ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" className="cart-drawer" aria-label="Giỏ hàng nhanh">
    <div className="drawer-head"><div><span className="eyebrow">ĐÃ THÊM VÀO GIỎ ✓</span><h2>{quantity} sản phẩm</h2></div><button className="close-button static" onClick={onClose} aria-label="Đóng"><X size={20}/></button></div>
    {lines.length === 0 ? <div className="empty-cart"><ShoppingBag size={44}/><h3>Giỏ hàng đang trống</h3><p>Hãy chọn một cuốn sách bạn yêu thích.</p></div> : <>
      <div className="cart-lines">{lines.map(line => <div className="cart-line" key={line.book.id}><div className="mini-cover" style={{ backgroundImage: line.book.image_url ? `url(${line.book.image_url})` : undefined }}>{!line.book.image_url && line.book.title.slice(0, 1)}</div><div className="cart-line-info"><strong>{line.book.title}</strong><span>{money.format(line.book.price)}</span><div className="quantity"><button onClick={() => update(line.book.id, -1)} aria-label="Giảm số lượng"><Minus size={13}/></button><b>{line.quantity}</b><button onClick={() => update(line.book.id, 1)} disabled={line.quantity >= line.book.stock} aria-label="Tăng số lượng"><Plus size={13}/></button><button className="trash" onClick={() => onChange(lines.filter(item => item.book.id !== line.book.id))} aria-label="Xóa khỏi giỏ"><Trash2 size={15}/></button></div></div></div>)}</div>
      <div className="cart-summary"><div><span>Tạm tính</span><strong>{money.format(total)}</strong></div><p>Quản lý đầy đủ số lượng và giao hàng tại trang giỏ hàng.</p><button className="primary-button" onClick={viewCart}>Xem giỏ hàng</button></div>
    </>}
  </aside></div>;
}
