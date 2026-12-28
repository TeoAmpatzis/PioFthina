import { describe, expect, it } from 'vitest';
import { prepare } from '../../src/lib/search';
import { makerOptions, namedCategoryUrl, parseSearch, searchResults as run, searchUrl } from '../../src/lib/searchResults';
import type { SearchOffersFile } from '../../src/lib/search';

const index = prepare({ cats: { gpu: { m: Array.from({ length: 31 }, (_, i) => [`Κάρτα RTX 5070 ${i}`, 100 + i, `card-${i}`]), mk: [] }, cpu: { m: [['RTX processor', 50]], mk: [] } } });
// Offers as triples [source index, listings, cheapest price]. First gpu model: skroutz 3 listings from 100 + shopflix 2 from 90;
// the others one skroutz offer at their price; the cpu: 4 bestprice offers from 50.
const offers: SearchOffersFile = { cats: { gpu: Array.from({ length: 31 }, (_, i) => (i === 0 ? [0, 3, 100, 3, 2, 90] : [0, 1, 100 + i])), cpu: [[1, 4, 50]] } };
const searchResults = (i: typeof index, state: ReturnType<typeof parseSearch>, o: SearchOffersFile = offers) => run(i, state, o);
describe('complete family search', () => {
  it('matches accents and token order without suggestion cap', () => {
    expect(searchResults(index, parseSearch('?q=5070+καρτα')).total).toBe(31);
    expect(searchResults(index, parseSearch('?q=καρτα+5070')).total).toBe(31);
  });
  it('filters category and inclusive item price, then sorts stably', () => {
    const result = searchResults(index, parseSearch('?q=rtx&cat=gpu&min=110&max=120&sort=price-desc'));
    expect(result.total).toBe(11);
    expect(result.hits[0].price).toBe(120);
    expect(result.counts.cpu).toBeUndefined();
  });
  it('normalizes invalid bounds, category, sort and page', () => {
    expect(parseSearch('?min=-1&max=no&cat=no&sort=no&page=2.5')).toEqual({ q: '', sort: 'relevance', page: 1 });
    expect(parseSearch('?min=200&max=100').min).toBe(100);
  });
  it('handles empty, long, absent queries and clamps pages', () => {
    expect(searchResults(index, parseSearch('')).total).toBe(0);
    expect(searchResults(index, parseSearch('?q=' + 'x'.repeat(1000))).total).toBe(0);
    expect(searchResults(index, parseSearch('?q=rtx&page=999')).page).toBe(2);
  });
  it('round trips bookmark state', () => {
    const state = parseSearch('?q=RTX+5070&cat=gpu&min=100&sort=price-asc&page=2');
    expect(parseSearch(new URL(searchUrl(state), 'https://builddraft.gr').search)).toEqual(state);
  });
  it('keeps equal-price order stable and category counts independent of selected category', () => {
    const tied = prepare({ cats: { gpu: { m: [['RTX B', 100], ['RTX A', 100]], mk: [] }, cpu: { m: [['RTX CPU', 100]], mk: [] } } });
    const result = searchResults(tied, parseSearch('?q=rtx&cat=gpu&sort=price-asc'));
    expect(result.hits.map((h) => h.name)).toEqual(['RTX B', 'RTX A']);
    expect(result.counts).toEqual({ gpu: 2, cpu: 1 });
  });
  it('counts prices and sources, and a source filter changes the count', () => {
    const all = searchResults(index, parseSearch('?q=rtx'));
    expect(all).toMatchObject({ total: 32, offers: 3 + 2 + 30 + 4, sources: 3 });
    expect(all.sourceCounts).toEqual({ skroutz: 33, bestprice: 4, shopflix: 2 });
    const shopflix = searchResults(index, parseSearch('?q=rtx&source=shopflix'));
    expect(shopflix).toMatchObject({ total: 1, offers: 2, sources: 1 });
    expect(shopflix.hits[0]).toMatchObject({ price: 90, offers: 2, sources: 1 });
    expect(searchResults(index, parseSearch('?q=rtx&source=shopflix&source=bestprice')).offers).toBe(6);
  });
  it('applies price bounds to the price of the chosen sources and keeps categories together', () => {
    expect(searchResults(index, parseSearch('?q=rtx&cat=gpu&source=shopflix&min=95')).total).toBe(0);
    const cats = searchResults(index, parseSearch('?q=rtx&sort=price-asc&page=2')).hits.map((h) => h.cat);
    expect(cats).toEqual([...cats].sort((a, b) => cats.indexOf(a) - cats.indexOf(b)));
    expect(new Set(cats).size).toBe(2);
  });
  it('round trips the source filter and ignores unknown sources', () => {
    const state = parseSearch('?q=rtx&source=shopflix&source=skroutz&source=nope');
    expect(state.sources).toEqual(['skroutz', 'shopflix']);
    expect(searchUrl(state)).toBe('/search?q=rtx&source=skroutz&source=shopflix');
    expect(parseSearch('?q=rtx').sources).toBeUndefined();
  });
});

describe('the «Κατασκευαστής» filter', () => {
  const boards = prepare({ cats: { mobo: { m: [['Gigabyte B850 Eagle', 150], ['Asus B850 Prime', 160], ['Gigabyte B650 Gaming', 120], ['Acer Predator B850', 170], ['Acer B850', 130]], mk: ['Acer', 'Acer Predator', 'Asus', 'Gigabyte'] }, gpu: { m: [['RTX 5070', 600]], mk: ['Asus'] } } });
  const bo: SearchOffersFile = { cats: { mobo: [[0, 1, 150], [0, 1, 160], [0, 1, 120], [0, 1, 170], [0, 1, 130]], gpu: [[0, 1, 600]] } };
  it('names the maker of a row by the longest maker its name starts with, and counts makers with the other filters on', () => {
    const r = searchResults(boards, parseSearch('?q=b850'), bo);
    expect(r.hits.map((h) => h.maker)).toEqual(['Gigabyte', 'Asus', 'Acer Predator', 'Acer']);
    expect(r.makerCounts).toEqual({ Gigabyte: 1, Asus: 1, 'Acer Predator': 1, Acer: 1 });
  });
  it('keeps only the ticked makers, while the counts keep showing every maker', () => {
    const r = searchResults(boards, parseSearch('?q=b850&maker=Asus&maker=Acer'), bo);
    expect(r.hits.map((h) => h.name)).toEqual(['Asus B850 Prime', 'Acer B850']);
    expect(r.makerCounts.Gigabyte).toBe(1);
    expect(r.total).toBe(2);
  });
  it('a category whose names do not start with a maker has no maker rows and no counts', () => {
    const r = searchResults(boards, parseSearch('?q=rtx'), bo);
    expect(r.hits[0].maker).toBeUndefined();
    expect(r.makerCounts).toEqual({});
  });
  it('is read from and written to the address, and round trips', () => {
    const state = parseSearch('?q=b850&maker=Asus&maker=Gigabyte');
    expect(state.makers).toEqual(['Asus', 'Gigabyte']);
    expect(parseSearch(new URL(searchUrl(state), 'https://builddraft.gr').search)).toEqual(state);
    expect(searchUrl(state)).toBe('/search?q=b850&maker=Asus&maker=Gigabyte');
  });
});

describe('«Ψάξε ακριβώς» (exact=1)', () => {
  it('is read and written; absent by default', () => {
    expect(parseSearch('?q=a&exact=1').exact).toBe(true);
    expect(parseSearch('?q=a').exact).toBeUndefined();
    expect(searchUrl(parseSearch('?q=a&exact=1'))).toBe('/search?q=a&exact=1');
  });
});

describe('F5: a category word next to a product', () => {
  it('opens the other words inside that category, only when they find something there', () => {
    expect(namedCategoryUrl(index, 'κάρτα γραφικών 5070', offers)).toBe(searchUrl(parseSearch('?q=5070&cat=gpu')));
    expect(namedCategoryUrl(index, 'οθόνη 5070', offers)).toBeNull();
    expect(namedCategoryUrl(index, 'κάρτα γραφικών', offers)).toBeNull();
    expect(namedCategoryUrl(index, 'zzz', offers)).toBeNull();
  });
});

describe('makerOptions', () => {
  it('lists makers by count, and keeps a ticked maker the other filters left empty (with 0) so it can be unticked', () => {
    expect(makerOptions({ Asus: 3, Acer: 3, MSI: 1 }).map((o) => `${o.value}:${o.count}`)).toEqual(['Acer:3', 'Asus:3', 'MSI:1']);
    expect(makerOptions({ Asus: 3 }, ['Gigabyte']).map((o) => `${o.value}:${o.count}`)).toEqual(['Asus:3', 'Gigabyte:0']);
    expect(makerOptions({}, ['Gigabyte'])).toEqual([{ value: 'Gigabyte', label: 'Gigabyte', count: 0 }]);
  });
});
