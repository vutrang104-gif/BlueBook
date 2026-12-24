import { ArrowRight, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { fetchBooks, type CatalogSort } from '../../services/books';
import type { BookPage, Category } from '../../types/book';
import { QuickBookView } from '../books/QuickBookView';
import { BookThumbnail } from '../books/BookArtwork';
import { categoryEditorialPath, categoryMenuOrder } from '../../pages/storeEditorialData';
import './store-discovery.css';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const priceLimit = 120_000;
const emptyResults: BookPage = { items: [], total: 0, page: 1, limit: 10 };

function CategoryMenu({ onClose }: { onClose: () => void }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    api.categories().then(items => {
      if (!active) return;
      setCategories(items);
      setStatus('ready');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [attempt]);
  const position = new Map<string, number>(categoryMenuOrder.map((slug, index) => [slug, index]));
  const sorted = [...categories].sort((left, right) => (position.get(left.slug) ?? 1000) - (position.get(right.slug) ?? 1000));
  const groups = sorted.filter(category => !category.parent_id || !categories.some(parent => parent.id === category.parent_id));
  return <>
    <h2 id="store-discovery-title">Danh mục sách</h2>
    {status === 'loading' && <p role="status">Đang tải danh mục…</p>}
    {status === 'error' && <p role="alert">Chưa tải được danh mục. <button type="button" onClick={() => {
      setStatus('loading');
      setAttempt(value => value + 1);
    }}>Thử lại</button></p>}
    {status === 'ready' && !categories.length && <p>Chưa có danh mục sách.</p>}
    <div className="store-category-menu-grid">
      {groups.map(category => <section key={category.id} className="store-category-group">
        <Link to={categoryEditorialPath(category.slug)} onClick={onClose}><strong>{category.name}</strong></Link>
        {sorted.filter(child => child.parent_id === category.id).map(child => <Link key={child.id} to={`/books?category=${encodeURIComponent(child.slug)}`} onClick={onClose}>{child.name}</Link>)}
      </section>)}
      <Link className="commerce-primary store-category-browse" to="/books" onClick={onClose}>Tất cả sách <ArrowRight size={16}/></Link>
    </div>
  </>;
}

function CatalogSearch({ current, onClose }: { current: URLSearchParams; onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState(current.get('q') ?? '');
  const [category, setCategory] = useState(current.get('category') ?? '');
  const [belowPrice, setBelowPrice] = useState(current.get('belowPrice') === String(priceLimit));
  const [sort, setSort] = useState<CatalogSort | undefined>(() =>
    (['newest', 'bestselling', 'price_asc', 'price_desc'] as const).find(item => item === current.get('sort')),
  );
  const [literature, setLiterature] = useState<Category>();
  const [results, setResults] = useState<BookPage>(emptyResults);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [catalogTotal, setCatalogTotal] = useState<number>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    api.categories().then(items => {
      if (active) setLiterature(items.find(item => item.slug === 'van-hoc' || item.name.toLocaleLowerCase('vi') === 'văn học'));
    }).catch(() => undefined);
    fetchBooks('', '', 3).then(page => {
      if (!active) return;
      setCatalogTotal(page.total);
      setKeywords([...new Set(page.items.map(item => item.title))]);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    setStatus('loading');
    const timer = window.setTimeout(() => {
      fetchBooks(query, category, 10, 1, { sort, belowPrice: belowPrice ? priceLimit : undefined }).then(page => {
        if (!active) return;
        setResults(page);
        setStatus('ready');
      }).catch(() => { if (active) setStatus('error'); });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, category, belowPrice, sort, attempt]);

  const filters = new URLSearchParams();
  if (query.trim()) filters.set('q', query.trim());
  if (category) filters.set('category', category);
  if (belowPrice) filters.set('belowPrice', String(priceLimit));
  if (sort) filters.set('sort', sort);
  const target = { pathname: '/books', search: filters.toString() };

  return <>
    <h2 id="store-discovery-title">{catalogTotal === undefined ? 'Tìm trong tủ sách' : `Tìm trong ${catalogTotal} cuốn`}</h2>
    <form className="store-search-form" onSubmit={event => { event.preventDefault(); onClose(); navigate(target); }}>
      <input type="search" name="q" aria-label="Từ khóa tìm sách" placeholder="Tên sách, tác giả hoặc chủ đề" value={query} onChange={event => setQuery(event.target.value)}/>
      <button type="submit" className="commerce-primary">Tìm sách</button>
    </form>
    {keywords.length > 0 && <div className="store-search-keywords">
      <strong>Từ khóa gợi ý</strong>
      {keywords.map(keyword => <button type="button" key={keyword} onClick={() => setQuery(keyword)}>{keyword}</button>)}
    </div>}
    <div className="store-search-filters">
      <button type="button" aria-pressed={belowPrice} onClick={() => setBelowPrice(value => !value)}>Dưới 120.000₫</button>
      {literature && <button type="button" aria-pressed={category === literature.slug}
        onClick={() => setCategory(value => value === literature.slug ? '' : literature.slug)}>{literature.name}</button>}
      <button type="button" aria-pressed={sort === 'price_asc'} onClick={() => setSort(value => value === 'price_asc' ? undefined : 'price_asc')}>Giá tăng dần</button>
      <button type="button" onClick={() => { setQuery(''); setCategory(''); setBelowPrice(false); setSort(undefined); }}>Đặt lại</button>
    </div>
    <div className="store-search-results" aria-busy={status === 'loading'}>
      {status === 'loading' ? <p role="status">Đang tìm sách…</p> : status === 'error' ?
        <p role="alert">Chưa tải được sách. <button type="button" onClick={() => setAttempt(value => value + 1)}>Thử lại</button></p> :
        !results.items.length ? <p>Không tìm thấy sách phù hợp.</p> :
          <ul>{results.items.map(book => <li key={book.id}><QuickBookView book={book} triggerClass="store-search-result" onExitToStore={onClose} trigger={<>
            <span className="store-search-cover"><BookThumbnail book={book} fallback={<span>{book.title.slice(0, 1)}</span>}/></span>
            <div><strong>{book.title}</strong><small>{book.author}</small></div>
            <b>{money.format(book.price)}</b><ArrowRight size={18} aria-hidden="true"/>
          </>}/></li>)}</ul>}
    </div>
    {status === 'ready' && results.items.length > 0 && <Link className="store-search-all" to={target} onClick={onClose}>Xem tất cả kết quả <ArrowRight size={16}/></Link>}
  </>;
}

export function StoreDiscoveryDialog({ mode, current, onClose }: {
  mode: 'categories' | 'search';
  current: URLSearchParams;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    return () => {
      dialog.close();
      if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus();
    };
  }, []);
  return <dialog ref={dialogRef} aria-labelledby="store-discovery-title" className="store-discovery-dialog"
    onCancel={event => { if (event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="store-discovery-panel">
      <button className="store-discovery-close" type="button" onClick={onClose} aria-label="Đóng"><X size={22}/></button>
      {mode === 'categories' ? <CategoryMenu onClose={onClose}/> : <CatalogSearch current={current} onClose={onClose}/>}
    </section>
  </dialog>;
}
