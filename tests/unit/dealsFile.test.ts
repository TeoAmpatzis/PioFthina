import { describe, expect, it } from 'vitest';
import { dealRows } from '../../src/lib/dealsFile';
import type { BaseListing, ModelChunk, ModelEntry } from '../../src/types';

const now = Date.parse('2026-11-04T12:00:00Z');
const at = new Date(now).toISOString();
const day = (back: number) => new Date(now - back * 864e5).toISOString().slice(0, 10);
const listing = { id: 'skroutz:1', source: 'skroutz', price: 80, title: 'Exact product', chip: 'Family', scrapedAt: at, shopCount: null } as BaseListing;
const history = Array.from({ length: 40 }, (_, i) => ({ d: day(39 - i), min: i === 39 ? 80 : 100, source: 'skroutz' as const }));
const entry = { key: 'family', slug: 'family', chip: 'Family', listings: [listing], history, dips: [] as string[] } as ModelEntry;
const chunks = (...entries: ModelEntry[]) => ({ gpu: [{ v: 1, builtAt: at, sources: {}, models: Object.fromEntries(entries.map((e) => [e.slug, e])) }] as ModelChunk[] });

describe('deals.json rows (dealRows)', () => {
  it('a model at our own deal is confirmed, with the 30-day percent', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100, lowestSince: '2026-01-01' } as BaseListing;
    const other = { ...listing, id: 'bestprice:1', source: 'bestprice', price: 90, shopCount: 4 } as BaseListing;
    const [row] = dealRows(chunks({ ...entry, listings: [deal, other] }), at);
    expect(row).toMatchObject({ cat: 'gpu', slug: 'family', name: 'Family', price: 80, pct: 20, kind: 'confirmed', low: true, sources: 2, source: 'skroutz' });
  });

  it('a deal at one price only keeps its row, marked `alone`; a confirmed row has no such mark', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100 } as BaseListing;
    const other = { ...listing, id: 'bestprice:1', source: 'bestprice', price: 110 } as BaseListing;
    const [row] = dealRows(chunks({ ...entry, listings: [{ ...deal, dealAlone: true }, { ...other, dealAlone: true }] }), at);
    expect(row).toMatchObject({ kind: 'confirmed', alone: true, pct: 20, ref: 100 });
    expect(dealRows(chunks({ ...entry, listings: [deal, other] }), at)[0]).not.toHaveProperty('alone');
  });

  it('a deal at one price only stays however dear the next offer is (never as Confirmed); a workstation part still does not', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100, dealAlone: true } as BaseListing;
    const far = { ...listing, id: 'bestprice:1', source: 'bestprice', price: 280, dealAlone: true } as BaseListing;
    expect(dealRows(chunks({ ...entry, listings: [deal, far] }), at)).toMatchObject([{ alone: true, pct: 20, ref: 100 }]);
    expect(dealRows(chunks({ ...entry, listings: [{ ...deal, chip: 'RTX A2000' }, { ...far, chip: 'RTX A2000' }] }), at)).toEqual([]);
  });

  it('without our deal, a drop the cheapest offer declares is a declared row with that percent', () => {
    const declared = { ...listing, source: 'bestprice', shopCount: 3, drop: 10 } as BaseListing;
    const [row] = dealRows(chunks({ ...entry, listings: [declared] }), at);
    expect(row).toMatchObject({ kind: 'declared', pct: 10, low: false, sources: 1, source: 'bestprice', shops: 3 });
  });

  it('an unusually low price (lowRef) gives no row, whatever drop its shop declares', () => {
    expect(dealRows(chunks({ ...entry, listings: [{ ...listing, drop: 10, lowRef: 400 } as BaseListing] }), at)).toEqual([]);
  });

  it('a drop only on a dearer offer gives no row', () => {
    const dearer = { ...listing, id: 'shopflix:1', source: 'shopflix', price: 95, drop: 15 } as BaseListing;
    expect(dealRows(chunks({ ...entry, listings: [listing, dearer] }), at)).toEqual([]);
  });

  it('spark holds at most 30 daily prices, oldest first', () => {
    const [row] = dealRows(chunks({ ...entry, listings: [{ ...listing, drop: 20 } as BaseListing] }), at);
    expect(row.spark.length).toBeLessThanOrEqual(30);
    expect(row.spark.length).toBeGreaterThan(0);
    expect(row.spark.at(-1)).toBe(80);
    expect(row.spark[0]).toBe(100);
  });

  it('keeps the home page guards: no drop above HOME_MAX_DROP, a confirmed row needs a second listing and the default view', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100 } as BaseListing;
    const other = { ...listing, id: 'bestprice:1', source: 'bestprice', price: 90 } as BaseListing;
    const cases = [
      { ...entry, listings: [deal] }, // no second listing
      { ...entry, listings: [deal, { ...other, price: 161 }] }, // the next offer is more than twice the price
      { ...entry, listings: [{ ...deal, chip: 'RTX A2000' }, { ...other, chip: 'RTX A2000' }] }, // a workstation card
      { ...entry, listings: [{ ...deal, price: 30 }, other] }, // a 70% confirmed drop
      { ...entry, listings: [{ ...listing, drop: 60 } as BaseListing] }, // a 60% declared drop
    ];
    for (const e of cases) {
      expect(dealRows(chunks(e), at)).toEqual([]);
      expect(dealRows(chunks(e), at, false)).toHaveLength(1); // DEALS_PAGE_GUARDS off lists it
    }
    expect(dealRows(chunks({ ...entry, listings: [{ ...listing, drop: 50 } as BaseListing] }), at)).toHaveLength(1); // a single declared offer: only the cap
  });

  it('Skroutz states no shop count: shops is null', () => {
    const [row] = dealRows(chunks({ ...entry, listings: [{ ...listing, shopCount: 5, drop: 20 } as BaseListing] }), at);
    expect(row).toMatchObject({ source: 'skroutz', shops: null });
  });
});

describe('deals.json rows: since', () => {
  const deal = { ...listing, dealPct: 20, dealRef: 100 } as BaseListing;
  const other = { ...listing, id: 'bestprice:1', source: 'bestprice', price: 90, shopCount: 4 } as BaseListing;
  it('a confirmed row starts at the first day of the run of deal days before today', () => {
    const run = history.map((p, i) => (i >= 36 ? { ...p, min: 80 } : p));
    const [row] = dealRows(chunks({ ...entry, listings: [deal, other], history: run }), at);
    expect(row.since).toBe(day(3));
  });
  it('a confirmed row of a deal that began today starts today', () => {
    const [row] = dealRows(chunks({ ...entry, listings: [deal, other] }), at);
    expect(row.since).toBe(day(0));
  });
  it('a declared row has no start date', () => {
    const declared = { ...listing, source: 'bestprice', shopCount: 3, drop: 10 } as BaseListing;
    const [row] = dealRows(chunks({ ...entry, listings: [declared] }), at);
    expect(row.since).toBeUndefined();
  });
});
