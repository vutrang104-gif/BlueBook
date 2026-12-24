import { bookIsPurchasable } from '../../features/store/bookAvailability';
import type { Book } from '../../types/book';

export function BookBadges({ book, hideHot = false }: { book: Book; hideHot?: boolean }) {
  if (!bookIsPurchasable(book)) return null;
  const badge = book.is_hot && !hideHot ? 'hot' : book.is_new ? 'new' : null;
  if (!badge) return null;
  return (
    <div className="book-badges">
      <span className={`book-badge book-badge-${badge}`}>{badge === 'hot' ? 'HOT' : 'NEW'}</span>
    </div>
  );
}
