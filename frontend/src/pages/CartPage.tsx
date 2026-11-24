import { Action } from '../components/Action';
import { ArrowRight, BookOpen, Minus, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { AccountModal } from './account/AccountModal';
import { useStore } from '../features/store/StoreContext';
import { cartLineAvailability, cartLineAvailabilityLabel } from '../features/store/cartState';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function CartPage() {
  const navigate = useNavigate();
  const { cart, changeCart, reconcileCart, cartReconciliation } = useStore();
  const [excluded, setExcluded] = useState<Set<number>>(() => new Set());
  const [removing, setRemoving] = useState<number[]>([]);
  const selected = cart.filter(line => !excluded.has(line.book.id));
  const toggle = (id: number) => setExcluded(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const count = selected.reduce((sum, line) => sum + line.quantity, 0);
  const total = selected.reduce((sum, line) => sum + line.book.price * line.quantity, 0);
  const hasStockIssue = selected.some(line => cartLineAvailability(line) !== 'available');
  const cartUnverified = cartReconciliation !== 'valid';
  const update = (id: number, delta: number) => {
    if (delta < 0 && cart.find(line => line.book.id === id)?.quantity === 1) { setRemoving([id]); return; }
    changeCart(cart.map(line => line.book.id === id
      ? { ...line, quantity: Math.min(line.book.stock, line.quantity + delta) }
      : line).filter(line => line.quantity > 0));
  };

  if (!cart.length) {
    return (
      <main className="customer-page cart-page cart-page-empty">
        <section className="empty-page-state wrap cart-empty-card">
          <img className="cart-empty-art" src="/figma-assets/214-4306-CartHomepageBookIllustration.png" alt=""/>
          <h1>Giỏ hàng của bạn đang trống</h1>
          <p>Chưa có sản phẩm nào trong giỏ hàng.</p>
          <Link data-action="" data-variant="primary" data-density="comfortable" className="primary-button cart-empty-cta" to="/books">
            <BookOpen size={16} /><span>Khám phá sách</span>
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="customer-page cart-page">
      <nav className="wrap bb-breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><span>Giỏ hàng</span></nav>
      <div className="wrap cart-header-wrap">
        <img className="cart-heading-art" src="/figma-assets/214-4306-CartHomepageBookIllustration.png" alt=""/>
        <div className="page-heading cart-heading">
          <h1>Giỏ hàng của bạn</h1>
          <p>Những cuốn sách hay đang chờ về kệ của bạn.</p>
        </div>
      </div>

      <div className="wrap cart-page-layout">
        <section className="cart-page-list">
          <div className="cart-selection-toolbar"><label><input type="checkbox" checked={selected.length===cart.length} onChange={()=>setExcluded(selected.length===cart.length ? new Set(cart.map(line=>line.book.id)) : new Set())}/>Chọn tất cả ({cart.length})</label><button disabled={!selected.length} onClick={()=>setRemoving(selected.map(line=>line.book.id))}>Xóa đã chọn</button></div>
          <div className="cart-list-heading">
            <span className="col-book">Sản phẩm</span>
            <span className="col-price">Đơn giá</span>
            <span className="col-quantity">Số lượng</span>
            <span className="col-subtotal">Thành tiền</span>
          </div>
          <div className="cart-rows-container">
            {cart.map(line => {
              const isLowStock = line.book.stock > 0 && line.book.stock <= 5;
              const availability = cartLineAvailability(line);
              return (
                <article className="cart-page-row" key={line.book.id}>
                  <input className="cart-line-select" type="checkbox" aria-label={`Chọn ${line.book.title}`} checked={!excluded.has(line.book.id)} onChange={()=>toggle(line.book.id)}/>
                  <Link
                    className={`cart-page-cover${line.book.image_url ? '' : ' placeholder-cover'}`}
                    to={`/books/${line.book.id}`}
                    style={{ backgroundImage: line.book.image_url ? `url(${line.book.image_url})` : undefined }}
                    title={line.book.title}
                  >
                    <span className="cover-spine-crease" aria-hidden="true" />
                    {!line.book.image_url && <span className="placeholder-book-face">
                      <span className="placeholder-frame" />
                      <em className="placeholder-letter">{line.book.title.slice(0, 1)}</em>
                      <small className="placeholder-brand">BLUEBOOK</small>
                    </span>}
                  </Link>
                  <div className="cart-page-copy">
                    <Link to={`/books/${line.book.id}`} className="cart-book-title">{line.book.title}</Link>
                    <div className="cart-book-meta">
                      <span>{line.book.category || 'Sách'}</span>
                      <span className="cart-meta-separator">·</span>
                      <span>{line.book.author || 'BlueBook Studio'}</span>
                    </div>
                    <div className="cart-stock-status">
                      {availability === 'inactive'
                        ? <span className="cart-stock-pill out-of-stock">{cartLineAvailabilityLabel(availability)}</span>
                        : availability === 'out-of-stock'
                        ? <span className="cart-stock-pill out-of-stock">Tạm hết hàng</span>
                        : availability === 'insufficient-stock'
                          ? <span className="cart-stock-pill out-of-stock">Chỉ còn {line.book.stock} cuốn</span>
                          : isLowStock
                          ? <span className="cart-stock-pill low-stock">Chỉ còn {line.book.stock} cuốn</span>
                          : <span className="cart-stock-pill in-stock">Còn {line.book.stock} cuốn</span>}
                    </div>
                  </div>
                  <div className="cart-page-price">
                    <span className="cart-mobile-label">Đơn giá</span><b>{money.format(line.book.price)}</b>
                  </div>
                  <div className="cart-stepper-cell">
                    <span className="cart-mobile-label">Số lượng</span>
                    <div className="cart-stepper">
                      <button onClick={() => update(line.book.id, -1)} aria-label={`Giảm số lượng ${line.book.title}`} className="stepper-btn">
                        <Minus size={13} />
                      </button>
                      <b className="stepper-val">{line.quantity}</b>
                      <button onClick={() => update(line.book.id, 1)} disabled={line.quantity >= line.book.stock} aria-label={`Tăng số lượng ${line.book.title}`} className="stepper-btn">
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="cart-page-subtotal">
                    <span className="cart-mobile-label">Thành tiền</span>
                    <strong className="subtotal-amount">{money.format(line.book.price * line.quantity)}</strong>
                    <Action variant="danger" density="compact" className="cart-delete-button" onClick={() => setRemoving([line.book.id])} title="Xóa sách này khỏi giỏ hàng">
                      <Trash2 size={13} /><span>Xóa</span>
                    </Action>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <aside className="order-summary cart-slipcase-summary">
          <div className="summary-card-inner">
            <div className="summary-header"><h2>Tóm tắt đơn hàng</h2></div>
            <dl className="summary-lines">
              <div className="summary-line"><dt>Số sản phẩm</dt><dd>{count}</dd></div>
              <div className="summary-line"><dt>Tạm tính</dt><dd>{money.format(total)}</dd></div>
              <div className="summary-line"><dt>Phí giao hàng</dt><dd>Xác nhận sau</dd></div>
            </dl>
            <div className="summary-total-divider" />
            <div className="summary-total">
              <span>Tổng cộng</span><strong className="total-amount-display">{money.format(total)}</strong>
            </div>
            {hasStockIssue && <div className="form-error cart-stock-warning">
              Một hoặc nhiều sản phẩm vượt quá số lượng tồn kho. Vui lòng điều chỉnh trước khi đặt hàng.
            </div>}
            {cartReconciliation === 'checking' && <div className="notice">Đang cập nhật giá và tồn kho…</div>}
            {cartReconciliation === 'error' && <div className="form-error cart-stock-warning">
              Không thể xác minh giá và tồn kho. Vui lòng thử lại.
              <button className="text-button" onClick={() => void reconcileCart().catch(() => undefined)}>Thử lại</button>
            </div>}
            <Action className="primary-button cart-submit-button" disabled={!selected.length || hasStockIssue || cartUnverified} onClick={() => navigate(`/checkout?books=${selected.map(line=>line.book.id).join(',')}`)}>
              <span>Thanh toán ({count})</span><ArrowRight size={17} />
            </Action>
            <p className="cart-payment-note">Phí vận chuyển và ưu đãi được tính ở bước thanh toán.</p>
          </div>
        </aside>
      </div>
      {removing.length>0 && <AccountModal title="Xóa sách khỏi giỏ hàng?" description="Bạn có thể thêm lại sách từ tủ sách bất cứ lúc nào." onClose={()=>setRemoving([])} footer={<><button className="outline-button" onClick={()=>setRemoving([])}>Giữ lại</button><Action variant="danger" onClick={()=>{changeCart(cart.filter(line=>!removing.includes(line.book.id)));setRemoving([]);}}>Xóa sách</Action></>}>{removing.length} đầu sách sẽ được xóa khỏi giỏ.</AccountModal>}
    </main>
  );
}
