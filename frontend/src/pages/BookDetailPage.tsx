import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookDetail } from '../components/BookDetail';
import { useStore } from '../features/store/StoreContext';
import { fetchBook, fetchRelatedBooks } from '../services/books';
import { api } from '../services/api';
import type { Book } from '../types/book';

export function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, setLoginOpen, addToCart } = useStore();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState('');
  const [related,setRelated]=useState<Book[]>([]);
  useEffect(() => {
    setBook(null);setError('');let active=true;
    const bookId = Number(id);
    if (!Number.isInteger(bookId)) { setError('Không tìm thấy sách'); return; }
    fetchBook(bookId).then(value=>{if(active)setBook(value)}).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Không tìm thấy sách')});return()=>{active=false};
  }, [id]);
  useEffect(() => {
    let active = true;
    const bookId = Number(id);
    setRelated([]);
    if (Number.isInteger(bookId)) void fetchRelatedBooks(bookId).then(value => {
      if (active) setRelated(value);
    }).catch(() => { if (active) setRelated([]); });
    return () => { active = false; };
  }, [id]);
  useEffect(() => {
    if (book && user?.role === 'customer') void api.trackBookEvent(book.id, 'view').catch(() => undefined);
  }, [book?.id, user?.id]);
  useEffect(()=>{if(!book?.is_upcoming)return;let active=true;const refresh=()=>{fetchBook(book.id).then(value=>{if(active)setBook(value)}).catch(()=>{})};const timer=setInterval(refresh,60000);window.addEventListener('focus',refresh);return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh)}},[book?.id,book?.is_upcoming]);
  if (error) return <main className="customer-page"><section className="wrap notice error"><h1>Sách hiện không khả dụng</h1><p>Sách có thể đã ngừng bán. Thông tin trong đơn hàng của bạn vẫn được giữ nguyên.</p><p>{error}</p><Link to="/orders">Về đơn hàng của tôi</Link></section></main>;
  if (!book || book.id !== Number(id)) return <main className="customer-page"><div className="wrap notice">Đang tải thông tin sách…</div></main>;
  return <BookDetail key={book.id} book={book} related={related} user={user} onBack={() => navigate('/books')} onCategory={() => navigate(book.category_slug ? `/books?category=${encodeURIComponent(book.category_slug)}` : '/books')} onLogin={() => setLoginOpen(true)} onAdd={addToCart}/>;
}
