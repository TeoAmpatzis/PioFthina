import { useCallback, useEffect, useRef, useState } from 'react';

/** The length of a motion token in ms, read from the page, so reduced motion (tokens at 0) closes at once. */
export function motionMs(token: '--motion-fast' | '--motion-base' | '--motion-slow'): number {
  if (typeof document === 'undefined') return 0;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return 0;
  return raw.endsWith('ms') ? n : n * 1000;
}

/**
 * Close with an exit animation. `close()` marks the overlay `leaving` (put the `ui-leave-*` class and
 * `pointer-events-none` on it), then calls `onClose` after the token's time; the parent still unmounts
 * the overlay itself. A second `close()` while leaving does nothing; `cancel()` takes the close back.
 */
export function useLeave(onClose: () => void, token: '--motion-fast' | '--motion-base' | '--motion-slow' = '--motion-base') {
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const close = useCallback(() => {
    if (timer.current !== undefined) return;
    const ms = motionMs(token);
    if (!ms) return latest.current();
    setLeaving(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setLeaving(false);
      latest.current();
    }, ms);
  }, [token]);
  const cancel = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setLeaving(false);
  }, []);
  return { leaving, close, cancel };
}

/**
 * Closes a native <dialog> after its exit animation (the browser hides a closed dialog on the same frame).
 * The classes are swapped on the element itself, so no state changes inside an effect. Returns the cleanup.
 */
export function closeDialogAfterExit(d: HTMLDialogElement, enter: string, leave: string): (() => void) | void {
  const ms = motionMs('--motion-base');
  if (!ms) return d.close();
  d.classList.remove(enter);
  d.classList.add(...leave.split(' '));
  const t = window.setTimeout(() => {
    d.classList.remove(...leave.split(' '));
    d.classList.add(enter);
    d.close();
  }, ms);
  return () => {
    window.clearTimeout(t);
    d.classList.remove(...leave.split(' '));
    d.classList.add(enter);
  };
}
