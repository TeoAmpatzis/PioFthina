// "Biggest drop" without Confirmed deals (owner 2026-11-29): hidden, kept with a note when the address chose it.
import { describe, expect, it } from 'vitest';
import { discountSort } from '../../src/lib/catalogueFilters';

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
