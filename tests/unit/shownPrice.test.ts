// A6 / A5 / A4 / A12: what the price filter, the "Cheapest" sort, the low badge and the percentages of a row say; nothing disappears.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { VALUE_HELP } from '../../src/components/catalogue/strings';
import ProductList from '../../src/components/catalogue/ProductList';
import { ProductHeader } from '../../src/components/product/ProductHeader';
import { CATEGORIES } from '../../src/lib/categories';
import { filterCatalogue, sortCatalogue } from '../../src/lib/catalogueFilters';
import { groupModels } from '../../src/lib/data';
import { applyFilters, defaultFilters } from '../../src/lib/filtering';
import { headlinePrice } from '../../src/lib/priceHeadline';
import type { GpuListing, ModelEntry } from '../../src/types';

vi.mock('../../src/components/compare/CompareButton', () => ({ CompareButton: () => null }));
const cfg = CATEGORIES.gpu;
const listing = (id: string, price: number, extra: Partial<GpuListing> = {}): GpuListing => ({
  id, source: 'skroutz', price, title: `Card ${id}`, chip: 'GeForce RTX 5070', brand: 'NVIDIA', vram: 12, partner: 'MSI', url: '', shopCount: 1, scrapedAt: '', ...extra,
} as GpuListing);
const shipped = listing('a', 48, { shipping: 4, total: 52 });

describe('the price filter and the sort read the amount on the card (A6)', () => {
  const f = defaultFilters(cfg.groups);
  it('a product whose price with shipping is over the maximum is out, also when its product price fits', () => {
    expect(filterCatalogue([shipped], { ...f, maxPrice: 50 }, cfg)).toHaveLength(0);
    expect(applyFilters([shipped], { ...f, maxPrice: 50 }, cfg)).toHaveLength(0);
    expect(filterCatalogue([shipped], { ...f, maxPrice: 52 }, cfg)).toHaveLength(1);
    expect(filterCatalogue([shipped], { ...f, minPrice: 50 }, cfg)).toHaveLength(1);
  });
  it('"Cheapest" orders by the amount on the card and keeps every product', () => {
    const sort = { ...f, sort: 'price-asc' as const };
    const other = listing('b', 50, { chip: 'GeForce RTX 5060' });
    expect(sortCatalogue(filterCatalogue([shipped, other], sort, cfg), sort, cfg).map((p) => p.listing.id)).toEqual(['b', 'a']); // 50, then 48 + 4
  });
});

describe('the product page shows the low badge by the same rule as the lists (A5)', () => {
  const model = (l: GpuListing) => groupModels([l], cfg)[0];
  const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const header = (l: GpuListing) => {
    const history = Array.from({ length: 90 }, (_, i) => ({ d: day(90 - i), min: 100, source: 'skroutz' as const }));
    const entry = { listings: [l], history, dips: [], imported: null, tier: null } as unknown as ModelEntry;
    return renderToStaticMarkup(createElement(ProductHeader as never, { cfg, model: model(l), entry, head: headlinePrice([l])!, crumbs: null } as never));
  };
  it('the build mark gives the badge', () => expect(header(listing('a', 97, { lowestSince: day(90) }))).toContain('Χαμηλότερη που έχουμε καταγράψει'));
  it('a price only equal to an earlier low has none (A11: never next to «at the usual price»)', () => expect(header(listing('a', 100))).not.toContain('Χαμηλότερη που έχουμε καταγράψει'));
});

it('every category with «Αξία για τα λεφτά» says what it measures (A12)', () => {
  for (const c of Object.values(CATEGORIES)) expect(!!VALUE_HELP[c.id], c.id).toBe(!!c.value);
});

describe('a deal row says what each percentage compares with (A4)', () => {
  const list = (l: GpuListing, table: boolean) => {
    const products = filterCatalogue([l], defaultFilters(cfg.groups), cfg);
    return renderToStaticMarkup(createElement(ProductList as never, { cfg, products, cards: false, table, chg: { [products[0].familyKey]: -19 }, onReset: () => {} } as never));
  };
  const deal = listing('a', 91, { dealPct: 9, dealRef: 100 });
  it('list: both stay, and next to a deal badge the 30-day one names its base', () => {
    expect(list(deal, false)).toContain('−9%');
    expect(list(deal, false)).toContain('−19%');
    expect(list(deal, false)).toContain('από πριν 30 ημ.');
    expect(list(listing('b', 91), false)).toContain('−19%');
    expect(list(listing('b', 91), false)).not.toContain('από πριν 30 ημ.');
  });
  it('list: next to a Declared badge too', () => {
    const declared = list(listing('a', 91, { drop: 9 }), false);
    expect(declared).toContain('−9%');
    expect(declared).toContain('από πριν 30 ημ.');
  });
  it('table: the column stays and says what it compares with', () => {
    expect(list(deal, true)).toContain('−19%');
    expect(list(deal, true)).toContain('Μεταβολή 30 ημ.');
  });
});
