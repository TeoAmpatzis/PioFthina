// The search findings of the QA brief (F1, F3, F4, F6, B11).
import { describe, expect, it } from 'vitest';
import { categoryIntent, closestCategories } from '../../src/lib/categoryIntent';
import { RAM_RULES } from '../../src/lib/categoryRules';
import { defaultFilters, filterModels } from '../../src/lib/filtering';
import { searchedTerm, showsRecent } from '../../src/lib/searchHistory';
import { pickerMatches, prepare, search, type SearchModel } from '../../src/lib/search';
import { isStrong, nearestResults } from '../../src/lib/searchResults';
import type { RamListing } from '../../src/types';

const names = (...n: string[]) => ({ m: n.map((name): SearchModel => [name, 100]), mk: [] });
const index = prepare({
  cats: {
    laptops: names('Lenovo Legion 5 Ryzen 7 RTX 5070 32GB', 'Asus ROG Strix RTX 5070 16GB', 'MSI Katana RTX5070 16GB'),
    gpu: names('RTX 5070 Ti 16GB', 'RTX 5070 12GB'),
    storage: names('Samsung 990 Pro 1TB', 'Kingston NV3 1TB'),
    headphones: names('Samsung Iphone 7 Plus Αθλητικα'),
    ram: { m: [['DDR4 16GB (2×8GB) 6000MHz', 50]], mk: ['Kingston'] },
  },
});

describe('F1: the model itself leads', () => {
  it.each(['rtx 5070', 'RTX5070', '5070'])('%s opens with the graphics card', (q) => {
    const [first] = search(index, q);
    expect(first.cat).toBe('gpu');
    if (q !== '5070') expect(first.hits.map((h) => h.name)).toEqual(['RTX 5070 12GB', 'RTX 5070 Ti 16GB']);
  });
  it('gives the best-match card with or without the space', () => {
    for (const q of ['rtx 5070', 'rtx5070']) expect(isStrong('RTX 5070', q)).toBe(true);
    expect(isStrong('RTX 5070', 'rtx5080')).toBe(false);
    expect(isStrong('RTX 5070', ' ')).toBe(false);
  });
  it('finds a kit typed with x, χ or ×, and a maker typed in Greek', () => {
    for (const q of ['2x8 6000', '2χ8 6000', '2 × 8 6000']) expect(search(index, q).map((g) => g.cat)).toContain('ram');
    expect(search(index, 'κινγκστον').map((g) => g.cat).sort()).toEqual(['ram', 'storage']);
  });
});

describe('F3: greeklish category names', () => {
  it.each([
    ['karta grafikon', '/gpu'],
    ['Kartes grafikwn', '/gpu'],
    ['othoni 27', '/monitor?size=25-27'],
    ['mhtrikh am5', '/mobo?sock=am5'],
    ['trofodotiko 750w', '/psu?watts=750w'],
    ['akoustika', '/headphones'],
    ['psyktra', '/cooler'],
    ['koyti', '/case'],
    ['skliros diskos', '/storage?type=hdd'],
  ])('%s → %s', (q, href) => expect(categoryIntent(q)?.href).toBe(href));
});

describe('F4: nothing found', () => {
  it('stays in the category the query names, the old suggestion second under its own query', () => {
    const near = nearestResults(index, 'iphone samsung ssd 1tb', { cats: {} });
    expect(near.map((n) => [n.q, n.rows.map((r) => r.name)])).toEqual([
      ['samsung ssd 1tb', ['Samsung 990 Pro 1TB']],
      ['iphone samsung', ['Samsung Iphone 7 Plus Αθλητικα']],
    ]);
  });
  it('else drops the last words', () => expect(nearestResults(index, 'legion zzz', { cats: {} }).map((n) => n.q)).toEqual(['legion']));
  it('offers the categories of greeklish words next to an unknown one', () => {
    expect(closestCategories(index, 'karta grafikon zzz')).toEqual(['gpu']);
    expect(closestCategories(index, 'akoustika zzz')).toEqual(['headphones']);
  });
});

describe('B11: the search inside a category', () => {
  const kit = (modules: number, capacity: number, brand: string) =>
    ({ id: `${brand}${modules}-${capacity}`, source: 'skroutz', title: `${brand} Fury`, url: '', price: 100, brand, chip: `DDR5 ${capacity}GB (${modules}×${capacity / modules}GB) 6000MHz`, type: 'DDR5', capacity, modules, speed: 6000, formFactor: 'Desktop' }) as unknown as RamListing;
  const all = [kit(2, 32, 'Kingston'), kit(2, 64, 'Corsair')];
  const found = (query: string) => filterModels(all, { ...defaultFilters(RAM_RULES.groups), segment: 'all', query }, RAM_RULES).map((m) => m.cheapest.brand);
  it.each(['32gb ddr5', 'ddr5 32 gb', '2χ16 6000', '2x16GB 6000', '2×16 6000', 'κινγκστον'])('%s', (q) => expect(found(q)).toEqual(['Kingston']));
  it('loses nothing the old exact-text search found', () => {
    expect(found('6000mhz')).toEqual(['Kingston', 'Corsair']);
    expect(found('2x32gb')).toEqual(['Corsair']);
    for (const q of ['16gb', 'ddr5 16gb']) expect(pickerMatches('DDR5 32GB 2x16GB Fury', q)).toBe(true);
    expect(search(index, '28gb').map((g) => g.cat)).toContain('ram'); // digits of "(2×8GB)" run together, as before
  });
  it('does not glue a model name to the capacity after it', () => {
    expect(pickerMatches('Samsung SN850X Heatsink 2TB', 'sn850x 2tb')).toBe(true);
    expect(pickerMatches('WD Black SN850X 500GB', '500gb')).toBe(true);
    expect(pickerMatches('Ryzen 7 9800X3D', '9800χ3d')).toBe(true);
  });
  it('keeps quantities of other units after an x', () => expect(pickerMatches('Radiator 3x120mm', '120mm')).toBe(true));
});

describe('F6: the field keeps the searched words', () => {
  it('shows the recent searches until the words change', () => {
    expect(showsRecent('', '')).toBe(true);
    expect(showsRecent('ryzen ', 'ryzen')).toBe(true);
    expect(showsRecent('ryzen 7', 'ryzen')).toBe(false);
    expect(showsRecent('ryzen', '')).toBe(false);
  });
  it('on the results page only', () => {
    expect(searchedTerm('/search', '?q=rtx+5070&cat=gpu')).toBe('rtx 5070');
    expect(searchedTerm('/gpu', '?q=rtx')).toBe('');
  });
});
