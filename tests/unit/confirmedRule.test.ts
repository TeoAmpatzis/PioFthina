// The one Confirmed rule (owner 2026-11-29, src/lib/deals.ts dealOf): a drop of at most 50% (a bigger one is hidden, never
// clamped), two sources, and 30 days of our own record (Skroutz's imported days do not count). And the imported all-time low
// that one single product got wrong (src/lib/dips.ts trustedImportedLow), with the sentence that names our own start day.
import { describe, expect, it } from 'vitest';
import { daysBetween, dealOf, MAX_DROP, ownSince, withDeals } from '../../src/lib/deals';
import { historyLow } from '../../src/lib/data';
import { trustedImportedLow, untrustedPoints } from '../../src/lib/dips';
import { lowSentence } from '../../src/lib/lowSentence';

const TODAY = '2026-11-29';
const day = (back: number) => new Date(Date.parse(TODAY) - back * 864e5).toISOString().slice(0, 10);
type P = { d: string; min: number; i?: 1 };
/** One own daily low per day for the `days` days before today. */
const own = (days: number, price = 100): P[] => Array.from({ length: days }, (_, i) => ({ d: day(days - i), min: price }));
const imported = (from: number, to: number, price = 100): P[] => Array.from({ length: from - to }, (_, i) => ({ d: day(from - i), min: price, i: 1 as const }));

describe('Confirmed: the drop cap hides, it does not clamp', () => {
  const pts = own(30);
  it('exactly 50% still shows', () => {
    expect(MAX_DROP).toBe(50);
    expect(dealOf(pts, 50, 3, TODAY)).toMatchObject({ pct: 50, reference: 100 });
  });
  it('50.4% is hidden, not shown as -50%; 79% is hidden', () => {
    expect(dealOf(pts, 49.6, 3, TODAY)).toBeNull();
    expect(dealOf(pts, 21, 3, TODAY)).toBeNull();
  });
  it('withDeals marks no listing of a model at a 79% drop, so no badge, sort or filter can show it', () => {
    const ls = [{ source: 'skroutz', price: 21, k: 'a' }, { source: 'bestprice', price: 22, k: 'a' }];
    expect(withDeals(ls, (l) => l.k, { a: own(30) }, {}, TODAY).some((l) => 'dealPct' in l)).toBe(false);
    const ok = [{ source: 'skroutz', price: 70, k: 'a' }, { source: 'bestprice', price: 72, k: 'a' }];
    expect(withDeals(ok, (l) => l.k, { a: own(30) }, {}, TODAY).every((l) => (l as { dealPct?: number }).dealPct === 30)).toBe(true);
  });
});

describe('Confirmed: a lone listing far under its family median is another product', () => {
  it('no deal when the cheapest price is under 40% of the median of 5+ listings', () => {
    const src = ['skroutz', 'bestprice', 'shopflix', 'public', 'plaisio'];
    const mixed = [21, 60, 62, 64, 66].map((price, i) => ({ source: src[i], price, k: 'a' }));
    expect(withDeals(mixed, (l) => l.k, { a: own(30, 41) }, {}, TODAY).some((l) => 'dealPct' in l || 'lowestSince' in l)).toBe(false);
    const fine = [30, 60, 62, 64, 66].map((price, i) => ({ source: src[i], price, k: 'a' }));
    expect(withDeals(fine, (l) => l.k, { a: own(30, 60) }, {}, TODAY).some((l) => 'dealPct' in l)).toBe(true);
  });
});

describe('Confirmed: two sources', () => {
  it('one source is no Confirmed deal, two are', () => {
    expect(dealOf(own(30), 80, 1, TODAY)).toBeNull();
    expect(dealOf(own(30), 80, 2, TODAY)?.pct).toBe(20);
  });
});

describe('Confirmed: 30 days of our own record', () => {
  it('old imported Skroutz history with 12 days of our own data: no deal', () => {
    const pts = [...imported(400, 12), ...own(12)];
    expect(ownSince(pts)).toBe(day(12));
    expect(dealOf(pts, 70, 3, TODAY)).toBeNull();
  });
  it('a new category with no import: none at 12 days, none at 29, one at 30', () => {
    expect(dealOf(own(12), 70, 3, TODAY)).toBeNull();
    expect(dealOf(own(29), 70, 3, TODAY)).toBeNull();
    expect(dealOf(own(30), 70, 3, TODAY)?.pct).toBe(30);
  });
  it('imported history plus 30 days of our own data is enough', () => {
    expect(dealOf([...imported(400, 30), ...own(30)], 70, 3, TODAY)?.pct).toBe(30);
  });
  it('no points of our own, no deal; daysBetween counts whole days', () => {
    expect(ownSince(imported(60, 0))).toBeNull();
    expect(dealOf(imported(60, 0), 70, 3, TODAY)).toBeNull();
    expect(daysBetween(day(12), TODAY)).toBe(12);
  });
});

describe('imported all-time low of one single product (#2a)', () => {
  const pts = own(60, 1900);
  it('199.29 against a ~1900 history is dropped, from the shared helper and from historyLow', () => {
    expect(trustedImportedLow({ d: '2026-10-01', low: 199.29, since: '2025-01-31' }, pts, untrustedPoints(pts))?.low).toBeUndefined();
    const low = historyLow(pts, { d: '2026-10-01', low: 199.29, since: '2025-01-31' });
    expect(low?.price).toBe(1900);
  });
  it('a plausible imported low stays, and so does any low with fewer than 7 points to judge by', () => {
    expect(trustedImportedLow({ d: 'x', low: 1500 }, pts, untrustedPoints(pts))?.low).toBe(1500);
    const few = own(5, 1900);
    expect(trustedImportedLow({ d: 'x', low: 199.29 }, few, untrustedPoints(few))?.low).toBe(199.29);
  });
});

describe('"from our N shops since" names our own first day, not the Skroutz import start', () => {
  it('ownSince is the first point without the import mark', () => {
    const pts = [...imported(500, 100, 120), ...own(100, 110)];
    const low = historyLow(pts, { d: day(1), since: day(500) })!;
    expect(low.since).toBe(day(500));
    expect(low.ownSince).toBe(day(100));
    expect(lowSentence('en', { ...low, source: 'own', date: day(10) }, false)).toContain(day(100).split('-').reverse().join('/'));
    expect(lowSentence('en', { ...low, source: 'own', date: day(10) }, false)).not.toContain(day(500).split('-').reverse().join('/'));
  });
});

describe('the imported low is not part of the median it is judged against', () => {
  it('7 trusted points at 1000 plus 7 imported points at the low itself: the low is still judged by the 1000s', () => {
    const real = own(7, 1000);
    const lows = Array.from({ length: 7 }, (_, i) => ({ d: day(100 + i), min: 500, i: 1 as const }));
    const pts = [...lows, ...real];
    // with the low's own points in the median (7 x 500 + 7 x 1000 -> 750) 500 would pass; without them (1000) it is under 0.65 x 1000? no: 500 < 650
    expect(trustedImportedLow({ d: 'x', low: 500 }, pts, new Set())?.low).toBeUndefined();
  });
});
