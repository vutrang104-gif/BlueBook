import { useCallback, useEffect, useRef, useState } from 'react';
import { rewardsApi } from '../../services/rewards';
import type { RewardsOverview } from '../../types/rewards';

import { useBlukBalance } from './BlukBalanceContext';

export function useRewards() {
  const { publishBalance, markBalanceUnavailable } = useBlukBalance();
  const [state, setState] = useState<RewardsOverview | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [pending, setPending] = useState<'checkin' | number | null>(null);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [historyBusy, setHistoryBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'checkin' | 'box'; amount: number; key: number } | null>(null);
  const mounted = useRef(false);
  const busy = useRef(false);
  const historyLock = useRef(false);
  const sequence = useRef(0);
  const broadcast = useRef<BroadcastChannel | null>(null);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    const generation = ++sequence.current;
    setRefreshing(true);
    markBalanceUnavailable();
    try {
      const next = await rewardsApi.overview();
      if (!mounted.current || sequence.current !== generation) return;
      setState(next); publishBalance(next.balance); setError(''); setHistoryError('');
    } catch {
      if (mounted.current && sequence.current === generation) setError('Chưa thể xác nhận trạng thái phần thưởng. Vui lòng thử tải lại.');
    } finally {
      if (mounted.current && sequence.current === generation) setRefreshing(false);
    }
  }, [publishBalance, markBalanceUnavailable]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const onFocus = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    if ('BroadcastChannel' in window) {
      broadcast.current = new BroadcastChannel('bluebook-rewards');
      broadcast.current.onmessage = onFocus;
    }
    return () => {
      mounted.current = false; sequence.current++;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      broadcast.current?.close(); broadcast.current = null;
    };
  }, [refresh]);

  // Refresh at the server's next Vietnamese calendar day, independent of browser timezone.
  useEffect(() => {
    if (!state) return;
    const delay = Math.max(1000, Date.parse(state.nextRefreshAt) - Date.parse(state.serverTime) + 250);
    const timer = window.setTimeout(() => { void refresh(); }, delay);
    return () => window.clearTimeout(timer);
  }, [state?.serverTime, state?.nextRefreshAt, refresh]);

  const claim = async (action: 'checkin' | number) => {
    if (!state || busy.current || refreshing || error) return;
    if (action === 'checkin' ? state.daily.todayClaimed : !state.campaign || state.campaign.todayClaimed || state.campaign.status !== 'active') return;
    busy.current = true; // Synchronous guard before React rerenders all six controls.
    const generation = ++sequence.current;
    setPending(action); setFeedback(null);
    const openingStarted = performance.now();
    try {
      const next = action === 'checkin' ? await rewardsApi.checkin() : await rewardsApi.openBox(state.campaign!.id, action);
      if (action !== 'checkin' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const animationRemaining = Math.max(0, 1000 - (performance.now() - openingStarted));
        if (animationRemaining) await new Promise(resolve => window.setTimeout(resolve, animationRemaining));
      }
      if (!mounted.current || generation !== sequence.current) return;
      setState(next); publishBalance(next.balance); setError(''); setHistoryError('');
      const amount = action === 'checkin'
        ? next.daily.rewards.find(day => day.day === next.daily.rewardCycleDay)!.amount
        : next.campaign?.rewardAmount || 0;
      setFeedback({ kind: action === 'checkin' ? 'checkin' : 'box', amount, key: Date.now() });
      broadcast.current?.postMessage('claimed');
    } catch (failure) {
      // A failed response may already be committed. Keep controls locked until reconciliation succeeds.
      if (!mounted.current || generation !== sequence.current) return;
      try {
        const verified = await rewardsApi.overview();
        if (!mounted.current || generation !== sequence.current) return;
        setState(verified); publishBalance(verified.balance);
        const claimed = action === 'checkin' ? verified.daily.todayClaimed : verified.campaign?.todayClaimed;
        setError('');
        if (claimed) broadcast.current?.postMessage('claimed');
        else setHistoryError(failure instanceof TypeError || (failure instanceof DOMException && failure.name === 'TimeoutError')
          ? 'Kết nối bị gián đoạn. Chưa nhận thưởng, bạn có thể thử lại.'
          : failure instanceof Error ? failure.message : 'Chưa nhận được thưởng. Bạn có thể thử lại.');
      } catch {
        if (mounted.current && generation === sequence.current) { markBalanceUnavailable(); setError('Chưa xác nhận được kết quả nhận thưởng. Tải lại trạng thái trước khi thử tiếp.'); }
      }
    } finally {
      busy.current = false;
      if (mounted.current && generation === sequence.current) { setPending(null); setRefreshing(false); }
    }
  };

  const loadMore = async () => {
    const cursor = state?.history.nextCursor;
    if (!cursor || historyLock.current) return;
    historyLock.current = true; setHistoryBusy(true); setHistoryError('');
    const generation = sequence.current;
    try {
      const history = await rewardsApi.history(cursor);
      if (mounted.current && generation === sequence.current) setState(current => current ? { ...current, history: {
        items: [...current.history.items, ...history.items.filter(item => !current.history.items.some(existing => existing.id === item.id))],
        nextCursor: history.nextCursor,
      } } : current);
    } catch { if (mounted.current) setHistoryError('Chưa tải được lịch sử. Vui lòng thử lại.'); }
    finally { historyLock.current = false; if (mounted.current) setHistoryBusy(false); }
  };

  return { state, refreshing, pending, error, historyError, historyBusy, feedback, refresh, claim, loadMore };
}
