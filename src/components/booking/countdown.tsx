import { useEffect, useState } from 'react';
export function Countdown({ expiresAt, serverNow, onExpire }: { expiresAt: string; serverNow: string; onExpire?: () => void }) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.parse(serverNow)) / 1000)));
  useEffect(() => {
    const remaining = Date.parse(expiresAt) - Date.parse(serverNow);
    const began = performance.now();
    let notified = false;
    const update = () => {
      const n = Math.max(0, Math.ceil((remaining - (performance.now() - began)) / 1000));
      setSeconds(n);
      if (n === 0 && !notified) { notified = true; onExpire?.(); }
    };
    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [expiresAt, serverNow, onExpire]);
  return <span className="countdown" aria-label="Time remaining">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>;
}
