import { BookOpen, Search } from 'lucide-react';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { art, homeCategories } from '../components/home/ApprovedHome';
import { BookCard, bookPresentationAt } from '../components/books/BookCard';
import { CatalogPagination } from '../components/books/CatalogPagination';
import { api } from '../services/api';
import { fetchBooks } from '../services/books';
import type { Book, Category } from '../types/book';

const PAGE_SIZE = 8;
const categoryShapes = ['275-6033-CategoryAll.svg', '275-6039-CategoryLiterature.svg', '275-6043-CategoryGrowth.svg', '275-6047-CategoryBusiness.svg', '275-6051-CategoryScience.svg', '275-6055-CategoryArt.svg', '275-6059-CategoryKids.svg'];
const categoryShape = (index: number) => ({ '--category-shape': `url('${art(categoryShapes[index])}')` } as CSSProperties);

export function BooksPage() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const query = params.get('q') || '';
  const category = params.get('category') || '';
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [retry, setRetry] = useState(0);
  const update = (values: Record<string,string>) => setParams(current => { const next = new URLSearchParams(current); for (const [key,value] of Object.entries(values)) { if (value) next.set(key,value); else next.delete(key); } return next; });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    let active = true; setLoading(true); setError('');
    const timer = window.setTimeout(() => fetchBooks(query, category, PAGE_SIZE, page).then(data => {
      if (!active) return;
      const last = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
      setTotal(data.total);
      if (page > last) { setParams(current => { const next = new URLSearchParams(current); next.set('page', String(last)); return next; }, { replace: true }); return; }
      setItems(data.items);
    }).catch(reason => active && setError(reason instanceof Error ? reason.message : 'Không thể tải sách')).finally(() => active && setLoading(false)), 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, category, page, retry, setParams]);
  useEffect(load, [load]);
  useEffect(() => { api.categories().then(setCategories).catch(() => setCategories([])); }, []);
  const changePage = (next: number) => { update({page:String(next)}); setTimeout(() => document.querySelector('#catalog-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); };
  const totalPages = Math.ceil(total / PAGE_SIZE);
  return <main className="customer-page catalog-page approved-catalog"><section className="catalog-hero"><div className="catalog-hero-ribbon" aria-hidden="true"/><div className="wrap"><nav className="bb-breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><span>Khám phá sách</span></nav><div className="catalog-hero-copy"><span className="bb-eyebrow">MỖI TRANG SÁCH, MỘT KHỞI ĐẦU</span><h1>Chọn một cuốn sách.<br/>Mở một thế giới.</h1><p>Từ những câu chuyện chạm đến trái tim<br/>đến những ý tưởng mở rộng chân trời.</p></div><img src={art('275-6031-IllustrationCatalogHeroV2.png')} alt="" width="421" height="236"/></div></section><section className="catalog wrap"><span className="bb-eyebrow">KHÁM PHÁ THEO THỂ LOẠI</span>
    <div className="catalog-category-grid" role="group" aria-label="Thể loại"><button style={categoryShape(0)} className={!category ? 'active' : ''} aria-pressed={!category} onClick={() => update({category:'',page:''})}><BookOpen size={30}/><span>Tất cả</span></button>{categories.map((item,index) => { const visual = homeCategories.find(visual => visual.name.toLocaleLowerCase('vi') === item.name.toLocaleLowerCase('vi')); return <button key={item.slug} style={categoryShape(visual ? homeCategories.indexOf(visual) + 1 : index % 6 + 1)} className={category === item.slug ? 'active' : ''} aria-pressed={category === item.slug} data-color={index%6} onClick={() => update({category:item.slug,page:''})}>{visual ? <img src={art(visual.image)} alt=""/> : <BookOpen size={30}/>}<span>{item.name}</span></button>; })}</div>
    <div className="section-heading toolbar" id="catalog-results"><div><h2>Toàn bộ tủ sách</h2><p aria-live="polite">{loading ? 'Đang mở tủ sách…' : `${total} cuốn sách để bạn khám phá`}</p></div><label className="search"><Search size={18}/><input aria-label="Tìm trong tủ sách" value={query} onChange={event => update({q:event.target.value,page:''})} placeholder="Tên sách hoặc tác giả bạn đang tìm..."/></label></div>
    {error ? <div className="notice error" role="alert"><h2>Tủ sách đang gián đoạn một chút</h2><p>Chưa tải được danh sách sách. Bạn có thể thử lại.</p><button className="bb-pill" onClick={() => setRetry(value => value + 1)}>Thử tải lại</button></div> : loading ? <div className="notice" role="status">Đang mở tủ sách…<div className="catalog-skeleton"/></div> : items.length === 0 ? <div className="notice"><h2>Chưa tìm thấy sách phù hợp</h2><p>Thử tên sách hoặc tác giả khác, hay quay lại toàn bộ tủ sách.</p><button className="bb-pill" onClick={() => setParams({})}>Xem toàn bộ tủ sách</button></div> : <><div className="book-grid">{items.map((book,index) => <BookCard key={book.id} book={book} presentation={bookPresentationAt((page - 1) * PAGE_SIZE + index)}/>)}</div><CatalogPagination currentPage={page} totalPages={totalPages} onChange={changePage}/></>}
  </section></main>;
}
