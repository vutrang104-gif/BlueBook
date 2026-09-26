import { useCallback, useEffect, useState } from 'react';
import { BookCopy, Check, ChevronDown, ClipboardList, Eye, FolderPlus, ImagePlus, LayoutDashboard, ListFilter, LogOut, Menu, Pencil, Plus, Search, ShieldCheck, ShoppingCart, Sparkles, Trash2, UserRound, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { fetchBooks } from '../services/books';
import type { AdminUser, Order, RecommendationStats, User } from '../types/app';
import type { Book, Category } from '../types/book';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const statusLabel = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối', completed: 'Hoàn tất' };
type Tab = 'overview' | 'books' | 'orders' | 'users';
type BookDraft = { id?: number; title: string; author: string; description: string; price: number; stock: number; category_slug: string; image_url: string; images: string[] };
const emptyBook = (): BookDraft => ({ title: '', author: '', description: '', price: 0, stock: 0, category_slug: '', image_url: '', images: [] });

export function AdminDashboard({ user, onStore, onLogout }: { user: User; onStore: () => void; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [menu, setMenu] = useState(false);
  const [stats, setStats] = useState({ users: 0, books: 0, pending_orders: 0, revenue: 0 });
  const [recommendationStats, setRecommendationStats] = useState<RecommendationStats | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [editing, setEditing] = useState<BookDraft | null>(null);
  const [categoryModal, setCategoryModal] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [s, b, c, o, u, r] = await Promise.all([
        api.dashboard(), fetchBooks('', '', 100), api.categories(), api.adminOrders(), api.users(),
        api.recommendationStats().catch(() => null),
      ]);
      setStats(s); setBooks(b.items); setCategories(c); setOrders(o); setUsers(u); setRecommendationStats(r);
    } catch (e) { setError(e instanceof Error ? e.message : 'Không tải được dữ liệu quản trị'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const nav = (next: Tab) => { setTab(next); setMenu(false); };
  const openNewBook = () => setEditing({ ...emptyBook(), category_slug: categories[0]?.slug || '' });
  const saveBook = async (event: React.FormEvent) => {
    event.preventDefault(); if (!editing) return;
    try { await api.saveBook(editing, editing.id); setEditing(null); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể lưu sách'); }
  };
  const uploadImages = async (files: FileList | null) => {
    if (!files?.length || !editing) return;
    const remaining = 12 - editing.images.length;
    if (remaining <= 0) return setError('Mỗi cuốn sách được tải tối đa 12 ảnh');
    setUploading(true); setError('');
    try {
      const result = await api.uploadImages(Array.from(files).slice(0, remaining));
      setEditing(current => current ? { ...current, images: [...current.images, ...result.files.map(file => file.url)] } : current);
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể tải ảnh'); }
    finally { setUploading(false); }
  };
  const removeBook = async (book: Book) => {
    if (!confirm(`Xóa “${book.title}”?`)) return;
    try { await api.deleteBook(book.id); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể xóa sách'); }
  };
  const createCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    try { const created = await api.createCategory(categoryName); setCategoryName(''); await load(); setCategoryFilter(created.slug); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể thêm thể loại'); }
  };
  const deleteCategory = async (category: Category) => {
    if (!confirm(`Xóa thể loại “${category.name}”?`)) return;
    try { await api.deleteCategory(category.id); if (categoryFilter === category.slug) setCategoryFilter(''); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể xóa thể loại'); }
  };
  const updateOrder = async (id: number, status: 'approved' | 'rejected' | 'completed') => {
    try { await api.updateOrder(id, status); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể cập nhật đơn'); }
  };
  const updateUser = async (id: number, status: AdminUser['status']) => {
    try { await api.updateUser(id, { status }); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể cập nhật người dùng'); }
  };
  const filteredBooks = books.filter(book => (!categoryFilter || book.category_slug === categoryFilter)
    && `${book.title} ${book.author}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')));

  return <div className="admin-shell">
    <aside className={`admin-sidebar ${menu ? 'open' : ''}`}><div className="admin-brand"><span className="brand-icon"><BookCopy size={21}/></span><div><b>BlueBook</b><small>ADMIN CONSOLE</small></div><button onClick={() => setMenu(false)}><X/></button></div><nav>
      <button className={tab === 'overview' ? 'active' : ''} onClick={() => nav('overview')}><LayoutDashboard/>Tổng quan</button>
      <button className={tab === 'books' ? 'active' : ''} onClick={() => nav('books')}><BookCopy/>Quản lý sách</button>
      <button className={tab === 'orders' ? 'active' : ''} onClick={() => nav('orders')}><ClipboardList/>Duyệt đơn hàng{stats.pending_orders > 0 && <span>{stats.pending_orders}</span>}</button>
      <button className={tab === 'users' ? 'active' : ''} onClick={() => nav('users')}><Users/>Tài khoản</button>
    </nav><div className="sidebar-foot"><button onClick={onStore}><BookCopy/>Xem cửa hàng</button><button onClick={onLogout}><LogOut/>Đăng xuất</button></div></aside>
    <main className="admin-main"><header className="admin-header"><button className="menu-button" onClick={() => setMenu(true)}><Menu/></button><div><span>HỆ THỐNG QUẢN TRỊ</span><h1>{tab === 'overview' ? 'Tổng quan' : tab === 'books' ? 'Quản lý sách' : tab === 'orders' ? 'Xét duyệt đơn hàng' : 'Quản lý tài khoản'}</h1></div><div className="admin-profile"><span><b>{user.name}</b><small>Quản trị viên</small></span><div className="avatar">{user.avatarUrl ? <img src={user.avatarUrl}/> : user.name.charAt(0)}</div></div></header>
      {error && <div className="admin-alert">{error}<button onClick={() => setError('')}>×</button></div>}
      {tab === 'overview' && <><div className="stat-grid"><Stat icon={<Users/>} label="Tài khoản" value={stats.users}/><Stat icon={<BookCopy/>} label="Đầu sách" value={stats.books}/><Stat icon={<ClipboardList/>} label="Đơn chờ duyệt" value={stats.pending_orders}/><Stat icon={<ShieldCheck/>} label="Doanh thu đã duyệt" value={money.format(stats.revenue)}/></div>{recommendationStats && <div className="admin-panel recommendation-analytics"><div className="panel-title"><div><span className="eyebrow"><Sparkles/> GỢI Ý CÁ NHÂN HÓA</span><h2>Hành vi khám phá sách</h2><p>Phễu tương tác giúp nhận ra nội dung khách quan tâm và khả năng chuyển đổi.</p></div><span className="analytics-users">{recommendationStats.summary.active_users} người đã tương tác</span></div><div className="funnel-metrics"><div><span><Eye/>Lượt xem</span><b>{recommendationStats.summary.views}</b></div><i>→</i><div><span><ShoppingCart/>Thêm giỏ</span><b>{recommendationStats.summary.add_to_carts}</b></div><i>→</i><div><span><ClipboardList/>Đặt hàng</span><b>{recommendationStats.summary.orders}</b></div><div className="conversion-metric"><small>Tỷ lệ xem → đặt</small><strong>{recommendationStats.summary.conversion_rate}%</strong></div></div><div className="analytics-lists"><section><h3>Thể loại được quan tâm</h3>{recommendationStats.top_categories.length ? recommendationStats.top_categories.map(item => <div key={item.name}><b>{item.name}</b><span>{item.views} xem · {item.add_to_carts} giỏ · {item.orders} đặt</span></div>) : <p>Chưa có dữ liệu hành vi.</p>}</section><section><h3>Sách nổi bật</h3>{recommendationStats.top_books.length ? recommendationStats.top_books.map(item => <div key={item.id}><b>{item.title}</b><span>{item.views} xem · {item.add_to_carts} giỏ · {item.orders} đặt</span></div>) : <p>Chưa có dữ liệu hành vi.</p>}</section></div></div>}<div className="admin-panel"><div className="panel-title"><div><span className="eyebrow">CẦN XỬ LÝ</span><h2>Đơn hàng mới nhất</h2></div><button className="link-button" onClick={() => setTab('orders')}>Xem tất cả</button></div><OrderTable orders={orders.slice(0, 5)} onUpdate={updateOrder}/></div></>}
      {tab === 'books' && <div className="admin-panel"><div className="panel-title books-panel-title"><div><span className="eyebrow">KHO SÁCH</span><h2>{filteredBooks.length}{categoryFilter ? ` / ${books.length}` : ''} đầu sách</h2></div><div className="panel-actions"><label className="admin-search"><Search/><input placeholder="Tìm tên sách, tác giả" value={search} onChange={e => setSearch(e.target.value)}/></label><button className="outline-button compact" onClick={() => setCategoryModal(true)}><FolderPlus/>Thêm thể loại</button><button className="primary-button compact" onClick={openNewBook}><Plus/>Thêm sách</button></div></div>
        <div className="book-filter-strip"><div className="filter-title"><span><ListFilter/></span><div><b>Lọc theo thể loại</b><small>{filteredBooks.length} đầu sách đang hiển thị</small></div></div><label className="category-select"><select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}><option value="">Tất cả thể loại ({books.length})</option>{categories.map(category => <option key={category.id} value={category.slug}>{category.name} ({category.book_count})</option>)}</select><ChevronDown/></label></div>
        <div className="table-wrap"><table><thead><tr><th>Sách</th><th>Thể loại</th><th>Giá</th><th>Tồn kho</th><th>Hình ảnh</th><th></th></tr></thead><tbody>{filteredBooks.length === 0 ? <tr><td colSpan={6} className="empty-row">Không có sách phù hợp</td></tr> : filteredBooks.map(book => <tr key={book.id}><td><div className="book-cell"><div className="table-cover">{book.image_url ? <img src={book.image_url}/> : book.title.charAt(0)}</div><span><b>{book.title}</b><small>{book.author}</small></span></div></td><td>{book.category}</td><td><b>{money.format(book.price)}</b></td><td><span className={book.stock < 5 ? 'low-stock' : ''}>{book.stock}</span></td><td><span className="image-count">{book.images?.length || 0} ảnh</span></td><td className="row-actions"><button onClick={() => setEditing({ id: book.id, title: book.title, author: book.author, description: book.description, price: book.price, stock: book.stock, category_slug: book.category_slug || '', image_url: book.image_url || '', images: book.images || [] })}><Pencil/></button><button className="danger" onClick={() => removeBook(book)}><Trash2/></button></td></tr>)}</tbody></table></div></div>}
      {tab === 'orders' && <div className="admin-panel"><div className="panel-title"><div><span className="eyebrow">ĐƠN MUA SÁCH</span><h2>Tất cả đơn hàng</h2></div></div><OrderTable orders={orders} onUpdate={updateOrder}/></div>}
      {tab === 'users' && <div className="admin-panel"><div className="panel-title"><div><span className="eyebrow">THÀNH VIÊN</span><h2>{users.length} tài khoản</h2></div></div><div className="table-wrap"><table><thead><tr><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Lần đăng nhập cuối</th></tr></thead><tbody>{users.map(item => <tr key={item.id}><td><div className="book-cell"><div className="user-avatar"><UserRound/></div><span><b>{item.name}</b><small>{item.email}</small></span></div></td><td><span className={`role-label ${item.role}`}>{item.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}</span></td><td><button className={`status-pill ${item.status}`} onClick={() => updateUser(item.id, item.status === 'active' ? 'disabled' : 'active')}>{item.status === 'active' ? 'Đang hoạt động' : 'Đã khóa'}</button></td><td>{new Date(item.last_login_at).toLocaleString('vi-VN')}</td></tr>)}</tbody></table></div></div>}
    </main>
    {editing && <div className="modal-backdrop"><form className="book-modal media-book-modal" onSubmit={saveBook}><button type="button" className="close-button" onClick={() => setEditing(null)}><X/></button><span className="eyebrow">{editing.id ? 'CHỈNH SỬA' : 'ĐẦU SÁCH MỚI'}</span><h2>{editing.id ? 'Cập nhật sách' : 'Đăng sách mới'}</h2><div className="form-grid"><label>Tên sách<input required value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })}/></label><label>Tác giả<input required value={editing.author} onChange={e => setEditing({ ...editing, author: e.target.value })}/></label><label>Giá bán<input required type="number" min="0" value={editing.price} onChange={e => setEditing({ ...editing, price: Number(e.target.value) })}/></label><label>Tồn kho<input required type="number" min="0" value={editing.stock} onChange={e => setEditing({ ...editing, stock: Number(e.target.value) })}/></label><label>Thể loại<select required value={editing.category_slug} onChange={e => setEditing({ ...editing, category_slug: e.target.value })}><option value="" disabled>Chọn thể loại</option>{categories.map(category => <option key={category.id} value={category.slug}>{category.name}</option>)}</select></label><label className="full">Mô tả<textarea required value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })}/></label><div className="full image-upload-field"><div><b>Hình ảnh sách</b><small>Tối đa 12 ảnh · JPEG, PNG, WebP, GIF hoặc AVIF · 15 MB/ảnh</small></div><label className={`upload-drop ${uploading ? 'disabled' : ''}`}><ImagePlus/><span>{uploading ? 'Đang tải ảnh...' : 'Chọn một hoặc nhiều ảnh'}</span><input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={uploading} onChange={e => { uploadImages(e.target.files); e.target.value = ''; }}/></label>{editing.images.length > 0 && <div className="image-previews">{editing.images.map((url, index) => <div key={`${url}-${index}`}><img src={url}/>{index === 0 && <span>Ảnh bìa</span>}<button type="button" onClick={() => setEditing({ ...editing, images: editing.images.filter((_, i) => i !== index) })}><X/></button></div>)}</div>}</div></div><button className="primary-button" disabled={uploading}><Check/>Lưu sách</button></form></div>}
    {categoryModal && <div className="modal-backdrop"><section className="book-modal category-modal"><button type="button" className="close-button" onClick={() => setCategoryModal(false)}><X/></button><span className="eyebrow">PHÂN LOẠI KHO SÁCH</span><h2>Quản lý thể loại</h2><form className="category-create" onSubmit={createCategory}><input required minLength={2} maxLength={120} value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="Tên thể loại mới"/><button className="primary-button"><Plus/>Thêm thể loại</button></form><div className="category-list">{categories.map(category => <div key={category.id}><span><b>{category.name}</b><small>{category.book_count} đầu sách · {category.slug}</small></span><button disabled={category.book_count > 0} onClick={() => deleteCategory(category)} title={category.book_count > 0 ? 'Không thể xóa thể loại đang có sách' : 'Xóa thể loại'}><Trash2/></button></div>)}</div></section></div>}
  </div>;
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) { return <div className="stat-card"><div className="stat-icon">{icon}</div><span>{label}</span><strong>{value}</strong></div>; }
function OrderTable({ orders, onUpdate }: { orders: Order[]; onUpdate: (id: number, status: 'approved' | 'rejected' | 'completed') => void }) { return <div className="table-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Trạng thái</th><th>Xử lý</th></tr></thead><tbody>{orders.length === 0 ? <tr><td colSpan={6} className="empty-row">Chưa có đơn hàng</td></tr> : orders.map(order => <tr key={order.id}><td><b>#{String(order.id).padStart(4, '0')}</b><small>{new Date(order.created_at).toLocaleDateString('vi-VN')}</small></td><td><b>{order.customer_name}</b><small>{order.email}<br/>{order.phone}</small></td><td>{order.items.map(i => <small key={`${i.bookId}-${i.title}`}>{i.title} × {i.quantity}<br/></small>)}</td><td><b>{money.format(order.total)}</b></td><td><span className={`order-status ${order.status}`}>{statusLabel[order.status]}</span></td><td className="order-buttons">{order.status === 'pending' && <><button className="approve" onClick={() => onUpdate(order.id, 'approved')}>Duyệt</button><button className="reject" onClick={() => onUpdate(order.id, 'rejected')}>Từ chối</button></>}{order.status === 'approved' && <button className="complete" onClick={() => onUpdate(order.id, 'completed')}>Hoàn tất</button>}</td></tr>)}</tbody></table></div>; }
