// Loading placeholders after an in-site navigation: not shown if the page is ready within SKELETON_WAIT, and the
// content that replaces one fades in. The first load is left as it was (paint order, src/lib/paint.ts).
import { useLayoutEffect, useRef, useState } from 'react';
import { motionMs } from '../ui/useLeave';
import { pageSince } from './router';

export const SKELETON_WAIT = 150; // ms

/**
 * The CSS animation delay of a placeholder mounted at `now`, or null on the first load. It counts from the
 * navigation (`since`), so a second placeholder right after the first carries on instead of hiding again.
 */
export const skeletonDelay = (now: number, since: number): number | null => (since ? SKELETON_WAIT - (now - since) : null);

/** Fades `el` in, but not a placeholder in it: that one is on screen already and carries on. */
function fadeIn(el: Element, duration: number) {
  if (el.classList.contains('ui-wait')) return;
  if (el.querySelector('.ui-wait')) for (const child of el.children) fadeIn(child, duration);
  else el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-out' });
}

/** Spread on a placeholder's root element(s). It keeps its room while unseen (CLS 0). */
export function useSkeletonWait<E extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<E>(null);
  const [delay] = useState(() => skeletonDelay(performance.now(), pageSince()));
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (delay === null || !el || !parent) return;
    const before = new Set(parent.children);
    return () => {
      // After the commit: whatever took the placeholder's place fades in (another placeholder does not).
      queueMicrotask(() => {
        const duration = motionMs('--motion-base');
        if (el.isConnected || !parent.isConnected || !duration) return;
        for (const next of parent.children) if (!before.has(next)) fadeIn(next, duration);
      });
    };
  }, [delay]);
  return delay === null ? { ref } : { ref, className: ' ui-wait', style: { animationDelay: `${delay}ms` } };
}
