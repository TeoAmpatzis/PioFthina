import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PriceBlock } from '../../src/ui/PriceBlock';

const lang = vi.hoisted(() => ({ v: 'en' }));
vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => lang.v }));

const html = (headline: Parameters<typeof PriceBlock>[0]['headline'], dealPct?: number) =>
  renderToStaticMarkup(createElement(PriceBlock, { headline, dealPct }));
const label = (h: string) => /aria-label="([^"]*)"/.exec(h)![1];
const visible = (h: string) => h.replace(/ aria-label="[^"]*"/, '');
const listing = {} as never;

describe('PriceBlock', () => {
  it('total: final price, product price and shipping, deal next to the product price', () => {
    const h = html({ kind: 'total', amount: 515.02, price: 506.02, shipping: 9, listing }, 12);
    expect(visible(h)).toContain('product price');
    expect(visible(h)).toContain('shipping');
    expect(h.indexOf('−12%')).toBeGreaterThan(h.indexOf('product price'));
    expect(label(h)).toContain('final price');
  });
  it('plus: "+ shipping" text and the known minimum', () => {
    const h = html({ kind: 'plus', amount: 500, knownFrom: 512, listing });
    expect(visible(h)).toContain('+ shipping');
    expect(visible(h)).toContain('With known shipping: from');
  });
  it('plus without a known minimum has no such line; free shipping says so', () => {
    expect(visible(html({ kind: 'plus', amount: 500, knownFrom: null, listing }))).not.toContain('With known');
    expect(visible(html({ kind: 'total', amount: 499, price: 499, shipping: 0, listing }))).toContain('free shipping');
  });
  it('simple shape', () => {
    expect(visible(html({ amount: 10, plus: true }))).toContain('+ shipping');
    expect(visible(html({ amount: 10, plus: false }))).not.toContain('shipping');
  });
  it('label carries the discount, in both languages', () => {
    const t = { kind: 'total', amount: 515.02, price: 506.02, shipping: 9, listing } as const;
    expect(label(html(t, 12))).toContain('12% off');
    expect(label(html(t))).not.toContain('off');
    lang.v = 'el';
    try {
      const l = label(html(t, 12));
      expect(l).toContain('τελική τιμή');
      expect(l).toContain('τιμή προϊόντος');
      expect(l).toContain('έκπτωση 12%');
      expect(l).not.toContain('{');
      expect(visible(html({ kind: 'total', amount: 499, price: 499, shipping: 0, listing }))).toContain('δωρεάν μεταφορικά');
      expect(visible(html({ kind: 'plus', amount: 500, knownFrom: 512, listing }))).toContain('Με γνωστά μεταφορικά: από');
    } finally {
      lang.v = 'en';
    }
  });
});
