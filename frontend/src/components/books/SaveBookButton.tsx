import { useSavedBooks } from '../../features/store/SavedBooksContext';
import { useStore } from '../../features/store/StoreContext';
import type { Book } from '../../types/book';

export function SaveBookButton({ book, id, onLoginRequired }: { book: Pick<Book, 'id' | 'title'>; id?: string; onLoginRequired?: () => void }) {
  const { user, authReady } = useStore();
  const { savedIds, loading, pending, toggle } = useSavedBooks();
  const saved = savedIds.has(book.id);
  if (user?.role === 'admin') return null;
  return <button
    id={id}
    type="button"
    className="save-book-button"
    aria-pressed={saved}
    aria-label={saved ? `Bỏ lưu ${book.title}` : `Lưu ${book.title}`}
    disabled={!authReady || loading || pending.has(book.id)}
    onClick={() => {
      if (!user) onLoginRequired?.();
      void toggle(book.id);
    }}
  >
    <img src={`/bluebook/version-a/heart-${saved ? 'filled' : 'outline'}.svg`} alt="" />
  </button>;
}
