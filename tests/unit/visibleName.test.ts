// C2: different products never read the same — the type (memory: desktop / laptop / server, power supply form factor,
// drive HDD / SSD) is part of the visible name, and only of it: keys and addresses stay.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ProductList from '../../src/components/catalogue/ProductList';
import { ProductHeader } from '../../src/components/product/ProductHeader';
import { CATEGORIES, type CategoryConfig } from '../../src/lib/categories';
import { catalogueProducts } from '../../src/lib/catalogueProducts';
import { groupModels } from '../../src/lib/data';
import { modelChunks, searchFile } from '../../src/lib/derive';
import { headlinePrice } from '../../src/lib/priceHeadline';
import { productPages } from '../../src/lib/staticPages';
import { visibleName } from '../../src/lib/titles';
import type { BaseListing, Category, Latest } from '../../src/types';

// Reads a browser store (no server snapshot); not under test.
vi.mock('../../src/components/compare/CompareButton', () => ({ CompareButton: () => null }));
const shownLang = vi.hoisted(() => ({ v: 'el' }));
vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => shownLang.v }));

const BUILT = '2026-12-27T00:00:00.000Z';
const cfgOf = (c: Category) => CATEGORIES[c] as unknown as CategoryConfig<BaseListing>;
const listing = (id: string, extra: object) =>
  ({ id, source: 'skroutz', title: id, url: `https://x/${id}`, price: 50, shopCount: 1, brand: 'Acme', scrapedAt: BUILT, ...extra }) as unknown as BaseListing;

const CASES: { cat: Category; rows: object[]; names: string[]; keys: string[]; slugs: string[] }[] = [
  {
    cat: 'ram',
    rows: ['Desktop', 'Laptop', 'Server'].map((formFactor) => ({ chip: 'DDR4 8GB (1×8GB) 3200MHz', formFactor, type: 'DDR4', speed: 3200, capacity: 8, modules: 1, cas: null })),
    names: ['DDR4 8GB (1×8GB) 3200MHz Desktop', 'DDR4 8GB (1×8GB) 3200MHz Laptop', 'DDR4 8GB (1×8GB) 3200MHz Server'],
    keys: ['Desktop', 'Laptop', 'Server'].map((f) => `DDR4 8GB (1×8GB) 3200MHz ${f}`),
    slugs: ['desktop', 'laptop', 'server'].map((f) => `ddr4-8gb-1x8gb-3200mhz-${f}`),
  },
  {
    cat: 'psu',
    rows: ['ATX', 'SFX'].map((formFactor) => ({ chip: '300W Bronze', formFactor, watts: 300, efficiency: 'Bronze', modular: null })),
    names: ['300W Bronze ATX', '300W Bronze SFX'],
    keys: ['300W Bronze ATX', '300W Bronze SFX'],
    slugs: ['300w-bronze-atx', '300w-bronze-sfx'],
  },
  {
    cat: 'storage',
    rows: ['HDD', 'SSD'].map((media) => ({ chip: 'WD Blue 1TB', media, capacity: 1000, formFactor: null, tier: 'Consumer' })),
    names: ['WD Blue 1TB HDD', 'WD Blue 1TB SSD'],
    keys: ['wdblue1tbhdd', 'wdblue1tbssd'],
    slugs: ['wd-blue-1tb-hdd', 'wd-blue-1tb-ssd'],
  },
];

describe('visibleName', () => {
  it('does not repeat a type the name already says, and guesses none', () => {
    expect(visibleName('storage', 'Samsung 990 Pro SSD 1TB', { media: 'SSD' })).toBe('Samsung 990 Pro SSD 1TB');
    expect(visibleName('psu', 'Be Quiet SFX-L Power 600W', { formFactor: 'SFX' })).toBe('Be Quiet SFX-L Power 600W');
    expect(visibleName('ram', 'Kit SODIMM 8GB', { formFactor: 'Laptop' })).toBe('Kit SODIMM 8GB');
    expect(visibleName('ram', visibleName('ram', 'DDR4 8GB', { formFactor: 'Server' }), { formFactor: 'Server' })).toBe('DDR4 8GB Server');
    expect(visibleName('ram', 'DDR4 8GB', {})).toBe('DDR4 8GB');
    expect(visibleName('mobo', 'Asus Prime B650', { formFactor: 'ATX' })).toBe('Asus Prime B650');
  });

  for (const { cat, rows, names, keys, slugs } of CASES) {
    const ls = rows.map((r, i) => listing(`${cat}${i}`, r));
    const latest = { updatedAt: BUILT, sources: {}, listings: ls } as unknown as Latest;
    const chunks = modelChunks(cat, { latest, history: {}, imported: {} }, BUILT);
    const entries = chunks.flatMap((c) => Object.values(c.models)).sort((a, b) => a.key.localeCompare(b.key));

    it(`${cat}: product pages, their static titles and the search say the type; keys and slugs stay`, () => {
      expect(entries.map((e) => e.chip)).toEqual(names);
      expect(entries.map((e) => e.key)).toEqual(keys);
      expect(entries.map((e) => e.slug)).toEqual(slugs);
      const html =
        '<title>t</title><meta name="description" content=""><meta property="og:url" content=""><meta property="og:title" content=""><meta name="twitter:title" content=""><meta property="og:description" content=""><meta name="twitter:description" content=""></head><body><div id="root"></div></body>';
      for (const [, page] of productPages(html, cat, chunks)) expect(names.some((n) => page.includes(`<title>${n} — `))).toBe(true);
      const found = searchFile({ [cat]: latest }, BUILT).cats[cat]!.m;
      expect(found.map((m) => m[0]).sort()).toEqual(names);
    });

    it(`${cat}: the product page heading says the type`, () => {
      const cfg = cfgOf(cat);
      const headings = entries.map((entry) => {
        const model = groupModels(entry.listings, { ...cfg, modelKey: () => entry.key })[0];
        const out = renderToStaticMarkup(createElement(ProductHeader, { cfg, model, entry, photo: false, head: headlinePrice(model.listings)!, crumbs: null }));
        return /<h1[^>]*>(.*?)<\/h1>/.exec(out)![1].replace(/<[^>]+>/g, '');
      });
      expect(headings).toEqual(names);
    });

    it(`${cat}: the cards say the type in Greek and English`, () => {
      const cfg = cfgOf(cat);
      const products = groupModels(ls, cfg).flatMap((family) => catalogueProducts(cat, [family]).map((p) => ({ ...p, family })));
      for (const lang of ['el', 'en']) {
        shownLang.v = lang;
        const out = renderToStaticMarkup(createElement(ProductList, { cfg, products, cards: true, onReset: () => {} } as never));
        for (const n of names) expect(out).toContain(`>${n}</a>`);
      }
    });
  }
});
