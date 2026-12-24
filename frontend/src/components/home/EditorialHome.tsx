import { bookCover } from '../books/BookArtwork';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fetchBooks } from '../../services/books';
import type { Book, RecommendationResult } from '../../types/book';
import type { PublicCampaign } from '../../types/campaign';
import { BookCard, bookPresentationAt } from '../books/BookCard';
import { BookThumbnail } from '../books/BookArtwork';
import { QuickBookView } from '../books/QuickBookView';
import { BookPairPreview } from '../books/BookPairPreview';
import { ProductLaunchActions } from './ProductLaunchActions';
import { ReleaseReminder } from '../../features/notifications/ReleaseReminder';
import { useStore } from '../../features/store/StoreContext';

const artPath = '/bluebook/version-a/home/';
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', currencyDisplay: 'narrowSymbol' });
const slides = [
  { title: 'Cây cam ngọt của tôi', heading: 'Mùa cam', italic: 'của Zezé.', art: 'orange-season.png', cover: 'orange-book.png', tone: 'orange' },
  { title: 'Chuyện con mèo dạy hải âu bay', heading: 'Bến cảng', italic: 'của Zorba', art: 'zorbaport.png', cover: 'seagull-book.png', tone: 'harbor' },
  { title: 'Những cách thấy', heading: 'Nhìn', italic: 'lại', art: '', cover: 'seeing-book.png', tone: 'seeing' },
] as const;
const sideBooks = [
  { title: 'Ngàn năm áo mũ', cover: 'ao-mu-book.png', tone: 'plum' },
  { title: 'Nhà giả kim', cover: 'alchemist-book.png', tone: 'sand' },
] as const;
const focus = 'Điều kỳ diệu của tiệm tạp hóa Namiya';
const curatedTitles = [...slides.map(slide => slide.title), ...sideBooks.map(item => item.title), focus];
const lookUp = (title: string) => `/books?q=${encodeURIComponent(title)}`;

function EditorialAction({ book, title, children, className, onOpen }: {
  book?: Book;
  title: string;
  children: ReactNode;
  className: string;
  onOpen?: () => void;
}) {
  return book ? <QuickBookView book={book} trigger={children} triggerClass={className} onOpen={onOpen}/>
    : <Link className={className} to={lookUp(title)}>{children}</Link>;
}

function Weekend({ matched }: { matched: ReadonlyMap<string, Book> }) {
  const { user,setLoginOpen } = useStore();
  const [slideIndex, setSlideIndex] = useState(0);
  const slide = slides[slideIndex];
  const book = matched.get(slide.title);
  const move = (delta: number) => setSlideIndex(index => (index + delta + slides.length) % slides.length);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.querySelector('dialog[open]')) setSlideIndex(index => (index + 1) % slides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  return <section className="home-editorial-section home-weekend" aria-labelledby="home-title">
    <div className="home-editorial-heading">
      <h1 id="home-title">Bàn đọc <em>cuối tuần</em></h1>
      <small>TUYỂN CHỌN &nbsp; / &nbsp; BLUEBOOK</small>
    </div>
    <div className="home-weekend-grid">
      <div className="home-editorial-carousel" data-tone={slide.tone} aria-roledescription="băng chuyền">
        {slide.art && <img className="home-carousel-art" key={slide.art} src={artPath + slide.art} alt="" fetchPriority={slideIndex === 0 ? 'high' : 'auto'}/>}
        <div className="home-carousel-content" key={slide.title} aria-live="off">
          <div className="home-carousel-copy">
            {book?.author && slide.tone !== 'seeing' && <small>{book.author}</small>}
            <h2>{slide.heading} <em>{slide.italic}</em>{slide.tone === 'seeing' && <span> điều quen.</span>}</h2>
            {book?.is_upcoming && user?.role!=='admin' ? <ReleaseReminder book={book} user={user} onLogin={setLoginOpen.bind(null, true)} variant="hero"/> : <EditorialAction book={book} title={slide.title} className="home-editorial-cta">
              {book && <strong>{money.format(book.price)}</strong>}{book ? 'Xem sách' : 'Tìm trong danh mục'} <ArrowRight size={18} aria-hidden="true"/>
            </EditorialAction>}
          </div>
          {book ? <BookThumbnail book={book} className="home-carousel-cover" alt={slide.title} fallback={<img className="home-carousel-cover" src={artPath+slide.cover} alt={slide.title}/>}/> : <img className="home-carousel-cover" src={artPath+slide.cover} alt={slide.title}/>}
        </div>
        <div className="home-carousel-controls">
          <div aria-label="Chọn banner">
            <button aria-label="Banner trước" type="button" onClick={() => move(-1)}><ArrowLeft size={20}/></button>
            {slides.map((item, index) => <button type="button" key={item.title} aria-label={`Banner ${index + 1}`} aria-pressed={slideIndex === index} onClick={() => setSlideIndex(index)}><span/></button>)}
            <button aria-label="Banner tiếp theo" type="button" onClick={() => move(1)}><ArrowRight size={20}/></button>
          </div>
        </div>
      </div>
      <div className="home-editorial-side">
        {sideBooks.map(item => {
          const book = matched.get(item.title);
          return <EditorialAction book={book} title={item.title} key={item.title} className={`home-editorial-side-card ${item.tone}`}>
            <span>{book?.author && <small>{book.author}</small>}<strong>{item.tone === 'plum' ? <>Ngàn năm <em>áo mũ</em></> : item.title}</strong><span>{book ? money.format(book.price) : 'Tìm sách'} <ArrowRight size={18} aria-hidden="true"/></span></span>
            {book ? <BookThumbnail book={book} fallback={<img src={artPath+item.cover} alt=""/>}/> : <img src={artPath+item.cover} alt=""/>}
          </EditorialAction>;
        })}
      </div>
    </div>
  </section>;
}

function Shelf({ title, to, books, loading, error, retry, ranked = false }: {
  title: string;
  to: string;
  books: Book[];
  loading?: boolean;
  error?: string;
  retry?: () => void;
  ranked?: boolean;
}) {
  return <section className="home-editorial-section home-editorial-shelf">
    <div className="home-editorial-heading"><h2>{title}</h2><Link to={to}>Xem tất cả <ArrowRight size={17}/></Link></div>
    {error ? <div className="notice" role="alert">{error} {retry && <button onClick={retry}>Thử lại</button>}</div> :
      loading ? <p role="status">Đang tải sách…</p> : !books.length ? <p>Chưa có sách để hiển thị.</p> :
        <ol className="home-editorial-book-list">
          {books.map((book, index) => <li key={book.id}>
            {ranked && <span className="home-ranking" aria-label={`Hạng ${index + 1}`}>{index + 1}</span>}
            <BookCard book={book} variant="editorial" presentation={bookPresentationAt(index)}/>
          </li>)}
        </ol>}
  </section>;
}

const collections = [
  { title: 'Đọc nhẹ cuối tuần', tone: 'harbor', cover: 'seagull-book.png', to: '/collections/weekend' },
  { title: 'Hiểu hơn về bản thân', tone: 'sage', cover: 'money-book.png', to: '/category/tam-ly-ky-nang' },
  { title: 'Mở rộng thế giới quan', tone: 'navy', cover: 'cosmos-book.png', to: '/category/khoa-hoc-tri-thuc' },
] as const;

const pairs = [
  { title: 'Hai thế giới, một khoảng lặng', books: [{ title: 'Cây cam ngọt của tôi', cover: 'orange-book.png' }, { title: 'Thư viện nửa đêm', cover: 'midnight-book.png' }] },
  { title: 'Bắt đầu từ những điều nhỏ', books: [{ title: 'Thay đổi tí hon, hiệu quả bất ngờ', cover: 'habits-book.png' }, { title: 'Tôi tự học', cover: 'self-study-book.png' }] },
  { title: 'Từ loài người đến vũ trụ', books: [{ title: 'Vũ trụ', cover: 'cosmos-book.png' }, { title: 'Sapiens', cover: 'sapiens-book.png' }] },
];

export function EditorialHome({ books, loading, error, retry, recommendations, campaign }: {
  books: Book[];
  loading: boolean;
  error: string;
  retry: () => void;
  recommendations: RecommendationResult | null;
  campaign: PublicCampaign | null;
}) {
  const suggested = Array.from(new Map([...(recommendations?.items ?? []), ...books].map(book => [book.id, book])).values());
  const suggestedWithCovers = suggested.filter(book => bookCover(book));
  const [matched, setMatched] = useState<ReadonlyMap<string, Book>>(new Map());
  const [ranking, setRanking] = useState<Book[]>([]);
  const [rankingStatus, setRankingStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [rankingAttempt, setRankingAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.allSettled(curatedTitles.map(title => fetchBooks(title, '', 5))).then(results => {
      if (!active) return;
      const matches = new Map<string, Book>();
      results.forEach((result, index) => {
        if (result.status !== 'fulfilled') return;
        const title = curatedTitles[index];
        const found = result.value.items.find(book => book.title.toLocaleLowerCase('vi').includes(title.toLocaleLowerCase('vi')));
        if (found) matches.set(title, found);
      });
      setMatched(matches);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchBooks('', '', 5, 1, { sort: 'bestselling' }).then(page => {
      if (active) { setRanking(page.items); setRankingStatus('ready'); }
    }).catch(() => {
      if (active) setRankingStatus('error');
    });
    return () => { active = false; };
  }, [rankingAttempt]);

  const focused = matched.get(focus);
  return <>
    <Weekend matched={matched}/>
    <Shelf title="Sách mới" books={books} to="/new" loading={loading} error={error} retry={retry}/>
    <div id="collections" className="home-collection-field">
      <section className="home-editorial-section">
        <div className="home-editorial-heading"><h2>Bộ sưu tập</h2><Link to="/books">Khám phá danh mục <ArrowRight size={17}/></Link></div>
        <div className="home-collection-grid">
          {collections.map(item => <Link key={item.title} to={item.to} data-tone={item.tone}>
            {item.tone === 'harbor' && <img className="home-collection-art" src={artPath + 'zorbaport.png'} alt="" loading="lazy"/>}
            <h3>{item.title.split(" ").slice(0, item.tone === "sage" ? 3 : 2).join(" ")}<br/>{item.title.split(" ").slice(item.tone === "sage" ? 3 : 2).join(" ")}</h3><img className="home-collection-cover" src={artPath + item.cover} alt="" loading="lazy"/><ArrowRight size={24}/>
          </Link>)}
        </div>
      </section>
    </div>
    <Shelf title="Sách bán chạy" books={ranking} to="/bestselling" ranked loading={rankingStatus === 'loading'}
      error={rankingStatus === 'error' ? 'Chưa tải được sách bán chạy.' : ''} retry={() => { setRankingStatus('loading'); setRankingAttempt(value => value + 1); }}/>
    <section id="featured-stage" className="home-editorial-section">
      <div className="home-editorial-focus">
        <img className="home-collection-art" src={artPath + 'namiya.png'} alt="" loading="lazy"/>
        <div><small>HIGASHINO KEIGO / TÂM ĐIỂM</small><h2>Điều kỳ diệu của<br/><em>tiệm tạp hóa Namiya</em></h2>
          <EditorialAction className="home-editorial-cta" book={focused} title={focus}>
            {focused ? `Xem sách ${money.format(focused.price)}` : 'Tìm trong danh mục'} <ArrowRight size={18}/>
          </EditorialAction>
        </div>
        {focused ? <BookThumbnail book={focused} className="home-focus-cover" alt="" loading="lazy" fallback={<img className="home-focus-cover" src={artPath + 'namiya-book.png'} alt="" loading="lazy"/>}/>
          : <img className="home-focus-cover" src={artPath + 'namiya-book.png'} alt="" loading="lazy"/>}
      </div>
      {campaign && <div className="home-current-campaign"><h3>{campaign.book.title}</h3><ProductLaunchActions campaign={campaign}/></div>}
    </section>
    <Shelf title="Gợi ý cho bạn" books={[...suggestedWithCovers, ...suggested.filter(book => !bookCover(book))].slice(0, 5)} to="/books" loading={loading}/>
    <div id="combos" className="home-pair-field">
      <section className="home-editorial-section">
        <div className="home-editorial-heading"><h2>Đọc cùng nhau</h2><Link to="/combos">Tất cả combo <ArrowRight size={17}/></Link></div>
        <div className="home-pair-grid">{pairs.map((pair, index) => <article key={pair.title}>
          <div className="home-pair-cover" aria-hidden="true">{pair.books.map(book => <img key={book.cover} src={artPath + book.cover} alt="" loading="lazy"/>)}</div>
          <h3><BookPairPreview index={index} label={pair.title}/></h3>
          <Link className="home-pair-link" to="/combos">Xem từng cuốn <ArrowRight size={16}/></Link>
        </article>)}</div>
      </section>
    </div>
    <section id="about" className="home-editorial-section home-editorial-about">
      <div><h2>Một chỗ để thong thả chọn sách.</h2>
        <p>Ở Bluebook, bạn có thể bắt đầu từ một cái tên quen thuộc, hoặc để một bìa sách lạ dẫn mình sang câu chuyện tiếp theo.</p>
        <Link className="home-editorial-cta" to="/about">Về Bluebook <ArrowRight size={18}/></Link>
      </div>
      <div className="home-about-covers" aria-hidden="true"><img src={artPath + 'autumn-book.png'} alt="" loading="lazy"/><img src={artPath + 'alchemist-book.png'} alt="" loading="lazy"/></div>
    </section>
  </>;
}
