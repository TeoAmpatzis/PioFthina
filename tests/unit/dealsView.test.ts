import { describe, expect, it } from 'vitest';
import { dropEur, filterDeals, parseDealsQuery, dealsQuery } from '../../src/lib/dealsView';
import type { DealRow } from '../../src/types';

const row = (name: string, pct: number, kind: DealRow['kind'], sources: number, low = false): DealRow => ({
  cat: 'gpu', slug: name, name, price: 100, pct, kind, low, sources, source: 'skroutz', shops: null, spark: [],
});
const rows = [row('a', 8, 'confirmed', 1), row('b', 20, 'declared', 2, true), row('c', 40, 'confirmed', 3)];
const all = { min: 7, lowOnly: false, twoSources: false, kind: 'all', noPro: false, sort: 'pct' } as const;
const names = (r: DealRow[]) => r.map((x) => x.name);

describe('deals page filters (filterDeals)', () => {
  it('drop of at least', () => expect(names(filterDeals(rows, { ...all, min: 15 }))).toEqual(['c', 'b']));
  it('only from 2+ sources', () => expect(names(filterDeals(rows, { ...all, twoSources: true }))).toEqual(['c', 'b']));
  it('only all-time lows', () => expect(names(filterDeals(rows, { ...all, lowOnly: true }))).toEqual(['b']));
  it('confirmed only', () => expect(names(filterDeals(rows, { ...all, kind: 'confirmed' }))).toEqual(['c', 'a']));
  it('a deal at one price only (`alone`) is listed under all and its own kind, not as confirmed or declared', () => {
    const list = [...rows, { ...row('d', 30, 'confirmed', 2), alone: true as const }];
    expect(names(filterDeals(list, all))).toEqual(['c', 'd', 'b', 'a']);
    expect(names(filterDeals(list, { ...all, kind: 'confirmed' }))).toEqual(['c', 'a']);
    expect(names(filterDeals(list, { ...all, kind: 'declared' }))).toEqual(['b']);
    expect(names(filterDeals(list, { ...all, kind: 'alone' }))).toEqual(['d']);
    expect(dealsQuery(parseDealsQuery('?kind=alone'))).toBe('/deals?kind=alone');
  });
  it('«Χωρίς server» (off by default) leaves out pro parts when on', () => {
    const pro = { ...row('p', 30, 'declared', 1), pro: true };
    expect(names(filterDeals([...rows, pro], all))).toEqual(['c', 'p', 'b', 'a']);
    expect(names(filterDeals([...rows, pro], { ...all, noPro: true }))).toEqual(['c', 'b', 'a']);
  });
  it('sorts by € drop (usual price for confirmed, the stated % for declared) and by price', () => {
    const x = { ...row('x', 10, 'confirmed', 1), price: 900, ref: 1000 }; // 100 €
    const y = { ...row('y', 50, 'declared', 1), price: 150 }; // stated 300 → 150 €
    expect(dropEur(x)).toBe(100);
    expect(dropEur(y)).toBe(150);
    expect(names(filterDeals([x, y], { ...all, sort: 'eur' }))).toEqual(['y', 'x']);
    expect(names(filterDeals([x, y], { ...all, sort: 'cheap' }))).toEqual(['y', 'x']);
  });
  it('a deal saving under HOME_MIN_SAVING euros is not listed', () => {
    const tiny = { ...row('t', 50, 'confirmed', 2), price: 4, ref: 8 }; // saves 4 €
    expect(names(filterDeals([...rows, tiny], all))).toEqual(['c', 'b', 'a']);
  });
  it('biggest drop first, then name', () => {
    expect(names(filterDeals(rows, all))).toEqual(['c', 'b', 'a']);
    expect(names(filterDeals([row('z', 10, 'confirmed', 1), row('y', 10, 'confirmed', 1)], all))).toEqual(['y', 'z']);
  });
});

describe('deals page address', () => {
  it('reads valid values and drops the rest', () => {
    expect(parseDealsQuery('?cat=gpu&min=15&low=1&two=1&kind=declared&sort=eur')).toEqual({ cat: 'gpu', min: 15, lowOnly: true, twoSources: true, kind: 'declared', noPro: false, sort: 'eur' });
    expect(parseDealsQuery('?cat=nope&min=9&kind=x&sort=nope')).toEqual({ cat: null, ...all });
  });
  it('writes only what differs from the defaults, and round-trips', () => {
    expect(dealsQuery({ cat: null, ...all })).toBe('/deals');
    const f = { cat: 'gpu', min: 15, lowOnly: false, twoSources: true, kind: 'confirmed', noPro: true, sort: 'cheap' } as const;
    expect(dealsQuery(f)).toBe('/deals?cat=gpu&min=15&two=1&kind=confirmed&nopro=1&sort=cheap');
    expect(parseDealsQuery(dealsQuery(f).slice('/deals'.length))).toEqual(f);
  });
});

describe('sort «Πιο πρόσφατες»', () => {
  const r = (name: string, pct: number, since: string | null): DealRow => ({ ...row(name, pct, since ? 'confirmed' : 'declared', 1), ...(since && { since }) });
  it('newest start first, then the bigger drop; a row without a start date comes last', () => {
    const list = [r('old', 30, '2026-11-01'), r('new-small', 10, '2026-11-08'), r('none', 50, null), r('new-big', 20, '2026-11-08')];
    expect(names(filterDeals(list, { ...all, sort: 'new' }))).toEqual(['new-big', 'new-small', 'old', 'none']);
  });
  it('?sort=new is read and written back', () => {
    expect(parseDealsQuery('?sort=new').sort).toBe('new');
    expect(dealsQuery({ ...parseDealsQuery('?sort=new'), cat: null })).toContain('sort=new');
  });
});
