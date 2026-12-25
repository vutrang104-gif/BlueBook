import { bookIsPurchasable } from './bookAvailability';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../../services/api';
import { clearAccountQueries } from '../../services/queryClient';
import type { CartLine, User } from '../../types/app';
import type { Book } from '../../types/book';
import { fetchBookQuotes } from '../../services/books';
import { addCartBook, createCartReconcileSequence } from './cartState';
import { useToast } from '../../components/Toast';

interface StoreState {
  user: User | null;
  authReady: boolean;
  loginOpen: boolean;
  miniCartOpen: boolean;
  cart: CartLine[];
  cartCount: number;
  cartReconciliation: 'idle' | 'checking' | 'valid' | 'error';
  setLoginOpen: (open: boolean) => void;
  setMiniCartOpen: (open: boolean) => void;
  completeLogin: (user: User) => void;
  logout: () => Promise<void>;
  changeCart: (lines: CartLine[]) => void;
  consumeOrderedItems: (items: ReadonlyArray<{ bookId: number; quantity: number }>) => void;
  addToCart: (book: Book, quantity?: number, openMiniCart?: boolean) => void;
  refreshSession: () => Promise<void>;
  reconcileCart: () => Promise<number[]>;
}

const StoreContext = createContext<StoreState | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const cartRef = useRef<CartLine[]>([]);
  const userRef = useRef(user);
  userRef.current = user;
  const sessionRequest = useRef(0);
  const reconcileSequenceRef = useRef(createCartReconcileSequence());
  const [cartReconciliation, setCartReconciliation] = useState<'idle' | 'checking' | 'valid' | 'error'>('idle');
  const storeCart = (next: CartLine[]) => { cartRef.current = next; setCart(next); };

  const refreshSession = useCallback(async () => {
    const request = ++sessionRequest.current;
    try {
      const next = await api.me();
      if (request !== sessionRequest.current) return;
      if (userRef.current?.id !== next.id || userRef.current?.role !== next.role) clearAccountQueries();
      setUser(next);
    } catch {
      if (request !== sessionRequest.current) return;
      clearAccountQueries();
      setUser(null);
    } finally { if (request === sessionRequest.current) setAuthReady(true); }
  }, []);
  useEffect(() => { void refreshSession(); }, [refreshSession]);
  useEffect(() => {
    let cancelled = false;
    const requestGeneration = reconcileSequenceRef.current.begin();
    if (!user) { storeCart([]); setCartReconciliation('idle'); return; }
    let restored: CartLine[] = [];
    try { restored = JSON.parse(localStorage.getItem(`bluebook-cart-${user.id}`) || '[]'); } catch { restored = []; }
    storeCart(restored);
    if (!restored.length) { setCartReconciliation('valid'); return; }
    setCartReconciliation('checking');
    void fetchBookQuotes(restored.map(line => line.book.id)).then(quote => {
      if (cancelled || !reconcileSequenceRef.current.isCurrent(requestGeneration)) return;
      const result = reconcileSequenceRef.current.apply(requestGeneration, cartRef.current, restored.map(line => line.book.id), quote.items);
      if (result.status === 'stale') return;
      storeCart(result.cart);
      localStorage.setItem(`bluebook-cart-${user.id}`, JSON.stringify(result.cart));
      setCartReconciliation('valid');
    }).catch(() => { if (!cancelled && reconcileSequenceRef.current.isCurrent(requestGeneration)) setCartReconciliation('error'); });
    return () => { cancelled = true; };
  }, [user]);

  const changeCart = (next: CartLine[]) => {
    storeCart(next);
    if (user) localStorage.setItem(`bluebook-cart-${user.id}`, JSON.stringify(next));
  };
  const consumeOrderedItems = (items: ReadonlyArray<{ bookId: number; quantity: number }>) => {
    if (!user || userRef.current?.id !== user.id) return;
    const ordered = new Map(items.map(item => [item.bookId, item.quantity]));
    changeCart(cartRef.current.flatMap(line => {
      const quantity = line.quantity - (ordered.get(line.book.id) ?? 0);
      return quantity > 0 ? [{ ...line, quantity }] : [];
    }));
  };
  const addToCart = (book: Book, quantity = 1, openMiniCart = true) => {
    if (!user) { setLoginOpen(true); return; }
    if (user.role !== 'customer') return;
    if (!bookIsPurchasable(book)) {
      toast.error('Sách hiện không thể thêm vào giỏ hàng.');
      return;
    }
    const existingQty = cartRef.current.find(line => line.book.id === book.id)?.quantity ?? 0;
    if (existingQty >= book.stock) {
      toast.info(`Chỉ còn ${book.stock} cuốn trong kho.`);
      return;
    }
    changeCart(addCartBook(cartRef.current, book, quantity));
    toast.success(existingQty + quantity > book.stock ? `Đã thêm tối đa ${book.stock} cuốn có sẵn trong kho.` : 'Đã thêm sách vào giỏ hàng.');
    api.trackBookEvent(book.id, 'add_to_cart').catch(() => undefined);
    if (openMiniCart) setMiniCartOpen(true);
  };
  const completeLogin = (next: User) => { ++sessionRequest.current; clearAccountQueries(); setUser(next); setAuthReady(true); setLoginOpen(false); toast.success('Đăng nhập thành công.'); };
  const reconcileCart = useCallback(async () => {
    const requestGeneration = reconcileSequenceRef.current.begin();
    if (!user || !cartRef.current.length) { setCartReconciliation('valid'); return []; }
    const requestedIds = cartRef.current.map(line => line.book.id);
    setCartReconciliation('checking');
    try {
      const quote = await fetchBookQuotes(requestedIds);
      const result = reconcileSequenceRef.current.apply(requestGeneration, cartRef.current, requestedIds, quote.items);
      if (result.status === 'stale') throw new Error('Giỏ hàng vừa được làm mới. Vui lòng thử lại.');
      storeCart(result.cart);
      localStorage.setItem(`bluebook-cart-${user.id}`, JSON.stringify(result.cart));
      setCartReconciliation('valid');
      return result.unavailableIds;
    } catch (error) {
      if (reconcileSequenceRef.current.isCurrent(requestGeneration)) setCartReconciliation('error');
      throw error;
    }
  }, [user]);
  const logout = async () => {
    ++sessionRequest.current;
    await api.logout().catch(() => undefined);
    ++sessionRequest.current;
    clearAccountQueries();
    setUser(null);
    setAuthReady(true);
    storeCart([]);
    toast.info('Đã đăng xuất.');
  };
  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const value = useMemo(() => ({ user, authReady, loginOpen, miniCartOpen, cart, cartCount, cartReconciliation, setLoginOpen, setMiniCartOpen, completeLogin, logout, changeCart, consumeOrderedItems, addToCart, refreshSession, reconcileCart }), [user, authReady, loginOpen, miniCartOpen, cart, cartCount, cartReconciliation, refreshSession, reconcileCart]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
