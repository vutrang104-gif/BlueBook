import { bookIsPurchasable } from '../../features/store/bookAvailability';
import { ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';
import type { Book } from '../../types/book';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const presentations = ['lavender', 'peach', 'mint', 'cream'] as const;
export function bookPresentationAt(position: number) {
  return presentations[position % presentations.length];
}

export function BookCard({ book, variant = 'vertical', presentation = 'lavender' }: { book: Book; variant?: 'vertical' | 'horizontal'; presentation?: typeof presentations[number] }) {
  const { user, addToCart } = useStore();
  const available = bookIsPurchasable(book);
  return <article className={`book-card bb-book-card ${variant}`} data-presentation={presentation}>
    <Link className="book-cover" to={`/books/${book.id}`} aria-label={`Xem ${book.title}`}>
      {book.image_url ? <img src={book.image_url} alt={book.title} loading="lazy"/> : <div className="bb-cover-placeholder"><small>BLUEBOOK</small><strong>{book.title}</strong><span>{book.author}</span></div>}
    </Link>
    <div className="book-info"><h3><Link className="book-detail-link" to={`/books/${book.id}`}>{book.title}</Link></h3><p>{book.author}</p><div className="bb-book-rating">{(book.review_count ?? 0) > 0 ? <><span aria-label={`${book.average_rating ?? 0} trên 5 sao`}>★★★★★</span><small>{book.average_rating?.toFixed(1)} ({book.review_count})</small></> : <small>Chưa có đánh giá</small>}</div><div className="book-bottom"><strong>{money.format(book.price)}</strong>{user?.role !== 'admin' && <button type="button" className="add-cart" disabled={!available} onClick={() => addToCart(book)} aria-label={`Thêm ${book.title} vào giỏ`}><ShoppingCart size={16}/><span>{book.is_upcoming ? 'Sắp mở bán' : available ? 'Thêm vào giỏ' : 'Tạm hết hàng'}</span></button>}</div></div>
  </article>;
}
