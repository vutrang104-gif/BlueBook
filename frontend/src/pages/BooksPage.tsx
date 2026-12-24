import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookCard, bookPresentationAt } from '../components/books/BookCard';
import { CatalogPagination } from '../components/books/CatalogPagination';
import { api } from '../services/api';
import { fetchBooks, type CatalogSort } from '../services/books';
import type { Book, Category } from '../types/book';
import { categoryMenuOrder } from './storeEditorialData';

const PAGE_SIZE = 10;
const sortOptions: { value: CatalogSort; label: string }[] = [
  { value: 'newest', label: 'Sách mới' },
  { value: 'bestselling', label: 'Bán chạy' },
  { value: 'price_asc', label: 'Giá thấp đến cao' },
  { value: 'price_desc', label: 'Giá cao đến thấp' },
];
export function BooksPage() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const query = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = sortOptions.find(option => option.value === params.get('sort'))?.value;
  const minPrice = params.get('minPrice') ?? '';
  const maxPrice = params.get('maxPrice') ?? '';
  const legacyPrice = params.get('belowPrice') ?? '';
  const [priceFrom, setPriceFrom] = useState(minPrice);
  const [priceTo, setPriceTo] = useState(maxPrice);
  const [priceError, setPriceError] = useState('');
  useEffect(() => { setPriceFrom(minPrice); setPriceTo(maxPrice); }, [minPrice, maxPrice]);
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [retry, setRetry] = useState(0);
  const update = (values: Record<string,string>) => setParams(current => { const next = new URLSearchParams(current); for (const [key,value] of Object.entries(values)) { if (value) next.set(key,value); else next.delete(key); } return next; });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    let active = true; setLoading(true); setError('');
    const timer = window.setTimeout(() => fetchBooks(query, category, PAGE_SIZE, page, { sort, belowPrice: legacyPrice && Number(legacyPrice) > 0 ? Number(legacyPrice) : undefined, minPrice: minPrice !== '' ? Number(minPrice) : undefined, maxPrice: maxPrice !== '' ? Number(maxPrice) : undefined }).then(data => {
      if (!active) return;
      const last = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
      setTotal(data.total);
      if (page > last) { setParams(current => { const next = new URLSearchParams(current); next.set('page', String(last)); return next; }, { replace: true }); return; }
      setItems(data.items);
    }).catch(reason => active && setError(reason instanceof Error ? reason.message : 'Không thể tải sách')).finally(() => active && setLoading(false)), 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, category, sort, minPrice, maxPrice, legacyPrice, page, retry, setParams]);
  useEffect(load, [load]);
  useEffect(() => { api.categories().then(setCategories).catch(() => setCategories([])); }, []);
  const changePage = (next: number) => { update({page:String(next)}); setTimeout(() => document.querySelector('#catalog-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); };
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const selectedCategory = categories.find(item => item.slug === category);
  const categoryName = selectedCategory?.name;
  const categoryPosition = new Map<string, number>(categoryMenuOrder.map((slug, index) => [slug, index]));
  const visibleCategories = [...categories]
    .filter(item => !item.parent_id || item.parent_id === (selectedCategory?.parent_id ?? selectedCategory?.id))
    .sort((left, right) => (categoryPosition.get(left.slug) ?? 1000) - (categoryPosition.get(right.slug) ?? 1000));
  const title = query ? 'Kết quả tìm kiếm' : categoryName ?? (
    sort === 'newest' ? 'Sách mới' : sort === 'bestselling' ? 'Sách bán chạy' : 'Tất cả sách'
  );
  return <main className="customer-page version-a-catalog">
    <div className="catalog-editorial-wrap">
      <div id="catalog-results" className="catalog-editorial-heading">
        <h1>{title}</h1>
        <div className="catalog-heading-tools">
          <span aria-live="polite">{loading ? 'Đang tải…' : error ? '' : `${total} cuốn`}</span>
<select aria-label="Sắp xếp" value={sort ?? ''} onChange={event => update({ sort: event.target.value, page: '' })}>
              <option value="">Theo danh mục</option>
              {sortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
        </div>
      </div>
      <div className="catalog-editorial-layout">
        <aside className="catalog-editorial-filters" aria-label="Bộ lọc">
          <form className="catalog-price-range" onSubmit={event => {
            event.preventDefault();
            const from = priceFrom === '' ? null : Number(priceFrom);
            const to = priceTo === '' ? null : Number(priceTo);
            if ((from !== null && (!Number.isSafeInteger(from) || from < 0 || from > 9999999999)) || (to !== null && (!Number.isSafeInteger(to) || to < 0 || to > 9999999999)) || (from !== null && to !== null && from > to)) {
              setPriceError('Vui lòng nhập khoảng giá hợp lệ.');
              return;
            }
            setPriceError('');
            update({ minPrice: priceFrom, maxPrice: priceTo, belowPrice: '', page: '' });
          }}>
            <h3>Khoảng giá</h3>
            <div className="catalog-price-inputs">
              <input aria-label="Giá từ" type="number" min="0" max="9999999999" step="1" placeholder="₫ Từ" value={priceFrom} onChange={event => setPriceFrom(event.target.value)}/>
              <span aria-hidden="true">–</span>
              <input aria-label="Giá đến" type="number" min="0" max="9999999999" step="1" placeholder="₫ Đến" value={priceTo} onChange={event => setPriceTo(event.target.value)}/>
            </div>
            {priceError && <p role="alert">{priceError}</p>}
            <button type="submit">Áp dụng</button>
          </form>
          <div className="catalog-editorial-categories"><h3>Danh mục</h3>
            <label className="catalog-category-option">
              <input type="checkbox" checked={!category} onChange={() => update({category:'',page:''})}/>
              <span>Tất cả</span>
            </label>
            {visibleCategories.map(item => <label key={item.slug} className="catalog-category-option" data-subcategory={!!item.parent_id || undefined}>
              <input type="checkbox" checked={category === item.slug || selectedCategory?.parent_id === item.id} onChange={() => update({category: category === item.slug ? (item.parent_id ? categories.find(parent => parent.id === item.parent_id)?.slug ?? '' : '') : selectedCategory?.parent_id === item.id ? '' : item.slug, page:''})}/>
              <span>{item.name}</span>
            </label>)}

          </div>

        </aside>
        <section aria-label="Danh sách sách">
          {error ? <div className="catalog-error-panel" role="alert"><h2>Không tải được danh sách sách</h2><p>Vui lòng kiểm tra kết nối và thử lại.</p><button className="commerce-primary" onClick={() => setRetry(value => value + 1)}>Thử lại</button></div>
            : loading ? <p role="status">Đang mở tủ sách…</p>
            : items.length === 0 ? <div className="catalog-empty">
              <div className="catalog-empty-message">
                <h2>Chưa tìm thấy sách phù hợp</h2>
                <p>Thử tên sách, tác giả khác hoặc xóa bộ lọc.</p>
                <button onClick={() => setParams({})}>Xem tất cả sách <span aria-hidden="true">→</span></button>
              </div>

            </div>
            : <>
              <ul className="book-grid editorial-book-list">{items.map((book, index) => <li key={book.id}><BookCard
                book={book} variant="editorial" presentation={bookPresentationAt((page - 1) * PAGE_SIZE + index)}/></li>)}</ul>
              <CatalogPagination currentPage={page} totalPages={totalPages} onChange={changePage}/>
            </>}
        </section>
      </div>
    </div>
  </main>;
}
