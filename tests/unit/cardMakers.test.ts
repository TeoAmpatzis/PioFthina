import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ProductList from '../../src/components/catalogue/ProductList';
import { PSU } from '../../src/lib/categories';

// Reads a browser store (no server snapshot); not under test.
vi.mock('../../src/components/compare/CompareButton', () => ({ CompareButton: () => null }));
const lang = vi.hoisted(() => ({ v: 'en' }));
vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => lang.v }));

const listing = (brand: string, price: number) => ({ id: `skroutz:${price}`, source: 'skroutz', brand, chip: '750W Gold', title: brand, price });
const listings = [listing('NZXT', 80), listing('be quiet!', 90)];
const family = { key: '750w gold atx', chip: '750W Gold', listings, cheapest: listings[0] };
const html = (shown: typeof listings, over: object) =>
  renderToStaticMarkup(createElement(ProductList, {
    cfg: PSU,
    products: shown.map((l) => ({ key: l.id, familyKey: family.key, familySlug: '750w-gold', family, listing: l })),
    cards: true,
    photos: new Set([family.key]),
    onReset: () => {},
    ...over,
  } as never));

describe('list rows of a model that mixes makers', () => {
  it('card: the makers count instead of the cheapest brand, and the photo marked as an example', () => {
    lang.v = 'en';
    const h = html(listings, {});
    expect(h).toContain('<p class="cv-brand">2 makers</p>');
    expect(h).toContain('>Family example photo</span>');
  });
  it('filtered to one maker: its name, the photo still marked', () => {
    lang.v = 'el';
    const h = html(listings.slice(0, 1), {});
    expect(h).toContain('<p class="cv-brand">NZXT</p>');
    expect(h).toContain('>Ενδεικτική φωτογραφία οικογένειας</span>');
  });
  it.each([{ cards: false }, { cards: false, table: true }])('rows and table %o: the count in the specs line, the photo named', (view) => {
    lang.v = 'el';
    const h = html(listings, view);
    expect(h).toMatch(/<p class="catalogue-specs">[^<]*2 κατασκευαστές<\/p>/);
    expect(h).toContain('title="Ενδεικτική φωτογραφία: το μοντέλο έχει προϊόντα από διάφορους κατασκευαστές"');
  });
});
