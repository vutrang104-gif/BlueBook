import { ArrowRight, BookOpen, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookCard } from '../components/books/BookCard';
import { CinematicHome } from '../components/home/CinematicHome';
import { useStore } from '../features/store/StoreContext';
import { api } from '../services/api';
import { fetchBooks } from '../services/books';
import type { Book, RecommendationResult } from '../types/book';

const colors = ['#dfd4c8', '#d4dfd3', '#f1dfc9', '#d5d8e4', '#e6d6d8', '#d7e2dc'];
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function HomePage() {
  const navigate = useNavigate();
  const { user, setLoginOpen } = useStore();
  const [books, setBooks] = useState<Book[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationResult | null>(null);
  useEffect(() => { fetchBooks('', '', 8, 1).then(data => setBooks(data.items)).catch(() => setBooks([])); }, []);
  useEffect(() => {
    if (user?.role !== 'customer') { setRecommendations(null); return; }
    api.recommendations().then(setRecommendations).catch(() => setRecommendations(null));
  }, [user]);
  return <main className="store-main"><CinematicHome/>
    {user?.role === 'customer' && recommendations?.items.length ? <section className="recommendations"><div className="wrap"><div className="recommendation-heading"><div><span className="eyebrow"><Sparkles size={14}/> GỢI Ý RIÊNG CHO BẠN</span><h2>{recommendations.personalized ? 'Có thể bạn sẽ thích' : 'Bắt đầu hành trình đọc'}</h2><p>{recommendations.personalized ? 'Dựa trên những cuốn sách bạn đã xem, thêm vào giỏ và đặt mua.' : 'Một vài lựa chọn đang được độc giả BlueBook quan tâm.'}</p></div><span className="recommendation-badge">Cập nhật theo sở thích</span></div><div className="recommendation-row">{recommendations.items.map(book => <article key={book.id} className="recommendation-card" role="link" tabIndex={0} onClick={() => navigate(`/books/${book.id}`)} onKeyDown={event => { if (event.key === 'Enter') navigate(`/books/${book.id}`); }}><div className="recommendation-cover" style={{ backgroundColor: colors[book.id % colors.length], backgroundImage: book.image_url ? `url(${book.image_url})` : undefined }}>{!book.image_url && <BookOpen/>}</div><div><span>{book.category}</span><h3>{book.title}</h3><p>{book.recommendation_reason}</p><strong>{money.format(book.price)}</strong></div><ArrowRight className="recommendation-arrow"/></article>)}</div></div></section> : null}
    <section className="catalog home-catalog-preview wrap" id="books"><div className="section-heading"><div><span className="eyebrow">TUYỂN CHỌN DÀNH CHO BẠN</span><h2>Khám phá tủ sách <span>BlueBook</span></h2><p>Một vài đầu sách từ bộ sưu tập hiện tại của BlueBook.</p></div><Link className="catalog-view-all" to="/books">Xem toàn bộ tủ sách <ArrowRight/></Link></div>
      {books.length ? <div className="book-grid">{books.map(book => <BookCard key={book.id} book={book}/>)}</div> : <div className="notice">Đang cập nhật tủ sách…</div>}
    </section>
    <section className="newsletter" id="about"><div className="wrap newsletter-inner"><div><span className="eyebrow">MỘT CHÚT CẢM HỨNG MỖI NGÀY</span><h2>Chuyện hay bắt đầu<br/>từ một trang sách.</h2></div><div className="newsletter-right"><p>Khách có thể tự do khám phá tủ sách. Hãy đăng ký tài khoản để có giỏ hàng, đặt mua và theo dõi trạng thái xét duyệt.</p>{!user && <button className="link-button" onClick={() => setLoginOpen(true)}>Đăng ký để mua sách <ArrowRight size={17}/></button>}</div></div></section>
  </main>;
}
