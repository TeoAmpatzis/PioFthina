// Task 7 (V4: 30-day window, board ranges): the product page's price-history summary and the all-time low it marks.
import { describe, expect, it } from 'vitest';
import { allTimeLow, historyLow } from '../../src/lib/data';
import { dealOf, MIN_POINTS, REFERENCE_DAYS } from '../../src/lib/deals';
import { lowSentence } from '../../src/lib/lowSentence';
import { availableRanges, historyDays, MEDIAN_DAYS, MEDIAN_MIN_POINTS, medianSummary, rangeStart } from '../../src/lib/priceSummary';

const DAY = 864e5;
const day = (end: string, back: number) => new Date(Date.parse(`${end}T00:00:00Z`) - back * DAY).toISOString().slice(0, 10);
/** One point per day, oldest first, the last on `end`; prices[0] is the oldest. */
const series = (prices: number[], end = '2026-10-17') => prices.map((min, i) => ({ d: day(end, prices.length - 1 - i), min, source: 'skroutz' as const }));

describe('medianSummary', () => {
  it('uses the 30 days before today (the deal window): today 8% under the median', () => {
    const pts = series([...Array(30).fill(100), 92]);
    expect(medianSummary(pts)).toEqual({ kind: 'ok', dir: 'below', pct: 8, median: 100, price: 92 });
  });

  it('above, and rounded to an integer', () => {
    const pts = series([...Array(30).fill(100), 112.6]);
    expect(medianSummary(pts)).toMatchObject({ kind: 'ok', dir: 'above', pct: 13 });
  });

  it('a rounded 0% is "equal"', () => {
    const pts = series([...Array(30).fill(100), 100.4]);
    expect(medianSummary(pts)).toMatchObject({ kind: 'ok', dir: 'equal', pct: 0 });
  });

  it('median of an even count is the middle pair mean; today and days older than 30 are not in it', () => {
    const old = series(Array(40).fill(1000), day('2026-10-17', 40));
    const recent = series([...Array.from({ length: 30 }, (_, i) => (i % 2 ? 100 : 120)), 55]); // 30 days before today, then today
    const s = medianSummary([...old, ...recent]);
    expect(s).toMatchObject({ kind: 'ok', price: 55 });
    if (s.kind === 'ok') expect(s.median).toBe(110);
  });

  it('dips are left out of the median and are never "today"', () => {
    // 60 steady days at 100 with a 4-day dip at 50 near the end, today at 100
    const prices = Array(60).fill(100);
    for (let i = 44; i < 48; i++) prices[i] = 50;
    const s = medianSummary(series(prices));
    expect(s).toMatchObject({ kind: 'ok', median: 100, dir: 'equal' });
  });

  it('the same window and minimum as a Confirmed deal (deals.ts)', () => {
    expect(MEDIAN_DAYS).toBe(REFERENCE_DAYS);
    expect(MEDIAN_MIN_POINTS).toBe(MIN_POINTS);
    // the minimum number of earlier daily points still gives a sentence; one fewer does not
    // (a first point of our own 40 days back: the 30-day rule is met, only the number of points in the window is tested)
    const followed = (n: number) => [...series([100], day('2026-10-17', 40)), ...series(Array(n).fill(100))];
    expect(medianSummary(followed(MEDIAN_MIN_POINTS + 1))).toMatchObject({ kind: 'ok' });
    expect(medianSummary(followed(MEDIAN_MIN_POINTS))).toMatchObject({ kind: 'few' });
  });

  it('the percent equals the deal badge percent for the same history and price', () => {
    const pts = series([...Array(30).fill(100), 85]);
    const deal = dealOf(pts.slice(0, -1), 85, 2, pts[pts.length - 1].d)!;
    expect(medianSummary(pts)).toMatchObject({ kind: 'ok', dir: 'below', pct: deal.pct, median: deal.reference });
  });

  it('points older than 30 days do not count toward the minimum', () => {
    const pts = [...series(Array(60).fill(100), day('2026-10-17', 40)), ...series(Array(5).fill(100))];
    expect(medianSummary(pts)).toMatchObject({ kind: 'few' });
  });

  it('under 30 days of our own record the usual price is not said: since when we track it is (owner 2026-11-29)', () => {
    const imported = Array.from({ length: 60 }, (_, i) => ({ d: day('2026-10-17', 80 - i), min: 100, source: 'skroutz' as const, i: 1 as const }));
    const own = series(Array(12).fill(100));
    expect(medianSummary([...imported, ...own])).toEqual({ kind: 'few', since: own[0].d, days: 11 });
    expect(medianSummary(own)).toEqual({ kind: 'few', since: own[0].d, days: 11 });
  });

  it('no points: few', () => {
    expect(medianSummary([])).toEqual({ kind: 'few' });
  });
});

describe('rangeStart', () => {
  it('counts back from the last point, never before the first', () => {
    const pts = series(Array(200).fill(100));
    expect(rangeStart(pts, '30')).toBe(day('2026-10-17', 29));
    expect(rangeStart(pts, '90')).toBe(day('2026-10-17', 89));
    expect(rangeStart(pts, '180')).toBe(day('2026-10-17', 179));
    expect(pts.filter((p) => p.d >= rangeStart(pts, '90'))).toHaveLength(90);
    expect(rangeStart(pts, '365')).toBe(pts[0].d);
  });
});

describe('availableRanges (only the ranges the history reaches)', () => {
  const rangesOf = (n: number) => availableRanges(series(Array(n).fill(100)));
  it('the 30-day range is always there; a longer one needs more days than the range below it', () => {
    expect(rangesOf(0)).toEqual(['30']);
    expect(rangesOf(20)).toEqual(['30']);
    expect(rangesOf(30)).toEqual(['30']);
    expect(rangesOf(31)).toEqual(['90', '30']);
    expect(rangesOf(80)).toEqual(['90', '30']); // ~3 months of data: 3 months is the longest button, not 1 year
    expect(rangesOf(90)).toEqual(['90', '30']);
    expect(rangesOf(91)).toEqual(['180', '90', '30']);
    expect(rangesOf(181)).toEqual(['365', '180', '90', '30']);
    expect(rangesOf(400)).toEqual(['365', '180', '90', '30']);
  });
  it('counts calendar days, not points: a gap does not shorten the history', () => {
    const gappy = [{ d: '2026-07-01', min: 100, source: 'skroutz' as const }, { d: '2026-10-17', min: 100, source: 'skroutz' as const }];
    expect(historyDays(gappy)).toBe(109);
    expect(availableRanges(gappy)).toEqual(['180', '90', '30']);
  });
  it('does not depend on the order of the points', () => {
    const pts = series(Array(100).fill(100));
    expect(availableRanges([...pts].reverse())).toEqual(availableRanges(pts));
  });
});

describe('historyLow (the marked all-time low; same rule as allTimeLow)', () => {
  const longDays = Array(80).fill(100);
  it('lowest daily low, today included', () => {
    const pts = series([...longDays.slice(0, 40), 80, ...longDays.slice(0, 39)]);
    expect(historyLow(pts, undefined)).toMatchObject({ price: 80 });
  });
  it('the imported Skroutz low counts', () => {
    const pts = series(longDays);
    expect(historyLow(pts, { d: '2026-01-01', low: 70, since: '2025-01-01' })).toMatchObject({ price: 70, since: '2025-01-01' });
  });
  it('says whether the low is ours (with its day) or only on Skroutz (no day)', () => {
    const own = series([...longDays.slice(0, 40), 80, ...longDays.slice(0, 39)]);
    expect(historyLow(own, undefined)).toMatchObject({ price: 80, source: 'own', date: own[40].d });
    expect(historyLow(own, { d: '2026-10-01', low: 80, since: '2025-01-01' })).toMatchObject({ source: 'own' }); // a tie is ours
    expect(historyLow(series(longDays), { d: '2026-10-01', low: 70, since: '2025-01-01' })).toMatchObject({ source: 'skroutz', date: null });
  });
  it('needs 60 days of history', () => {
    // ends today: historyLow measures the 60 days from Date.now(), so a fixed end date expires
    expect(historyLow(series(Array(30).fill(100), new Date().toISOString().slice(0, 10)), undefined)).toBeNull();
  });
  it('a dip is ignored', () => {
    const prices = Array(80).fill(100);
    for (let i = 40; i < 43; i++) prices[i] = 40;
    expect(historyLow(series(prices), undefined)).toMatchObject({ price: 100 });
  });
  it('agrees with allTimeLow: a price at the low is the low, a higher one is not', () => {
    const pts = series(longDays);
    const lowAt = historyLow(pts, undefined)!.price;
    expect(allTimeLow(pts, undefined, lowAt)).not.toBeNull();
    expect(allTimeLow(pts, undefined, lowAt + 1)).toBeNull();
  });
});

describe('lowSentence', () => {
  const own = { price: 423.22, since: '2025-04-22', ownSince: '2025-04-22', date: '2025-12-12', source: 'own' as const };
  it('own low: day, 7 shops, tracking start', () => {
    expect(lowSentence('en', own, false)).toBe("Lowest price we've recorded: €423.22 (12/12/2025) · from our 7 sources since 22/04/2025");
    expect(lowSentence('el', own, false)).toContain('(12/12/2025) · από τις 7 πηγές μας, από 22/04/2025');
  });
  it('own low older than the drawn range says so', () => {
    expect(lowSentence('en', own, true)).toMatch(/ · before this chart$/);
    expect(lowSentence('el', own, true)).toMatch(/ · πριν από αυτό το διάγραμμα$/);
  });
  it('Skroutz low: says where it comes from, no day', () => {
    const sk = { price: 115.43, since: '2024-10-02', ownSince: null, date: null, source: 'skroutz' as const };
    expect(lowSentence('en', sk, false)).toBe('Lowest price: €115.43 on Skroutz, before our own tracking began');
    expect(lowSentence('el', sk, false)).toContain('στο Skroutz, πριν ξεκινήσουμε την καταγραφή');
  });
});
