// tests/unit/priceHeadline.test.ts — decision 10 (owner 2026-11-17)
import { describe, expect, it } from 'vitest';
import { headlinePrice } from '../../src/lib/priceHeadline';
import type { BaseListing } from '../../src/types';

let n = 0;
const offer = (price: number, shipping: number | null): BaseListing => ({
  id: `skroutz:${++n}`, source: 'skroutz', title: `Card ${n}`, url: `https://example.test/${n}`, price, shopCount: 1,
  brand: 'NVIDIA', chip: 'RTX 5070', scrapedAt: '2026-11-17T10:00:00+00:00',
  shipping, total: shipping == null ? null : price + shipping, merchant: shipping == null ? null : 'Shop',
});

describe('headlinePrice', () => {
  it('no offers: nothing to show', () => {
    expect(headlinePrice([])).toBeNull();
  });
  it('cheapest product price with known shipping: its final price', () => {
    const h = headlinePrice([offer(520, 0), offer(506.02, 9)]);
    expect(h).toMatchObject({ kind: 'total', price: 506.02, shipping: 9 });
    expect(h!.amount).toBeCloseTo(515.02, 2);
  });
  it('Review Focus 1: cheapest product price wins even when another offer costs less in total', () => {
    const h = headlinePrice([offer(510, 0), offer(506.02, 9)]);
    expect(h).toMatchObject({ kind: 'total', price: 506.02 });
    expect(h!.amount).toBeCloseTo(515.02, 2);
  });
  it('cheapest has unknown shipping: product price + shipping, and no figure of another offer', () => {
    const h = headlinePrice([offer(500, null), offer(506.02, 9), offer(512, 0)]);
    expect(h).toEqual({ kind: 'plus', amount: 500, listing: expect.objectContaining({ price: 500 }) });
  });
  it('QA audit #6: a 9.51 offer with unknown shipping is never paired with a 33.70 total of another offer', () => {
    const h = headlinePrice([offer(9.51, null), offer(30, 3.7)]);
    expect(JSON.stringify(h)).not.toContain('33.7');
    expect(h).toEqual(expect.objectContaining({ kind: 'plus', amount: 9.51 }));
  });
  it('free shipping counts as known', () => {
    expect(headlinePrice([offer(499, 0)])).toMatchObject({ kind: 'total', amount: 499, shipping: 0 });
  });
});
