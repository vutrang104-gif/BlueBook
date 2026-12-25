import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookDetail } from '../components/BookDetail';
import { CustomerNotice } from '../components/books/CustomerNotice';
import { useStore } from '../features/store/StoreContext';
import { bookDetailQuery, relatedBooksQuery } from '../services/books';
import { api } from '../services/api';
import { ApiError } from '../services/ApiError';

export function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, setLoginOpen, addToCart } = useStore();
  const bookId = Number(id);
  const validId = Number.isSafeInteger(bookId) && bookId > 0;
  const detail = useQuery({
    ...bookDetailQuery(bookId),
    enabled: validId,
    refetchInterval: query => query.state.data?.is_upcoming ? 60_000 : false,
    refetchOnWindowFocus: query => query.state.data?.is_upcoming ? 'always' : true,
  });
  const { data: related = [] } = useQuery({ ...relatedBooksQuery(bookId), enabled: validId });
  const book = detail.data;
  const missing = !validId || (detail.error instanceof ApiError && detail.error.status === 404);
  useEffect(() => {
    if (book && user?.role === 'customer') void api.trackBookEvent(book.id, 'view').catch(() => undefined);
  }, [book?.id, user?.id]);
  if (missing || (detail.error && !book)) return <CustomerNotice title={missing ? 'Sách hiện không khả dụng' : 'Chưa tải được thông tin sách'}
    description={missing ? 'Thông tin sách vẫn được lưu trong đơn hàng của bạn.' : 'Vui lòng kiểm tra kết nối và thử lại.'}>
    {missing ? <Link to="/orders">Về đơn hàng</Link> : <button onClick={() => void detail.refetch()}>Thử lại</button>}
  </CustomerNotice>;
  if (!book || book.id !== Number(id)) return <main className="customer-page"><div className="wrap notice">Đang tải thông tin sách…</div></main>;
  return <BookDetail key={book.id} book={book} related={related} user={user} onBack={() => navigate('/books')}
    onCategory={() => navigate(book.category_slug ? `/books?category=${encodeURIComponent(book.category_slug)}` : '/books')}
    onLogin={() => setLoginOpen(true)} onPurchase={(item, quantity, buyNow) => {
      addToCart(item, quantity, false);
      if (buyNow) navigate(`/checkout?books=${item.id}&quantity=${quantity}`);
    }}/>;
}
