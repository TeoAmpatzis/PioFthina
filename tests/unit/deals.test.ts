// Deals from price history (design 2026-11-08 WS2): a deal is a price at least 7% under the median of the daily lows
// of the 30 days before today, with enough history and at least two shops; "lowest" is strictly under every earlier
// low and at least 3% under that reference. A shop's own claim, a flat price, a one-day spike never make one.
import { describe, expect, it } from 'vitest';
import { DEAL_THRESHOLD, LOWEST_MARGIN, MIN_POINTS, MIN_SHOPS, REFERENCE_DAYS, dealOf, dealSince, lowestOf, oddAgainstPast, withDeals } from '../../src/lib/deals';
import { aloneOf, saleOf } from '../../src/lib/data';
import type { BaseListing } from '../../src/types';

const TODAY = '2026-11-08';
const day = (back: number) => new Date(Date.parse(TODAY) - back * 864e5).toISOString().slice(0, 10);
/** One daily low per day for the `days` days before today, oldest first; `price(i)` gets the age in days. */
const series = (days: number, price: (age: number) => number) => Array.from({ length: days }, (_, i) => ({ d: day(days - i), min: price(days - i) }));

describe('dealOf', () => {
  it('keeps the numbers of the design', () => {
    expect([DEAL_THRESHOLD, LOWEST_MARGIN, REFERENCE_DAYS, MIN_POINTS, MIN_SHOPS]).toEqual([0.07, 0.03, 30, 10, 2]);
  });

  it('a price flat for 30 days is no deal, whatever a shop claims', () => {
    expect(dealOf(series(30, () => 100), 100, 3, TODAY)).toBeNull();
  });

  it('10% under the 30-day median is a deal with its reference', () => {
    expect(dealOf(series(30, () => 100), 90, 3, TODAY)).toEqual({ pct: 10, reference: 100, days: 30 });
  });

  it('7% is the threshold: 94 is no deal, 93 is', () => {
    const points = series(30, () => 100);
    expect(dealOf(points, 94, 3, TODAY)).toBeNull();
    expect(dealOf(points, 93, 3, TODAY)?.pct).toBe(7);
  });

  it('needs at least 10 history points and two shops (owner 2026-11-29)', () => {
    // our own record starts 40 days back; the window [today - 30, today) holds 9 or 10 of the points
    const old = [{ d: day(40), min: 100 }];
    const window = (n: number) => [...old, ...Array.from({ length: n }, (_, i) => ({ d: day(n - i), min: 100 }))];
    expect(dealOf(window(9), 80, 3, TODAY)).toBeNull();
    expect(dealOf(window(10), 80, 3, TODAY)?.pct).toBe(20);
    expect(dealOf(undefined, 80, 3, TODAY)).toBeNull();
    expect(dealOf([], 80, 3, TODAY)).toBeNull();
    expect(dealOf(series(30, () => 100), 80, 2, TODAY)?.pct).toBe(20);
    expect(dealOf(series(30, () => 100), 80, 1, TODAY)).toBeNull();
    expect(dealOf(series(30, () => 100), 80, 0, TODAY)).toBeNull();
  });

  it('a one-day spike does not move the median, so going back to normal is no deal', () => {
    const points = series(30, (age) => (age === 12 ? 150 : 100));
    expect(dealOf(points, 100, 3, TODAY)).toBeNull();
  });

  it('only the 30 days before today count: older points and today are ignored', () => {
    const old = series(60, (age) => (age > 30 ? 200 : 100));
    expect(dealOf(old, 90, 3, TODAY)).toEqual({ pct: 10, reference: 100, days: 30 });
    expect(dealOf([...series(30, () => 100), { d: TODAY, min: 50 }], 90, 3, TODAY)?.reference).toBe(100);
  });
});

describe('lowestOf', () => {
  const long = series(90, () => 100);

  it('strictly under every earlier low and at least 3% under the reference', () => {
    expect(lowestOf(long, undefined, 96, TODAY)).toEqual({ since: day(90) });
  });

  it('a tie with the previous minimum, or under 3%, is not a lowest', () => {
    expect(lowestOf(long, undefined, 100, TODAY)).toBeNull();
    expect(lowestOf(long, undefined, 99, TODAY)).toBeNull();
    expect(lowestOf(long, undefined, 97, TODAY)).toEqual({ since: day(90) });
  });

  it('needs 60 days of history', () => {
    expect(lowestOf(series(59, () => 100), undefined, 90, TODAY)).toBeNull();
    expect(lowestOf(series(61, () => 100), undefined, 90, TODAY)).not.toBeNull();
  });

  it('is not the lowest when an earlier point was lower, or Skroutz imported a lower all-time low', () => {
    const dip = series(90, (age) => (age === 50 ? 80 : 100));
    expect(lowestOf(dip, undefined, 90, TODAY)).toBeNull();
    expect(lowestOf(long, { d: TODAY, low: 85, since: day(400) }, 90, TODAY)).toBeNull();
    expect(lowestOf(long, { d: TODAY, low: 85, since: day(400) }, 84, TODAY)).toEqual({ since: day(400) });
  });

  it('undefined or short history gives null', () => {
    expect(lowestOf(undefined, undefined, 10, TODAY)).toBeNull();
    expect(lowestOf([], undefined, 10, TODAY)).toBeNull();
  });
});

describe('dealSince (the first day of the deal that runs today)', () => {
  it('a deal that starts today starts today', () => {
    expect(dealSince(series(30, () => 100), TODAY)).toBe(TODAY);
  });
  it('days just before today that were deals too move the start back, up to the first day that was not', () => {
    const pts = series(40, (age) => (age <= 3 ? 90 : 100)); // ages 3, 2, 1 at 90: each was 10% under its own 30-day median
    expect(dealSince(pts, TODAY)).toBe(day(3));
  });
  it('a dip that was not a deal yet (under 10 days of reference) does not count', () => {
    expect(dealSince(series(5, () => 90), TODAY)).toBe(TODAY);
  });
  it('no history: today', () => {
    expect(dealSince(undefined, TODAY)).toBe(TODAY);
  });
});

describe('withDeals: one offer at the price, and a price far above the usual one', () => {
  const offer = (source: string, price: number) => ({ source, price }) as BaseListing;
  const run = (prices: number[], points = series(40, () => 100)) =>
    withDeals(prices.map((p, i) => offer(i ? 'bestprice' : 'skroutz', p)), () => 'm', { m: points }, {}, TODAY);

  it('a deal the next offer backs (at most 25% dearer) is confirmed', () => {
    const [cheapest] = run([80, 100]);
    expect(saleOf([], cheapest)?.pct).toBe(20);
    expect(aloneOf(cheapest)).toBeNull();
  });

  it('a deal only one offer gives is not confirmed, but keeps its percent', () => {
    const [cheapest] = run([80, 100.01]);
    expect(saleOf([], cheapest)).toBeNull();
    expect(aloneOf(cheapest)?.pct).toBe(20);
  });

  it('marks a cheapest price over 3 times the usual one, and nothing else', () => {
    expect(run([300.01, 400]).map((l) => l.highRef)).toEqual([100, 100]);
    expect(run([300, 400])[0].highRef).toBeUndefined();
    expect(run([500], series(MIN_POINTS - 1, () => 100))[0].highRef).toBeUndefined(); // too little history to say
  });

  it('marks a price under a quarter of the usual one that nothing confirms: no deal, no low', () => {
    const [lone] = run([24]);
    expect(lone).toMatchObject({ lowRef: 100 });
    expect(lone).not.toHaveProperty('lowestSince');
    expect(run([25])[0].lowRef).toBeUndefined();
    expect(run([24, 25])[0].lowRef).toBeUndefined(); // a second source agrees
    expect(run([24, 40]).map((l) => l.lowRef)).toEqual([100, undefined]);
    expect(run([24, 90, 95, 100])[0].lowRef).toBeUndefined(); // enough listings for sanity.ts to judge it by
    expect(run([24], series(MIN_POINTS - 1, () => 100))[0].lowRef).toBeUndefined();
  });

  it('a price the model stood at for MIN_POINTS days is not odd; for a low one only another source\'s days count', () => {
    const past = (days: number, min: number, source: string) => series(60, (age) => (age <= days ? min : 100)).map((p) => ({ ...p, source: p.min === min ? source : 'skroutz' }));
    const odd = (points: Parameters<typeof oddAgainstPast>[0], price: number) => oddAgainstPast(points, { source: 'shopflix', price }, TODAY);
    expect(odd(past(20, 20, 'shopflix'), 20)).toBe('low');
    expect(odd(past(20, 20, 'bestprice'), 20)).toBeNull();
    expect(odd(past(MIN_POINTS - 1, 20, 'bestprice'), 20)).toBe('low');
    expect(odd(past(20, 900, 'shopflix'), 900)).toBeNull();
    expect(odd(past(MIN_POINTS - 1, 900, 'shopflix'), 900)).toBe('high');
    expect(odd(series(MIN_POINTS - 1, () => 100), 900)).toBeNull();
  });

  it('a price far above usual stays marked when the last 30 days were dearer still: no deal, no low', () => {
    // micron7450pro960gbssd, 2026-12-26: 1616 € against a usual 433 € showed Confirmed −31%
    const [cheapest] = run([350, 360], series(100, (age) => (age <= 30 ? 500 : 100)));
    expect(cheapest.highRef).toBe(100);
    expect(saleOf([], cheapest)).toBeNull();
    expect(cheapest).not.toHaveProperty('dealPct');
    expect(cheapest).not.toHaveProperty('lowestSince');
  });
});
