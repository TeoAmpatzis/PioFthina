import { describe, expect, it } from 'vitest';
import { buildTable, change30, visibleRows, type CompareItem } from '../../../src/lib/compare/table';
import type { CompareRef } from '../../../src/lib/compare/refs';
import type { GpuListing, HistoryPoint } from '../../../src/types';

const gpu = (o: Partial<GpuListing> & { id: string }): GpuListing =>
  ({ source: 'skroutz', title: 't', url: 'u', price: 300, shopCount: 1, scrapedAt: '2026-11-09', brand: 'NVIDIA', chip: 'RTX 5060', vram: 8, partner: 'Asus',
    shipping: null, total: null, merchant: null, ...o }) as GpuListing;
const ref = (slug: string): CompareRef => ({ cat: 'gpu', slug });
const item = (slug: string, ...listings: GpuListing[]): CompareItem => ({ ref: ref(slug), listings });
const row = (t: ReturnType<typeof buildTable>, label: string) => t.rows.find((r) => r.label === label);

const a = item('a', gpu({ id: 'skroutz:1', memType: 'GDDR7', lengthMm: 300, minPsu: 650, price: 320, shipping: 3, total: 323 }));
const b = item('b', gpu({ id: 'skroutz:2', partner: 'MSI', memType: 'GDDR6', lengthMm: 300, price: 300, shipping: 5, total: 305 }));

/** Daily lows from `from` for `days` days, `price(i)` on day i. */
const days = (from: string, n: number, price: (i: number) => number, extra: Partial<HistoryPoint> = {}): HistoryPoint[] =>
  Array.from({ length: n }, (_, i) => ({ d: new Date(Date.parse(`${from}T00:00:00Z`) + i * 864e5).toISOString().slice(0, 10), min: price(i), source: 'bestprice' as const, ...extra }));

describe('compare table', () => {
  it('aligns rows by label and marks same, differing and partly unknown values (cards: the board short list)', () => {
    const t = buildTable('gpu', [a, b], 'en');
    expect(row(t, 'Length')).toMatchObject({ values: ['300 mm', '300 mm'], status: 'same', group: 'size', hint: 'so it fits your case' });
    expect(row(t, 'Memory type')).toMatchObject({ values: ['GDDR7', 'GDDR6'], status: 'differs', group: 'memory' });
    expect(row(t, 'Recommended PSU')).toMatchObject({ values: ['from 650 W', null], status: 'partial' });
    expect(row(t, 'Card memory (VRAM)')?.values).toEqual(['8 GB', '8 GB']);
    expect(row(t, 'Maker')).toBeUndefined(); // the board's card rows: memory, size and power only
  });

  it('a spec row no item states is not created; one only one item states still is', () => {
    const c = item('c', gpu({ id: 'skroutz:3' }));
    const t = buildTable('gpu', [c, c], 'en');
    expect(t.rows.filter((r) => r.group !== 'price' && r.group !== 'performance' && r.status === 'none')).toEqual([]);
    const d = buildTable('gpu', [item('x', gpu({ id: 'skroutz:4', minPsu: 500 })), item('y', gpu({ id: 'skroutz:5' }))], 'en');
    expect(row(d, 'Recommended PSU')?.status).toBe('partial');
  });

  it('«Only differences» hides only the rows every item states with one value', () => {
    const t = buildTable('gpu', [a, b], 'en');
    const kept = visibleRows(t.rows, { hideIdentical: true }).map((r) => r.label);
    expect(kept).not.toContain('Length');
    expect(kept).toContain('Memory type');
    expect(kept).toContain('Recommended PSU');
    expect(visibleRows(t.rows, { hideIdentical: false })).toHaveLength(t.rows.length);
  });

  it('the price row (first) marks the strictly lowest shown price and names its source and offers', () => {
    const t = buildTable('gpu', [a, b], 'en');
    expect(t.rows[0].id).toBe('price:price');
    expect(row(t, 'Lowest price')?.values).toEqual(['€323.00', '€305.00']);
    expect(row(t, 'Lowest price')?.lower).toBe(1);
    expect(row(t, 'Lowest price')?.subs).toEqual(['Skroutz · 1 price', 'Skroutz · 1 price']);
    expect(t.rows.some((r) => r.id === 'price:total')).toBe(false);
  });

  it('the mark follows the shown numbers: a cheaper product price with dearer shipping does not win', () => {
    const dear = item('p', gpu({ id: 'skroutz:11', price: 300, shipping: 20, total: 320 }));
    const free = item('q', gpu({ id: 'skroutz:12', price: 310, shipping: 0, total: 310 }));
    const t = buildTable('gpu', [dear, free], 'en');
    expect(row(t, 'Lowest price')?.values).toEqual(['€320.00', '€310.00']);
    expect(row(t, 'Lowest price')?.lower).toBe(1);
  });

  it('mixed kinds (a final price next to a price "+ shipping") get no mark; two product prices compare', () => {
    const unknown = item('c', gpu({ id: 'skroutz:6', price: 280 }));
    expect(row(buildTable('gpu', [a, unknown], 'en'), 'Lowest price')?.lower).toBeUndefined();
    const unknown2 = item('d', gpu({ id: 'skroutz:13', price: 290 }));
    expect(row(buildTable('gpu', [unknown, unknown2], 'en'), 'Lowest price')?.lower).toBe(0);
  });

  it('tier rows: three for a card, one for a CPU, none without the tier table, and none for other categories', () => {
    const tier = (_k: 'gpu' | 'cpu', chip: string, res: string) => `${chip}@${res}`;
    const t = buildTable('gpu', [a, b], 'en', tier);
    expect(t.rows.filter((r) => r.group === 'performance').map((r) => r.id)).toEqual(['tier:1080p', 'tier:1440p', 'tier:4k']);
    expect(row(t, 'Tier at 4K')?.values).toEqual(['RTX 5060@4k', 'RTX 5060@4k']);
    expect(row(t, 'Tier at 4K')?.status).toBe('same');
    expect(row(buildTable('gpu', [a, b], 'en'), 'Tier at 1080p')?.status).toBe('none');
    const cpu = (id: string, chip: string) => ({ ref: { cat: 'cpu' as const, slug: id }, listings: [{ ...gpu({ id }), chip }] as never });
    expect(buildTable('cpu', [cpu('x', 'Ryzen 5 7600'), cpu('y', 'Ryzen 7 7800X3D')], 'el', tier).rows.filter((r) => r.group === 'performance').map((r) => r.label)).toEqual(['Στα παιχνίδια']);
    expect(buildTable('ram', [a, b], 'en', tier).rows.some((r) => r.group === 'performance')).toBe(false);
  });

  it('equal prices carry no lower marker; other rows never carry one', () => {
    const t = buildTable('gpu', [a, item('d', gpu({ id: 'skroutz:7', price: 320, shipping: 3, total: 323 }))], 'en');
    expect(row(t, 'Lowest price')?.lower).toBeUndefined();
    expect(t.rows.slice(1).every((r) => r.lower === undefined)).toBe(true);
  });

  it('a family compares its cheapest offers; an exact item compares only its own listing', () => {
    const family = item('f', gpu({ id: 'skroutz:8', price: 400 }), gpu({ id: 'bestprice:9', source: 'bestprice', price: 350, shipping: 2, total: 352 }));
    const t = buildTable('gpu', [family], 'en');
    expect(row(t, 'Lowest price')?.values).toEqual(['€352.00']);
    expect(row(t, 'Lowest price')?.subs).toEqual(['BestPrice · 2 prices']);
  });

  it('availability appears only when some offer states it', () => {
    expect(row(buildTable('gpu', [a, b], 'en'), 'Availability')).toBeUndefined();
    const withStock = item('s', { ...gpu({ id: 'skroutz:10' }), availability: 'In stock' } as GpuListing);
    expect(row(buildTable('gpu', [withStock, b], 'en'), 'Availability')?.values).toEqual(['In stock', null]);
  });

  it('labels come in Greek as well', () => {
    const t = buildTable('gpu', [a, b], 'el');
    expect(t.rows.some((r) => r.label === 'Χαμηλότερη τιμή')).toBe(true);
    expect(t.rows.some((r) => r.label === 'Τύπος μνήμης')).toBe(true);
    expect(row(t, 'Προτεινόμενο τροφοδοτικό')?.values[0]).toBe('από 650 W');
  });

  it('30-day change: the category list rule (own daily lows only; imported, glitch and dip days left out)', () => {
    const hist = days('2026-10-01', 31, (i) => (i === 30 ? 90 : 100));
    expect(change30({ history: hist, imported: null, dips: [] }, '2026-10-31')).toBe(-10);
    expect(change30({ history: hist.map((p) => ({ ...p, i: 1 as const })), imported: null, dips: [] }, '2026-10-31')).toBeNull();
    expect(change30({ history: days('2026-10-20', 12, () => 100), imported: null, dips: [] }, '2026-10-31')).toBeNull(); // no price 30 days ago
    expect(change30(undefined, '2026-10-31')).toBeNull();
    const t = buildTable('gpu', [{ ...a, entry: { history: hist, imported: null, dips: [] } }, b], 'en', undefined, '2026-10-31');
    expect(row(t, 'Change in 30 days')).toMatchObject({ values: ['−10%', null], tones: ['down', null], empty: 'too little history' });
  });

  it('all-time low: its price, the month and how far today is above it; too little history says so', () => {
    const hist = days('2026-07-01', 90, (i) => (i === 10 ? 250 : 320));
    const t = buildTable('gpu', [{ ...a, entry: { history: hist, imported: null, dips: [] } }, b], 'en');
    const low = row(t, 'Lowest we have recorded')!;
    expect(low.values).toEqual(['€250.00', null]);
    expect(low.subs?.[0]).toMatch(/2026 · now \+€70\.00$/);
    expect(low.empty).toBe('too little history');
  });
});
