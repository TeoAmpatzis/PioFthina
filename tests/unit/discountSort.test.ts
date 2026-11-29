// "Biggest drop" without Confirmed deals (owner 2026-11-29): hidden, kept with a note when the address chose it.
import { describe, expect, it } from 'vitest';
import { anyDealIn, discountSort } from '../../src/lib/catalogueFilters';

describe('discountSort', () => {
  it('a category with deals shows it', () => {
    expect(discountSort(true, 'model')).toBe('shown');
    expect(discountSort(true, 'discount')).toBe('shown');
  });
  it('a category with no Confirmed deal has no option', () => {
    expect(discountSort(false, 'model')).toBe('hidden');
    expect(discountSort(false, 'price-asc')).toBe('hidden');
  });
  it('?sort=discount keeps the option, with the "no confirmed drops yet" note', () => {
    expect(discountSort(false, 'discount')).toBe('note');
  });
});

describe('anyDealIn: workstation / server rows do not count while hidden', () => {
  const cfg = { segments: {}, isPro: (l: { pro?: boolean }) => !!l.pro } as never;
  const rows = [{ pro: true, dealPct: 30 }, { pro: false }] as never[];
  it('only a pro row has a deal: counts under "all" and "pro", not under "main"', () => {
    expect(anyDealIn(rows, 'all', cfg)).toBe(true);
    expect(anyDealIn(rows, 'pro', cfg)).toBe(true);
    expect(anyDealIn(rows, 'main', cfg)).toBe(false);
  });
  it('a main row with a deal counts under "main"', () => {
    expect(anyDealIn([{ pro: false, dealPct: 12 }] as never[], 'main', cfg)).toBe(true);
  });
  it('a category without segments counts every deal', () => {
    expect(anyDealIn(rows, 'main', { isPro: () => true } as never)).toBe(true);
  });
});
