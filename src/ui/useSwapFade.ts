// Content that changes in place (a tab, a filter, a column): it fades up from dim when `key` changes, with no empty
// frame and without remounting, so focus and scroll stay. A new click starts it again at once.
import { useLayoutEffect, useRef } from 'react';
import { motionMs } from './useLeave';

export function useSwapFade<T extends HTMLElement>(key: string) {
  const ref = useRef<T>(null);
  const was = useRef(key);
  useLayoutEffect(() => {
    if (was.current === key) return; // the first render moves nothing
    was.current = key;
    const ms = motionMs('--motion-base'); // 0 with "reduce motion"
    if (ms) ref.current?.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' });
  }, [key]);
  return ref;
}
