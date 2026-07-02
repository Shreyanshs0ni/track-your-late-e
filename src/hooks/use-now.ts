import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * A ticking "now" timestamp for the foreground live clock ONLY.
 * It is never the source of truth for elapsed time — that's always recomputed
 * from the persisted wall-clock anchor. The interval only runs while `active`
 * and is refreshed whenever the app returns to the foreground.
 */
export function useNow(active: boolean, intervalMs = 500): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) {
      setNow(Date.now());
      return;
    }
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [active, intervalMs]);

  return now;
}
