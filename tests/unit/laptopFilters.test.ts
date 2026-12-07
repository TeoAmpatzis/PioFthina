import { describe, expect, it } from 'vitest';
import { LAPTOP_RULES, laptopCpuFamily, laptopGpuMaker, laptopSeries } from '../../src/lib/categoryRules';
import type { LaptopListing } from '../../src/types';

const L = (o: Partial<LaptopListing>) => ({ id: 'x', source: 'skroutz', price: 1, brand: 'Asus', chip: 'Asus Vivobook 16', cpu: null, gpu: null, gpuIntegrated: null, ...o }) as LaptopListing;
const filter = (key: string) => LAPTOP_RULES.extraFilters.find((x) => x.key === key)!;

describe('laptop filters', () => {
  it('names the processor family as the shops do, and guesses no tier', () => {
    expect(laptopCpuFamily('ultra 7 155h')).toBe('Intel Core Ultra 7');
    expect(laptopCpuFamily('i5 12450h')).toBe('Intel Core i5');
    expect(laptopCpuFamily('core 7 150u')).toBe('Intel Core 7');
    expect(laptopCpuFamily('ryzen 7 7840hs')).toBe('AMD Ryzen 7');
    expect(laptopCpuFamily('ryzen ai 350')).toBe('AMD Ryzen AI');
    expect(laptopCpuFamily('m5 pro')).toBe('Apple M5 Pro');
    expect(laptopCpuFamily('a18 pro')).toBe('Apple A18 Pro');
    expect(laptopCpuFamily('6500y')).toBeNull();
    expect(laptopCpuFamily(null)).toBeNull();
  });

  it('reads the graphics maker from the dedicated chip, else from the CPU when the title says integrated', () => {
    expect(laptopGpuMaker(L({ gpu: 'rtx 5060' }))).toBe('NVIDIA');
    expect(laptopGpuMaker(L({ gpu: 'rx 7600m' }))).toBe('AMD');
    expect(laptopGpuMaker(L({ gpu: 'arc b390' }))).toBe('Intel');
    expect(laptopGpuMaker(L({ cpu: 'ryzen 5 7640u', gpuIntegrated: true }))).toBe('AMD');
    expect(laptopGpuMaker(L({ cpu: 'i5 1334u', gpuIntegrated: null }))).toBeNull(); // not stated: no guess
    expect(laptopGpuMaker(L({ cpu: 'm5', gpuIntegrated: true }))).toBeNull();
  });

  it('puts every screen size into exactly one pill, with no gaps', () => {
    for (const inch of [11.6, 13, 13.3, 13.9, 14, 14.5, 14.9, 15, 15.6, 15.9, 16, 16.1, 17, 17.2, 17.3, 18]) {
      const g = LAPTOP_RULES.group(L({ screenInch: inch }));
      expect(LAPTOP_RULES.groups).toContain(g);
    }
    expect(LAPTOP_RULES.group(L({ screenInch: 14.5 }))).toBe('14–14.9"');
    expect(LAPTOP_RULES.group(L({ screenInch: 17 }))).toBe('16–17.2"');
    expect(LAPTOP_RULES.group(L({ screenInch: null }))).not.toBe('14–14.9"');
  });

  it('finds the series in the model name', () => {
    expect(laptopSeries('Lenovo ThinkPad E14 Ryzen 5 16GB 512GB')).toBe('ThinkPad');
    expect(laptopSeries('Apple MacBook Air 13.6" M4 16GB 256GB')).toBe('MacBook Air');
    expect(laptopSeries('Dream Machines G1650 i7')).toBeNull();
  });

  it('shows a resolution choice only when some listing states one (data from before the spec was read has none)', () => {
    const res = filter('resolutionW');
    expect(res.options([L({}), L({})])).toEqual([]);
    expect(res.options([L({ resolutionW: 1920 })]).map((o) => o.value)).toEqual(['1920', '2560', '3840']);
    expect(res.test(L({ resolutionW: 2880 }), '2560')).toBe(true); // 2.8K is at least QHD
    expect(res.test(L({ resolutionW: 1920 }), '2560')).toBe(false);
    expect(res.test(L({}), '1920')).toBe(false); // not stated: matches no choice
  });

  it('keeps a link from before the new boards working', () => {
    const ram = filter('ramGB');
    ram.prepare?.([L({ ramGB: 16 }), L({ ramGB: 32 })]);
    expect(ram.test(L({ ramGB: 32 }), '16')).toBe(true); // "?ramGB=16" still means at least 16 GB
    expect(ram.test(L({ ramGB: 8 }), '16')).toBe(false);
    expect(filter('os').test(L({ os: 'macOS' }), 'macos')).toBe(true);
    expect(filter('gpu').test(L({ gpu: 'rtx 5060' }), 'dedicated')).toBe(true);
  });
});
