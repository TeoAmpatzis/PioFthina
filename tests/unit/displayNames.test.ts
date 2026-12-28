import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, CATEGORY_IDS } from '../../src/lib/categories';
import { groupModels } from '../../src/lib/data';
import { knownFilters } from '../../src/lib/filtering';
import { withDisplayNames } from '../../src/lib/displayNames';
import { modelSlug } from '../../src/lib/slug';
import { visibleName } from '../../src/lib/titles';
import type { BaseListing, Category } from '../../src/types';

const listing = (chip: string, more: Record<string, unknown> = {}, price = 100) =>
  ({ id: `x:${chip}:${price}`, source: 'skroutz', title: chip, url: '', price, shopCount: null, brand: chip.split(' ')[0], chip, scrapedAt: '', ...more }) as BaseListing;
const key = (l: BaseListing) => l.chip;
const shown = (cat: string, ls: BaseListing[]) => withDisplayNames(cat, ls, key).map((l) => l.label ?? l.chip);

describe('names as shown (C2, C6, C12, B2)', () => {
  it('"#2" becomes the first thing that tells the siblings apart, in the owner’s order', () => {
    const ls = [
      listing('Lenovo E16 16GB', { panel: 'IPS', colour: 'black' }),
      listing('Lenovo E16 16GB #2', { panel: 'OLED', colour: 'black' }),
      listing('HP 4 G2i', {}),
      listing('HP 4 G2i #2', { layout: 'GR' }),
    ];
    expect(shown('laptops', ls)).toEqual(['Lenovo E16 16GB IPS', 'Lenovo E16 16GB OLED', 'HP 4 G2i', 'HP 4 G2i GR keyboard']);
    expect(withDisplayNames('laptops', ls, key).map((l) => l.chip)).toEqual(ls.map((l) => l.chip)); // keys untouched
  });
  it('a detail every sibling states wins over one only some state', () => {
    const ls = [listing('Acer B 16GB', { panel: 'IPS', colour: 'black' }), listing('Acer B 16GB #2', { colour: 'silver' })];
    expect(shown('laptops', ls)).toEqual(['Acer B 16GB Black', 'Acer B 16GB Silver']);
  });
  it('a code that differs only by a hyphen tells nothing apart', () => {
    const ls = [listing('Apple NANO-TEXTURE', { code: 'NANO-TEXTURE' }), listing('Apple NANOTEXTURE #2', { code: 'NANOTEXTURE', panel: 'IPS' })];
    expect(shown('monitor', ls)).toEqual(['Apple NANO-TEXTURE', 'Apple NANOTEXTURE IPS']);
  });
  it('the one that states no difference keeps its number', () => {
    const ls = [listing('Msi C 16GB', { panel: 'IPS' }), listing('Msi C 16GB #2')];
    expect(shown('laptops', ls)).toEqual(['Msi C 16GB IPS', 'Msi C 16GB #2']);
  });
  it('a number stays when nothing tells them apart, and goes when there is no sibling', () => {
    expect(shown('laptops', [listing('Acer A 16GB', { panel: 'IPS' }), listing('Acer A 16GB #2', { panel: 'IPS' })])).toEqual(['Acer A 16GB', 'Acer A 16GB #2']);
    expect(shown('headphones', [listing('JBL Zone #2')])).toEqual(['JBL Zone']);
  });
  it('Greek words are translated or left out; codes keep their capitals; other words are spelled as usual', () => {
    expect(shown('mouse', [listing('Trust Ziva Μοβ'), listing('Aula F805 7 Πλήκτρα'), listing('Omega Ζ13 με')])).toEqual(['Trust Ziva Purple', 'Aula F805 7 Buttons', 'Omega Z13']);
    const ls = [listing('Asus Gaming One'), listing('Asus Gaming Two'), listing('Asus TUF GAMING B650'), listing('Spacer SPFC-120-WH-GAMING'), listing('Deepcool LE240 V2 (v2)')];
    expect(shown('mobo', ls).slice(2)).toEqual(['Asus TUF Gaming B650', 'Spacer SPFC-120-WH-GAMING', 'Deepcool LE240 V2']);
  });
  it('two products never read the same', () => {
    expect(shown('mouse', [listing('Trust Ziva Πατάκι'), listing('Trust Ziva')])).toEqual(['Trust Ziva Πατάκι', 'Trust Ziva']);
  });
  it('B2: the filter maker is corrected, the brand (saved PCs, keys) is not', () => {
    const [, psu] = withDisplayNames('psu', [listing('Corsair a'), listing('650W Gold', { brand: 'PSU', title: 'PSU Corsair RME 650W' })], key);
    expect(psu).toMatchObject({ brand: 'PSU', maker: 'Corsair' });
  });
});

describe('B2: older filter addresses', () => {
  it('a maker’s old spelling finds the corrected one', () => {
    const ls = withDisplayNames('monitor', [listing('Coolermaster GA271', { brand: 'Coolermaster' }), listing('Dell P2425')], key);
    expect(knownFilters({ extra: { brand: 'coolermaster' } } as never, CATEGORIES.monitor as never, ls as never).extra).toEqual({ brand: 'cooler-master' });
  });
});

describe('names over today’s data', () => {
  const form = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu, '');
  it('no key and no address changes, and no two products of a category newly read the same', { timeout: 120_000 }, () => {
    for (const cat of CATEGORY_IDS as readonly Category[]) {
      const path = `public/data/${cat}/latest.json`;
      if (!existsSync(path)) continue;
      const cfg = CATEGORIES[cat] as unknown as (typeof CATEGORIES)['gpu'];
      const before = groupModels(JSON.parse(readFileSync(path, 'utf8')).listings as never[], cfg);
      const after = groupModels(withDisplayNames(cat, JSON.parse(readFileSync(path, 'utf8')).listings as never[], cfg.modelKey), cfg);
      expect(after.map((m) => [m.key, modelSlug(cat, m)]), cat).toEqual(before.map((m) => [m.key, modelSlug(cat, m)]));
      const same = (models: typeof before) => {
        const n = new Map<string, number>();
        for (const m of models) {
          const name = form(visibleName(cat, m.chip, m.cheapest));
          n.set(name, (n.get(name) ?? 0) + 1);
        }
        return [...n].filter(([, c]) => c > 1).length;
      };
      expect(same(after), cat).toBeLessThanOrEqual(same(before));
    }
  });
});
