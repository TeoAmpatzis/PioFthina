import { describe, expect, it } from 'vitest';
import { OFFICIAL_DOMAINS } from '../../../src/engine/data/cpuMemory';
import { CPU_POWER, cpuPowerRow, cpuWatts, cpuWattsText } from '../../../src/engine/data/cpuPower';

describe('CPU power table integrity', () => {
  it('has rows', () => expect(CPU_POWER.length).toBeGreaterThan(0));
  it('every row has models, an official source, a date, integer watts and the kind of its brand', () => {
    for (const r of CPU_POWER) {
      expect(r.models.length).toBeGreaterThan(0);
      const host = new URL(r.source).hostname;
      expect(OFFICIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))).toBe(true);
      expect(r.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // No max on Intel's page: then the row is there for its base power.
      const base = r.kind === 'TDP' ? r.watts : r.base;
      for (const n of r.watts == null ? [base] : [base, r.watts]) expect(Number.isInteger(n) && n! > 0).toBe(true);
      if (r.watts != null) expect(base!).toBeLessThanOrEqual(r.watts);
      if (r.kind === 'PL2') {
        expect(new URL(r.baseFrom!.source).hostname).toBe('www.intel.com');
        expect(r.baseFrom!.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      } else expect(r.base).toBeUndefined();
      for (const m of r.models) {
        if (/^(Core|Pentium|Celeron|Processor)/i.test(m)) expect(r.kind).toBe('PL2');
        else if (/^(Ryzen|Athlon)/i.test(m)) expect(r.kind).toBe('TDP');
        else throw new Error(`unknown brand: ${m}`);
      }
    }
  });
  it('Intel rows are only PL2, AMD rows only TDP, and no PPT row exists', () => {
    expect(CPU_POWER.some((r) => r.kind === 'PPT')).toBe(false);
    expect(CPU_POWER.filter((r) => r.kind === 'TDP').length).toBeGreaterThan(0);
    for (const r of CPU_POWER) for (const m of r.models) expect(/^(Ryzen|Athlon)/i.test(m)).toBe(r.kind === 'TDP');
  });
  it('AMD rows come from the AMD specifications table', () => {
    for (const r of CPU_POWER.filter((x) => x.kind === 'TDP')) expect(r.source).toBe('https://www.amd.com/en/products/specifications/processors.html');
  });
  it('no model appears twice', () => {
    const all = CPU_POWER.flatMap((r) => r.models.map((m) => m.toLowerCase().replace(/\s+/g, ' ')));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('cpuPowerRow', () => {
  it('finds a row ignoring case and spacing', () => expect(cpuPowerRow('core  i7-14700k')?.watts).toBeGreaterThan(0));
  it('K and KF are separate chips with their own rows', () => {
    const k = cpuPowerRow('Core i5-14600K'), kf = cpuPowerRow('Core i5-14600KF');
    expect(k?.models).toContain('Core i5-14600K');
    expect(k?.models).not.toContain('Core i5-14600KF');
    expect(kf?.models).toContain('Core i5-14600KF');
    expect(k?.source).not.toBe(kf?.source);
  });
  it('is exact: no suffix stripping', () => {
    expect(cpuPowerRow('Core Ultra 5 250K Plus')).toBeDefined();
    expect(cpuPowerRow('Core Ultra 5 250K')).toBeUndefined();
    expect(cpuPowerRow('Core i5-1460')).toBeUndefined();
  });
  it('AMD chips carry their stated default TDP', () => {
    expect(cpuPowerRow('Ryzen 5 7600')).toMatchObject({ kind: 'TDP', watts: 65 });
    expect(cpuPowerRow('Ryzen 9 9950X')).toMatchObject({ kind: 'TDP', watts: 170 });
    expect(cpuPowerRow('Ryzen 7 5800X3D')).toMatchObject({ kind: 'TDP', watts: 105 });
  });
  it('a chip whose record states no TDP stays uncovered', () => {
    expect(cpuPowerRow('Ryzen 7 5755G')).toBeUndefined();
    expect(cpuPowerRow('Ryzen 7 9850X3')).toBeUndefined();
  });
  it('base and max are two figures (QA B13); AMD publishes no max', () => {
    expect(cpuWatts('Core i5-12400F')).toEqual({ base: 65, max: 117 });
    expect(cpuWatts('Core i9-14900KS')).toEqual({ base: 150, max: 253 });
    expect(cpuWatts('Ryzen 5 7600')).toEqual({ base: 65, max: null });
    expect(cpuWatts('EPYC 4124P')).toEqual({ base: null, max: null });
  });
  it('a chip with only a base power has no row for the PSU and cooler checks', () => {
    expect(cpuWatts('Pentium G7400')).toEqual({ base: 46, max: null });
    expect(cpuPowerRow('Pentium G7400')).toBeUndefined();
  });
  it('unknown CPU gives undefined, never a guess', () => {
    expect(cpuPowerRow('EPYC 4124P')).toBeUndefined();
  });
});

it('the builder line shows base and turbo apart, the shop figure only with no maker figure', () => {
  expect(cpuWattsText('Core i5-12400F', 117)).toBe('TDP 65 W · turbo 117 W');
  expect(cpuWattsText('Ryzen 5 7600', 105)).toBe('TDP 65 W');
  expect(cpuWattsText('EPYC 4124P', 65)).toBe('TDP 65 W');
  expect(cpuWattsText('EPYC 4124P', null)).toBeNull();
});
