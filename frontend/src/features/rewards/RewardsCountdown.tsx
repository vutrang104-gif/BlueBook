import { Clock3 } from 'lucide-react';
import { useEffect, useState } from 'react';

// The API supplies the next midnight in Asia/Ho_Chi_Minh. Client time never grants a turn.
export function RewardsCountdown({ serverTime, nextRefreshAt }: { serverTime: string; nextRefreshAt: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const duration = Math.max(0, Date.parse(nextRefreshAt) - Date.parse(serverTime));
    const start = performance.now();
    const update = () => setSeconds(Math.max(0, Math.ceil((duration - (performance.now() - start)) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [serverTime, nextRefreshAt]);
  const pad = (value: number) => String(value).padStart(2, '0');
  const label = `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  return <span className="rewards-countdown" aria-live="off">
    <Clock3 size={16} aria-hidden="true"/><span>Làm mới sau:</span><strong>{label}</strong>
  </span>;
}
