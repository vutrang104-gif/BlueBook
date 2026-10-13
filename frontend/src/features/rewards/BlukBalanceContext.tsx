import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { rewardsApi } from '../../services/rewards';

const BlukBalanceContext = createContext<{ balance: number | null; balanceReady: boolean; publishBalance: (balance: number) => void; markBalanceUnavailable: () => void }>({ balance: null, balanceReady: false, publishBalance: () => {}, markBalanceUnavailable: () => {} });

export function BlukBalanceProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useStore();
  const { pathname } = useLocation();
  const userId = authReady && user?.role === 'customer' ? user.id : undefined;
  const [snapshot, setSnapshot] = useState<{ userId: typeof userId; balance: number } | null>(null);
  const [balanceReady, setBalanceReady] = useState(false);
  const markBalanceUnavailable = useCallback(() => setBalanceReady(false), []);
  const generation = useRef(0);
  const publishBalance = useCallback((balance: number) => {
    ++generation.current; // A claim response supersedes any older header request.
    setSnapshot({ userId, balance });
    setBalanceReady(true);
  }, [userId]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      // Rewards owns its overview request and publishes the same authoritative balance.
      if (!userId || pathname === '/rewards' || pathname.startsWith('/rewards/') || document.visibilityState !== 'visible') return;
      const request = ++generation.current;
      try {
        const next = await rewardsApi.overview();
        if (active && request === generation.current) { setSnapshot({ userId, balance: next.balance }); setBalanceReady(true); }
      } catch { if (active && request === generation.current) setBalanceReady(false); /* Retain the snapshot; never substitute a fake zero. */ }
    };
    void refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel('bluebook-rewards') : null;
    if (channel) channel.onmessage = refresh;
    return () => {
      active = false; ++generation.current;
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      channel?.close();
    };
  }, [userId, pathname]);

  return <BlukBalanceContext.Provider value={{ balance: userId && snapshot?.userId === userId ? snapshot.balance : null, balanceReady, publishBalance, markBalanceUnavailable }}>{children}</BlukBalanceContext.Provider>;
}

export const useBlukBalance = () => useContext(BlukBalanceContext);
