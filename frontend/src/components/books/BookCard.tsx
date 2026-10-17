import { bookIsPurchasable } from '../../features/store/bookAvailability';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';
import type { Book } from '../../types/book';

const colors = ['#dfd4c8', '#d4dfd3', '#f1dfc9', '#d5d8e4', '#e6d6d8', '#d7e2dc'];
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function BookCard({ book }: { book: Book }) {
  const { user, addToCart } = useStore();
  return <article className="book-card">
    <div className="book-cover" style={{ backgroundColor: colors[book.id % colors.length], backgroundImage: book.image_url ? `url(${book.image_url})` : undefined }}>
      {!book.image_url && <><span className="cover-top">BLUEBOOK / COLLECTION</span><span className="cover-title">{book.title}</span><span className="cover-author">{book.author}</span><span className="cover-mark">✳</span></>}
    </div>
    <div className="book-info"><div className="book-category">{book.category || 'Sách hay'}</div><h3><Link className="book-detail-link" to={`/books/${book.id}`}>{book.title}</Link></h3><p>{book.author}</p><div className="book-bottom"><div><strong>{money.format(book.price)}</strong><small>Còn {book.stock} cuốn</small></div>{user?.role === 'customer' && <button type="button" className="add-cart" disabled={!bookIsPurchasable(book)} onClick={() => addToCart(book)} aria-label={`Thêm ${book.title} vào giỏ`} title="Thêm vào giỏ"><Plus size={18}/></button>}</div></div>
  </article>;
}
