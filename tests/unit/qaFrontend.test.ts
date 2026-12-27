// QA-audit fixes (frontend): labelled spec-line values, quick chips that obey the filters, value scores by generation,
// From/To order.
import { describe, expect, it } from 'vitest';
import { titleLang } from '../../src/lib/format';
import { orderRange, numberLabel, typedBound } from '../../src/components/catalogue/priceBins';
import { productSpecs, statesPack } from '../../src/components/catalogue/specs';
import { CATEGORIES } from '../../src/lib/categories';
import { filterWithout } from '../../src/lib/catalogueFilters';
import { defaultFilters } from '../../src/lib/filtering';
import { cpuValue, monitorValue, psuValue, ramValue } from '../../src/lib/value';
import type { BaseListing, GpuListing } from '../../src/types';

const line = (cat: Parameters<typeof productSpecs>[0], l: object, lang: 'el' | 'en' = 'en') =>
  productSpecs(cat, { price: 100, ...l } as unknown as BaseListing, lang).map((s) => s.value);

describe('spec line labels', () => {
  it('names bare values and drops a false flag', () => {
    expect(line('cpu', { igpu: true })[4]).toBe('iGPU');
    expect(line('cpu', { igpu: false })[4]).toBeNull();
    expect(line('ram', { cas: 32 })[2]).toBe('CL32');
    expect(line('psu', { modular: 'Non' })[2]).toBe('Non-modular');
    expect(line('psu', { modular: 'Full' }, 'el')[2]).toBe('Πλήρως αρθρωτό');
    expect(line('mobo', { wifi: true })[4]).toBe('WiFi');
    expect(line('mobo', { wifi: false })[4]).toBeNull();
    expect(line('case', { gpuMaxMm: 430, coolerMaxMm: 183 }).slice(1, 3)).toEqual(['GPU 430 mm', 'Cooler 183 mm']);
    expect(line('mouse', { dpi: 16000 })[1]).toBe('16000 DPI');
    expect(line('headphones', { anc: true })[2]).toBe('ANC');
    expect(line('headphones', { anc: false })[2]).toBeNull();
    expect(line('mousepad', { gaming: true, size: 'Medium' }, 'el').filter((v) => v === 'Gaming' || v === 'Μεσαίο')).toEqual(['Μεσαίο', 'Gaming']);
    expect(line('mousepad', { gaming: false })[2]).toBeNull();
  });
  it('fan pack shows ×N only when the name does not say it', () => {
    expect(line('fan', { pack: 3, chip: 'Acme 120mm' })[1]).toBe('×3');
    expect(line('fan', { pack: 3, chip: 'Acme 120mm 3x' })[1]).toBeNull();
    expect(line('fan', { pack: 3, title: 'Acme 3 Pack' })[1]).toBeNull();
    expect(line('fan', { pack: 1 })[1]).toBeNull();
    expect(statesPack('Acme 120x25', 3)).toBe(false);
  });
});

describe('From above To', () => {
  it('swaps the ends', () => {
    expect(orderRange(500, 100)).toEqual([100, 500]);
    expect(orderRange(100, 500)).toEqual([100, 500]);
    expect(orderRange(null, 50)).toEqual([null, 50]);
  });
});

describe('shop titles', () => {
  it('Greek titles are marked lang=el', () => {
    expect(titleLang('4Smarts Ακουστικά Earbud Black')).toBe('el');
    expect(titleLang('4Smarts Earbud Black')).toBeUndefined();
  });
});

describe('typed From / To', () => {
  it('clamps, drops no-op limits, labels the number box apart from the slider', () => {
    expect(typedBound('99999999999', 'max', 3000)).toBe(60000);
    expect(typedBound('-5', 'min', 3000)).toBeNull();
    expect(typedBound('-5', 'max', 3000)).toBe(0);
    expect(typedBound('', 'max', 3000)).toBeNull();
    expect(typedBound('250', 'min', 3000)).toBe(250);
    expect(numberLabel('Maximum price', 'en')).toBe('Maximum price, number');
    expect(numberLabel('Μέγιστη τιμή', 'el')).not.toBe('Μέγιστη τιμή');
  });
});

describe('quick chip counts', () => {
  const g = (id: string, chip: string, source: GpuListing['source']) =>
    ({ id, source, price: 300, lengthMm: 250, title: id, chip, brand: 'NVIDIA', vram: 12, partner: 'MSI', url: '', shopCount: 1, scrapedAt: '' }) as GpuListing;
  const all = [g('a', 'RTX 5070', 'skroutz'), g('b', 'RTX 5060', 'bestprice')];
  const cfg = CATEGORIES.gpu;
  it('apply the other filters but not the chip own key', () => {
    const f = { ...defaultFilters(cfg.groups), sources: ['skroutz' as const], extra: { chip: 'rtx-5060' } };
    expect(filterWithout(all, f, cfg, { extra: ['chip'] }).map((r) => r.listing.chip)).toEqual(['RTX 5070']);
    expect(filterWithout(all, f, cfg, {})).toEqual([]);
  });
});

describe('value scores', () => {
  const ram = (type: string) => ({ cheapest: { capacity: 32, speed: 3200, type, price: 100 } }) as never;
  it('an older memory generation is not the better buy at the same price', () => {
    expect(ramValue(ram('DDR5'))).toBeGreaterThan(ramValue(ram('DDR4')));
    expect(ramValue(ram('DDR4'))).toBeGreaterThan(ramValue(ram('DDR3')));
  });
  it('a PSU with one offer ranks below the same PSU with two', () => {
    const psu = (n: number) => ({ listings: Array(n).fill(0), cheapest: { watts: 750, efficiency: 'Gold', price: 80 } }) as never;
    expect(psuValue(psu(2))).toBeGreaterThan(psuValue(psu(1))!);
  });
  it("a PSU scores the maker's watts where the shop's are wrong, and has no score when they are unknown", () => {
    const psu = (watts: number, ratedW?: number | 'unknown') => ({ listings: [0, 0], cheapest: { watts, ratedW, efficiency: 'Gold', price: 80 } }) as never;
    expect(psuValue(psu(750, 600))).toBe(psuValue(psu(600)));
    expect(psuValue(psu(750, 'unknown'))).toBeNull();
  });
});

describe('cpu and monitor value scores', () => {
  const cpu = (chip: string, price: number) => ({ cheapest: { chip, price } }) as never;
  const mon = (c: object) => ({ cheapest: { price: 200, ...c } }) as never;
  it('a cpu scores its tier per euro and has no score without a tier', () => {
    expect(cpuValue(cpu('Ryzen 7 9800X3D', 100))).toBeGreaterThan(cpuValue(cpu('Ryzen 7 9800X3D', 200))!);
    expect(cpuValue(cpu('No Such Chip', 100))).toBeNull();
  });
  it('a monitor scores pixels per second per euro; width falls back to 16:9; none without Hz', () => {
    expect(monitorValue(mon({ height: 1440, width: 2560, hz: 165 }))).toBeGreaterThan(monitorValue(mon({ height: 1080, width: 1920, hz: 60 }))!);
    expect(monitorValue(mon({ height: 1080, hz: 100 }))).toBeCloseTo(monitorValue(mon({ height: 1080, width: 1920, hz: 100 }))!, 6);
    expect(monitorValue(mon({ height: 1080, hz: null }))).toBeNull();
  });
});
