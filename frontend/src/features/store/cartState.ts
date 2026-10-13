import { bookIsPurchasable } from './bookAvailability';
import type { CartLine } from '../../types/app';
import type { Book } from '../../types/book';

export type CartLineAvailability = 'available' | 'inactive' | 'out-of-stock' | 'insufficient-stock';

export function cartLineAvailability(line: CartLine): CartLineAvailability {
  if (line.book.stock < 1) return 'out-of-stock';
  if (!bookIsPurchasable(line.book)) return 'inactive';
  if (line.book.stock < line.quantity) return 'insufficient-stock';
  return 'available';
}

export function cartLineAvailabilityLabel(availability: CartLineAvailability): string {
  if (availability === 'inactive') return 'Ngừng bán';
  if (availability === 'out-of-stock') return 'Tạm hết hàng';
  if (availability === 'insufficient-stock') return 'Không đủ tồn kho';
  return 'Còn hàng';
}

export function mergeCartQuote(
  current: CartLine[],
  requestedIds: number[],
  quotedBooks: Book[],
): CartLine[] {
  const requested = new Set(requestedIds);
  const quoted = new Map(quotedBooks.map((book) => [book.id, book]));
  return current.map((line) => {
    if (!requested.has(line.book.id)) return line;
    const book = quoted.get(line.book.id);
    return {
      ...line,
      book: book || { ...line.book, stock: 0, is_active: false },
    };
  });
}

export function addCartBook(current: CartLine[], book: Book, quantity = 1): CartLine[] {
  const existing = current.find((line) => line.book.id === book.id);
  return existing
    ? current.map((line) => line.book.id === book.id
      ? { ...line, quantity: Math.min(book.stock, line.quantity + quantity) }
      : line)
    : [...current, { book, quantity: Math.min(book.stock, quantity) }];
}

export function createCartReconcileSequence() {
  let generation = 0;
  return {
    begin: () => ++generation,
    isCurrent: (requestGeneration: number) => requestGeneration === generation,
    apply(requestGeneration: number, current: CartLine[], requestedIds: number[], quotedBooks: Book[]) {
      if (requestGeneration !== generation) return { status: 'stale' as const };
      const cart = mergeCartQuote(current, requestedIds, quotedBooks);
      return {
        status: 'applied' as const,
        cart,
        unavailableIds: cart.filter((line) => cartLineAvailability(line) !== 'available').map((line) => line.book.id),
      };
    },
  };
}
