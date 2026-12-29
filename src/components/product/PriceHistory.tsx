// A product page's price history (V4 board Product «Ιστορικό τιμής»): a card with the ranges the history reaches (of
// 1 year / 6 months / 3 months / 1 month; the longest is the default, none when only one is left) and the chart (PriceChart: area, gradient line, the day all 5 sources start as a dashed line, low / high marks), and
// beside it four figures: today, the 30-day usual price (lib/priceSummary, the Confirmed-deal window), the lowest and
// highest daily low we hold (dips and import glitches left out, src/lib/dips.ts). Under 14 days of history (board
// ProductAny): «Μαζεύουμε ιστορικό» with the date and the list heart instead. The all-time low sentence stays under
// the chart (data.historyLow: the category page's allTimeLow rule, with where the record comes from).
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatPrice, historyLow } from '../../lib/data';
import { CONFIRMED_MIN_DAYS } from '../../lib/deals';
import { untrustedPoints } from '../../lib/dips';
import { tr, useLang, type Text } from '../../lib/i18n';
import { lowSentence } from '../../lib/lowSentence';
import { availableRanges, contradictsMark, medianSummary, rangeStart, type HistoryRange } from '../../lib/priceSummary';
import { SOURCES } from '../../lib/sources';
import type { Category, ModelEntry } from '../../types';
import { dayText } from '../../lib/dayText';
import { MORE } from './productMoreStrings';
import { PRODUCT } from './productStrings';

const PriceChart = lazy(() => import('../PriceChart'));
const HeartButton = lazy(() => import('../mylist/HeartButton').then((m) => ({ default: m.HeartButton })));

const LABEL: Record<HistoryRange, Text> = { '365': MORE.range365, '180': MORE.range180, '90': MORE.range90, '30': MORE.range30 };
/** Days of history before the chart shows (board ProductAny: «μόλις έχουμε 2 εβδομάδες τιμές»). */
export const CHART_MIN_DAYS = 14;
const DAY = 864e5;

export function PriceHistory({ cat, entry }: { cat: Category; entry: ModelEntry }) {
  const lang = useLang();
  const titleId = useId();
  const [picked, setPicked] = useState<HistoryRange | null>(null);
  const chart = useRef<HTMLDivElement>(null);
  const [chartReady, setChartReady] = useState(false);
  useEffect(() => {
    const node = chart.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      const timer = window.setTimeout(() => setChartReady(true));
      return () => window.clearTimeout(timer);
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setChartReady(true);
        observer.disconnect();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const low = useMemo(() => historyLow(entry.history, entry.imported ?? undefined), [entry]);
  const summary = useMemo(() => medianSummary(entry.history, entry.listings[0]), [entry]);
  const h = entry.history;
  // Only the ranges the history reaches; a pick that this model does not offer (chosen on another product) falls back to the longest.
  const ranges = useMemo(() => availableRanges(h), [h]);
  const range = picked && ranges.includes(picked) ? picked : ranges[0];
  const days = useMemo(() => new Set(h.map((p) => p.d)).size, [h]);
  const first = h.length ? h.reduce((m, p) => (p.d < m ? p.d : m), h[0].d) : null;
  // The figures: trusted daily lows only, in date order.
  const line = useMemo(() => {
    const dips = untrustedPoints(h);
    return h.filter((p) => !dips.has(p)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }, [h]);
  // The day we started reading all 5 sources: the first own point after imported Skroutz ones.
  const split = useMemo(() => {
    const sorted = [...h].sort((a, b) => (a.d < b.d ? -1 : 1));
    const own = sorted.find((p) => !p.i);
    return own && sorted[0].i ? own.d : null;
  }, [h]);

  const lowText = low && lowSentence(lang, low, low.date != null && low.date < rangeStart(h, range));
  const collecting = h.length > 0 && days < CHART_MIN_DAYS;
  const price = (n: number) => formatPrice(n, lang);

  const usual =
    summary.kind === 'few'
      ? summary.since && summary.days != null && summary.days < CONFIRMED_MIN_DAYS
        ? tr(lang, MORE.tracking).replace('{d}', `${summary.since.slice(8, 10)}/${summary.since.slice(5, 7)}`).replace('{n}', String(summary.days))
        : tr(lang, MORE.medianFew)
      : contradictsMark(summary, entry.listings[0]) ? '' : tr(lang, summary.dir === 'below' ? MORE.nowBelow : summary.dir === 'above' ? MORE.nowAbove : MORE.nowEqual).replace('{n}', String(summary.pct));

  const stats = (() => {
    if (!line.length) return [];
    const last = line[line.length - 1];
    const lo = line.reduce((a, b) => (b.min < a.min ? b : a));
    const hi = line.reduce((a, b) => (b.min > a.min ? b : a));
    const today = new Date().toISOString().slice(0, 10);
    // "Of the year" only when the held history spans one; else "since <first day>".
    const year = Date.parse(last.d) - Date.parse(line[0].d) >= 330 * DAY;
    const since = (t: Text) => tr(lang, t).replace('{d}', dayText(lang, line[0].d));
    const at = (p: typeof last) => `${dayText(lang, p.d)} · ${SOURCES[p.source]?.label ?? p.source}`;
    return [
      { k: tr(lang, last.d === today ? MORE.statToday : MORE.statLast), v: price(last.min), d: last.d === today ? tr(lang, MORE.atSource).replace('{s}', SOURCES[last.source]?.label ?? last.source) : at(last), tone: 'fg' },
      { k: tr(lang, MORE.statUsual), v: summary.kind === 'ok' ? price(summary.median) : null, d: usual, tone: 'warn', median: true },
      { k: year ? tr(lang, MORE.statLowYear) : since(MORE.statLowSince), v: price(lo.min), d: at(lo), tone: 'ok' },
      { k: year ? tr(lang, MORE.statHighYear) : since(MORE.statHighSince), v: price(hi.min), d: at(hi), tone: 'warn' },
    ];
  })();

  return (
    <section aria-labelledby={titleId} className="product-history" data-price-history data-collecting-days={collecting ? days : undefined}>
      <div className="product-card product-history-main">
        <div className="product-sec-head">
          <h2 id={titleId} className="disp product-h2">
            {tr(lang, MORE.historyTitle)}
          </h2>
          {!collecting && ranges.length > 1 && (
            <div role="group" aria-label={tr(lang, MORE.historyRanges)} className="product-ranges">
              {ranges.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={range === r}
                  data-range={r}
                  className="tap"
                  onClick={() => {
                    setPicked(r);
                    setChartReady(true);
                  }}
                >
                  {tr(lang, LABEL[r])}
                </button>
              ))}
            </div>
          )}
        </div>
        <div ref={chart} className="product-chart-room">
          {collecting ? (
            <div data-collecting className="product-collecting">
              <strong className="disp">{tr(lang, MORE.collectingTitle)}</strong>
              <span>
                {tr(lang, MORE.collecting)
                  .replace('{d}', first!.split('-').reverse().join('/'))
                  .replace('{n}', String(days))}
              </span>
              <span className="product-collecting-watch">
                <Suspense fallback={<span className="product-heart-room" />}>
                  <HeartButton cat={cat} slug={entry.slug} price={line.length ? line[line.length - 1].min : Math.min(...entry.listings.map((x) => x.price))} name={entry.chip} labels={[PRODUCT.watch, PRODUCT.watching]} />
                </Suspense>
                <span className="text-xs text-muted">{tr(lang, MORE.watchNote)}</span>
              </span>
            </div>
          ) : chartReady ? (
            <Suspense fallback={<div className="product-chart" />}>
              <div key={range} className="ui-swap">
                <PriceChart points={h} range={range} split={split} />
              </div>
            </Suspense>
          ) : (
            <div className="product-chart" />
          )}
        </div>
        {!collecting && split && <p className="product-note">{tr(lang, MORE.splitNote)}</p>}
        {low && (
          <p data-all-time-low={low.source} className="product-note">
            {lowText}
          </p>
        )}
        <p className="product-note">
          {entry.chip}: {tr(lang, MORE.historyNote)}
        </p>
      </div>
      {!collecting && (
        <div className="product-stats">
          {stats.map((s) => (
            <div key={s.k} className="product-stat" data-tone={s.tone}>
              <span className="product-stat-k">{s.k}</span>
              {s.v && <span className="disp num product-stat-v">{s.v}</span>}
              <span className="product-stat-d" data-median={s.median || undefined}>
                {s.d}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
