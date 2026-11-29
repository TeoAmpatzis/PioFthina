import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { HistoryPoint } from '../types';
import { formatPrice } from '../lib/data';
import { SOURCES } from '../lib/sources';
import { T, tr, useLang } from '../lib/i18n';
import { chartLine, untrustedPoints } from '../lib/dips';
import { rangeStart, type HistoryRange } from '../lib/priceSummary';

// Price history as a hand-drawn SVG (V4 board Product «Ιστορικό τιμής»): a 1000×300 drawing stretched to its box
// (strokes stay 2.5 px), gridlines at a quarter, half and three quarters, the area under the line in a fading orange,
// the line in the orange → pink gradient, the day we started reading every source as a dashed line, the range's
// lowest and highest day marked with their prices, «start date / today» under it. Tooltip: hover (mouse), tap (touch:
// stays until a tap elsewhere), arrow keys when the chart has focus (Esc hides it). Colours are tokens (light / dark).

import { dayText } from '../lib/dayText';

const W = 1000;
const H = 300;
const DAY = 864e5;
const time = (d: string) => Date.parse(`${d}T00:00:00Z`);
const TODAY = { el: 'σήμερα', en: 'today' };
const HIGHEST = { el: 'Υψηλότερη', en: 'Highest' };
const CHEAPEST_AT = { el: 'φθηνότερο στο', en: 'cheapest at' };

/**
 * `range`: only the days from `rangeStart` (counted back from the last point) are drawn. `split`: the first day of our
 * own reading when imported Skroutz days come before it (the dashed line); null = no line.
 */
export default function PriceChart({ points, range, split }: { points: HistoryPoint[] | undefined; range: HistoryRange; split?: string | null }) {
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  const all = useMemo(() => [...(points ?? [])].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), [points]);
  // C6: implausible short dips (and the build's marked import glitches, task 7b) are not part of the line: hollow
  // markers with a warning in the tooltip. Found on the whole history, so a range never flags differently.
  const dips = useMemo(() => untrustedPoints(all), [all]);
  const data = useMemo(() => {
    const from = rangeStart(all, range);
    return all.filter((q) => q.d >= from);
  }, [all, range]);

  // A tap elsewhere closes a tooltip opened by touch.
  useEffect(() => {
    if (active == null) return;
    const close = (e: globalThis.PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setActive(null);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [active]);

  if (data.length < 2) return <div className="product-chart-empty">{tr(lang, T.noHistory)}</div>;

  const t0 = time(data[0].d);
  const t1 = Math.max(time(data[data.length - 1].d), t0 + DAY);
  const line = chartLine(data, dips);
  const prices = line.map((p) => p.min);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const pad = (hi - lo) * 0.18 || Math.max(1, hi * 0.05);
  const y0 = lo - pad;
  const y1 = hi + pad;
  const x = (d: string) => ((time(d) - t0) / (t1 - t0)) * W;
  const y = (v: number) => H - ((v - y0) / (y1 - y0)) * H;
  const yc = (v: number) => Math.min(y(v), H);
  const path = line.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)} ${y(p.min).toFixed(1)}`).join('');
  const area = `${path}L${x(line[line.length - 1].d).toFixed(1)} ${H}L${x(line[0].d).toFixed(1)} ${H}Z`;
  const iLo = line.find((p) => p.min === lo)!;
  const iHi = line.find((p) => p.min === hi)!;
  const pct = (px: number, py: number) => ({ left: `${px / 10}%`, top: `${(py / H) * 100}%` });
  // The label slides along its own width as the point moves across, so it never leaves the chart (no sideways scroll at 390).
  const label = (px: number) => ({ left: `${px / 10}%`, transform: `translateX(-${px / 10}%)` });
  const showSplit = split != null && split > data[0].d && split <= data[data.length - 1].d;

  const nearest = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect();
    const t = t0 + ((clientX - rect.left) / rect.width) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(time(data[i].d) - t) < Math.abs(time(data[best].d) - t)) best = i;
    return best;
  };
  const onPointer = (e: PointerEvent) => setActive(nearest(e.clientX));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const from = active ?? data.length - 1;
      setActive(Math.max(0, Math.min(data.length - 1, from + (e.key === 'ArrowLeft' ? -1 : 1))));
    } else if (e.key === 'Escape') setActive(null);
  };

  const last = data[data.length - 1].d;
  const p = active != null ? data[active] : null;
  const px = p ? x(p.d) : 0;
  const summary = `${tr(lang, T.dailyLow)}: ${dayText(lang, data[0].d)} – ${dayText(lang, data[data.length - 1].d)}, ${tr(lang, T.lowest)} ${formatPrice(lo, lang)}, ${tr(lang, HIGHEST)} ${formatPrice(hi, lang)}`;

  return (
    <div
      ref={box}
      className="product-chart"
      role="group"
      aria-label={summary}
      tabIndex={0}
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="pc-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="product-chart-a0" />
            <stop offset="1" className="product-chart-a1" />
          </linearGradient>
          <linearGradient id="pc-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" className="product-chart-l0" />
            <stop offset="1" className="product-chart-l1" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} className="product-chart-grid" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={area} fill="url(#pc-area)" />
        <path d={path} fill="none" stroke="url(#pc-line)" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {showSplit && <line data-split x1={x(split!)} x2={x(split!)} y1="0" y2={H} strokeDasharray="4 4" className="product-chart-split" vectorEffect="non-scaling-stroke" />}
        {p && <line x1={px} x2={px} y1="0" y2={H} className="product-chart-cross" vectorEffect="non-scaling-stroke" />}
      </svg>
      {data.map((q) =>
        dips.has(q) ? <span key={q.d} className="product-chart-dip" style={pct(x(q.d), yc(q.min))} /> : null,
      )}
      <span className="product-chart-mark product-chart-mark--lo" style={pct(x(iLo.d), y(lo))} />
      <span data-low-line className="num product-chart-label product-chart-label--lo" style={{ ...label(x(iLo.d)), top: `calc(${(y(lo) / H) * 100}% + 12px)` }}>
        {tr(lang, T.lowest)} {formatPrice(lo, lang)}
      </span>
      <span className="product-chart-mark product-chart-mark--hi" style={pct(x(iHi.d), y(hi))} />
      <span className="num product-chart-label product-chart-label--hi" style={{ ...label(x(iHi.d)), top: `calc(${(y(hi) / H) * 100}% - 38px)` }}>
        {tr(lang, HIGHEST)} {formatPrice(hi, lang)}
      </span>
      {/* The point under the pointer or the arrow keys, said once per move (the tooltip itself is visual). */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {p ? `${dayText(lang, p.d)}: ${formatPrice(p.min, lang)}${SOURCES[p.source] ? ` · ${tr(lang, CHEAPEST_AT)} ${SOURCES[p.source].label}` : ''}` : ''}
      </span>
      {p && (
        <>
          <span className={`product-chart-dot ${dips.has(p) ? 'product-chart-dot--dip' : ''}`} style={pct(px, yc(p.min))} />
          <span
            className="product-chart-tip"
            // Beside the point, flipped to the left in the right part so it stays inside the card.
            style={{ ...(px > 700 ? { right: `${100 - px / 10 + 2}%` } : { left: `${px / 10 + 2}%` }), top: `${Math.max(0, (yc(p.min) / H) * 100 - 22)}%` }}
          >
            <strong className="num">{formatPrice(p.min, lang)}</strong>
            <br />
            {dayText(lang, p.d)}
            {SOURCES[p.source] && ` · ${tr(lang, CHEAPEST_AT)} ${SOURCES[p.source].label}`}
            {dips.has(p) && <span className="block max-w-[14rem] whitespace-normal">{tr(lang, T.dipHint)}</span>}
          </span>
        </>
      )}
      <span data-x-start className="num product-chart-x product-chart-x--start">
        {dayText(lang, data[0].d)}
      </span>
      <span className="num product-chart-x product-chart-x--end">{last === new Date().toISOString().slice(0, 10) ? tr(lang, TODAY) : dayText(lang, last)}</span>
    </div>
  );
}
