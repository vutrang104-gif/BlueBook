import { bookIsPurchasable } from '../../features/store/bookAvailability';
import { ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CSSProperties } from 'react';
import { useStore } from '../../features/store/StoreContext';
import type { Book } from '../../types/book';
import { SaveBookButton } from './SaveBookButton';
import { QuickBookView } from './QuickBookView';
import { BookThumbnail } from './BookArtwork';
import { getBookPresentation } from './bookPresentation';
import { ReleaseReminder } from '../../features/notifications/ReleaseReminder';
import { BookBadges } from './BookBadges';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const presentations = ['lavender', 'peach', 'mint', 'cream'] as const;
export function bookPresentationAt(position: number) {
  return presentations[position % presentations.length];
}

export function BookCard({ book, variant = 'vertical', presentation = 'lavender' }: { book: Book; variant?: 'vertical' | 'horizontal' | 'saved' | 'editorial'; presentation?: typeof presentations[number] }) {
  const { user, addToCart, setLoginOpen } = useStore();
  const available = bookIsPurchasable(book);
  const listed = book.is_active !== false && book.category_is_active !== false;
  const showCart = variant === 'vertical' || variant === 'horizontal';
  const artwork = getBookPresentation(book);
  const cover = <BookThumbnail book={book} loading="lazy" fallback={<div className="bb-cover-placeholder"><small>BLUEBOOK</small><strong>{book.title}</strong><span>{book.author}</span></div>}/>;
  const showReminder = book.is_upcoming && listed && user?.role !== 'admin';
  return <article className={`book-card bb-book-card ${variant}`} data-presentation={presentation} data-catalog-artwork={!!artwork || undefined} style={{ '--book-catalog-paper': artwork?.catalogColor || artwork?.color } as CSSProperties}>
    {listed ? <Link className="book-cover" to={`/books/${book.id}`} aria-label={`Xem ${book.title}`}>{cover}</Link> : <div className="book-cover">{cover}</div>}
    <BookBadges book={book}/>
    <SaveBookButton book={book}/>
    <div className="book-info">
      <h3>{listed ? <Link className="book-detail-link" to={`/books/${book.id}`}>{book.title}</Link> : book.title}</h3>
      <p>{book.author}</p>
      {showCart && <div className="bb-book-rating">{(book.review_count ?? 0) > 0 ? <><span aria-label={`${book.average_rating ?? 0} trên 5 sao`}>★★★★★</span><small>{book.average_rating?.toFixed(1)} ({book.review_count})</small></> : <small>Chưa có đánh giá</small>}</div>}
      {showReminder ? <ReleaseReminder book={book} user={user} onLogin={()=>setLoginOpen(true)} variant="card"/> : <div className="book-bottom">
        <strong>{!available && listed && !book.is_upcoming && !showCart ? 'Hết hàng' : money.format(book.price)}</strong>
        {(variant === 'editorial' || variant === 'saved') && listed && <QuickBookView book={book}/>}
        {showCart && user?.role !== 'admin' && <button type="button" className="add-cart" disabled={!available} onClick={() => addToCart(book)} aria-label={`Thêm ${book.title} vào giỏ`}><ShoppingCart size={16}/><span>{book.is_upcoming ? 'Sắp mở bán' : available ? 'Thêm vào giỏ' : 'Tạm hết hàng'}</span></button>}
        {!listed && <small>Không còn mở bán</small>}
      </div>}
      {variant !== 'editorial' && (variant !== 'saved' || showReminder) && listed && <QuickBookView book={book}/>}
    </div>
  </article>;
}
