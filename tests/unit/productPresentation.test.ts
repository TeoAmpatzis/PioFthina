import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CATEGORIES, type CategoryConfig } from '../../src/lib/categories';
import { groupModels, ownTotal } from '../../src/lib/data';
import type { BaseListing, ModelEntry } from '../../src/types';
import { headlinePrice } from '../../src/lib/priceHeadline';
import { questions } from '../../src/components/product/Faq';
import { ProductHeader } from '../../src/components/product/ProductHeader';
import { PriceHistory } from '../../src/components/product/PriceHistory';
import { BuildFitSection } from '../../src/components/product/BuildFit';
import type { ModelFit } from '../../src/components/product/fitUi';

vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => 'en' }));

const listing = { id: 'selected', source: 'skroutz', title: 'Exact long card', chip: 'RTX 5070', brand: 'NVIDIA', vram: 12, price: 650, shipping: null, total: null, merchant: null, url: 'https://www.skroutz.gr/s/selected', scrapedAt: '2026-11-04T00:00:00Z', shopCount: null } as BaseListing;
const cfg = CATEGORIES.gpu as unknown as CategoryConfig<BaseListing>;
const model = groupModels([ownTotal(listing)], cfg)[0];

describe('product evidence presentation', () => {
  it('does not claim a fit verdict for a selected listing excluded from the builder', () => {
    const fit = { stored: { parts: {} }, main: { key: 'unsupported', offered: false }, status: 'ready', build: [{}], missing: [], unchecked: [], cands: [], candidate: () => ({ offered: false }), view: () => ({ state: 'fits', findings: [], notes: [] }), action: () => ({ kind: 'add' }) } as unknown as ModelFit;
    const html = renderToStaticMarkup(createElement(BuildFitSection, { fit, slot: 'gpu', add: () => {}, selection: { source: 'skroutz', id: 'selected' } }));
    expect(html).toContain('Not offered in the PC Builder');
    expect(html).not.toContain('>Fits<');
    expect(html).not.toContain('Checked against your build');
  });
  it('names family imagery even when only one selected listing feeds its specifications', () => {
    const entry = { chip: 'RTX 5070', slug: 'rtx-5070', listings: [listing], history: [], dips: [], imported: null } as unknown as ModelEntry;
    const html = renderToStaticMarkup(createElement(ProductHeader, { cfg, model: { ...model, chip: listing.title }, entry, photo: true, head: headlinePrice([listing])!, crumbs: null }));
    expect(html).toContain('Family example photo');
    expect(html).toContain('href="https://www.skroutz.gr/s/selected"');
    expect(html).toContain('+ shipping'); // decision 10: the product price with "+ shipping" when shipping is unknown
    expect(html).not.toContain('free shipping');
  });

  it('an unusually high price never says "below the usual price": header pill, FAQ answer, history card', () => {
    const day = (n: number) => new Date(Date.UTC(2026, 9, 17) - (40 - n) * 864e5).toISOString().slice(0, 10);
    const page = (l: BaseListing) => {
      const history = Array.from({ length: 41 }, (_, n) => ({ d: day(n), min: n === 40 ? l.price : 940, source: 'skroutz' }));
      const entry = { chip: 'RTX 5070', slug: 'rtx-5070', listings: [l], history, dips: [], imported: null } as unknown as ModelEntry;
      return {
        header: renderToStaticMarkup(createElement(ProductHeader, { cfg, model: groupModels([ownTotal(l)], cfg)[0], entry, photo: false, head: headlinePrice([l])!, crumbs: null })),
        faq: questions('gpu', entry, 'en').map(([, a]) => a.en).join('\n'),
        history: renderToStaticMarkup(createElement(PriceHistory, { cat: 'gpu', entry })),
      };
    };
    const below = /31% below the usual price/;
    const plain = page(listing);
    for (const html of Object.values(plain)) expect(html).toMatch(below);
    const high = page({ ...listing, highRef: 200 });
    for (const html of Object.values(high)) expect(html).not.toMatch(below);
    expect(high.header).toContain('Unusually high price');
    expect(high.header).not.toContain('data-usual');
    expect(high.history).toContain('€940.00'); // the usual price figure stays
    expect(page({ ...listing, lowRef: 9000 }).header).toMatch(/data-low.*Unusual price, check the shop.*€9,000\.00/);
    for (const html of Object.values(page({ ...listing, lowRef: 9000 }))) expect(html).not.toMatch(/(below|above|at) the usual price\b(?! \(about)/i);
    // "above" agrees with the mark: it stays everywhere
    for (const html of Object.values(page({ ...listing, price: 1034, highRef: 200 }))) expect(html).toContain('10% above the usual price');
  });

  it("a supply whose maker's watts differ says so by the price; others say nothing there", () => {
    const psu = (over: object) => {
      const l = { ...listing, id: 'p', title: 'Armaggeddon Voltron Bronze 300FX 600W 80 Plus Bronze', brand: 'Armaggeddon', chip: '600W Bronze', watts: 600, efficiency: 'Bronze', formFactor: 'ATX', price: 24, ...over } as unknown as BaseListing;
      const c = CATEGORIES.psu as unknown as CategoryConfig<BaseListing>;
      const entry = { chip: '600W Bronze', slug: '600w-bronze-atx', listings: [l], history: [], dips: [], imported: null } as unknown as ModelEntry;
      return renderToStaticMarkup(createElement(ProductHeader, { cfg: c, model: groupModels([ownTotal(l)], c)[0], entry, photo: false, head: headlinePrice([l])!, crumbs: null }));
    };
    expect(psu({ ratedW: 300 })).toMatch(/data-psu-power[^>]*>The manufacturer states a rated power of 300 W/);
    expect(psu({ lowestW: 500 })).toMatch(/data-psu-power[^>]*>The sources disagree about its power\. We count the lowest figure, 500 W/);
    expect(psu({ title: 'Corsair CX600 600W 80 Plus Bronze', brand: 'Corsair' })).not.toContain('data-psu-power');
  });

  it('identifies history and its median as family evidence rather than selected-product prices', () => {
    const entry = { chip: 'RTX 5070', listings: [], history: [], imported: null } as unknown as ModelEntry;
    const html = renderToStaticMarkup(createElement(PriceHistory, { cat: 'gpu', entry }));
    expect(html).toContain('Price history'); // A2-9 (V4 board title: «Ιστορικό τιμής»)
    expect(html).toContain('not the selected listing');
    expect(html).toContain('without shipping');
  });

  it('offers only the ranges the history reaches', () => {
    const day = (n: number) => new Date(Date.UTC(2026, 9, 17) - (99 - n) * 864e5).toISOString().slice(0, 10);
    const history = Array.from({ length: 100 }, (_, n) => ({ d: day(n), min: 650, source: 'skroutz' }));
    const entry = { chip: 'RTX 5070', listings: [], history, dips: [], imported: null } as unknown as ModelEntry;
    const html = renderToStaticMarkup(createElement(PriceHistory, { cat: 'gpu', entry }));
    expect(html).toContain('data-range="180"'); // 100 days: 6 months, 3 months and 1 month; not a year
    expect(html).toContain('data-range="90"');
    expect(html).toContain('data-range="30"');
    expect(html).not.toContain('data-range="365"');
    expect(html).toMatch(/aria-pressed="true"[^>]*data-range="180"/); // the longest one is the pressed default
  });
});

