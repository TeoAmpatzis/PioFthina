import { GitCompareArrows } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { tr, useLang } from '../../lib/i18n';
import { COMPARE_ENABLED } from '../../lib/compare/flag';
import { compareActivate, compareClearAllUndoable, compareClearUndoable, dismissNotice, useCompare, useNotice } from '../../lib/compare/session';
import { MAX_ITEMS } from '../../lib/compare/refs';
import type { CompareState } from '../../lib/compare/store';
import { CMP } from '../../lib/compare/strings';
import { useMedia } from '../../lib/useMedia';
import { CATS } from '../../shell/nav';
import type { Category } from '../../types';
import { Button, LinkButton } from '../../ui/Button';
import { motionMs } from '../../ui/useLeave';

// The "up to 4" message is a Toast above the bar. The overlay code loads when the first message is due, so no page pays for it.
const DismissibleToast = lazy(() => import('../../ui/overlays').then((m) => ({ default: m.DismissibleToast })));

/** Phones: the bar waits for a second item (one item has nothing to compare); wider screens show it from the first. */
export const trayHolds = (s: CompareState, phone: boolean): boolean => (s.active ? (s.groups[s.active]?.length ?? 0) : 0) >= (phone ? 2 : 1);

/** Whether the tray shows: the one rule for the tray and for what makes room for it (App's tab bar, the price bar). */
export function useTrayVisible(hidden: boolean): boolean {
  const state = useCompare();
  const phone = useMedia('(max-width: 767px)');
  return COMPARE_ENABLED && !hidden && trayHolds(state, phone);
}

/** The page got shorter with its end on screen, so the browser scrolled up by `by` px: what is on screen glides there. */
function glideDown(by: number) {
  const css = getComputedStyle(document.documentElement);
  const duration = motionMs('--motion-base');
  // Not with the product page's fixed price bar in #main: a transform there would pin the bar to it.
  if (by <= 0 || !duration || document.querySelector('#main [data-price-bar]')) return;
  for (const el of document.querySelectorAll('#main, .site-shell > footer'))
    el.animate([{ transform: `translateY(${-by}px)` }, { transform: 'none' }], { duration, easing: css.getPropertyValue('--ease-out').trim() || 'ease-out' });
}

/**
 * The bar at the bottom of every page (except the PC Builder, which has its own, and the compare page itself)
 * that shows what is being compared and opens the table. It also says why an add was refused.
 */
export function CompareTray({ hidden }: { hidden: boolean }) {
  const lang = useLang();
  const state = useCompare();
  const notice = useNotice();
  const visible = useTrayVisible(hidden);
  // Once closed, the tray stays for its exit, showing what it last held (after «Clear» there is nothing to show).
  // On a page without a tray (`hidden`) it goes at once: the page's own change covers it.
  const [kept, setKept] = useState(visible ? state : null);
  if (visible ? kept !== state : hidden && kept) setKept(visible ? state : null);
  const shown = visible ? state : hidden ? null : kept;
  const mounted = shown !== null;
  const leaving = mounted && !visible;
  // It slides in whenever it appears, except on a first load that already holds a comparison.
  const [slide, setSlide] = useState(!visible);
  if (!visible && !slide) setSlide(true);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => {
      const y = window.scrollY;
      flushSync(() => setKept(null));
      glideDown(y - window.scrollY);
    }, motionMs('--motion-base'));
    return () => window.clearTimeout(t);
  }, [leaving]);
  // The tray's height as --tray-h, so the site toast sits right above it and the category filters end above it (the bar wraps on narrow screens).
  const trayRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = trayRef.current;
    if (!mounted || !el) return;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty('--tray-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty('--tray-h');
    };
  }, [mounted]);
  // A tray that is going takes no clicks and keeps no focus (it was on «Clear»): focus moves first, then `inert`
  // (set here, not in the markup, so the browser cannot drop the focus before it is moved).
  useLayoutEffect(() => {
    const el = trayRef.current;
    if (!el) return;
    if (leaving && el.contains(document.activeElement)) document.getElementById('main')?.focus({ preventScroll: true });
    el.toggleAttribute('inert', leaving);
  }, [leaving]);
  if (!shown && (hidden || !notice)) return null;
  const cats = Object.keys(shown?.groups ?? {}) as Category[];
  const active = shown?.active;
  const count = active ? (shown?.groups[active]?.length ?? 0) : 0;
  return (
    <>
      {/* The live region stays on the page while the tray does, so a message put into it is announced. */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 [&>*]:pointer-events-auto">
        {notice && (
          <Suspense fallback={null}>
            <DismissibleToast text={notice.kind === 'full' ? CMP.full : CMP.groupsFull} onClose={dismissNotice} />
          </Suspense>
        )}
      </div>
      {/* Sticky, not fixed: at the end of the page it sits right under the footer and takes exactly its own height. */}
      {shown && active && (
        <aside
          ref={trayRef}
          aria-label={tr(lang, CMP.trayLabel)}
          data-compare-tray
          data-slide={slide || undefined}
          data-leaving={leaving || undefined}
          className="ui-tray sticky bottom-0 z-30 border-t border-edge bg-panel pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgb(0_0_0/0.25)]"
        >
          <div className="site-container flex flex-col gap-2 py-2">
            <div className={`flex flex-wrap items-center justify-between gap-2 ${cats.length > 1 ? '' : 'max-[767px]:flex-nowrap'}`}>
              <div className="flex min-w-0 flex-wrap items-center gap-2 max-[767px]:flex-nowrap max-[767px]:overflow-x-auto">
                <GitCompareArrows className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span className="text-sm font-semibold max-[767px]:hidden">{tr(lang, CMP.trayLabel)}</span>
                {cats.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="ui-chip"
                    aria-pressed={c === active}
                    disabled={cats.length === 1}
                    onClick={() => compareActivate(c)}
                  >
                    {tr(lang, CATS[c].name)} <span className="ui-num">{shown.groups[c]?.length}/{MAX_ITEMS}</span>
                  </button>
                ))}
              </div>
              <div className={`ml-auto flex items-center gap-2 ${cats.length > 1 ? 'flex-wrap justify-end' : 'shrink-0'}`}>
                <Button size="sm" variant="ghost" onClick={() => compareClearUndoable(active, CATS[active].name)}>
                  {tr(lang, CMP.clear)}
                </Button>
                {cats.length > 1 && (
                  <Button size="sm" variant="ghost" onClick={compareClearAllUndoable}>
                    {tr(lang, CMP.clearAll)}
                  </Button>
                )}
                <LinkButton size="sm" variant="primary" href="/compare" data-compare-open>
                  {tr(lang, CMP.open)} ({count})
                </LinkButton>
              </div>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
