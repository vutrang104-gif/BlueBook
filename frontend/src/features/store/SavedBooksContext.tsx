import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '../../components/Toast';
import { api } from '../../services/api';
import type { Book } from '../../types/book';
import { useStore } from './StoreContext';

type SavedBooks = {
  books: Book[];
  savedIds: ReadonlySet<number>;
  loading: boolean;
  error: string;
  pending: ReadonlySet<number>;
  retry: () => void;
  toggle: (id: number) => Promise<void>;
};

const SavedBooksContext = createContext<SavedBooks | null>(null);

export function SavedBooksProvider({ children }: { children: ReactNode }) {
  const { user } = useStore();
  const customerId = user?.role === 'customer' ? user.id : null;
  return <SavedBooksSession key={customerId ?? 'guest'} customerId={customerId}>{children}</SavedBooksSession>;
}

function SavedBooksSession({ customerId, children }: { customerId: number | null; children: ReactNode }) {
  const { authReady, setLoginOpen } = useStore();
  const toast = useToast();
  const [books, setBooks] = useState<Book[]>([]);
  const savedIds = useMemo(() => new Set(books.map(book => book.id)), [books]);
  const [loading, setLoading] = useState(customerId !== null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const inFlight = useRef(new Set<number>());
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (customerId === null) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.savedBooks(controller.signal).then(items => {
      if (!controller.signal.aborted) setBooks(items);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Chưa tải được sách đã lưu.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [customerId, attempt]);

  async function toggle(id: number) {
    if (!authReady) return;
    if (customerId === null) {
      setLoginOpen(true);
      return;
    }
    if (loading || inFlight.current.has(id)) return;
    if (error) {
      toast.error(error);
      setAttempt(value => value + 1);
      return;
    }
    inFlight.current.add(id);
    setPending(new Set(inFlight.current));
    try {
      if (savedIds.has(id)) {
        await api.removeSavedBook(id);
        if (mounted.current) {
          setBooks(current => current.filter(book => book.id !== id));
          toast.info('Đã bỏ sách khỏi danh sách đã lưu.');
        }
      } else {
        const saved = await api.saveBook(id);
        if (mounted.current) {
          setBooks(current => [saved, ...current.filter(book => book.id !== id)]);
          toast.success('Đã lưu sách.');
        }
      }
    } catch (cause) {
      if (mounted.current) toast.error(cause instanceof Error ? cause.message : 'Chưa cập nhật được sách đã lưu.');
    } finally {
      inFlight.current.delete(id);
      if (mounted.current) setPending(new Set(inFlight.current));
    }
  }

  return <SavedBooksContext.Provider value={{ books, savedIds, loading, error, pending, retry: () => setAttempt(value => value + 1), toggle }}>
    {children}
  </SavedBooksContext.Provider>;
}

export function useSavedBooks() {
  const value = useContext(SavedBooksContext);
  if (!value) throw new Error('SavedBooksProvider missing');
  return value;
}
