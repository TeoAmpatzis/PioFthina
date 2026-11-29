import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

/**
 * Wraps a row of pill tabs (.deals-tabs) that wraps on desktop and scrolls on narrow screens: edge fades + arrows show
 * what is hidden, arrow keys / Home / End move focus between the pills, and the chosen pill is brought into view
 * (`focusKey` changes when the choice or the counts change). Arrows are a pointer aid (tabindex -1): the pills themselves are tabbable.
 */
export function TabsScroller({ children, focusKey, prev, next }: { children: ReactNode; focusKey: string; prev: string; next: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: false, end: false });
  const row = () => box.current?.querySelector<HTMLElement>('.deals-tabs') ?? null;

  useEffect(() => {
    const el = row();
    if (!el) return;
    const sync = () => setEdge({ start: el.scrollLeft > 2, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', sync); ro.disconnect(); };
  }, []);

  // Centre the chosen pill (only where the row scrolls); scrollTo on the row never moves the page.
  useEffect(() => {
    const el = row();
    const on = el?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    const e = el.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    el.scrollTo({ left: el.scrollLeft + b.left - e.left - (e.width - b.width) / 2 });
  }, [focusKey]);

  const move = (e: KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    const pills = [...(row()?.querySelectorAll<HTMLElement>('button') ?? [])];
    const i = pills.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? pills.length - 1 : keys[e.key] == null ? -1 : (i + keys[e.key] + pills.length) % pills.length;
    if (to < 0) return;
    e.preventDefault();
    pills[to].focus();
  };
  const scroll = (dir: 1 | -1) => { const el = row(); el?.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' }); };

  return (
    <div ref={box} className="deals-tabs-box" data-start={edge.start} data-end={edge.end} onKeyDown={move}>
      {children}
      <button type="button" tabIndex={-1} className="deals-tabs-arrow deals-tabs-arrow--prev" aria-label={prev} onClick={() => scroll(-1)}><ChevronLeft aria-hidden="true" /></button>
      <button type="button" tabIndex={-1} className="deals-tabs-arrow deals-tabs-arrow--next" aria-label={next} onClick={() => scroll(1)}><ChevronRight aria-hidden="true" /></button>
    </div>
  );
}
