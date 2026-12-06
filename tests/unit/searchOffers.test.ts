import { describe, expect, it } from 'vitest';
import { searchFile, searchOffersFile } from '../../src/lib/derive';
import { SOURCE_NAMES } from '../../src/lib/sources';

const gpu = (source: string, n: number, chip: string, price: number) => ({
  id: `${source}:${n}`, source, title: `Card ${chip}`, url: `https://x/${n}`, price, shopCount: null, brand: 'NVIDIA', chip, vram: 8, partner: 'Asus', memType: 'GDDR7', scrapedAt: '2026-11-08T00:00:00Z',
});

describe('the search offers file', () => {
  it('has one row per model of the index, in its order, with listings and cheapest price per source', () => {
    const listings = [gpu('skroutz', 1, 'RTX 5060', 400), gpu('skroutz', 2, 'RTX 5060', 380), gpu('shopflix', 3, 'RTX 5060', 390), gpu('bestprice', 4, 'RTX 5070', 600)];
    const all = { gpu: { updatedAt: '2026-11-08T00:00:00Z', sources: {}, listings } } as never;
    const index = searchFile(all, 'b');
    const offers = searchOffersFile(all, 'b');
    const rows = offers.cats.gpu!;
    expect(rows).toHaveLength(index.cats.gpu!.m.length);
    index.cats.gpu!.m.forEach(([name, price], i) => {
      const triples = Array.from({ length: rows[i].length / 3 }, (_, k) => rows[i].slice(k * 3, k * 3 + 3));
      expect(Math.min(...triples.map((t) => t[2]))).toBe(price);
      if (name === 'RTX 5060') expect(triples).toEqual([[SOURCE_NAMES.indexOf('skroutz'), 2, 380], [SOURCE_NAMES.indexOf('shopflix'), 1, 390]]);
      else expect(triples).toEqual([[SOURCE_NAMES.indexOf('bestprice'), 1, 600]]);
    });
  });
});
