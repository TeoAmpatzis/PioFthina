// V4 product page: the offers accordion's versions (src/components/product/offerGroups.ts).
import { describe, expect, it } from 'vitest';
import { groupFrom, makerChips, offerGroups } from '../../src/components/product/offerGroups';
import { headlinePrice } from '../../src/lib/priceHeadline';
import { sortOffers } from '../../src/lib/offers';
import type { BaseListing } from '../../src/types';

let n = 0;
const offer = (price: number, extra: Record<string, unknown> = {}, title = 'X'): BaseListing =>
  ({ id: `bestprice:${n++}`, source: 'bestprice', title, url: '', price, shopCount: 1, brand: 'B', chip: 'C', scrapedAt: '', ...extra }) as BaseListing;

describe('offerGroups', () => {
  it('graphics cards by card maker, in the offers\' order, lengths smallest first, tags from titles', () => {
    const offers = [
      offer(100, { partner: 'Zotac', lengthMm: 220 }, 'Zotac RTX 5060 Twin Edge OC White'),
      offer(110, { partner: 'MSI', lengthMm: 145 }, 'MSI RTX 5060 Inspire ITX OC'),
      offer(120, { partner: 'Zotac', lengthMm: 197 }, 'Zotac RTX 5060 Solo White'),
      offer(130, { partner: 'Gigabyte', lengthMm: null }, 'Gigabyte RTX 5060 OC Low Profile'),
    ];
    const g = offerGroups('gpu', offers);
    expect(g.map((x) => x.key)).toEqual(['Zotac', 'MSI', 'Gigabyte']);
    expect(g[0].offers).toEqual([offers[0], offers[2]]); // the first row's first offer is the cheapest
    expect(g[0].col3).toEqual([197, 220]);
    expect(g[0]).toMatchObject({ white: true, lowProfile: false, itx: false });
    expect(g[1]).toMatchObject({ itx: true, white: false });
    expect(g[2]).toMatchObject({ lowProfile: true, col3: [] });
    // a tag needs every offer of the group: one white card among black ones does not make the maker a white version
    expect(offerGroups('gpu', [offers[0], offer(125, { partner: 'Zotac' }, 'Zotac RTX 5060 Twin Edge')])[0].white).toBe(false);
  });

  it('processors by Box / Tray; an unstated packaging is its own row (key null)', () => {
    const g = offerGroups('cpu', [offer(1, { packaging: 'Tray', socket: 'AM5' }), offer(2, { packaging: 'Box', socket: 'AM5' }), offer(3, { packaging: null })]);
    expect(g.map((x) => x.key)).toEqual(['Tray', 'Box', null]);
    expect(g[0].col3).toEqual(['AM5']);
  });

  it('mice by colour only when the offers name two or more; else by maker (one row)', () => {
    expect(offerGroups('mouse', [offer(1, { colour: 'black' }), offer(2, { colour: 'white' }), offer(3, { colour: 'black' })]).map((x) => [x.key, x.offers.length])).toEqual([
      ['black', 2],
      ['white', 1],
    ]);
    expect(offerGroups('mouse', [offer(1, { colour: 'black' }), offer(2, { colour: 'black' })]).map((x) => x.key)).toEqual(['B']);
  });

  it('PSUs and RAM by maker with their cable / CL column; a case is one row', () => {
    const psu = offerGroups('psu', [offer(1, { brand: 'Corsair', modular: 'Full' }), offer(2, { brand: 'Seasonic', modular: null }), offer(3, { brand: 'Corsair', modular: 'Semi' })]);
    expect(psu.map((x) => [x.key, x.col3])).toEqual([
      ['Corsair', ['Full', 'Semi']],
      ['Seasonic', []],
    ]);
    expect(offerGroups('ram', [offer(1, { brand: 'Kingston', cas: 36 }), offer(2, { brand: 'Kingston', cas: 30 })])[0].col3).toEqual([30, 36]);
    expect(offerGroups('case', [offer(1, { brand: 'Lian Li' }), offer(2, { brand: 'Lian Li' })])).toHaveLength(1);
  });
});

describe('makerChips', () => {
  const gpu = (partner: string | null) => offer(100, { partner });
  it('lists the makers in group order when a maker field splits 3 or more groups', () => {
    const g = offerGroups('gpu', [gpu('Zotac'), gpu('MSI'), gpu('Zotac'), gpu('Gigabyte')]);
    expect(makerChips('partner', g)).toEqual(['Zotac', 'MSI', 'Gigabyte']);
  });
  it('gives none for 2 groups, an unstated maker, or versions that are not makers', () => {
    expect(makerChips('partner', offerGroups('gpu', [gpu('Zotac'), gpu('MSI')]))).toBeNull();
    expect(makerChips('partner', offerGroups('gpu', [gpu('Zotac'), gpu('MSI'), gpu(null)]))).toBeNull();
    const cpu = offerGroups('cpu', [offer(1, { packaging: 'Box' }), offer(2, { packaging: 'Tray' }), offer(3, { packaging: null })]);
    expect(makerChips('packaging', cpu)).toBeNull();
  });
});

// A9: header, a version's «Από» and its first offer come from one rule (lib/priceHeadline), switch on and off.
describe('groupFrom', () => {
  const offers = sortOffers([
    offer(380.07, { packaging: 'Box' }),
    offer(414.9, { packaging: 'Box', shipping: 0, total: 414.9 }),
    offer(390, { packaging: 'Tray', shipping: 5, total: 395 }),
  ]);
  const groups = offerGroups('cpu', offers);

  it('is the first offer of the version, never a dearer one whose shipping is known', () => {
    expect(groupFrom(groups[0].offers, true)).toMatchObject({ amount: 380.07, plus: true, listing: { id: groups[0].offers[0].id } });
    expect(groupFrom(groups[0].offers, false)).toMatchObject({ amount: 380.07, plus: false });
    expect(groupFrom(groups[1].offers, true)).toMatchObject({ amount: 395, plus: false });
    expect(groupFrom(groups[1].offers, false)).toMatchObject({ amount: 390, plus: false });
  });

  it('the first version says the header\'s price', () => {
    expect(groupFrom(groups[0].offers, true).amount).toBe(headlinePrice(offers)!.amount);
  });
});
