import { useEffect, useState } from "react";

const TICK_MS = 250;
const monotonicNow = () => performance.now();

/**
 * Where a server deadline falls on this device's monotonic clock. The time left is read once, when
 * the countdown appears, and never allowed above `longestMs`. A phone clock that runs ahead of the
 * server's makes a fresh round look already over: then the round's own length counts, so the answer
 * button is never locked by a wrong clock (M-20). The server alone decides when the round is over.
 */
export function localDeadlineFor(deadline: number, longestMs: number, wallNow: number, monotonicAt: number): number {
  const left = deadline - wallNow;
  return monotonicAt + (left > 0 ? Math.min(left, longestMs) : longestMs);
}

/** Milliseconds left until a server deadline, counted on the monotonic clock (a clock change mid-round does not matter). */
export function usePlayClock(deadline: number, longestMs: number): number {
  const [localDeadline] = useState(() => localDeadlineFor(deadline, longestMs, Date.now(), monotonicNow()));
  const [now, setNow] = useState(monotonicNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(monotonicNow()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return Math.max(localDeadline - now, 0);
}
