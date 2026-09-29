import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../../services/api';
import type { CartLine, User } from '../../types/app';
import type { Book } from '../../types/book';
import { fetchBookQuotes } from '../../services/books';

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
  const [cartReconciliation, setCartReconciliation] = useState<'idle' | 'checking' | 'valid' | 'error'>('idle');

  const refreshSession = useCallback(async () => {
    try { setUser(await api.me()); } catch { setUser(null); } finally { setAuthReady(true); }
  }, []);
  useEffect(() => { void refreshSession(); }, [refreshSession]);
  useEffect(() => {
    let cancelled = false;
    if (!user) { setCart([]); setCartReconciliation('idle'); return; }
    let restored: CartLine[] = [];
    try { restored = JSON.parse(localStorage.getItem(`bluebook-cart-${user.id}`) || '[]'); } catch { restored = []; }
    setCart(restored);
    if (!restored.length) { setCartReconciliation('valid'); return; }
    setCartReconciliation('checking');
    void fetchBookQuotes(restored.map(line => line.book.id)).then(quote => {
      if (cancelled) return;
      const byId = new Map(quote.items.map(book => [book.id, book]));
      const reconciled = restored.map(line => ({ ...line, book: byId.get(line.book.id) || { ...line.book, stock: 0, is_active: false } }));
      setCart(reconciled);
      localStorage.setItem(`bluebook-cart-${user.id}`, JSON.stringify(reconciled));
      setCartReconciliation('valid');
    }).catch(() => { if (!cancelled) setCartReconciliation('error'); });
    return () => { cancelled = true; };
  }, [user]);

  const changeCart = (next: CartLine[]) => {
    setCart(next);
    if (user) localStorage.setItem(`bluebook-cart-${user.id}`, JSON.stringify(next));
  };
  const addToCart = (book: Book, quantity = 1, openMiniCart = true) => {
    if (!user) { setLoginOpen(true); return; }
    if (user.role !== 'customer') return;
    const existing = cart.find(line => line.book.id === book.id);
    changeCart(existing
      ? cart.map(line => line.book.id === book.id ? { ...line, quantity: Math.min(book.stock, line.quantity + quantity) } : line)
      : [...cart, { book, quantity: Math.min(book.stock, quantity) }]);
    api.trackBookEvent(book.id, 'add_to_cart').catch(() => undefined);
    if (openMiniCart) setMiniCartOpen(true);
  };
  const completeLogin = (next: User) => { setUser(next); setLoginOpen(false); };
  const reconcileCart = useCallback(async () => {
    if (!user || !cart.length) { setCartReconciliation('valid'); return []; }
    setCartReconciliation('checking');
    try {
      const quote = await fetchBookQuotes(cart.map(line => line.book.id));
      const byId = new Map(quote.items.map(book => [book.id, book]));
      const reconciled = cart.map(line => ({ ...line, book: byId.get(line.book.id) || { ...line.book, stock: 0, is_active: false } }));
      changeCart(reconciled);
      setCartReconciliation('valid');
      return reconciled.filter(line => !line.book.is_active || line.book.stock < line.quantity).map(line => line.book.id);
    } catch (error) {
      setCartReconciliation('error');
      throw error;
    }
  }, [user, cart]);
  const logout = async () => { await api.logout().catch(() => undefined); setUser(null); setCart([]); };
  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const value = useMemo(() => ({ user, authReady, loginOpen, miniCartOpen, cart, cartCount, cartReconciliation, setLoginOpen, setMiniCartOpen, completeLogin, logout, changeCart, addToCart, refreshSession, reconcileCart }), [user, authReady, loginOpen, miniCartOpen, cart, cartCount, cartReconciliation, refreshSession, reconcileCart]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
