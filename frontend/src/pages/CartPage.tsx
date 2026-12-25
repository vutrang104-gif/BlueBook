import { Minus, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { AccountModal } from './account/AccountModal';
import { BookThumbnail } from '../components/books/BookArtwork';
import { useStore } from '../features/store/StoreContext';
import { useToast } from '../components/Toast';
import { cartLineAvailability, cartLineAvailabilityLabel } from '../features/store/cartState';
import { bookIsPurchasable } from '../features/store/bookAvailability';
import { fetchBooks } from '../services/books';
import type { Book } from '../types/book';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

function CartQuantityInput({ book, quantity, onChange }: { book: Book; quantity: number; onChange: (quantity: number) => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const canEdit = bookIsPurchasable(book);
  const commit = () => {
    setDraft(null);
    if (draft === null || draft === '' || !canEdit) return;
    const entered = Number(draft);
    const next = Math.min(book.stock, Math.max(1, entered));
    if (entered > book.stock) toast.info(`Chỉ còn ${book.stock} cuốn trong kho.`);
    if (next !== quantity) onChange(next);
  };
  return <input
    type="text"
    inputMode="numeric"
    pattern="[0-9]*"
    aria-label={`Số lượng ${book.title}`}
    aria-invalid={draft !== null && draft !== '' && (Number(draft) < 1 || Number(draft) > book.stock)}
    value={draft ?? String(quantity)}
    disabled={!canEdit}
    onFocus={event => event.currentTarget.select()}
    onChange={event => {
      const text = event.currentTarget.value;
      if (!/^\d*$/.test(text)) return;
      setDraft(text);
      const next = Number(text);
      if (Number.isSafeInteger(next) && next >= 1 && next <= book.stock && next !== quantity) onChange(next);
    }}
    onBlur={commit}
    onKeyDown={event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.currentTarget.blur();
      }
    }}
  />;
}

function EmptyCart() {
  const [suggestions, setSuggestions] = useState<Book[]>([]);
  useEffect(() => {
    let active = true;
    fetchBooks('', '', 2, 1, { sort: 'newest' }).then(page => {
      if (active) setSuggestions(page.items);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return <section className="commerce-cart-empty commerce-empty-panel">
    <div>
      <h2>Giỏ hàng của bạn đang trống</h2>
      <p>Chưa có sản phẩm nào trong giỏ hàng.</p>
      <Link className="commerce-primary" to="/books">Khám phá sách →</Link>
    </div>
    {suggestions.length > 0 && <div>
      <h3>{suggestions.length === 2 ? 'Hai cuốn để bắt đầu' : 'Gợi ý để bắt đầu'}</h3>
      <div className="commerce-empty-suggestions">
        {suggestions.map(book => <article key={book.id}>
          <BookThumbnail book={book} fallback={<span className="commerce-cart-cover">{book.title.slice(0, 1)}</span>}/>
          <div><strong>{book.title}</strong><p>{money.format(book.price)}</p><Link to={`/books/${book.id}`}>Xem sách</Link></div>
        </article>)}
      </div>
    </div>}
  </section>;
}

export function CartPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, cart, changeCart, reconcileCart, cartReconciliation } = useStore();
  const storageKey = `bluebook-cart-selection-${user?.id}`;
  const [excluded, setExcluded] = useState<Set<number>>(() => {
    try { return new Set(JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')); }
    catch { return new Set(); }
  });
  const [removing, setRemoving] = useState<number[]>([]);
  const selectAll = useRef<HTMLInputElement>(null);
  const selected = cart.filter(line => !excluded.has(line.book.id));
  const count = selected.reduce((sum, line) => sum + line.quantity, 0);
  const total = selected.reduce((sum, line) => sum + line.book.price * line.quantity, 0);
  const hasStockIssue = selected.some(line => cartLineAvailability(line) !== 'available');

  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selected.length > 0 && selected.length < cart.length;
  }, [selected.length, cart.length]);
  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify([...excluded]));
  }, [excluded, storageKey]);

  function changeQuantity(id: number, quantity: number) {
    const line = cart.find(item => item.book.id === id);
    if (!line) return;
    if (quantity === 0) { setRemoving([id]); return; }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity === line.quantity) return;
    if (quantity > line.quantity && (!bookIsPurchasable(line.book) || quantity > line.book.stock)) {
      toast.info(`Chỉ còn ${line.book.stock} cuốn trong kho.`);
      return;
    }
    changeCart(cart.map(item => item.book.id === id ? { ...item, quantity } : item));
  }

  function removeSelected() {
    const ids = new Set(removing);
    changeCart(cart.filter(line => !ids.has(line.book.id)));
    setExcluded(current => new Set([...current].filter(id => !ids.has(id))));
    setRemoving([]);
    toast.info(ids.size > 1 ? `Đã xóa ${ids.size} sách khỏi giỏ hàng.` : 'Đã xóa sách khỏi giỏ hàng.');
  }

  return <main className="commerce-cart commerce-wrap">
    <div className="commerce-cart-heading">
      <h1>Giỏ hàng</h1>
      {cart.length > 0 && <Link className="commerce-primary" to="/books">Tiếp tục chọn sách <span aria-hidden="true">→</span></Link>}
    </div>
    {cart.length === 0 ? <EmptyCart/> : (
      <div className="commerce-cart-layout">
        <section aria-label="Sách trong giỏ hàng">
          <div className="commerce-cart-select">
            <label><input ref={selectAll} type="checkbox" checked={selected.length === cart.length}
              onChange={() => setExcluded(selected.length === cart.length ? new Set(cart.map(line => line.book.id)) : new Set())}/>Chọn tất cả ({cart.length})</label>
            <button type="button" disabled={!selected.length} onClick={() => setRemoving(selected.map(line => line.book.id))}>Xóa đã chọn</button>
          </div>
          <div className="commerce-cart-grid commerce-cart-labels" aria-hidden="true"><span>Sách</span><span>Đơn giá</span><span>Số lượng</span><span>Thành tiền</span><span/></div>
          {cart.map(line => {
            const { book, quantity } = line;
            const availability = cartLineAvailability(line);
            return <article className="commerce-cart-grid commerce-cart-line" key={book.id}>
              <div className="commerce-cart-book">
                <input type="checkbox" aria-label={`Chọn ${book.title}`} checked={!excluded.has(book.id)}
                  onChange={() => setExcluded(current => {
                    const next = new Set(current);
                    if (next.has(book.id)) next.delete(book.id);
                    else next.add(book.id);
                    return next;
                  })}/>
                <Link className="commerce-cart-cover" to={`/books/${book.id}`} aria-label={`Xem ${book.title}`}>
                  <BookThumbnail book={book} fallback={<span>{book.title.slice(0, 1)}</span>}/>
                </Link>
                <div className="commerce-cart-copy">
                  <Link to={`/books/${book.id}`}>{book.title}</Link>
                  {book.author && <small>{book.author}</small>}
                  {availability !== 'available' && <small className="commerce-stock-error">{cartLineAvailabilityLabel(availability)}</small>}
                </div>
              </div>
              <strong className="commerce-cart-unit">{money.format(book.price)}</strong>
              <div className="commerce-cart-stepper">
                <button type="button" aria-label={`Giảm số lượng ${book.title}`} onClick={() => changeQuantity(book.id, quantity - 1)}><Minus size={15}/></button>
                <CartQuantityInput book={book} quantity={quantity} onChange={next => changeQuantity(book.id, next)}/>
                <button type="button" aria-label={`Tăng số lượng ${book.title}`} disabled={availability !== 'available' || quantity >= book.stock} onClick={() => changeQuantity(book.id, quantity + 1)}><Plus size={15}/></button>
              </div>
              <strong className="commerce-cart-subtotal">{money.format(book.price * quantity)}</strong>
              <button type="button" className="commerce-cart-delete" aria-label={`Xóa ${book.title}`} onClick={() => setRemoving([book.id])}>Xóa</button>
            </article>;
          })}
        </section>
        <aside className="commerce-cart-summary">
          <h2>Tóm tắt đơn hàng</h2>
          <dl><div><dt>Số cuốn</dt><dd>{count}</dd></div><div><dt>Tạm tính</dt><dd>{money.format(total)}</dd></div></dl>
          <p>Phí giao hàng và ưu đãi được xác nhận khi đặt hàng.</p>
          {hasStockIssue && <div className="commerce-cart-warning" role="alert"><strong>Tồn kho đã thay đổi</strong><p>Một hoặc nhiều sách vượt quá số lượng tồn kho. Vui lòng điều chỉnh trước khi đặt hàng.</p></div>}
          {cartReconciliation === 'checking' && <p role="status">Đang cập nhật giá và tồn kho…</p>}
          {cartReconciliation === 'error' && <div className="commerce-cart-warning" role="alert">
            <strong>Không thể xác minh giá và tồn kho.</strong><p>Vui lòng thử lại trước khi đặt hàng.</p><button type="button" onClick={() => void reconcileCart().catch(() => undefined)}>Thử lại</button>
          </div>}
          <button className="commerce-primary" type="button" disabled={!selected.length || hasStockIssue || cartReconciliation !== 'valid'}
            onClick={() => navigate(`/checkout?books=${selected.map(line => line.book.id).join(',')}`)}>Tiến hành đặt hàng <span aria-hidden="true">→</span></button>
        </aside>
      </div>
    )}
    {removing.length > 0 && <AccountModal title="Xóa sách khỏi giỏ hàng?" onClose={() => setRemoving([])}
      footer={<><button className="outline-button" onClick={() => setRemoving([])}>Giữ lại</button><button className="commerce-primary" onClick={removeSelected}>Xóa sách</button></>}>
      {removing.length} đầu sách sẽ được xóa khỏi giỏ.
    </AccountModal>}
  </main>;
}
