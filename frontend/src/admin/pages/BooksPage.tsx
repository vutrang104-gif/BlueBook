import { useToast } from '../../components/Toast';
import { useEffect, useState } from 'react';
import { ImagePlus, LoaderCircle, Pencil, Plus, RotateCcw, Star, Store, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Book } from '../../types/book';
import { ReleaseSchedule } from '../components/ReleaseSchedule';
import { adminApi } from '../api';
import { ActionMenu, Empty, ErrorState, Loading, Modal, money, PageHeader, Pagination } from '../components/Common';
import { AuthorMultiSelect } from '../components/AuthorMultiSelect';
import type { AdminBook, AdminCategory, Page } from '../types';

type BookDraft = Omit<Book, 'category'> | Omit<Book, 'id' | 'category'>;
const blank: Omit<Book, 'id' | 'category'> = { title: '', author: '', author_ids: [], authors: [], description: '', price: 0, stock: 0, category_slug: '', image_url: '', images: [] };

export function BooksPage() {
  const [scheduledBook,setScheduledBook]=useState<AdminBook|null>(null);
  const toast=useToast();
  const [mutationError,setMutationError]=useState('');
  const [data, setData] = useState<Page<AdminBook> | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [query, setQuery] = useState({ q: '', category: '', status: '', stock: '', sort: 'newest', page: 1 });
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [editing, setEditing] = useState<BookDraft | null>(null);
  const [confirm, setConfirm] = useState<AdminBook | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () => Promise.all([adminApi.books({ ...query, limit: 20 }), adminApi.categories({limit:100})])
    .then(([books, categoryRows]) => { setData(books); setCategories(categoryRows.items); })
    .catch(cause => setError(cause.message));

  useEffect(() => { load(); }, [query.q, query.category, query.status, query.stock, query.sort, query.page]);

  const update = (key: string, value: string | number) => setQuery(current => ({ ...current, [key]: value, page: key === 'page' ? Number(value) : 1 }));
  const openNew = () => { setFormError(''); setEditing({ ...blank, images: [], category_slug: categories.find(category => category.is_active)?.slug || '' }); };
  const openEdit = (book: AdminBook) => { setFormError(''); setEditing({ ...book, author_ids: book.author_ids || book.authors?.map(author => author.id) || [], authors: book.authors || [], images: book.images?.length ? [...book.images] : book.image_url ? [book.image_url] : [] }); };
  const closeEditor = () => { setFormError(''); setEditing(null); };

  const uploadImages = async (files: FileList | null) => {
    if (!files?.length || !editing) return;
    const remaining = 12 - editing.images.length;
    if (remaining <= 0) { setFormError('Mỗi cuốn sách được tải tối đa 12 ảnh.'); return; }
    setUploading(true);
    setFormError('');
    try {
      const result = await adminApi.uploadImages(Array.from(files).slice(0, remaining));
      setEditing(current => current ? { ...current, images: [...current.images, ...result.files.map(file => file.url)] } : current);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Không thể tải ảnh sách.');
    } finally { setUploading(false); }
  };

  const removeImage = (index: number) => setEditing(current => current ? { ...current, images: current.images.filter((_, imageIndex) => imageIndex !== index) } : current);
  const makePrimary = (index: number) => setEditing(current => {
    if (!current || index === 0) return current;
    const images = [...current.images];
    const [primary] = images.splice(index, 1);
    return { ...current, images: [primary, ...images] };
  });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing || uploading) return;
    if (!editing.author_ids.length) { setFormError('Vui lòng chọn ít nhất một tác giả.'); return; }
    setSaving(true);
    setFormError('');
    try {
      await adminApi.saveBook({title:editing.title,author_ids:editing.author_ids,description:editing.description,price:editing.price,category_slug:editing.category_slug||'',images:editing.images}, 'id' in editing ? editing.id : undefined);
      toast.success('Đã lưu sách.');closeEditor();
      await load();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Không thể lưu sách.');
    } finally { setSaving(false); }
  };

  const toggle = async () => {
    if (!confirm) return;
    try { await adminApi.setBookActive(confirm.id, !confirm.is_active); setConfirm(null); toast.success('Đã cập nhật trạng thái.');load(); }
    catch (cause) { setMutationError((cause as Error).message); }
  };

  return <>
    {scheduledBook&&<ReleaseSchedule book={scheduledBook} onClose={()=>setScheduledBook(null)} onSaved={()=>{void load()}}/>}
    <PageHeader eyebrow="SẢN PHẨM" title="Quản lý sách" description="Tìm, cập nhật và kiểm soát sách đang bán mà không làm mất lịch sử." action={<button className="bo-primary" onClick={openNew}><Plus/>Thêm sách</button>}/>
    <div className="bo-toolbar">
      <input placeholder="Tìm tên sách, tác giả" value={query.q} onChange={event => update('q', event.target.value)}/>
      <select value={query.category} onChange={event => update('category', event.target.value)}><option value="">Mọi thể loại</option>{categories.filter(category => category.is_active).map(category => <option key={category.id} value={category.slug}>{category.name}</option>)}</select>
      <select value={query.status} onChange={event => update('status', event.target.value)}><option value="">Mọi trạng thái</option><option value="active">Đang bán</option><option value="inactive">Ngừng bán</option></select>
      <select value={query.stock} onChange={event => update('stock', event.target.value)}><option value="">Mọi tồn kho</option><option value="in_stock">Còn hàng</option><option value="low">Sắp hết</option><option value="out">Hết hàng</option></select>
      <select value={query.sort} onChange={event => update('sort', event.target.value)}><option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option><option value="price_desc">Giá cao → thấp</option><option value="price_asc">Giá thấp → cao</option><option value="stock_asc">Tồn ít → nhiều</option><option value="stock_desc">Tồn nhiều → ít</option></select>
    </div>
    {error && <ErrorState message={error}/>}
    {!data ? <Loading/> : <section className="bo-panel bo-table-panel">
      {!data.items.length ? <Empty>Không có sách phù hợp với bộ lọc.</Empty> : <div className="bo-table-wrap"><table><thead><tr><th>Sách</th><th>Thể loại</th><th>Giá</th><th>Tồn</th><th>Hình ảnh</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{data.items.map(book => <tr key={book.id} className={!book.is_active ? 'is-muted' : ''}>
        <td><div className="bo-book"><span>{book.image_url ? <img src={book.image_url} alt=""/> : book.title[0]}</span><div><b>{book.title}</b><small>{book.authors?.length>2?`${book.authors.slice(0,2).map(author=>author.name).join(', ')} +${book.authors.length-2}`:book.author}</small></div></div></td>
        <td>{book.category}</td><td>{money.format(book.price)}</td><td>{book.stock}</td><td><span className="bo-image-count">{book.images?.length || (book.image_url ? 1 : 0)} ảnh</span></td>
        <td><em className={`bo-status ${book.is_active ? 'active' : 'inactive'}`}>{book.is_active ? 'Đang bán' : 'Ngừng bán'}</em></td>
        <td><div className="bo-actions"><button className="bo-icon-button" onClick={() => openEdit(book)} title="Chỉnh sửa"><Pencil/></button><ActionMenu><button onClick={()=>setScheduledBook(book)}>Lịch mở bán</button><button className={book.is_active?'is-danger':'is-success'} onClick={()=>setConfirm(book)}>{book.is_active?<><Store/>Ngừng bán</>:<><RotateCcw/>Bán lại</>}</button></ActionMenu></div></td>
      </tr>)}</tbody></table></div>}
      <Pagination page={data.page} total={data.total} limit={data.limit} onChange={page => update('page', page)}/>
    </section>}

    {editing && <Modal title={'id' in editing ? 'Cập nhật sách' : 'Thêm sách mới'} onClose={() => !uploading && !saving && closeEditor()}>
      <form className="bo-form bo-book-editor" onSubmit={save}>
        <label>Tên sách<input required value={editing.title} onChange={event => setEditing({ ...editing, title: event.target.value })}/></label>
        <AuthorMultiSelect disabled={uploading||saving} value={editing.authors} onChange={authors=>{setFormError('');setEditing({...editing,authors,author_ids:authors.map(author=>author.id),author:authors.map(author=>author.name).join(', ')})}}/>
        <div className="bo-form-grid"><label>Giá bán<input type="number" min="0" required value={editing.price} onChange={event => setEditing({ ...editing, price: Number(event.target.value) })}/></label><div className="bo-field"><span>Tồn kho</span><b>{editing.stock} cuốn</b>{'id' in editing&&<Link className="bo-link" to={`/admin/inventory?q=${encodeURIComponent(editing.title)}`}>Quản lý tồn kho</Link>}</div></div>
        <label>Thể loại<select required value={editing.category_slug} onChange={event => setEditing({ ...editing, category_slug: event.target.value })}>{categories.filter(category => category.is_active).map(category => <option key={category.id} value={category.slug}>{category.name}</option>)}</select></label>
        <label>Mô tả<textarea required value={editing.description} onChange={event => setEditing({ ...editing, description: event.target.value })}/></label>
        <section className="bo-image-manager" aria-label="Quản lý hình ảnh sách">
          <header><div><b>Hình ảnh sách</b><span>Ảnh đầu tiên là ảnh bìa. Tối đa 12 ảnh, mỗi ảnh tối đa 15 MB.</span></div><span>{editing.images.length}/12 ảnh</span></header>
          {editing.images.length > 0 ? <div className="bo-image-groups">
            <div className="bo-cover-image"><span>Ảnh bìa</span><div><img src={editing.images[0]} alt={`Ảnh bìa ${editing.title || 'sách'}`}/><button type="button" onClick={() => removeImage(0)} aria-label="Xóa ảnh bìa"><X/></button></div></div>
            <div className="bo-additional-images"><span>Ảnh bổ sung</span>{editing.images.length > 1 ? <div>{editing.images.slice(1).map((url, offset) => { const index = offset + 1; return <article key={`${url}-${index}`}><img src={url} alt={`Ảnh bổ sung ${index}`}/><div><button type="button" onClick={() => makePrimary(index)} title="Đặt làm ảnh bìa"><Star/>Đặt làm bìa</button><button type="button" onClick={() => removeImage(index)} title="Xóa ảnh"><X/></button></div></article>; })}</div> : <p>Chưa có ảnh bổ sung.</p>}</div>
          </div> : <div className="bo-no-images"><ImagePlus/><b>Chưa có ảnh thật</b><span>Có thể lưu sách không ảnh; storefront sẽ tiếp tục dùng bìa tạo tự động.</span></div>}
          <label className={`bo-upload-zone ${uploading ? 'is-uploading' : ''}`}>
            {uploading ? <LoaderCircle className="bo-spinner"/> : <ImagePlus/>}<span><b>{uploading ? 'Đang tải và xử lý ảnh…' : 'Chọn ảnh từ thiết bị'}</b><small>JPEG, PNG, WebP, GIF hoặc AVIF</small></span>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={uploading || editing.images.length >= 12} onChange={event => { void uploadImages(event.target.files); event.target.value = ''; }}/>
          </label>
          {editing.images.length > 0 && <p className="bo-image-note">Thay đổi ảnh bìa hoặc xóa ảnh chỉ được áp dụng khi bạn nhấn “Lưu sách”.</p>}
        </section>
        {formError&&<div className="bo-form-error" role="alert">{formError}</div>}
        <div className="bo-modal-actions"><button type="button" disabled={uploading || saving} onClick={closeEditor}>Hủy</button><button className="bo-primary" disabled={uploading || saving}>{saving ? <><LoaderCircle className="bo-spinner"/>Đang lưu…</> : 'Lưu sách'}</button></div>
      </form>
    </Modal>}

    {confirm && <Modal title={confirm.is_active ? 'Ngừng bán sách?' : 'Bán lại sách?'} onClose={() => setConfirm(null)}><p className="bo-copy">{confirm.is_active ? <>“{confirm.title}” sẽ biến mất khỏi cửa hàng và không thể được mua mới. Đơn hàng, báo cáo và dữ liệu gợi ý cũ vẫn được giữ nguyên.</> : <>“{confirm.title}” sẽ xuất hiện lại trên cửa hàng nếu thể loại còn hoạt động.</>}</p>{mutationError&&<div className="bo-form-error" role="alert">{mutationError}</div>}<div className="bo-modal-actions"><button onClick={() => setConfirm(null)}>Quay lại</button><button className={confirm.is_active ? 'bo-warn-button' : 'bo-primary'} onClick={toggle}>{confirm.is_active ? 'Xác nhận ngừng bán' : 'Xác nhận bán lại'}</button></div></Modal>}
  </>;
}
