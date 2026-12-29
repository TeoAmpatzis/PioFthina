// Content that comes and goes with its height (QA M15–M20, M30): it grows in, and on the way out it keeps its last
// content, inert, until it has shrunk away. Nothing closed stays in the DOM, so a heavy list costs nothing while shut.
// The parent's flex / grid gap is taken in and given back with the height, so what is below does not jump by it.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motionMs } from './useLeave';

export function Fold({ open, className, children }: { open: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // `kept`: still in the DOM. `held`: the last content shown while open, for the way out (state set while rendering:
  // React renders again with the same props, so it settles at once).
  const [kept, setKept] = useState(open);
  const [held, setHeld] = useState<ReactNode>(open ? children : null);
  if (open && !kept) setKept(true);
  if (open && held !== children) setHeld(children);
  const was = useRef(open);
  const running = useRef<Animation>();

  useLayoutEffect(() => {
    const el = ref.current;
    if (was.current === open) return; // the first render moves nothing
    was.current = open;
    const done = () => {
      running.current = undefined;
      if (!open) setKept(false);
      else el?.removeAttribute('data-folding');
    };
    // Where a quick second click finds it, before the running animation is taken off.
    const now = running.current && el ? el.getBoundingClientRect().height : null;
    running.current?.cancel();
    el?.toggleAttribute('inert', !open);
    const ms = motionMs(open ? '--motion-slow' : '--motion-base'); // 0 with "reduce motion"
    if (!el || !ms || !el.animate) return done();
    el.setAttribute('data-folding', '');
    // A wrapper with nothing else in it takes the gap of its own parent with it.
    let box: HTMLElement = el;
    while (box.parentElement?.childElementCount === 1) box = box.parentElement;
    const parent = box.parentElement && getComputedStyle(box.parentElement);
    const gap = parent ? parseFloat(parent.rowGap) || 0 : 0;
    const full = el.offsetHeight;
    const shut = { height: '0px', opacity: 0, marginTop: `${-gap}px` };
    const shown = { height: `${full}px`, opacity: 1, marginTop: '0px' };
    const from = now == null ? (open ? shut : shown) : { height: `${now}px`, opacity: open ? 0.5 : 1, marginTop: '0px' };
    const easing = getComputedStyle(document.documentElement).getPropertyValue('--ease-lift').trim() || 'ease';
    const a = el.animate([from, open ? shown : shut], { duration: ms, easing, fill: open ? 'none' : 'forwards' });
    running.current = a;
    a.onfinish = done;
  }, [open]);

  if (!open && !kept) return null;
  return (
    <div ref={ref} className={className ? `ui-fold ${className}` : 'ui-fold'}>
      {open ? children : held}
    </div>
  );
}
