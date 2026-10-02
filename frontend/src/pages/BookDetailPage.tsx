import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
    const bookId = Number(id);
    if (!Number.isInteger(bookId)) { setError('Không tìm thấy sách'); return; }
    fetchBook(bookId).then(setBook).catch(reason => setError(reason instanceof Error ? reason.message : 'Không tìm thấy sách'));
  }, [id]);
  useEffect(()=>{const bookId=Number(id);setRelated([]);if(Number.isInteger(bookId))void fetchRelatedBooks(bookId).then(setRelated).catch(()=>setRelated([]))},[id]);
  useEffect(() => {
    if (book && user?.role === 'customer') void api.trackBookEvent(book.id, 'view').catch(() => undefined);
  }, [book?.id, user?.id]);
  if (error) return <main className="customer-page"><div className="wrap notice error">{error}</div></main>;
  if (!book) return <main className="customer-page"><div className="wrap notice">Đang tải thông tin sách…</div></main>;
  return <BookDetail book={book} related={related} user={user} onBack={() => navigate('/books')} onCategory={() => navigate('/books')} onLogin={() => setLoginOpen(true)} onAdd={addToCart}/>;
}
