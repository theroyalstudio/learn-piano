import { useEffect, useState } from "react";

/**
 * Re-renders on a timer while `active`, returning performance.now() at the last tick.
 * When inactive the value stays put, so it is safe in effect dependencies.
 */
export function useNow(active: boolean, everyMs = 100): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!active) return;
    setNow(performance.now());
    const id = setInterval(() => setNow(performance.now()), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs]);
  return now;
}
