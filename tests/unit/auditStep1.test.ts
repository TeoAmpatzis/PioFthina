// Regression tests for the 2026-11-10 audit (docs/audits/full-system-audit): P2-001, P2-002.
import { describe, expect, it } from 'vitest';
import { saleOf } from '../../src/lib/data';
import { HOME_MAX_DROP, homeFile } from '../../src/lib/homeFile';
import type { BuilderFiles } from '../../src/lib/derive';
import type { AutoFile, BaseListing, Latest, ModelChunk, ModelEntry } from '../../src/types';

describe('P2-001: a deal of exactly 7% is shown', () => {
  const at = (price: number) => ({ source: 'skroutz', price, dealPct: 7, dealRef: 100 }) as BaseListing;
  it('93 against 100 is a deal, 93.01 is not, a dearer offer of the model is not', () => {
    expect(saleOf([], at(93))).toEqual({ pct: 7, source: 'skroutz', reference: 100 });
    expect(saleOf([], at(93.01))).toBeNull();
    expect(saleOf([], at(99))).toBeNull();
  });
  it('the real case of the audit: 339.58 against 366.14', () => {
    expect(saleOf([], { source: 'skroutz', price: 339.58, dealPct: 7, dealRef: 366.14 } as BaseListing)?.pct).toBe(7);
  });
});

describe('P2-002: the homepage leaves out implausible drops', () => {
  const now = Date.parse('2026-11-04T12:00:00Z');
  const at = new Date(now).toISOString();
  const auto = { v: 1, builtAt: at, grid: { from: 700, to: 2500, step: 50 }, slots: [], keys: [], builds: [], uses: {}, min: {} } as unknown as AutoFile;
  const feed = (price: number) => {
    const listing = { id: 'one', source: 'skroutz', price, title: 'Product', chip: 'Family', scrapedAt: at, shipping: null, dealPct: 100 - price, dealRef: 100 } as BaseListing;
    const latest = { updatedAt: at, sources: { skroutz: { count: 1, ok: true, updatedAt: at } }, listings: [listing] } as Latest;
    const other = { ...listing, id: 'two', source: 'bestprice', price: 2 * price } as BaseListing; // confirms the price
    const entry = { key: 'family', slug: 'family', chip: 'Family', listings: [listing, other], history: [] as ModelEntry['history'] } as ModelEntry;
    const chunks = [{ v: 1, builtAt: at, sources: {}, models: { family: entry } }] as ModelChunk[];
    return homeFile({ gpu: latest }, { gpu: chunks }, auto, {} as BuilderFiles['slots'], at);
  };
  it(`a ${HOME_MAX_DROP}% drop is listed, a larger one is not (the category tile reads the listed deals)`, () => {
    expect(feed(100 - HOME_MAX_DROP).deals).toHaveLength(1);
    for (const price of [100 - HOME_MAX_DROP - 2, 2]) expect(feed(price).deals).toEqual([]);
  });
});
