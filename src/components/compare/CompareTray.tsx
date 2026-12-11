import { GitCompareArrows } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { tr, useLang } from '../../lib/i18n';
import { COMPARE_ENABLED } from '../../lib/compare/flag';
import { compareActivate, compareClearUndoable, dismissNotice, useCompare, useNotice } from '../../lib/compare/session';
import { MAX_ITEMS } from '../../lib/compare/refs';
import { CMP } from '../../lib/compare/strings';
import { CATS } from '../../shell/nav';
import type { Category } from '../../types';
import { Button, LinkButton } from '../../ui/Button';

// The "up to 4" message is a Toast above the bar. The overlay code loads when the first message is due, so no page pays for it.
const DismissibleToast = lazy(() => import('../../ui/overlays').then((m) => ({ default: m.DismissibleToast })));

/** Whether the tray shows: the one rule for the tray and for the page that makes room for it (App). */
export function useTrayVisible(hidden: boolean): boolean {
  const state = useCompare();
  const notice = useNotice();
  return COMPARE_ENABLED && !hidden && Boolean(state.active || notice);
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
  // The tray's height as --tray-h, so the site toast sits right above it and the category filters end above it (the bar wraps on narrow screens, is hidden on phones with one item).
  const trayRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = trayRef.current;
    if (!visible || !el) return;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty('--tray-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty('--tray-h');
    };
  }, [visible]);
  if (!visible) return null;
  const cats = Object.keys(state.groups) as Category[];
  const active = state.active;
  const count = active ? (state.groups[active]?.length ?? 0) : 0;
  // Phones: the bar waits for a second item (one item has nothing to compare); desktop shows it from the first.
  const few = count < 2 ? 'max-[767px]:hidden' : '';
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
      <aside ref={trayRef} aria-label={tr(lang, CMP.trayLabel)} data-compare-tray className={`sticky bottom-0 z-30 ${few} border-t border-edge bg-panel pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgb(0_0_0/0.25)]`}>
        <div className="site-container flex flex-col gap-2 py-2">
          {active && (
            <div className="flex flex-wrap items-center justify-between gap-2 max-[767px]:flex-nowrap">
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
                    {tr(lang, CATS[c].name)} <span className="ui-num">{state.groups[c]?.length}/{MAX_ITEMS}</span>
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button size="sm" variant="ghost" onClick={() => compareClearUndoable(active, CATS[active].name)}>
                  {tr(lang, CMP.clear)}
                </Button>
                <LinkButton size="sm" variant="primary" href="/compare" data-compare-open>
                  {tr(lang, CMP.open)} ({count})
                </LinkButton>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
