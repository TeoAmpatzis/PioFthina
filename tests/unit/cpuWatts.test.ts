// QA B10 / B13: a CPU's base and max power are two figures, both from the maker's page, never mixed with the shops' TDP.
import { describe, expect, it } from 'vitest';
import { productSpecs } from '../../src/components/catalogue/specs';
import { keySpecs } from '../../src/components/product/keySpecs';
import { CATEGORIES, type CategoryConfig } from '../../src/lib/categories';
import { filterCatalogue, numericValue } from '../../src/lib/catalogueFilters';
import { buildTable } from '../../src/lib/compare/table';
import { groupModels } from '../../src/lib/data';
import { defaultFilters } from '../../src/lib/filtering';
import type { BaseListing, CpuListing } from '../../src/types';
import { specGroups } from '../../src/ui/specGroups';

const cpu = (chip: string, tdp: number | null = null) =>
  ({ id: `skroutz:${chip}`, source: 'skroutz', title: chip, url: 'u', price: 100, shopCount: 1, scrapedAt: '2026-12-27', shipping: null, total: null, merchant: null,
    brand: /^(Ryzen|EPYC)/.test(chip) ? 'AMD' : 'Intel', chip, cores: 6, socket: 'LGA1700', packaging: 'Tray', igpu: false, tdp }) as CpuListing;
const I5 = cpu('Core i5-14400F', 148); // the shops state its turbo figure
const POWER = (l: CpuListing, lang: 'el' | 'en' = 'en') => specGroups('cpu', [l], lang).find((g) => g.id === 'power')?.items;

describe('CPU power: base and max shown apart', () => {
  it('product specs: the maker\'s two figures, not the shops\' mixed TDP', () => {
    expect(POWER(I5)).toEqual([{ label: 'Base power (TDP)', value: '65 W' }, { label: 'Max power (turbo)', value: '148 W' }]);
    expect(POWER(I5, 'el')!.map((i) => i.label)).toEqual(['Βασική ισχύς (TDP)', 'Μέγιστη ισχύς (turbo)']);
  });
  it('a chip without a shop TDP still has both (i5-14600K)', () => expect(POWER(cpu('Core i5-14600K'))!.map((i) => i.value)).toEqual(['125 W', '181 W']));
  it('older Intel chips take the base their page states (i5-4460, G6400T)', () => expect([POWER(cpu('Core i5-4460'))![0].value, POWER(cpu('Pentium G6400T'))![0].value]).toEqual(['84 W', '35 W']));
  it('AMD publishes no max: only the base', () => expect(POWER(cpu('Ryzen 5 7600', 65))).toEqual([{ label: 'Base power (TDP)', value: '65 W' }]));
  it('an older Intel chip has only the "TDP" of its page: a base, never a max', () => expect(POWER(cpu('Core i5-10600K', 182))).toEqual([{ label: 'Base power (TDP)', value: '125 W' }]));
  it('no maker figure: the shops\' TDP under its own label; nothing at all: no row', () => {
    expect(POWER(cpu('Xeon E-2414', 55))).toEqual([{ label: 'TDP (from shops)', value: '55 W' }]);
    expect(POWER(cpu('Xeon E-2414'))).toBeUndefined();
  });
  it('key chips carry both labels', () => {
    const cfg = CATEGORIES.cpu as unknown as CategoryConfig<BaseListing>;
    const chips = keySpecs(cfg, groupModels([I5] as BaseListing[], cfg)[0], 'en').map((s) => [s.label, s.value]);
    expect(chips).toContainEqual(['Base power (TDP)', '65 W']);
    expect(chips).toContainEqual(['Max power (turbo)', '148 W']);
  });
  it('compare: like with like, a figure AMD does not publish stays "not stated"', () => {
    const items = [I5, cpu('Ryzen 5 7600', 65)].map((l) => ({ ref: { cat: 'cpu' as const, slug: l.chip }, listings: [l] }));
    const row = (label: string) => buildTable('cpu', items, 'en').rows.find((r) => r.label === label);
    expect(row('Base power (TDP)')).toMatchObject({ values: ['65 W', '65 W'], status: 'same' });
    expect(row('Max power (turbo)')).toMatchObject({ values: ['148 W', null], status: 'partial' });
    expect(row('TDP')).toBeUndefined();
  });
  it('catalogue line names each figure', () => {
    const line = (l: CpuListing, lang: 'el' | 'en') => productSpecs('cpu', l, lang)[3].value;
    expect(line(I5, 'en')).toBe('65 W base / 148 W max');
    expect(line(I5, 'el')).toBe('65 W βασική / 148 W μέγιστη');
    expect(line(cpu('Ryzen 5 7600'), 'en')).toBe('65 W base');
    expect(line(cpu('Xeon E-2414', 55), 'en')).toBe('55 W TDP');
    expect(line(cpu('Xeon E-2414'), 'en')).toBeNull();
  });
  it('the range filter reads the base power, the shops\' TDP only without a maker figure', () => {
    expect(numericValue(I5, 'cpu')).toBe(65);
    expect(numericValue(cpu('Xeon E-2414', 55), 'cpu')).toBe(55);
    expect(numericValue(cpu('Xeon E-2414'), 'cpu')).toBeNull();
    const cfg = CATEGORIES.cpu;
    const f = { ...defaultFilters(cfg.groups), numericMax: 65, includeUnknown: false };
    expect(filterCatalogue([I5, cpu('Core i5-14600K')], f, cfg).map((p) => p.family.chip)).toEqual(['Core i5-14400F']);
  });
});
