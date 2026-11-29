// V4 Phase 3A (decision 21): a category's last 30 days, from our own scraped daily lows only (no imported Skroutz points,
// no dips or import glitches: listFile hands over the trusted points). Written into list.v2.json `trend` at build time;
// the category page's insight card (catalogue/Insight.tsx) and the rows' 30-day pill read it.
import type { DailyLow, Trend } from '../types';

export const TREND_DAYS = 30;
/** Fewer models with a 30-day-old price than this: the card says the history is still being collected. */
export const TREND_MIN_MODELS = 10;
/** A model's change of at least this many percent counts as "dearer" / "cheaper". */
export const TREND_STEP = 1;
/** The base price must be at most this many days older than the day 30 days ago (a model last seen months ago has no base). */
const BASE_SLACK = 14;

const DAY = 864e5;
const dayNo = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * `points`: per current model, its trusted own daily lows (any order). `day`: the build's day (YYYY-MM-DD).
 * `pct`: median change of the models that have a price 30 days ago (null below TREND_MIN_MODELS); `pts`: that median per
 * day over the 30 days (percent, one decimal); `up`/`down`: how many changed by TREND_STEP % or more; `chg`: each model's
 * change in whole percent, 0 included (a model without a price 30 days ago has no key); `since`: the category's first own point.
 */
export function categoryTrend(points: Record<string, DailyLow[]>, day: string): Trend {
  const today = dayNo(day);
  const base = today - TREND_DAYS;
  const chg: Record<string, number> = {};
  const ratios: number[][] = [];
  const changes: number[] = [];
  let since: string | null = null;
  for (const [key, raw] of Object.entries(points)) {
    if (!raw.length) continue;
    const pts = [...raw].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    if (since == null || pts[0].d < since) since = pts[0].d;
    const days = pts.map((p) => dayNo(p.d));
    // The price on day n: the last point on or before it.
    let i = -1;
    const at = (n: number) => {
      while (i + 1 < days.length && days[i + 1] <= n) i++;
      return i >= 0 ? pts[i].min : null;
    };
    const b = at(base);
    if (b == null || b <= 0 || days[i] < base - BASE_SLACK) continue;
    const row: number[] = [];
    for (let n = base + 1; n <= today; n++) row.push(at(n)! / b - 1);
    ratios.push(row);
    const c = Math.round(row[row.length - 1] * 100);
    changes.push(c);
    // Every model with a base price is in the file (0 = under 1%): a missing key means no price 30 days ago.
    chg[key] = c;
  }
  const n = ratios.length;
  if (n < TREND_MIN_MODELS) return { pct: null, up: 0, down: 0, n, pts: [], since, chg };
  const pts = Array.from({ length: TREND_DAYS }, (_, d) => Math.round(median(ratios.map((r) => r[d])) * 1000) / 10);
  return {
    pct: Math.round(median(changes)),
    up: changes.filter((c) => c >= TREND_STEP).length,
    down: changes.filter((c) => c <= -TREND_STEP).length,
    n,
    pts,
    since,
    chg,
  };
}
