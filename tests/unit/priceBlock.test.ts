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
  it('plus: "+ shipping" text and nothing about another offer', () => {
    const h = html({ kind: 'plus', amount: 500, listing });
    expect(visible(h)).toContain('+ shipping');
    expect(visible(h)).not.toContain('known shipping');
  });
  it('free shipping says so', () => {
    expect(visible(html({ kind: 'total', amount: 499, price: 499, shipping: 0, listing }))).toContain('free shipping');
  });
  // A11: with free shipping the final price is the product price, so it is written once; the discount stays.
  it('free shipping does not print the price twice and keeps the discount', () => {
    const h = html({ kind: 'total', amount: 140.9, price: 140.9, shipping: 0, listing }, 27);
    expect(visible(h).split('140.90')).toHaveLength(2);
    expect(label(h).split('140.90')).toHaveLength(2);
    expect(visible(h)).not.toContain('product price');
    expect(h.indexOf('−27%')).toBeGreaterThan(h.indexOf('free shipping'));
    expect(label(h)).toContain('27% off');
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
      expect(visible(html({ kind: 'plus', amount: 500, listing }))).not.toContain('Με γνωστά');
    } finally {
      lang.v = 'en';
    }
  });
});
