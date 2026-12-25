import { ArrowRight } from 'lucide-react';
import { useRef, type CSSProperties } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { BookCard, bookPresentationAt } from '../components/books/BookCard';
import { BookBadges } from '../components/books/BookBadges';
import { BookThumbnail, bookCover } from '../components/books/BookArtwork';
import { curatedBookCover, getBookPresentation } from '../components/books/bookPresentation';
import { QuickBookView } from '../components/books/QuickBookView';
import { BookPairPreview } from '../components/books/BookPairPreview';
import { bookIsPurchasable } from '../features/store/bookAvailability';
import { useStore } from '../features/store/StoreContext';
import { bookListQuery, type CatalogSort } from '../services/books';
import type { Book } from '../types/book';
import { editorialShelves, readingPairs, weekendTitles } from './storeEditorialData';
import './store-editorial.css';

const homeArt = '/bluebook/version-a/home';
const namiya = 'Điều kỳ diệu của tiệm tạp hóa Namiya';
const aboutBooks = ['Một thoáng ta rực rỡ ở nhân gian', 'Nhà giả kim'];
const pairTitles = readingPairs.flatMap(pair => [...pair.books]);
const routeBooks = (title: string) => `/books?q=${encodeURIComponent(title)}`;
const normalize = (value: string) => value.trim().toLocaleLowerCase('vi').replace(/[–—]/g, '-');
const price = (value: number) => `${value.toLocaleString('vi-VN')}₫`;
const topics = [
  ['Đọc nhẹ cuối tuần', 'Chuyện con mèo dạy hải âu bay', '/collections/weekend'],
  ['Hiểu hơn về bản thân', 'Tâm lý học về tiền', '/category/tam-ly-ky-nang'],
  ['Bắt đầu thói quen đọc', 'Thay đổi tí hon, hiệu quả bất ngờ', routeBooks('Thay đổi tí hon, hiệu quả bất ngờ')],
  ['Phát triển sự nghiệp', 'Từ tốt đến vĩ đại', '/category/kinh-te-kinh-doanh'],
  ['Mở rộng thế giới quan', 'Vũ trụ', '/category/khoa-hoc-tri-thuc'],
  ['Một cuốn sách để tặng', 'Cây cam ngọt của tôi', routeBooks('Cây cam ngọt của tôi')],
] as const;
const letterTitles = [namiya];
const noTitles: string[] = [];

function useEditorialBooks(titles?: readonly string[], sort?: CatalogSort, fallbackCategory?: string) {
  const curated = useQueries({ queries: (titles ?? []).map(title => bookListQuery(title, '', 8)) });
  const catalog = useQuery({ ...bookListQuery('', '', 5, 1, { sort }), enabled: titles === undefined });
  const matched = (titles ?? []).map((title, index) => curated[index].data?.items.find(item => normalize(item.title) === normalize(title)))
    .filter((book): book is Book => Boolean(book));
  const needsFallback = titles !== undefined && fallbackCategory !== undefined && curated.every(result => result.isSuccess) && matched.length < titles.length;
  const fallback = useQuery({ ...bookListQuery('', fallbackCategory, titles?.length || 5, 1, { sort: 'newest' }), enabled: needsFallback });
  const used = new Set(matched.map(book => book.id));
  const books = titles === undefined ? catalog.data?.items ?? [] : [
    ...matched,
    ...(needsFallback ? (fallback.data?.items ?? []).filter(book => !used.has(book.id)).slice(0, titles.length - matched.length) : []),
  ];
  const loading = titles === undefined ? catalog.isPending : curated.some(result => result.isPending) || (needsFallback && fallback.isPending);
  const error = titles === undefined ? catalog.isError : curated.some(result => result.isError) || (needsFallback && fallback.isError);
  const retry = () => {
    if (titles === undefined) void catalog.refetch();
    else {
      curated.forEach(result => { void result.refetch(); });
      if (needsFallback) void fallback.refetch();
    }
  };
  return { books: error ? [] : books, total: titles === undefined ? catalog.data?.total ?? 0 : books.length, loading, error, retry };
}

function CatalogNotice({ data }: { data: ReturnType<typeof useEditorialBooks> }) {
  if (data.loading) return <p role="status">Đang tải sách…</p>;
  if (data.error) return <p role="alert">Không tải được sách. <button onClick={data.retry}>Thử lại</button></p>;
  return data.books.length ? null : <p>Chưa có sách trong kệ này. <Link to="/books">Xem danh mục</Link></p>;
}

function EditorialBookTile({ book, rank }: { book: Book; rank?: number }) {
  const artwork = getBookPresentation(book);
  return <article className="store-editorial-tile" style={{ '--book-paper': artwork?.color } as CSSProperties}>
    <Link to={`/books/${book.id}`} aria-label={`Xem ${book.title}`} className="store-editorial-tile-art" data-rank={rank}>
      {rank && <><strong>{rank}</strong><img className="store-rank-line" alt="" src={`${homeArt}/rank-line${rank > 1 ? `-${rank}` : ''}.svg`}/>
        <img className="store-rank-notch" alt="" src={`${homeArt}/rank-notch.svg`}/><img className="store-rank-notch store-rank-notch-right" alt="" src={`${homeArt}/rank-notch.svg`}/></>}
      {rank && !bookIsPurchasable(book) && <span className="store-ranked-stock">{book.is_upcoming ? 'Sắp mở bán' : 'Hết hàng'}</span>}
      <BookBadges book={book} hideHot={Boolean(rank)}/>
      <BookThumbnail book={book} className="store-editorial-cover" fallback={<div className="store-editorial-cover-placeholder"><small>BLUEBOOK</small><strong>{book.title}</strong><span>{book.author}</span></div>}/>
    </Link>
    <div>
      <h3 title={book.title}><Link to={`/books/${book.id}`}>{book.title}</Link></h3>
      <p>{book.author}</p>
      <footer>
        {rank ? <div className="store-ranked-price"><strong>{price(book.price)}</strong></div> : <strong>{bookIsPurchasable(book) ? price(book.price) : book.is_upcoming ? 'Sắp mở bán' : 'Hết hàng'}</strong>}
        {!rank && <QuickBookView book={book}/>}
      </footer>
    </div>
  </article>;
}

function BluebookLetter({ label }: { label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { books } = useEditorialBooks(letterTitles);
  const book = books[0];
  const cover = book ? bookCover(book) : curatedBookCover(namiya);
  const link = book ? `/books/${book.id}` : '/books?category=van-hoc';
  return <>
    <button className="store-letter-trigger" type="button" onClick={() => dialog.current?.showModal()}>{label} <ArrowRight size={16}/></button>
    <dialog ref={dialog} className="store-letter-dialog" aria-labelledby="bluebook-letter-title"
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div>
        <button className="store-letter-close" type="button" aria-label="Đóng lời nhắn" onClick={() => dialog.current?.close()}>×</button>
        <div>
          <small>HỘP THƯ　/　BLUEBOOK</small>
          <h2 id="bluebook-letter-title">Gửi bạn đang phân vân,</h2>
          <p>Nếu có thể viết cho một người xa lạ, bạn sẽ kể chuyện gì? Đêm nay, thử đặt câu hỏi ấy trước cánh cửa tiệm tạp hóa Namiya.</p>
          <Link className="store-editorial-primary" to={link} onClick={() => dialog.current?.close()}>{book ? 'Đến tiệm Namiya →' : 'Khám phá sách văn học →'}</Link>
        </div>
        {cover && <img src={cover} alt="Bìa sách Namiya"/>}
      </div>
    </dialog>
  </>;
}

function EditorialTitle({ eyebrow, title, description, browse = 'Tất cả sách', to = '/books', browseIcon }: {
  eyebrow: string; title: string; description?: string; browse?: string; to?: string; browseIcon?: string;
}) {
  return <header className="store-editorial-title">
    <div><small>{eyebrow}</small><h1>{title}</h1>{description && <p>{description}</p>}</div>
    <Link className="store-editorial-primary" to={to}>{browse} {browseIcon ? <img src={browseIcon} alt=""/> : <ArrowRight size={17}/>}</Link>
  </header>;
}

function DiscoveryPage({ about = false }: { about?: boolean }) {
  const aboutData = useEditorialBooks(about ? aboutBooks : noTitles, undefined, about ? '' : undefined);
  return <main className="store-editorial">
    {about ? <header className="store-about-title"><div><small>VỀ BLUEBOOK</small><h1>Một nhà sách,<br/><em>nhiều lối để đọc.</em></h1></div>
      <p>Bluebook là nhà sách trực tuyến. Tìm theo tên, tác giả, hoặc lần theo một chủ đề để gặp một cuốn sách mới.</p></header> :
      <EditorialTitle eyebrow="KHÁM PHÁ　/　BLUEBOOK" title="Bắt đầu từ một câu hỏi"/>}
    <div className={about ? 'store-about-body' : 'store-discovery-grid'}>
      <section className="store-letter-hero" data-about={about}>
        <div>
          {about && <small>MỘT GỢI Ý TỪ BLUEBOOK</small>}
          <h2>{about ? 'Bắt đầu bằng một lá thư.' : <>Hộp thư<br/><em>lúc nửa đêm</em></>}</h2>
          <p>{about ? 'Đọc lời nhắn của Bluebook, rồi ghé tiệm tạp hóa Namiya trong cuốn sách của Higashino Keigo.' : 'Một lá thư. Một lựa chọn khó.'}</p>
          <BluebookLetter label={about ? 'Mở lời nhắn' : 'Mở thư'}/>
        </div>
        {!about && <img src={curatedBookCover(namiya)} alt=""/>}
      </section>
      {!about && <nav className="store-editorial-topics" aria-label="Chủ đề đọc sách">
        {topics.map(([label, book, to], index) => <Link key={label} to={to}>
          <small>{String(index + 1).padStart(2, '0')}</small><span>{label}</span><img src={curatedBookCover(book)} alt=""/><ArrowRight size={17}/>
        </Link>)}
      </nav>}
    </div>
    {about ? <section className="store-about-next">
      <div className="store-about-next-copy">
        <small>KỆ SÁCH MỞ</small>
        <h2>Chọn cuốn tiếp theo.</h2>
        <p>Khám phá sách theo chủ đề hoặc quay lại những cuốn bạn đã lưu để đọc sau.</p>
        <div><Link className="store-editorial-primary" to="/discover">Khám phá →</Link><Link className="store-about-saved" to="/saved">Sách đã lưu →</Link></div>
      </div>
      <div className="store-about-next-books">
        <CatalogNotice data={aboutData}/>
        {aboutData.books.map(book => <article key={book.id}>
          <Link className="store-about-next-art" to={`/books/${book.id}`}><BookThumbnail book={book} alt={book.title}/></Link>
          <h3>{book.title}</h3><p>{book.author}</p><Link to={`/books/${book.id}`}>Xem sách →</Link>
        </article>)}
      </div>
    </section> :
      <Link className="store-weekend-banner" to="/collections/weekend">
        <div><strong>Hai ngày để đọc chậm</strong><span>Đọc nhẹ cuối tuần →</span></div>
        {['Nhà giả kim', 'Bước chậm lại giữa thế gian vội vã', weekendTitles[1]].map(title => <img key={title} src={curatedBookCover(title)} alt=""/>)}
      </Link>}
  </main>;
}

function WeekendCollectionPage() {
  const data = useEditorialBooks(weekendTitles,undefined,'van-hoc');
  return <main className="store-editorial store-weekend-collection">
    <section className="store-weekend-hero">
      <div><small>BỘ SƯU TẬP　/　01</small><h1>Đọc nhẹ<br/><em>cuối tuần</em></h1><p>Sáu cuốn cho những ngày không vội.</p></div>
      <img src={curatedBookCover(weekendTitles[3])} alt=""/>
      <img src={curatedBookCover(weekendTitles[1])} alt=""/>
    </section>
    <EditorialTitle eyebrow="" title="Trong bộ sưu tập" browse="Xem danh mục"/>
    <CatalogNotice data={data}/>
    <div className="store-editorial-shelf" data-layout="list">{data.books.map(book => <EditorialBookTile key={book.id} book={book}/>)}</div>
  </main>;
}

function RankedShelf({ sort }: { sort: 'newest' | 'bestselling' }) {
  const data = useEditorialBooks(undefined, sort);
  const ranked = sort === 'bestselling';
  const emptyRanking = ranked && !data.loading && !data.error && data.books.length === 0;
  const suggestions = useEditorialBooks(emptyRanking ? undefined : noTitles, 'newest');
  return <main className={`store-editorial${ranked ? ' store-ranked-page' : ''}`}>
    <EditorialTitle eyebrow={ranked ? `BẢNG XẾP HẠNG　/　${String(data.books.length).padStart(2,'0')} TỰA` : 'VỪA LÊN KỆ'} title={ranked ? 'Sách bán chạy' : 'Sách mới'}
      browse={ranked ? 'Xem tất cả sách' : data.total > 0 ? `Xem đủ ${data.total} cuốn` : 'Xem tất cả sách'} to={ranked ? '/books' : `/books?sort=${sort}`} browseIcon={ranked ? `${homeArt}/rank-browse-arrow.svg` : undefined}/>
    {emptyRanking ? <section className="store-ranking-empty">
      <h2>Chưa có sách bán chạy</h2><p>Bảng xếp hạng được cập nhật khi có đơn hàng hoàn tất.</p>
      <Link to="/new" className="store-editorial-primary">Khám phá sách mới →</Link>
      {suggestions.books.length > 0 && <><h2>Sách mới</h2><div className="home-editorial-book-list">{suggestions.books.map((book,index)=><BookCard key={book.id} book={book} variant="editorial" presentation={bookPresentationAt(index)}/>)}</div></>}
    </section> : <CatalogNotice data={data}/>}
    {ranked ? <div className="store-editorial-shelf" data-layout="ranked">
      {data.books.map((book, index) => <EditorialBookTile book={book} rank={index + 1} key={book.id}/>)}</div> :
      <div className="home-editorial-book-list">{data.books.map((book, index) =>
        <BookCard key={book.id} book={book} variant="editorial" presentation={bookPresentationAt(index)}/>)}</div>}
    {!ranked && <div className="store-editorial-letter-strip"><small>HỘP THƯ BLUEBOOK</small><p>Một lá thư đưa bạn đến tiệm tạp hóa Namiya.</p><BluebookLetter label="Mở thư"/></div>}
  </main>;
}

function CategoryShelf({ index }: { index: number }) {
  const shelf = editorialShelves[index];
  const next = editorialShelves[(index + 1) % editorialShelves.length];
  const data = useEditorialBooks(shelf.books,undefined,shelf.slug);
  return <main className="store-editorial">
    <EditorialTitle eyebrow={`KỆ SÁCH　/　${data.books.length} TỰA`} title={shelf.title} description={shelf.description} to={`/books?category=${shelf.slug}`}/>
    <CatalogNotice data={data}/>
    <div className="store-editorial-shelf" data-layout={shelf.columns}>{data.books.map(book => <EditorialBookTile key={book.id} book={book}/>)}</div>
    <Link className="store-next-shelf" to={`/category/${next.slug}`}><small>KỆ TIẾP THEO</small><em>{next.title}　→</em></Link>
  </main>;
}

function ReadingPairs() {
  const [params] = useSearchParams();
  const set = readingPairs.find(pair => pair.slug === params.get('set'));
  const { user, addToCart } = useStore();
  const data = useEditorialBooks(set?.books || pairTitles);
  const bookByTitle = new Map(data.books.map(book => [normalize(book.title), book]));
  const cartBooks = set?.books.map(title => bookByTitle.get(normalize(title))).filter((book): book is Book => Boolean(book)) || [];
  return <main className="store-editorial store-reading-pairs">
    <EditorialTitle eyebrow="COMBO SÁCH" title={set?.title ?? 'Đọc cùng nhau'} browse={set ? 'Xem các bộ sách' : 'Khám phá theo chủ đề'} to={set ? '/combos' : '/discover'}/>
    {set ? <>
      {(data.loading || data.error) && <CatalogNotice data={data}/>}
      {!data.loading && !data.error && <div className="store-editorial-shelf" data-layout="cards">{set.books.map(title => {
        const book = bookByTitle.get(normalize(title));
        return book ? <EditorialBookTile key={book.id} book={book}/> : <article key={title} className="store-editorial-tile store-pair-unavailable">
          <div className="store-editorial-tile-art"><img className="store-editorial-cover" src={curatedBookCover(title)} alt=""/></div>
          <h3>{title}</h3><p>Chưa có trong danh mục Bluebook.</p><Link to={routeBooks(title)}>Tìm sách trong danh mục →</Link>
        </article>;
      })}</div>}
      {cartBooks.length === set.books.length && cartBooks.every(bookIsPurchasable) && user?.role !== 'admin' &&
        <button className="store-editorial-primary" onClick={() => cartBooks.forEach((book, index) => addToCart(book, 1, index === cartBooks.length - 1))}>
          Thêm bộ sách vào giỏ · {price(cartBooks.reduce((sum, book) => sum + book.price, 0))}
        </button>}
      {!data.loading && !data.error && (cartBooks.length !== set.books.length || !cartBooks.every(bookIsPurchasable)) && <p className="store-pair-unavailable-note">Bộ sách chưa đủ tựa có thể đặt mua. Bạn vẫn có thể chọn từng cuốn đang bán.</p>}
    </> : <div className="store-pair-grid">
      {readingPairs.map((pair, index) => {
        const books = pair.books.map(title => bookByTitle.get(normalize(title)));
        return <article key={pair.slug} style={{ background: pair.tone }}>
          <div>{pair.books.map(title => <img key={title} src={curatedBookCover(title)} alt=""/>)}</div>
          <h2>{pair.title}</h2><p>{pair.books.join(' · ')}</p>
          <footer>{books.every((book): book is Book => Boolean(book)) && <strong>{price(books.reduce((total, book) => total + book.price, 0))}</strong>}
            <BookPairPreview index={index} label="Xem bộ sách →" total={books.every((book): book is Book => Boolean(book)) ? books.reduce((sum, book) => sum + book.price, 0) : undefined}/></footer>
        </article>;
      })}
    </div>}
  </main>;
}

export function StoreEditorialPage() {
  const { pathname } = useLocation();
  const { categorySlug } = useParams();
  if (categorySlug) {
    const index = editorialShelves.findIndex(shelf => shelf.slug === categorySlug);
    return index < 0 ? <Navigate to="/books" replace/> : <CategoryShelf index={index}/>;
  }
  switch (pathname) {
    case '/discover': return <DiscoveryPage/>;
    case '/about': return <DiscoveryPage about/>;
    case '/collections/weekend': return <WeekendCollectionPage/>;
    case '/new': return <RankedShelf sort="newest"/>;
    case '/bestselling': return <RankedShelf sort="bestselling"/>;
    default: return <ReadingPairs/>;
  }
}
