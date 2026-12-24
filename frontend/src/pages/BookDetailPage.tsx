import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookDetail } from '../components/BookDetail';
import { CustomerNotice } from '../components/books/CustomerNotice';
import { useStore } from '../features/store/StoreContext';
import { fetchBook, fetchRelatedBooks } from '../services/books';
import { api } from '../services/api';
import { ApiError } from '../services/ApiError';
import type { Book } from '../types/book';

export function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, setLoginOpen, addToCart } = useStore();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [related,setRelated]=useState<Book[]>([]);
  useEffect(() => {
    setBook(null);setError('');setMissing(false);let active=true;
    const bookId = Number(id);
    if (!Number.isSafeInteger(bookId) || bookId < 1) { setMissing(true); setError('Không tìm thấy sách'); return; }
    fetchBook(bookId).then(value=>{if(active)setBook(value)}).catch(reason=>{if(active){setMissing(reason instanceof ApiError && reason.status===404);setError(reason instanceof Error?reason.message:'Chưa tải được thông tin sách')}});return()=>{active=false};
  }, [id,retry]);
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
  if (error) return <CustomerNotice title={missing ? 'Sách hiện không khả dụng' : 'Chưa tải được thông tin sách'}
    description={missing ? 'Thông tin sách vẫn được lưu trong đơn hàng của bạn.' : 'Vui lòng kiểm tra kết nối và thử lại.'}>
    {missing ? <Link to="/orders">Về đơn hàng</Link> : <button onClick={() => setRetry(value=>value+1)}>Thử lại</button>}
  </CustomerNotice>;
  if (!book || book.id !== Number(id)) return <main className="customer-page"><div className="wrap notice">Đang tải thông tin sách…</div></main>;
  return <BookDetail key={book.id} book={book} related={related} user={user} onBack={() => navigate('/books')}
    onCategory={() => navigate(book.category_slug ? `/books?category=${encodeURIComponent(book.category_slug)}` : '/books')}
    onLogin={() => setLoginOpen(true)} onPurchase={(item, quantity, buyNow) => {
      addToCart(item, quantity, false);
      if (buyNow) navigate(`/checkout?books=${item.id}&quantity=${quantity}`);
    }}/>;
}
