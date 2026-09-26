import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, ChevronRight, Eye, LogOut, MapPin, PackageCheck, Phone, Plus, ReceiptText, Search, Settings, ShoppingBag, Sparkles, StickyNote, UserRound } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { LoginModal } from './components/LoginModal';
import { BookDetail } from './components/BookDetail';
import { api } from './services/api';
import { fetchBooks } from './services/books';
import type { CartLine, Order, User } from './types/app';
import type { Book, RecommendationResult } from './types/book';

const colors = ['#dfd4c8', '#d4dfd3', '#f1dfc9', '#d5d8e4', '#e6d6d8', '#d7e2dc'];
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
type View = 'store' | 'detail' | 'orders' | 'admin';

export default function App() {
  const [items, setItems] = useState<Book[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [categoryOptions, setCategoryOptions] = useState([{ label: 'Tất cả', slug: '' }]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [view, setView] = useState<View>('store');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationResult | null>(null);

  const loadBooks = useCallback(() => {
    let active = true; setLoading(true); setError('');
    const timer = setTimeout(() => fetchBooks(query, category).then(data => active && setItems(data.items)).catch(err => active && setError(err.message)).finally(() => active && setLoading(false)), 180);
    return () => { active = false; clearTimeout(timer); };
  }, [query, category]);
  useEffect(loadBooks, [loadBooks]);
  useEffect(() => { api.categories().then(data => setCategoryOptions([{ label: 'Tất cả', slug: '' }, ...data.map(item => ({ label: item.name, slug: item.slug }))])).catch(() => undefined); }, []);
  useEffect(() => { api.me().then(setUser).catch(() => undefined).finally(() => setAuthReady(true)); }, []);
  const loadRecommendations = useCallback(() => {
    if (user?.role !== 'customer') { setRecommendations(null); return; }
    api.recommendations().then(setRecommendations).catch(() => setRecommendations(null));
  }, [user]);
  useEffect(loadRecommendations, [loadRecommendations]);
  useEffect(() => {
    if (!user) { setCart([]); return; }
    try { setCart(JSON.parse(localStorage.getItem(`bluebook-cart-${user.id}`) || '[]')); } catch { setCart([]); }
  }, [user]);
  const changeCart = (next: CartLine[]) => { setCart(next); if (user) localStorage.setItem(`bluebook-cart-${user.id}`, JSON.stringify(next)); };
  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const addToCart = (book: Book, quantity = 1, openCart = true) => {
    if (!user) { setLoginOpen(true); return; }
    const existing = cart.find(line => line.book.id === book.id);
    changeCart(existing ? cart.map(line => line.book.id === book.id ? { ...line, quantity: Math.min(book.stock, line.quantity + quantity) } : line) : [...cart, { book, quantity: Math.min(book.stock, quantity) }]);
    api.trackBookEvent(book.id, 'add_to_cart').then(loadRecommendations).catch(() => undefined);
    if (openCart) setCartOpen(true);
  };
  const openBook = (book: Book, smooth = true) => {
    setSelectedBook(book); setView('detail');
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    if (user?.role === 'customer') api.trackBookEvent(book.id, 'view').then(loadRecommendations).catch(() => undefined);
  };
  const loggedIn = (next: User) => { setUser(next); setLoginOpen(false); setView(next.role === 'admin' ? 'admin' : selectedBook ? 'detail' : 'store'); };
  const logout = async () => { await api.logout().catch(() => undefined); setUser(null); setView('store'); setAccountOpen(false); };
  const showOrders = async () => { if (!user) return setLoginOpen(true); setView('orders'); setAccountOpen(false); try { setOrders(await api.myOrders()); } catch (e) { setError(e instanceof Error ? e.message : 'Không tải được đơn hàng'); } };
  if (view === 'admin' && user?.role === 'admin') return <AdminDashboard user={user} onStore={() => setView('store')} onLogout={logout}/>;
  return <>
    <header className="site-header"><div className="wrap header-inner"><button className="brand plain-button" onClick={() => setView('store')}><span className="brand-icon"><BookOpen size={22}/></span>BlueBook<span className="brand-dot">.</span></button><nav aria-label="Điều hướng"><button onClick={() => { setView('store'); setTimeout(() => document.querySelector('#books')?.scrollIntoView(), 0); }}>Khám phá sách</button><button onClick={() => { setView('store'); setTimeout(() => document.querySelector('#about')?.scrollIntoView(), 0); }}>Về chúng tôi</button></nav><div className="header-actions">{!authReady ? <span className="header-note">Đang kiểm tra phiên...</span> : user ? <><span className="header-note">Xin chào, {user.name.split(' ').slice(-1)}</span><button className="account-button" onClick={() => setAccountOpen(!accountOpen)}>{user.avatarUrl ? <img src={user.avatarUrl}/> : <UserRound size={18}/>}</button>{accountOpen && <div className="account-menu"><div><b>{user.name}</b><small>{user.email}</small></div><button onClick={showOrders}><PackageCheck/>Đơn của tôi</button>{user.role === 'admin' && <button onClick={() => { setView('admin'); setAccountOpen(false); }}><Settings/>Trang quản trị</button>}<button onClick={logout}><LogOut/>Đăng xuất</button></div>}{user.role === 'customer' && <button className="icon-button cart-button" onClick={() => setCartOpen(true)} aria-label="Giỏ hàng"><ShoppingBag size={20}/>{cartCount > 0 && <span>{cartCount}</span>}</button>}</> : <button className="login-button" onClick={() => setLoginOpen(true)}><UserRound size={17}/>Đăng nhập</button>}</div></div></header>
    {view === 'orders' ? <OrdersPage orders={orders} onBack={() => setView('store')}/> : view === 'detail' && selectedBook ? <BookDetail book={selectedBook} user={user} onBack={() => setView('store')} onCategory={() => { setCategory(selectedBook.category_slug || ''); setView('store'); setTimeout(() => document.querySelector('#books')?.scrollIntoView(), 0); }} onLogin={() => setLoginOpen(true)} onAdd={addToCart}/> : <main><section className="hero"><div className="wrap hero-grid"><div className="hero-copy"><span className="eyebrow"><Sparkles size={15}/> MỖI TRANG SÁCH, MỘT HÀNH TRÌNH</span><h1>Chạm vào<br/><em>thế giới</em> qua<br/>từng trang sách.</h1><p>Tìm cuốn sách dành riêng cho bạn. Một góc nhỏ để khám phá kiến thức, tìm cảm hứng và nuôi dưỡng những ý tưởng mới.</p><a href="#books" className="cta">Khám phá ngay <ArrowRight size={18}/></a><div className="hero-foot"><span className="line"/> Sách hay · Hành trình mới · Cảm hứng mỗi ngày</div></div><div className="hero-art" aria-hidden="true"><span className="art-circle"/><div className="book-stack stack-back">BLUE<br/>BOOK<span>THE READING EDITION</span></div><div className="book-stack stack-front">THE ART<br/>OF<br/>READING<span>VOL. 01 — BLUEBOOK</span></div><span className="art-asterisk">✳</span><span className="art-caption">A little more wonder,<br/>one page at a time.</span></div></div></section>
      {user?.role === 'customer' && recommendations && recommendations.items.length > 0 && <section className="recommendations"><div className="wrap"><div className="recommendation-heading"><div><span className="eyebrow"><Sparkles size={14}/> GỢI Ý RIÊNG CHO BẠN</span><h2>{recommendations.personalized ? 'Có thể bạn sẽ thích' : 'Bắt đầu hành trình đọc'}</h2><p>{recommendations.personalized ? 'Dựa trên những cuốn sách bạn đã xem, thêm vào giỏ và đặt mua.' : 'Một vài lựa chọn đang được độc giả BlueBook quan tâm.'}</p></div><span className="recommendation-badge">Cập nhật theo sở thích</span></div><div className="recommendation-row">{recommendations.items.map(book => <article key={book.id} className="recommendation-card" role="button" tabIndex={0} onClick={() => openBook(book)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') openBook(book, false); }}><div className="recommendation-cover" style={{ backgroundColor: colors[book.id % colors.length], backgroundImage: book.image_url ? `url(${book.image_url})` : undefined }}>{!book.image_url && <BookOpen/>}</div><div><span>{book.category}</span><h3>{book.title}</h3><p>{book.recommendation_reason}</p><strong>{money.format(book.price)}</strong></div><ArrowRight className="recommendation-arrow"/></article>)}</div></div></section>}
      <section className="catalog wrap" id="books"><div className="section-heading"><div><span className="eyebrow">TUYỂN CHỌN DÀNH CHO BẠN</span><h2>Khám phá tủ sách <span>BlueBook</span></h2><p>{user ? 'Chọn sách và thêm vào giỏ hàng của bạn.' : 'Bạn có thể xem toàn bộ sách. Đăng nhập để mua hàng.'}</p></div><div className="count">{loading ? 'Đang tải...' : `${items.length} cuốn sách`}</div></div><div className="toolbar"><div className="categories" role="group">{categoryOptions.map(item => <button key={item.slug} className={category === item.slug ? 'active' : ''} onClick={() => setCategory(item.slug)}>{item.label}</button>)}</div><label className="search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm sách hoặc tác giả..."/></label></div>
      {error ? <div className="notice error">{error}<button onClick={loadBooks}>Thử lại</button></div> : loading ? <div className="notice">Đang tải danh sách sách…</div> : items.length === 0 ? <div className="notice">Không tìm thấy cuốn sách phù hợp.</div> : <div className="book-grid">{items.map(book => <article className="book-card" key={book.id} role="button" tabIndex={0} onClick={() => openBook(book)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') openBook(book, false); }}><div className="book-cover" style={{ backgroundColor: colors[book.id % colors.length], backgroundImage: book.image_url ? `url(${book.image_url})` : undefined }}>{!book.image_url && <><span className="cover-top">BLUEBOOK / COLLECTION</span><span className="cover-title">{book.title}</span><span className="cover-author">{book.author}</span><span className="cover-mark">✳</span></>}</div><div className="book-info"><div className="book-category">{book.category || 'Sách hay'}</div><h3>{book.title}</h3><p>{book.author}</p><div className="book-bottom"><div><strong>{money.format(book.price)}</strong><small>Còn {book.stock} cuốn</small></div>{user?.role === 'customer' ? <button className="add-cart" disabled={book.stock === 0} onClick={event => { event.stopPropagation(); addToCart(book); }} title="Thêm vào giỏ"><Plus size={18}/></button> : null}</div></div></article>)}</div>}</section>
      <section className="newsletter" id="about"><div className="wrap newsletter-inner"><div><span className="eyebrow">MỘT CHÚT CẢM HỨNG MỖI NGÀY</span><h2>Chuyện hay bắt đầu<br/>từ một trang sách.</h2></div><div className="newsletter-right"><p>Khách có thể tự do khám phá tủ sách. Hãy đăng ký tài khoản để có giỏ hàng, đặt mua và theo dõi trạng thái xét duyệt.</p>{!user && <button className="link-button" onClick={() => setLoginOpen(true)}>Đăng ký để mua sách <ArrowRight size={17}/></button>}</div></div></section></main>}
    <footer className="wrap footer"><button className="brand plain-button" onClick={() => setView('store')}>BlueBook<span className="brand-dot">.</span></button><span>© 2026 BlueBook · Không gian dành cho người yêu sách</span><span>React + NestJS + PostgreSQL</span></footer>
    {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onLogin={loggedIn}/>} {cartOpen && user && <CartDrawer user={user} lines={cart} onChange={changeCart} onClose={() => setCartOpen(false)} onOrdered={() => { loadBooks(); loadRecommendations(); }}/>} 
  </>;
}

function OrdersPage({ orders, onBack }: { orders: Order[]; onBack: () => void }) {
  const labels = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Đã từ chối', completed: 'Hoàn tất' };
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const orderCode = (order: Order) => `Đơn #${String(order.id).padStart(4, '0')}`;

  if (selectedOrder) return <main className="orders-page orders-detail-page wrap">
    <nav className="detail-breadcrumb" aria-label="Đường dẫn">
      <button onClick={onBack}>Tủ sách</button><ChevronRight/>
      <button onClick={() => setSelectedOrder(null)}>Đơn mua sách</button><ChevronRight/>
      <span>{orderCode(selectedOrder)}</span>
    </nav>
    <section className="order-detail-heading"><div><span className="eyebrow">CHI TIẾT ĐƠN MUA</span><h1>{orderCode(selectedOrder)}</h1><p>Đặt lúc {new Date(selectedOrder.created_at).toLocaleString('vi-VN')}</p></div><span className={`order-status ${selectedOrder.status}`}>{labels[selectedOrder.status]}</span></section>
    <div className="order-detail-layout">
      <section className="order-detail-panel order-detail-items"><div className="order-detail-title"><ReceiptText/><div><span>SẢN PHẨM</span><h2>{selectedOrder.items.length} đầu sách trong đơn</h2></div></div><div className="detail-order-products">{selectedOrder.items.map((item, index) => <div key={`${item.bookId}-${item.title}`}><span className="order-item-number">{String(index + 1).padStart(2, '0')}</span><div><b>{item.title}</b><small>{money.format(item.price)} × {item.quantity}</small></div><strong>{money.format(item.price * item.quantity)}</strong></div>)}</div><div className="order-total-row"><span>Tổng thanh toán</span><strong>{money.format(selectedOrder.total)}</strong></div></section>
      <aside className="order-detail-panel delivery-detail"><div className="order-detail-title"><MapPin/><div><span>THÔNG TIN NHẬN HÀNG</span><h2>{selectedOrder.customer_name}</h2></div></div><dl><div><dt><Phone/>Số điện thoại</dt><dd>{selectedOrder.phone}</dd></div><div><dt><MapPin/>Địa chỉ giao hàng</dt><dd>{selectedOrder.address}</dd></div><div><dt><StickyNote/>Ghi chú</dt><dd>{selectedOrder.note || 'Không có ghi chú'}</dd></div></dl><div className={`order-progress-note ${selectedOrder.status}`}><b>{labels[selectedOrder.status]}</b><span>{selectedOrder.status === 'pending' ? 'BlueBook đang kiểm tra và sẽ xác nhận đơn của bạn.' : selectedOrder.status === 'approved' ? 'Đơn đã được xác nhận và đang chờ hoàn tất.' : selectedOrder.status === 'completed' ? 'Đơn hàng đã được hoàn tất.' : 'Đơn hàng đã bị từ chối.'}</span></div></aside>
    </div>
  </main>;

  return <main className="orders-page wrap">
    <nav className="detail-breadcrumb" aria-label="Đường dẫn"><button onClick={onBack}>Tủ sách</button><ChevronRight/><span>Đơn mua sách</span></nav>
    <div className="orders-heading"><span className="eyebrow">TÀI KHOẢN CỦA BẠN</span><h1>Đơn mua sách</h1><p>Theo dõi quá trình xác nhận và xử lý các đơn bạn đã gửi.</p></div>
    {orders.length === 0 ? <div className="notice">Bạn chưa có đơn hàng nào.</div> : <div className="order-list">{orders.map(order => <article className="order-card" key={order.id}><header><div><b>{orderCode(order)}</b><small>Đặt lúc {new Date(order.created_at).toLocaleString('vi-VN')}</small></div><span className={`order-status ${order.status}`}>{labels[order.status]}</span></header><div className="order-products">{order.items.map(item => <div key={`${item.bookId}-${item.title}`}><span>{item.title} <small>× {item.quantity}</small></span><b>{money.format(item.price * item.quantity)}</b></div>)}</div><footer><span>Giao đến: {order.address}</span><div><strong>{money.format(order.total)}</strong><button className="view-order-button" onClick={() => { setSelectedOrder(order); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Eye/>Xem chi tiết</button></div></footer></article>)}</div>}
  </main>;
}
