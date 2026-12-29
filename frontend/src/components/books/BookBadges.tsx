import { bookIsPurchasable } from '../../features/store/bookAvailability';
import type { Book } from '../../types/book';

export function BookBadges({ book, hideHot = false }: { book: Book; hideHot?: boolean }) {
  if (!bookIsPurchasable(book)) {
    if (book.is_active === false || book.category_is_active === false || book.release_status === 'cancelled') return null;
    if (!book.is_upcoming && book.stock > 0) return null;
    return <div className="book-badges">
      <span className={book.is_upcoming ? 'book-badge book-badge-new' : 'book-badge book-badge-sold-out'}>
        {book.is_upcoming ? 'Sắp mở bán' : 'Hết hàng'}
      </span>
    </div>;
  }
  const badge = book.is_hot && !hideHot ? 'hot' : book.is_new ? 'new' : null;
  if (!badge) return null;
  return (
    <div className="book-badges">
      <span className={`book-badge book-badge-${badge}`}>{badge === 'hot' ? 'HOT' : 'NEW'}</span>
    </div>
  );
}
