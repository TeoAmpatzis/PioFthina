import type { DailyLow } from '../types';
import { CONFIRMED_MIN_DAYS, daysBetween, ownSince } from './deals';
import { untrustedPoints } from './dips';

// The product page's price history: the chart ranges (V4 board Product: 1 year / 6 months / 3 months / 1 month) and the
// usual price of the last 30 days (the same window and minimum as a Confirmed deal, src/lib/deals.ts, so the pill and
// the deal badge never disagree).

export type HistoryRange = '365' | '180' | '90' | '30';
/** Longest first, the order of the buttons. */
export const RANGES: HistoryRange[] = ['365', '180', '90', '30'];

/** Calendar days the points cover, both ends counted (0 without points). */
export function historyDays(points: readonly DailyLow[]): number {
  if (!points.length) return 0;
  let first = points[0].d;
  let last = first;
  for (const p of points) {
    if (p.d < first) first = p.d;
    if (p.d > last) last = p.d;
  }
  return daysBetween(first, last) + 1;
}

/**
 * The ranges worth a button, longest first: the 30-day one always, a longer one only when the history is longer than
 * the range below it, so a model with 80 days offers 3 months and 1 month and never "1 year" for data that is not a
 * year. The first one is the default: it shows all the history there is.
 */
export function availableRanges(points: readonly DailyLow[]): HistoryRange[] {
  const days = historyDays(points);
  return RANGES.filter((_, i) => i === RANGES.length - 1 || days > Number(RANGES[i + 1]));
}

/** The median covers this many days before the last point (deals.ts REFERENCE_DAYS)... */
export const MEDIAN_DAYS = 30;
/** ...and is only said when at least this many daily points fall in them (deals.ts MIN_POINTS). */
export const MEDIAN_MIN_POINTS = 10;

const DAY = 864e5;
const time = (d: string) => Date.parse(`${d}T00:00:00Z`);
const back = (d: string, days: number) => new Date(time(d) - days * DAY).toISOString().slice(0, 10);
/** First day of a window of `days` days ending on `last` (both ends counted: 90 days = 90 daily points at most). */
const windowStart = (last: string, days: number) => back(last, days - 1);

/** First day a range shows, counted back from the history's last point (the series' "today"), never before its first. */
export function rangeStart(points: readonly DailyLow[], range: HistoryRange): string {
  const first = points.reduce((m, p) => (p.d < m ? p.d : m), points[0]?.d ?? '');
  const last = points.reduce((m, p) => (p.d > m ? p.d : m), first);
  if (!first) return first;
  const start = windowStart(last, Number(range));
  return start > first ? start : first;
}

export type MedianSummary =
  | { kind: 'few'; /** first day we scraped it ourselves and the days since, when there are any */ since?: string; days?: number }
  | { kind: 'ok'; dir: 'below' | 'above' | 'equal'; pct: number; median: number; price: number };

/**
 * Today's daily low against the median of the daily lows of the 30 days before it (deals.ts reference: [today − 30,
 * today)), dips and marked import glitches (src/lib/dips.ts untrustedPoints) left out.
 * "Today" is the history's last non-dip point, the same series the chart draws, so the sentence and the chart agree
 * (not the header's lowest total, which includes shipping and may differ). Percent rounded to an integer; a
 * rounded 0 is "equal" (the one rule). With `cheapest` carrying a `dealRef`, that reference and price win: the product
 * page's pill, stat card and FAQ all call this with the page's cheapest listing.
 */
export function medianSummary(points: readonly (DailyLow & { i?: 1 })[], cheapest?: { price: number; dealRef?: number | null }): MedianSummary {
  // A Confirmed deal's own reference (the build marked it) is the usual price: the badge, the pill and the stat card say one number.
  const ref = cheapest?.dealRef;
  if (cheapest && ref != null && ref > 0) {
    const pct = Math.round((Math.abs(cheapest.price - ref) / ref) * 100);
    return { kind: 'ok', dir: pct === 0 ? 'equal' : cheapest.price < ref ? 'below' : 'above', pct, median: ref, price: cheapest.price };
  }
  const dips = untrustedPoints(points);
  const line = points.filter((p) => !dips.has(p)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (!line.length) return { kind: 'few' };
  const price = line[line.length - 1];
  // Same rule as a Confirmed deal (deals.ts dealOf): the usual price is said only once we have followed the model ourselves for 30 days.
  const since = ownSince(line);
  const days = since ? daysBetween(since, price.d) : undefined;
  if (since == null || days! < CONFIRMED_MIN_DAYS) return { kind: 'few', since: since ?? undefined, days };
  const from = back(price.d, MEDIAN_DAYS); // deals.ts reference(): [today − 30 days, today)
  const window = line.filter((p) => p.d >= from && p.d < price.d).map((p) => p.min);
  if (window.length < MEDIAN_MIN_POINTS) return { kind: 'few' };
  window.sort((a, b) => a - b);
  const mid = window.length >> 1;
  const median = window.length % 2 ? window[mid] : (window[mid - 1] + window[mid]) / 2;
  const pct = Math.round((Math.abs(price.min - median) / median) * 100);
  const dir = pct === 0 ? 'equal' : price.min < median ? 'below' : 'above';
  return { kind: 'ok', dir, pct, median, price: price.min };
}

/**
 * The marks compare with the whole history, this summary with 30 days. After 30 dearer days "below the usual price" would
 * contradict "unusually high" (`highRef`); beside an unusually low price (`lowRef`), whose own days fill the 30, nothing is said.
 */
export const contradictsMark = (s: MedianSummary, cheapest?: { highRef?: number | null; lowRef?: number | null }): boolean =>
  s.kind === 'ok' && (cheapest?.lowRef != null || (s.dir === 'below' && cheapest?.highRef != null));
