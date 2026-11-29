import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Res } from '../engine/data/tiers';
import { tr, useLang } from '../lib/i18n';
import { tierText, TIER_HELP, TIER_HELP_NAME, TIER_SOURCE } from '../lib/tierText';

// Only the explainer is lazy: the text paints at once (CLS 0), the overlay loads when «;» is first pressed.
const Tooltip = lazy(() => import('./overlays').then((m) => ({ default: m.Tooltip })));
const BottomSheet = lazy(() => import('./overlays').then((m) => ({ default: m.BottomSheet })));

const DESKTOP = '(hover: hover) and (pointer: fine)' // touch devices get the sheet: no Esc, and iOS never focuses a tapped button;

/** «επίπεδο N σε <ανάλυση>» (rule 2) with a «;» button: a tooltip on desktop, a bottom sheet on phones. */
export function TierLabel({ kind, chip, res, vram }: { kind: 'gpu' | 'cpu'; chip: string; res: Res; vram?: number }) {
  const lang = useLang();
  const [mode, setMode] = useState<'tip' | 'sheet' | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const helpId = useId();
  const help = `${tr(lang, TIER_HELP[kind])} ${tr(lang, TIER_SOURCE)}`;
  const close = useCallback(() => {
    setMode(null);
    button.current?.focus();
  }, []);

  useEffect(() => {
    if (mode !== 'tip') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mode, close]);

  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{tr(lang, tierText(kind, chip, res, vram))}</span>
      <span className="relative inline-flex">
        <button
          ref={button}
          type="button"
          aria-label={tr(lang, TIER_HELP_NAME)}
          aria-expanded={mode ? true : undefined}
          aria-controls={mode === 'sheet' ? helpId : undefined}
          aria-describedby={mode === 'tip' ? helpId : undefined}
          onClick={() => setMode(mode ? null : window.matchMedia(DESKTOP).matches ? 'tip' : 'sheet')}
          onBlur={() => mode === 'tip' && setMode(null)}
          // the 44 px touch target is the pseudo-element around the 24 px circle
          className="relative inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold text-muted ring-1 ring-edge hover:bg-hover before:absolute before:-inset-2.5 before:content-['']"
        >
          <span aria-hidden="true">{lang === 'el' ? ';' : '?'}</span>
        </button>
        {mode === 'tip' && <span id={helpId} className="sr-only">{help}</span>}
        {mode === 'tip' && (
          <span className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2" aria-hidden="true">
            <Suspense fallback={null}>
              <Tooltip content={help} open>
                <span />
              </Tooltip>
            </Suspense>
          </span>
        )}
      </span>
      {mode === 'sheet' && (
        <Suspense fallback={null}>
          <BottomSheet open title={tr(lang, TIER_HELP_NAME)} onClose={close}>
            <p id={helpId}>{help}</p>
          </BottomSheet>
        </Suspense>
      )}
    </span>
  );
}
