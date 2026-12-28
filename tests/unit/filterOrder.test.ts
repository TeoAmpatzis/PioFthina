// QA B1/B3/B9 (2026-12-25): one order for filter options in every category, unknown address values ignored, no duplicate
// filters. The first test walks every category over the real data, so a new numeric filter is checked on its own.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import FilterBar from '../../src/components/FilterBar';
import { CATEGORIES, type CategoryConfig } from '../../src/lib/categories';
import { OTHER, RULES, sidebarOptions, type CategoryRules } from '../../src/lib/categoryRules';
import { defaultFilters, knownFilters } from '../../src/lib/filtering';
import { decodeFilters } from '../../src/lib/filterUrl';
import type { BaseListing } from '../../src/types';

type Rules = CategoryRules<BaseListing>;
const rules = (id: keyof typeof RULES) => RULES[id] as unknown as Rules;
const cfgOf = (id: string) => CATEGORIES[id as keyof typeof CATEGORIES] as unknown as CategoryConfig<BaseListing>;
const real = (id: string): BaseListing[] => (JSON.parse(readFileSync(`public/data/${id}/latest.json`, 'utf8')) as { listings: BaseListing[] }).listings;
const make = (rows: Record<string, unknown>[]) => rows.map((r, i) => ({ id: `s:${i}`, source: 'skroutz', title: 't', chip: `m${i}`, brand: 'B', price: 10, ...r })) as unknown as BaseListing[];
const times = (n: number, row: Record<string, unknown>) => Array.from({ length: n }, () => row);
const values = (id: keyof typeof RULES, key: string, ls: BaseListing[]) => sidebarOptions(rules(id), ls)[key].map((o) => o.value);

/** An option value as a number ("2-3tb" 2000, "le4" just under 4, "gt16" just over 16); null when it is not one. */
function amount(v: string): number | null {
  const m = /^(le|gt)?(\d+)(?:-\d+)?(tb|gb|mhz|hz|w|core)?$/.exec(v);
  if (!m) return null;
  return Number(m[2]) * (m[3] === 'tb' ? 1000 : 1) + (m[1] === 'le' ? -0.5 : m[1] === 'gt' ? 0.5 : 0);
}

describe('B1: option order', () => {
  it('every numeric filter of every category goes up, "up to" first and "over" last', () => {
    const checked: string[] = [];
    for (const id of Object.keys(RULES) as (keyof typeof RULES)[]) {
      for (const [key, opts] of Object.entries(sidebarOptions(rules(id), real(id)))) {
        // PCIe generations are a fixed newest-first list (5, 4, 3).
        if (key === 'pcie' || rules(id).extraFilters.find((x) => x.key === key)!.hidden) continue;
        const nums = opts.map((o) => amount(o.value));
        if (nums.length < 2 || nums.some((n) => n == null)) continue;
        checked.push(`${id}.${key}`);
        expect(nums, `${id}.${key}`).toEqual([...(nums as number[])].sort((a, b) => a - b));
      }
    }
    expect(checked).toEqual(expect.arrayContaining(['ram.capacity', 'ram.speed', 'ram.cas', 'laptops.ramGB', 'laptops.ssdGB', 'monitor.hz', 'psu.watts', 'cpu.cores', 'gpu.vram', 'storage.capacity']));
  });
  it('size pills go from small to large, "Other" last', () => {
    expect(RULES.fan.groups).toEqual(['80–92mm', '120mm', '140mm', '180mm+', OTHER]);
    expect(values('mobo', 'formFactor', [])).toEqual(['mini-itx', 'micro-atx', 'atx', 'e-atx']);
    expect(values('storage', 'formFactor', make(['3.5"', 'M.2 2280', 'Άλλο', '2.5"', 'M.2 2230'].flatMap((formFactor) => times(3, { formFactor })))).at(-1)).toBe('άλλο');
    expect(values('storage', 'formFactor', make(['3.5"', 'M.2 2280', '2.5"', 'M.2 2230'].flatMap((formFactor) => times(3, { formFactor }))))).toEqual(['m.2-2230', 'm.2-2280', '2.5', '3.5']);
  });
  it('sockets, chipsets and series: by company, newest first', () => {
    const sockets = ['LGA1700', 'AM4', 'SP5', 'LGA4677', 'AM5', 'LGA1851', 'LGA1151', 'sTR5'];
    const inOrder = ['am5', 'am4', 'str5', 'sp5', 'lga1851', 'lga1700', 'lga1151', 'lga4677'];
    expect(values('cpu', 'socket', make(sockets.map((socket) => ({ socket }))))).toEqual(inOrder);
    expect(values('mobo', 'socket', make(sockets.map((socket) => ({ socket }))))).toEqual(inOrder);
    const boards = { B550: 'AM4', B760: 'LGA1700', A620: 'AM5', Z890: 'LGA1851', B850: 'AM5', TRX50: 'sTR5', X870E: 'AM5', B860: 'LGA1851', X870: 'AM5', W790: 'LGA4677' };
    expect(values('mobo', 'chipset', make(Object.entries(boards).map(([chipset, socket]) => ({ chipset, socket }))))).toEqual(
      ['x870e', 'x870', 'b850', 'a620', 'b550', 'trx50', 'z890', 'b860', 'b760', 'w790'],
    );
    expect(values('laptops', 'cpu', make(['i5 1334u', 'ryzen 5 220', 'ultra 5 325', 'm5 pro 18c', 'ryzen ai 445', 'ultra 7 355', 'm5', 'core 5 320', 'm4'].map((cpu) => ({ cpu }))))).toEqual(
      ['amd-ryzen-ai', 'amd-ryzen-5', 'intel-core-ultra-7', 'intel-core-ultra-5', 'intel-core-5', 'intel-core-i5', 'apple-m5-pro', 'apple-m5', 'apple-m4'],
    );
    expect(values('laptops', 'gpuModel', make(['arc b390', 'rtx 4050', 'rtx 5070 ti', 'rx 5500m', 'rtx 500', 'rtx 5060', 'gtx 1650', 'rtx 5070'].flatMap((gpu) => times(3, { gpu }))))).toEqual(
      ['rtx-5060', 'rtx-5070', 'rtx-5070-ti', 'rtx-4050', 'gtx-1650', 'rtx-500', 'rx-5500m', 'arc-b390'],
    );
    expect(values('gpu', 'memType', make(['GDDR3', 'GDDR6', 'HBM3', 'GDDR7', 'GDDR6X'].map((memType) => ({ memType }))))).toEqual(['hbm3', 'gddr7', 'gddr6x', 'gddr6', 'gddr3']);
  });
  it('makers follow the number of models shown beside them, not the number of prices', () => {
    const ls = make([...times(5, { brand: 'Few', chip: 'one' }), { brand: 'Many', chip: 'a' }, { brand: 'Many', chip: 'b' }, ...times(9, { brand: OTHER, chip: 'x' })]);
    expect(sidebarOptions(rules('case'), ls).brand.map((o) => o.label)).toEqual(['Many', 'Few', OTHER]);
  });
  it('a folded list keeps its order and shows the six values with the most models', () => {
    const count = { 1: 1, 2: 2, 4: 3, 8: 30, 12: 1, 16: 40, 24: 4, 32: 50, 48: 9, 64: 20, 128: 8 };
    const ls = make(Object.entries(count).flatMap(([gb, n]) => times(n, { capacity: Number(gb) }))).map((l, i) => ({ ...l, chip: `k${i}` }));
    const opts = sidebarOptions(rules('ram'), ls).capacity;
    expect(opts.map((o) => o.value)).toEqual(Object.keys(count).map((gb) => `${gb}gb`));
    expect(opts.filter((o) => !o.folded).map((o) => o.value)).toEqual(['8gb', '16gb', '32gb', '48gb', '64gb', '128gb']);
  });
});

describe('B9: unknown values in the address are ignored', () => {
  const ls = make([{ brand: 'Kingston', capacity: 16, speed: 3200, modules: 2, cas: 30, type: 'DDR5', formFactor: 'Desktop' }]);
  const read = (cat: string, qs: string, listings = ls) => knownFilters(decodeFilters(new URLSearchParams(qs), cfgOf(cat)), cfgOf(cat), listings).extra;
  it('drops them, value by value, and keeps the rest', () => {
    expect(read('ram', 'cap=nonsense')).toEqual({});
    expect(read('ram', 'cap=16gb,nonsense&brand=nobody')).toEqual({ capacity: '16gb' });
    // A yes/no or "fits" test would read nonsense as "no" or "any": they are dropped too.
    expect(read('case', 'rgb=nonsense&fits=nonsense', make([{}]))).toEqual({});
  });
  it('keeps the values older links use, and returns the same object when nothing is wrong', () => {
    expect(read('ram', 'cap=8&speed=3000')).toEqual({ capacity: '8', speed: '3000' });
    // Under the sidebar's minimum count, so not an option, but a part has it.
    expect(read('fan', 'pack=9', make([{ pack: 9 }]))).toEqual({ pack: '9' });
    const f = decodeFilters(new URLSearchParams('cap=16gb'), cfgOf('ram'));
    expect(knownFilters(f, cfgOf('ram'), ls)).toBe(f);
  });
});

describe('B3: no filter twice', () => {
  const bar = (cat: string, qs = '') =>
    renderToStaticMarkup(
      createElement(FilterBar<BaseListing>, { cfg: cfgOf(cat), filters: { ...defaultFilters([]), ...decodeFilters(new URLSearchParams(qs), cfgOf(cat)) }, onChange: () => {}, options: {} }),
    );
  it('a range section is left out where a filter already asks for the same number', () => {
    for (const [cat, label] of [['ram', '(MT/s)'], ['storage', '(GB)'], ['psu', '(W)']]) expect(bar(cat), cat).not.toContain(label);
    expect(bar('gpu')).toContain('(mm)');
  });
  it('an older link with that range still gets the section, to change or clear it', () => {
    expect(bar('ram', 'specMin=6000')).toContain('(MT/s)');
  });
  it('thresholds that would list the same parts are one choice; the older value keeps its label', () => {
    const ls = make([{ refreshHz: 120 }, { refreshHz: 165 }, { refreshHz: 144 }, { refreshHz: 240 }]);
    expect(values('laptops', 'refreshHz', ls)).toEqual(['120', '144', '165']);
    const x = rules('laptops').extraFilters.find((f) => f.key === 'refreshHz')!;
    expect(x.legacy?.('90')).toBe('≥ 90 Hz');
    expect(x.test(ls[0], '90')).toBe(true);
    expect(values('laptops', 'refreshHz', make([{ refreshHz: 100 }, { refreshHz: 144 }]))[0]).toBe('90');
  });
});

describe('B3: laptop storage, and lists that keep their own order', () => {
  const ls = make([500, 512, 1920, 2000, 4100].flatMap((ssdGB) => times(5, { ssdGB })));
  it('500GB sits with 512GB, 2TB and 4TB are choices; links with the old choices still work', () => {
    expect(values('laptops', 'ssdGB', ls)).toEqual(['le256', '512gb', '2000gb', '4000gb']);
    const x = rules('laptops').extraFilters.find((f) => f.key === 'ssdGB')!;
    const sizes = (v: string) => [...new Set(ls.filter((l) => x.test(l, v)).map((l) => (l as unknown as { ssdGB: number }).ssdGB))];
    expect([sizes('500gb'), sizes('512gb'), sizes('gt1000')]).toEqual([[500, 512], [500, 512], [1920, 2000, 4100]]);
    const f = decodeFilters(new URLSearchParams('ssdGB=500gb,gt1000'), cfgOf('laptops'));
    expect(knownFilters(f, cfgOf('laptops'), ls)).toBe(f);
  });
  it('a number with few models but many prices is not folded away', () => {
    const psu = make([450, 500, 550, 600, 650, 700, 750, 850].flatMap((watts) => times(5, { watts, chip: `${watts}W` })));
    const extra = times(20, { watts: 850, chip: '850W' });
    const more = make([...[450, 500, 550, 600, 650, 700, 750].flatMap((watts) => [0, 1, 2].map((i) => ({ watts, chip: `${watts}W ${i}` }))), ...extra]);
    const opts = sidebarOptions(rules('psu'), [...psu, ...more]).watts;
    expect(opts.find((o) => o.value === '850w')!.folded).toBeUndefined();
  });
  it('PCIe stays newest first', () => expect(values('storage', 'pcie', [])).toEqual(['5', '4', '3']));
});

it('an option no product of the category has is marked, so the sidebar leaves it out (B4)', () => {
  const ls = [{ source: 'skroutz', price: 50, capacity: 500, media: 'SSD', tbw: 100, chip: 'A', title: 'A', brand: 'A' }] as unknown as BaseListing[];
  const tbw = sidebarOptions(rules('storage'), ls).tbw;
  expect(tbw.filter((o) => !o.none).map((o) => o.value)).toEqual(['le150']);
  expect(tbw.some((o) => o.none)).toBe(true);
});
