import { bookIsPurchasable } from './bookAvailability';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../../services/api';
import type { CartLine, User } from '../../types/app';
import type { Book } from '../../types/book';
import { fetchBookQuotes } from '../../services/books';
import { addCartBook, createCartReconcileSequence } from './cartState';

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
  addToCart: (book: Book, quantity?: number, openMiniCart?: boolean) => void;
  refreshSession: () => Promise<void>;
  reconcileCart: () => Promise<number[]>;
}

const StoreContext = createContext<StoreState | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const cartRef = useRef<CartLine[]>([]);
  const reconcileSequenceRef = useRef(createCartReconcileSequence());
  const [cartReconciliation, setCartReconciliation] = useState<'idle' | 'checking' | 'valid' | 'error'>('idle');
  const storeCart = (next: CartLine[]) => { cartRef.current = next; setCart(next); };

  const refreshSession = useCallback(async () => {
    try { setUser(await api.me()); } catch { setUser(null); } finally { setAuthReady(true); }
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
  const addToCart = (book: Book, quantity = 1, openMiniCart = true) => {
    if (!user) { setLoginOpen(true); return; }
    if (user.role !== 'customer' || !bookIsPurchasable(book)) return;
    changeCart(addCartBook(cartRef.current, book, quantity));
    api.trackBookEvent(book.id, 'add_to_cart').catch(() => undefined);
    if (openMiniCart) setMiniCartOpen(true);
  };
  const completeLogin = (next: User) => { setUser(next); setLoginOpen(false); };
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
  const logout = async () => { await api.logout().catch(() => undefined); setUser(null); storeCart([]); };
  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const value = useMemo(() => ({ user, authReady, loginOpen, miniCartOpen, cart, cartCount, cartReconciliation, setLoginOpen, setMiniCartOpen, completeLogin, logout, changeCart, addToCart, refreshSession, reconcileCart }), [user, authReady, loginOpen, miniCartOpen, cart, cartCount, cartReconciliation, refreshSession, reconcileCart]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
