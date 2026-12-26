import { describe, expect, it } from 'vitest';
import { withCurrentToday } from '../../src/lib/derive';
import type { History } from '../../src/types';

// QA A13: the newest day's history point keeps the lowest price any scrape saw that day, so it can be a price
// nobody sells any more (the offer left, or sanity.ts hides it). The build shows the cheapest price it lists.
const key = (l: { model: string }) => l.model;
const history = (pts: Record<string, [string, number][]>): History =>
  Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, v.map(([d, min]) => ({ d, min, source: 'bestprice' }))]));

describe('the newest history point is the price on the page', () => {
  it('replaces a price that no listing has with the cheapest listed one', () => {
    const out = withCurrentToday(history({ a: [['2026-12-24', 158.87], ['2026-12-25', 21.9]] }), [{ model: 'a', price: 189, source: 'skroutz' }, { model: 'a', price: 171.9, source: 'eshop' }], key);
    expect(out.a).toEqual([{ d: '2026-12-24', min: 158.87, source: 'bestprice' }, { d: '2026-12-25', min: 171.9, source: 'eshop' }]);
  });

  it('leaves earlier days, and a model without a point on the newest day, as they are', () => {
    const raw = history({ a: [['2026-12-20', 5]], b: [['2026-12-24', 9], ['2026-12-25', 10]] });
    const out = withCurrentToday(raw, [{ model: 'a', price: 50, source: 'eshop' }, { model: 'b', price: 10, source: 'bestprice' }], key);
    expect(out).toEqual(raw);
  });

  it('does not touch the stored history it was given', () => {
    const raw = history({ a: [['2026-12-25', 1]] });
    withCurrentToday(raw, [{ model: 'a', price: 2, source: 'eshop' }], key);
    expect(raw.a[0].min).toBe(1);
  });
});
