import type { Book } from '../../types/book';

// Release time is evaluated by the server; do not infer eligibility from the browser clock.
export function bookIsPurchasable(book: Book): boolean {
  return book.is_active !== false && book.category_is_active !== false &&
    book.release_status !== 'cancelled' && book.is_upcoming !== true &&
    (book.release_status !== 'scheduled' || book.is_purchasable === true) &&
    book.is_purchasable !== false && book.stock > 0;
}
