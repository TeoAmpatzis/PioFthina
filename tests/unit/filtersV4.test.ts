// V4 filters: several values of one filter match any of them, a pre-V4 number keeps its "at least" meaning, the URL keeps
// both, and the new switches (decl, ship, two) round-trip.
import { describe, expect, it } from 'vitest';
import { CATEGORIES, type CategoryConfig } from '../../src/lib/categories';
import { GPU_RULES, CPU_RULES, RAM_RULES, STORAGE_RULES } from '../../src/lib/categoryRules';
import { activeFilterCount, defaultFilters, extraTest } from '../../src/lib/filtering';
import { decodeFilters, encodeFilters } from '../../src/lib/filterUrl';
import type { BaseListing, CpuListing, GpuListing, RamListing, StorageListing } from '../../src/types';

const gpu = (o: Partial<GpuListing>) => ({ chip: 'RTX 5070', vram: 12, title: 'Card', minPsu: 650, ...o }) as GpuListing;
const x = (key: string) => GPU_RULES.extraFilters.find((f) => f.key === key)!;

describe('V4 multi-choice filters', () => {
  it('a maker spelled two ways ("Ram", "RAM") is one option, not two with the same key', () => {
    const brand = RAM_RULES.extraFilters.find((f) => f.key === 'brand')!;
    const values = brand.options([{ brand: 'Ram' }, { brand: 'Ram' }, { brand: 'RAM' }, { brand: 'Kingston' }] as RamListing[]).map((o) => o.value);
    expect(values).toEqual(['ram', 'kingston']);
  });

  it('minCount counts a spelling pair together, and the commonest spelling labels the option', () => {
    const form = STORAGE_RULES.extraFilters.find((f) => f.key === 'formFactor')!; // minCount 3
    const ls = [{ formFactor: 'M.2' }, { formFactor: 'm.2' }, { formFactor: 'm.2' }, { formFactor: '2.5"' }, { formFactor: '2.5"' }] as StorageListing[];
    // "M.2" ×1 + "m.2" ×2 reach 3 together; 2.5" has 2 and stays out.
    expect(form.options(ls)).toEqual([{ value: 'm.2', label: 'm.2' }]);
  });

  it('vram: "16gb,12gb" matches either; a bare "16" is the older "≥ 16GB"', () => {
    const t = extraTest(x('vram'), '16gb,12gb');
    expect([8, 12, 16, 24].map((v) => t(gpu({ vram: v })))).toEqual([false, true, true, false]);
    const old = extraTest(x('vram'), '16');
    expect([12, 16, 24].map((v) => old(gpu({ vram: v })))).toEqual([false, true, true]);
    expect(extraTest(x('vram'), 'le4')(gpu({ vram: 4 }))).toBe(true);
  });

  it('cores buckets have units, so "8" from an older link still means at least 8', () => {
    const cores = CPU_RULES.extraFilters.find((f) => f.key === 'cores')!;
    const cpu = (n: number) => ({ cores: n }) as CpuListing;
    expect(cores.test(cpu(8), '8core')).toBe(true);
    expect(cores.test(cpu(12), '8core')).toBe(false);
    expect(cores.test(cpu(12), '8')).toBe(true);
    expect(cores.test(cpu(24), 'gt16')).toBe(true);
  });

  it('psu you have: a card whose stated minimum fits; no stated minimum matches nothing', () => {
    const psu = x('psu');
    expect(psu.test(gpu({ minPsu: 650 }), '650w')).toBe(true);
    expect(psu.test(gpu({ minPsu: 750 }), '650w')).toBe(false);
    expect(psu.test(gpu({ minPsu: null }), '850w')).toBe(false);
    // 850 W is a real ceiling now (it used to match every card); 1000 W is the top choice.
    expect(psu.test(gpu({ minPsu: 850 }), '850w')).toBe(true);
    expect(psu.test(gpu({ minPsu: 1000 }), '850w')).toBe(false);
    expect(psu.test(gpu({ minPsu: 1000 }), '1000w')).toBe(true);
    expect(psu.test(gpu({ minPsu: 1200 }), '1000w')).toBe(false);
  });

  it('features read only the title: OC, white, water', () => {
    const tag = x('tag');
    expect(tag.test(gpu({ title: 'ASUS TUF RTX 5070 OC 12GB' }), 'oc')).toBe(true);
    expect(tag.test(gpu({ title: 'Gigabyte RTX 5070 AERO OC White' }), 'white')).toBe(true);
    expect(tag.test(gpu({ title: 'Gigabyte RTX 5090 WATERFORCE' }), 'water')).toBe(true);
    expect(tag.test(gpu({ title: 'Galax RTX 5070 Hydrogen Edition' }), 'water')).toBe(false); // whole words only
    expect(tag.test(gpu({ title: 'MSI RTX 5070 Ventus 2X' }), 'oc')).toBe(false);
  });

  it('the address keeps several values and the switches; old single links still decode', () => {
    const cfg = CATEGORIES.gpu as unknown as CategoryConfig<BaseListing>;
    const f = { ...defaultFilters(cfg.groups), extra: { vram: '16gb,12gb' }, declared: true, ship: true, two: true, sort: 'value' as const };
    const back = decodeFilters(new URLSearchParams(encodeFilters(f, cfg)), cfg);
    expect(back.extra.vram).toBe('16gb,12gb');
    expect([back.declared, back.ship, back.two, back.sort]).toEqual([true, true, true, 'value']);
    expect(decodeFilters(new URLSearchParams('?vram=16'), cfg).extra.vram).toBe('16');
    expect(activeFilterCount(back, cfg.groups)).toBe(5);
  });
});
