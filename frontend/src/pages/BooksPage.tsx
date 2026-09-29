import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BookCard } from '../components/books/BookCard';
import { CatalogPagination } from '../components/books/CatalogPagination';
import { api } from '../services/api';
import { fetchBooks } from '../services/books';
import type { Book, Category } from '../types/book';

const PAGE_SIZE = 20;

export function BooksPage() {
  const [items, setItems] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    let active = true; setLoading(true); setError('');
    const timer = window.setTimeout(() => fetchBooks(query, category, PAGE_SIZE, page).then(data => {
      if (!active) return;
      const last = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
      setTotal(data.total);
      if (page > last) { setPage(last); return; }
      setItems(data.items);
    }).catch(reason => active && setError(reason instanceof Error ? reason.message : 'Không thể tải sách')).finally(() => active && setLoading(false)), 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, category, page]);
  useEffect(load, [load]);
  useEffect(() => { api.categories().then(setCategories).catch(() => setCategories([])); }, []);
  const changePage = (next: number) => { setPage(next); setTimeout(() => document.querySelector('.catalog-page .toolbar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); };
  const totalPages = Math.ceil(total / PAGE_SIZE);
  return <main className="customer-page catalog-page"><section className="catalog wrap"><div className="section-heading"><div><span className="eyebrow">TOÀN BỘ TỦ SÁCH</span><h1>Khám phá tủ sách <em>BlueBook</em></h1><p>Tìm kiếm theo tên sách, tác giả hoặc chọn thể loại phù hợp với bạn.</p></div><div className="count">{loading ? 'Đang tải...' : `${total} cuốn sách`}</div></div>
    <div className="toolbar"><div className="categories" role="group" aria-label="Thể loại"><button className={!category ? 'active' : ''} onClick={() => { setCategory(''); setPage(1); }}>Tất cả</button>{categories.map(item => <button key={item.slug} className={category === item.slug ? 'active' : ''} onClick={() => { setCategory(item.slug); setPage(1); }}>{item.name}</button>)}</div><label className="search"><Search size={17}/><input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Tìm sách hoặc tác giả..."/></label></div>
    {error ? <div className="notice error">{error}<button onClick={load}>Thử lại</button></div> : loading ? <div className="notice">Đang tải danh sách sách…</div> : items.length === 0 ? <div className="notice">Không tìm thấy sách phù hợp.</div> : <><div className="book-grid">{items.map(book => <BookCard key={book.id} book={book}/>)}</div><CatalogPagination currentPage={page} totalPages={totalPages} onChange={changePage}/></>}
  </section></main>;
}
