import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CartLine } from '../types/app';
import { useRef } from 'react';
import { cartLineAvailability, cartLineAvailabilityLabel } from '../features/store/cartState';
import { useModalLifecycle } from './useModalLifecycle';
import { BookThumbnail } from './books/BookArtwork';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const formatPrice = (value: number) => money.format(value).replace(/\s+₫/, '₫');

export function CartDrawer({ lines, onChange, onClose }: { lines: CartLine[]; onChange: (lines: CartLine[]) => void; onClose: () => void }) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLElement>(null);
  useModalLifecycle(dialog, onClose, { initialFocus: 'button[aria-label="Đóng"]', fallbackFocus: '.site-header .cart-button' });
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = lines.reduce((sum, line) => sum + line.book.price * line.quantity, 0);
  const update = (id: number, delta: number) => onChange(lines.map(line => line.book.id === id ? { ...line, quantity: line.quantity + delta } : line).filter(line => line.quantity > 0));
  const viewCart = () => { onClose(); navigate('/cart'); };
  return <div className="drawer-backdrop version-a-drawer-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}><aside ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" className="cart-drawer version-a-cart-drawer" aria-label="Giỏ hàng nhanh">
    <div className="drawer-head"><div><span className="eyebrow">{lines.length ? 'ĐÃ THÊM VÀO GIỎ' : 'GIỎ HÀNG'}</span><h2>{quantity} sản phẩm</h2></div><button className="close-button static" onClick={onClose} aria-label="Đóng"><X size={20}/></button></div>
    {lines.length === 0 ? <div className="empty-cart"><ShoppingBag size={44}/><h3>Giỏ hàng đang trống</h3><p>Hãy chọn một cuốn sách bạn yêu thích.</p></div> : <>
      <div className="cart-lines">{lines.map(line => {
        const availability = cartLineAvailability(line);
        return <div className="cart-line" key={line.book.id}>
        <div className="mini-cover"><BookThumbnail book={line.book} fallback={<span>{line.book.title.slice(0, 1)}</span>}/></div>
        <div className="cart-line-info">
          <strong>{line.book.title}</strong><span>{formatPrice(line.book.price)}</span>
          {availability !== 'available' && <small className="commerce-stock-error">{cartLineAvailabilityLabel(availability)}</small>}
          <div className="commerce-drawer-actions">
            <div className="quantity">
              <button onClick={() => update(line.book.id, -1)} aria-label={`Giảm số lượng ${line.book.title}`}><Minus size={13}/></button>
              <b>{line.quantity}</b>
              <button onClick={() => update(line.book.id, 1)} disabled={availability !== 'available' || line.quantity >= line.book.stock} aria-label={`Tăng số lượng ${line.book.title}`}><Plus size={13}/></button>
            </div>
            <button className="commerce-drawer-delete" onClick={() => onChange(lines.filter(item => item.book.id !== line.book.id))} aria-label={`Xóa ${line.book.title} khỏi giỏ`}>Xóa</button>
          </div>
        </div>
      </div>;
      })}</div>
      <div className="cart-summary"><div><span>Tạm tính</span><strong>{formatPrice(total)}</strong></div><button className="commerce-primary" onClick={viewCart}>Xem giỏ hàng</button><p>Quản lý đầy đủ số lượng và giao hàng tại trang giỏ hàng.</p></div>
    </>}
  </aside></div>;
}
