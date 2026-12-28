// Suspect prices (src/lib/sanity.ts) are shown on the product page with a mark and stay out of everything that reads `listings`.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { UnusualOffers } from '../../src/components/product/UnusualOffers';
import { withDeals } from '../../src/lib/deals';
import { modelChunks, withSuspectLows, type CategoryInput } from '../../src/lib/derive';
import type { BaseListing, History, Latest } from '../../src/types';

vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => 'en' }));

const offer = (id: string, price: number) => ({ id, source: 'skroutz', title: `Arctic P12 ${id}`, url: `https://www.skroutz.gr/s/${id}`, price, chip: 'Arctic P12 120mm', brand: 'Arctic', size: 120, pack: 1, rgb: false, pwm: true, shipping: null, total: null, merchant: null, shopCount: null, scrapedAt: '2026-12-27T10:00:00Z' }) as unknown as BaseListing;
const input = (suspects: BaseListing[]): CategoryInput => ({
  latest: { updatedAt: '2026-12-27T10:00:00Z', sources: {}, listings: [offer('a', 8), offer('b', 9)] } as unknown as Latest,
  history: {}, imported: {}, suspects,
});
const entries = (suspects: BaseListing[]) => modelChunks('fan', input(suspects), '2026-12-27T12:00:00.000Z').flatMap((c) => Object.values(c.models));

describe('suspect offers', () => {
  it('sit beside the model\'s listings, cheapest first, never among them', () => {
    const [e] = entries([offer('z', 900), offer('y', 0.5)]);
    expect(e.listings.map((l) => l.price)).toEqual([8, 9]);
    expect(e.suspects?.map((l) => l.price)).toEqual([0.5, 900]);
    expect(entries([])[0]).not.toHaveProperty('suspects');
  });

  it('their own past daily lows are marked untrusted, never deleted; imported days and other sources stay trusted', () => {
    const history = { k: [
      { d: '2026-12-01', min: 0.5, source: 'skroutz', i: 1 }, { d: '2026-12-02', min: 0.51, source: 'skroutz' }, { d: '2026-12-03', min: 0.5, source: 'bestprice' }, { d: '2026-12-04', min: 8, source: 'skroutz' }, { d: '2026-12-05', min: 0.42, source: 'skroutz' },
    ], other: [{ d: '2026-12-02', min: 0.5, source: 'skroutz' }] } as History;
    const out = withSuspectLows(history, [offer('y', 0.5)], () => 'k');
    expect(out.k.map((p) => p.g)).toEqual([undefined, 1, undefined, undefined, 1]);
    expect(out.k.map((p) => p.min)).toEqual([0.5, 0.51, 0.5, 8, 0.42]);
    expect(out.other).toBe(history.other);
  });

  it('marking their past lows never takes away the "Unusually high price" badge', () => {
    const days = Array.from({ length: 40 }, (_, i) => ({ d: new Date(Date.UTC(2026, 10, 17 + i)).toISOString().slice(0, 10), min: 15.5, source: 'skroutz' as const }));
    const high = (h: History) => withDeals([offer('a', 135.9)], () => 'k', h, {}, '2026-12-27')[0].highRef;
    expect(high({ k: days })).toBe(15.5);
    expect(high(withSuspectLows({ k: days }, [offer('y', 15.54)], () => 'k'))).toBe(15.5);
  });

  it('show with the mark, their price and their own shop link, and no main buy button', () => {
    const html = renderToStaticMarkup(createElement(UnusualOffers, { offers: [offer('y', 0.5)] }));
    expect(html).toContain('Unusual price, check the shop');
    expect(html).toContain('0.50');
    expect(html).toContain('href="https://www.skroutz.gr/s/y"');
    expect(html).not.toContain('ui-btn--primary');
    expect(html).not.toContain('data-offer');
  });
});
