// tests/unit/guide.test.ts — the step-by-step guide's three builds and budget input
import { describe, expect, it } from 'vitest';
import { BUDGET_PRESETS, cappedBudget, cpuChange, listHref, parseBudget, readGuide, presetsFor, shownTotal, threeBuilds, useKeyOf } from '../../src/lib/guide';
import { isStrongest } from '../../src/lib/autoPick';
import { amountsOf, partBudgets } from '../../src/lib/partBudgets';
import type { AutoFile } from '../../src/types';

// 3 builds: totals 500, 750, 1250; grid 500..1500 step 50 = 21 points.
// [fan quantity, cpu key index, gpu key index, cpu price, gpu price]
const file = {
  v: 1,
  builtAt: '2026-11-18T00:00:00Z',
  grid: { from: 500, to: 1500, step: 50 },
  slots: ['cpu', 'gpu'],
  keys: ['c1', 'c2', 'c3', 'g1', 'g2', 'g3'],
  builds: [
    [1, 0, 3, 200, 300],
    [1, 1, 4, 250, 500],
    [1, 2, 5, 350, 900],
  ],
  uses: { 'gaming-1080p': [...Array(5).fill(0), ...Array(10).fill(1), ...Array(6).fill(2)] },
  min: { 'gaming-1080p': 0 },
} as unknown as AutoFile;

it('D16: only the build of the grid top is the strongest; a cheaper one is not', () => {
  const at = (budget: number) => {
    const r = threeBuilds(file, 'gaming-1080p', budget);
    return r.kind === 'builds' && isStrongest(file, 'gaming-1080p', r.builds[r.builds.length - 1]);
  };
  expect(at(1300)).toBe(true); // the same build as at 1500, the top
  expect(at(800)).toBe(false);
});

const totals = (r: ReturnType<typeof threeBuilds>) => (r.kind === 'builds' ? r.builds.map((b) => b.total) : r);

describe('threeBuilds', () => {
  it('three different builds, cheapest first', () => {
    expect(totals(threeBuilds(file, 'gaming-1080p', 1300))).toEqual([500, 750, 1250]);
  });
  it('Review Focus 4: under the minimum says how much is needed', () => {
    expect(threeBuilds(file, 'gaming-1080p', 400)).toEqual({ kind: 'under', minimum: 500, over: 100 });
  });
  it('under: the closest PC is the minimum build, not the dearer first grid row, and the excess is to the cent', () => {
    // Minimum build 801.60 (between the grid points 800 and 850); the 850 row holds a dearer one.
    const gap = fx(['cpu'], ['c1', 'c2'], [[0, 0, 801.6], [0, 1, 840]], [-1, -1, -1, -1, -1, -1, -1, ...Array(14).fill(1)]);
    expect(threeBuilds(gap, 'gaming-1080p', 800)).toEqual({ kind: 'under', minimum: 801.6, over: 1.6 });
  });
  it('a budget above the grid is shown as the grid top', () => {
    expect(cappedBudget(file, 12000)).toBe(file.grid.to);
    expect(cappedBudget(file, 800)).toBe(800);
  });
  it('fewer than three when the range is small', () => {
    expect(totals(threeBuilds(file, 'gaming-1080p', 800))).toEqual([500, 750]);
  });
  it('Review Focus 4: above the grid is cut to the top, never above the budget', () => {
    const r = threeBuilds(file, 'gaming-1080p', 12000);
    expect(totals(r)).toEqual([500, 750, 1250]);
    for (const budget of [520, 800, 1300, 1499, 12000]) {
      const x = threeBuilds(file, 'gaming-1080p', budget);
      if (x.kind === 'builds') for (const b of x.builds) expect(b.total).toBeLessThanOrEqual(budget);
    }
  });
});

// Fixtures that make each selection rule bind. Grid 500..1500 step 50 = 21 points; build = [fan qty, per-slot key index, per-slot price].
const fx = (slots: string[], keys: string[], builds: number[][], uses: number[]) =>
  ({
    v: 1,
    builtAt: '2026-11-18T00:00:00Z',
    grid: { from: 500, to: 1500, step: 50 },
    slots,
    keys,
    builds,
    uses: { 'gaming-1080p': uses },
    min: { 'gaming-1080p': 0 },
  }) as unknown as AutoFile;
const upTo = (...runs: [number, number][]) => runs.flatMap(([n, i]) => Array<number>(n).fill(i));

describe('threeBuilds rules', () => {
  it('a candidate at ~90% of the next build is skipped for a cheaper one at 85% or less', () => {
    // totals 700 / 900 / 1000: 900 is 90% of 1000, 700 is 70%
    const f = fx(['cpu', 'gpu'], ['c1', 'c2', 'c3', 'g1', 'g2', 'g3'], [[1, 0, 3, 200, 500], [1, 1, 4, 300, 600], [1, 2, 5, 350, 650]], upTo([4, -1], [4, 0], [2, 1], [11, 2]));
    expect(totals(threeBuilds(f, 'gaming-1080p', 1000))).toEqual([700, 1000]);
  });
  it('a cheaper build with the same CPU and GPU (only fans differ) is skipped', () => {
    // R' (800) has R's CPU and GPU with cheaper fans: 800 <= 85% of 1000, so only the CPU/GPU rule skips it; P (650) is shown instead
    const f = fx(['cpu', 'gpu', 'fan'], ['c1', 'c2', 'g1', 'g2', 'f1', 'f2'], [[1, 0, 2, 4, 200, 420, 30], [1, 1, 3, 4, 300, 470, 30], [2, 1, 3, 5, 300, 600, 100]], upTo([4, -1], [2, 0], [4, 1], [11, 2]));
    expect(totals(threeBuilds(f, 'gaming-1080p', 1000))).toEqual([650, 1000]);
  });
  it('the walk down starts one grid step under the budget, not under the (off-grid) build total', () => {
    // top = H (1030) at 1050; M (800) lives on the 1000 point, which a walk from 1030 - 50 = 980 never reads
    const f = fx(['cpu', 'gpu'], ['c1', 'c2', 'c3', 'g1', 'g2', 'g3'], [[1, 0, 3, 200, 300], [1, 1, 4, 300, 500], [1, 2, 5, 350, 680]], upTo([10, 0], [1, 1], [10, 2]));
    expect(totals(threeBuilds(f, 'gaming-1080p', 1050))).toEqual([500, 800, 1030]);
  });
});

describe('parseBudget', () => {
  it('Review Focus 4: Greek and English ways of writing an amount', () => {
    for (const t of ['1.300', '1300', '1300 €', '1,300', '€1300', ' 1 300 ', '1.300,00']) expect(parseBudget(t)).toBe(1300);
  });
  it('nothing usable is null', () => {
    for (const t of ['', 'abc', '0', '-500', '12a']) expect(parseBudget(t)).toBeNull();
  });
  it('the presets are the owner decision of 2026-11-17', () => {
    expect([...BUDGET_PRESETS]).toEqual([900, 1300, 1800, 2500]);
  });
});

// Task 4.2: the /guide address keeps the answers in its own g… parameters; the steps follow from the answers.
describe('readGuide', () => {
  const read = (q: string) => readGuide(new URLSearchParams(q));
  it('a whole gaming PC asks what, use, resolution and budget', () => {
    expect(read('').steps).toEqual(['what', 'use', 'res', 'budget']);
    expect(read('gwhat=pc&guse=gaming').steps).toEqual(['what', 'use', 'res', 'budget']);
  });
  it('home and office skips the resolution, so the count shrinks', () => {
    expect(read('gwhat=pc&guse=everyday').steps).toEqual(['what', 'use', 'budget']);
    expect(read('gwhat=pc&guse=creating&gres=4k').steps).toEqual(['what', 'use', 'budget']);
  });
  it('a single part asks which part and the budget (no use: it would not change the list), and ends at its list with the budget as the price cap', () => {
    const g = read('gwhat=part&gpart=psu&gbudget=100');
    expect(g.steps).toEqual(['what', 'part', 'budget']);
    expect(read('gwhat=part&gpart=psu&gstep=use').step).toBe('budget');
    expect(listHref(g.answers)).toBe('/psu?max=100');
  });
  it('D19: a processor, board or memory also asks what it must match, and the list opens with that filter', () => {
    const g = read('gwhat=part&gpart=cpu&gfit=am5&gbudget=300');
    expect(g.steps).toEqual(['what', 'part', 'fit', 'budget']);
    expect(listHref(g.answers)).toBe('/cpu?socket=am5&max=300');
    expect(listHref(read('gwhat=part&gpart=ram&gfit=ddr4&gbudget=200').answers)).toBe('/ram?type=ddr4&max=200');
    expect(listHref(read('gwhat=part&gpart=mobo&gfit=any&gbudget=200').answers)).toBe('/mobo?max=200'); // «not sure»
    expect(read('gwhat=part&gpart=cpu&gbudget=300').step).toBe('fit');
  });
  it('D19: a cooler asks the socket too', () => {
    expect(read('gwhat=part&gpart=cooler&gbudget=60').step).toBe('fit');
    expect(listHref(read('gwhat=part&gpart=cooler&gfit=am5&gbudget=60').answers)).toBe('/cooler?socket=am5&max=60');
  });
  it('D19: an answer of another part is no answer', () => {
    expect(read('gwhat=part&gpart=ram&gfit=am5').answers.fit).toBeUndefined();
    expect(read('gwhat=part&gpart=gpu&gfit=any').answers.fit).toBeUndefined();
  });
  it('the step in the address counts only when every earlier step is answered', () => {
    expect(read('gstep=use&gwhat=pc').step).toBe('use');
    expect(read('gstep=budget&gwhat=pc&guse=gaming').step).toBe('res');
    expect(read('gstep=results&gwhat=pc&guse=gaming&gres=1440p').step).toBe('budget');
    expect(read('gstep=results&gwhat=pc&guse=gaming&gres=1440p&gbudget=1300').step).toBe('results');
    expect(read('gstep=part&gwhat=pc').step).toBe('use'); // not a step of this path: the first open one
    expect(read('').step).toBe('what');
  });
  it('a single part has no results step', () => {
    expect(read('gstep=results&gwhat=part&gpart=gpu&guse=gaming&gbudget=500').step).toBe('budget');
  });
  it('values it does not know are no answer; the budget is a whole positive amount', () => {
    expect(read('gwhat=x&guse=office&gres=8k&gpart=toaster&gbudget=-5').answers).toEqual({});
    expect(read('gbudget=1300.4').answers.budget).toBe(1300);
    expect(read('gbudget=abc').answers.budget).toBeUndefined();
  });
  it('the build key: gaming at its resolution (1080p when none), the other uses as they are', () => {
    expect(useKeyOf({ use: 'gaming', res: '1440p' })).toBe('gaming-1440p');
    expect(useKeyOf({ use: 'gaming' })).toBe('gaming-1080p');
    expect(useKeyOf({ use: 'everyday', res: '4k' })).toBe('everyday');
  });
});

describe('D15: the reason for another processor', () => {
  it('a lower tier is called weaker; the money goes to the card only when the card is better', () => {
    expect(cpuChange(7, 5, true)).toBe('whyCpuWeakerCard');
    expect(cpuChange(7, 5, false)).toBe('whyCpuWeaker');
    expect(cpuChange(5, 7, true)).toBe('whyCpu');
    expect(cpuChange(5, 5, false)).toBe('whyCpu');
    expect(cpuChange(undefined, 5, true)).toBe('whyCpu');
  });
});

describe('D13: the step counter', () => {
  const total = (q: string) => {
    const { answers, steps } = readGuide(new URLSearchParams(q));
    return shownTotal(answers, steps);
  };
  it('one part: no total until the part is known (some ask what they must match), then the same on every step', () => {
    for (const q of ['gstep=what', 'gwhat=part&gstep=what', 'gwhat=part&gstep=part']) expect(total(q), q).toBeNull();
    for (const q of ['gwhat=part&gpart=gpu&gstep=part', 'gwhat=part&gpart=gpu&gstep=budget']) expect(total(q), q).toBe(3);
    for (const q of ['gwhat=part&gpart=ram&gstep=part', 'gwhat=part&gpart=ram&gstep=fit']) expect(total(q), q).toBe(4);
    expect(total('gwhat=pc&gstep=use')).toBe(4);
  });
});

describe('D19: one part, amounts from the day’s prices', () => {
  const ram = (n: number, type: string, capacity: number, from: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `${type}${capacity}-${i}`, chip: type, type, capacity, formFactor: 'Desktop', price: from + i * 20 }));
  it('four rising amounts; too few prices or all alike give none', () => {
    expect(amountsOf(Array.from({ length: 101 }, (_, i) => 100 + i * 10))).toEqual([200, 350, 600, 850]);
    const mice = Array.from({ length: 101 }, (_, i) => ({ id: `m${i}`, price: 100 + i * 10 }));
    expect(partBudgets({ mouse: { listings: mice as never } }).mouse).toEqual([350, 600, 850, 1000]); // cheap accessories start higher
    expect(amountsOf([100, 200, 300])).toBeNull();
    expect(amountsOf(Array(50).fill(80))).toBeNull();
  });
  it('each memory type has its own amounts, and small sticks do not pull them down', () => {
    const b = partBudgets({ ram: { listings: [...ram(40, 'DDR4', 16, 100), ...ram(40, 'DDR5', 32, 500), ...ram(200, 'DDR4', 4, 10)] as never } });
    expect(b['ram:ddr4'][0]).toBeGreaterThanOrEqual(100);
    expect(b['ram:ddr5'][0]).toBeGreaterThanOrEqual(500);
    expect(presetsFor({ what: 'part', part: 'ram', fit: 'ddr5' }, b)).toBe(b['ram:ddr5']);
    expect(presetsFor({ what: 'part', part: 'ram', fit: 'any' }, b)).toBe(b.ram);
    expect(presetsFor({ what: 'part', part: 'fan' }, b)).toHaveLength(4); // nothing from the day: the fixed ones
    expect(presetsFor({ what: 'pc' }, b)).toEqual([...BUDGET_PRESETS]);
  });
});
