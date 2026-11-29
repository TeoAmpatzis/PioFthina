// V4 R2 (owner 2026-11-28): every category opens with nothing ticked (all models, workstation/server last), numbered pages,
// the price histogram's round bins, storage TBW buckets, and the motherboards' socket tree grouped by platform.
import { describe, expect, it } from 'vitest';
import { CATEGORIES, CATEGORY_IDS, type CategoryConfig } from '../../src/lib/categories';
import { MOBO_RULES, STORAGE_RULES, TBW_BUCKETS, tbwBucket } from '../../src/lib/categoryRules';
import { activeFilterCount, applyFilters, defaultFilters, pageSize } from '../../src/lib/filtering';
import { decodeFilters, encodeFilters, leavePick } from '../../src/lib/filterUrl';
import { priceBins, priceSpan } from '../../src/components/catalogue/priceBins';
import { productSpecs } from '../../src/components/catalogue/specs';
import type { BaseListing, CpuListing, MoboListing, StorageListing } from '../../src/types';

const cfgOf = (id: string) => CATEGORIES[id as keyof typeof CATEGORIES] as unknown as CategoryConfig<BaseListing>;

describe('defaults: nothing pre-selected on entry', () => {
  it('every category: no segment, group, source, extra or switch set, and a bare address encodes to nothing', () => {
    for (const id of CATEGORY_IDS) {
      const cfg = cfgOf(id);
      const d = defaultFilters(cfg.groups);
      expect(d.segment, id).toBe('all');
      expect(activeFilterCount(d, cfg.groups), id).toBe(0);
      expect(encodeFilters(d, cfg), id).toBe('');
      expect(decodeFilters(new URLSearchParams(), cfg), id).toEqual(d);
    }
  });
  it('an older link that names the desktop view still gets it, and shows as one filter', () => {
    const cfg = cfgOf('cpu');
    const f = decodeFilters(new URLSearchParams('seg=main'), cfg);
    expect(f.segment).toBe('main');
    expect(activeFilterCount(f, cfg.groups)).toBe(1);
    expect(encodeFilters(f, cfg)).toBe('seg=main');
  });
  it('the builder picker keeps its desktop default, which is not counted as a filter there and is dropped on leaving it', () => {
    const cfg = cfgOf('cpu');
    const f = decodeFilters(new URLSearchParams('pick=1'), cfg);
    expect(f.segment).toBe('main');
    expect(activeFilterCount(f, cfg.groups)).toBe(0);
    expect(leavePick(f).segment).toBe('all');
  });
  it('the default view lists server CPUs too, after the desktop ones', () => {
    const cfg = cfgOf('cpu') as unknown as CategoryConfig<CpuListing>;
    const l = (id: string, chip: string, price: number) => ({ id, source: 'skroutz', title: chip, price, brand: chip.startsWith('Ryzen') || chip.startsWith('EPYC') ? 'AMD' : 'Intel', chip, cores: 8, socket: chip.startsWith('EPYC') ? 'SP5' : 'AM5', packaging: 'Box', igpu: true }) as unknown as CpuListing;
    const models = applyFilters([l('a', 'EPYC 9124', 900), l('b', 'Ryzen 7 9700X', 300)], defaultFilters(cfg.groups), cfg);
    expect(models.map((m) => m.key)).toEqual(['Ryzen 7 9700X', 'EPYC 9124']);
  });
});

describe('numbered pages', () => {
  it('24 cards or 30 rows a page; an address that names its own size keeps it', () => {
    expect(pageSize(0, true)).toBe(24);
    expect(pageSize(0, false)).toBe(30);
    expect(pageSize(100, true)).toBe(100);
  });
  it('the page number round-trips, page 1 is not written', () => {
    const cfg = cfgOf('gpu');
    expect(encodeFilters({ ...defaultFilters(cfg.groups), page: 3 }, cfg)).toBe('page=3');
    expect(decodeFilters(new URLSearchParams('page=3'), cfg).page).toBe(3);
    expect(decodeFilters(new URLSearchParams('page=0'), cfg).page).toBe(1);
  });
});

describe('price histogram', () => {
  it('round bins over the 1st–97th percentile: about 24 bars, the dear few in the last one', () => {
    const prices = [...Array.from({ length: 900 }, (_, i) => 100 + i), 9000, 15000, 30000].sort((a, b) => a - b);
    const [lo, hi] = priceSpan(prices)!;
    expect(lo).toBeLessThanOrEqual(prices[9]);
    expect(hi).toBeLessThan(2000);
    const { edges, bars } = priceBins(prices, lo, hi);
    expect(bars.length).toBeGreaterThanOrEqual(18);
    expect(bars.length).toBeLessThanOrEqual(30);
    expect(edges).toHaveLength(bars.length + 1);
    expect(bars.reduce((a, b) => a + b, 0)).toBe(prices.length);
    // Round widths: every edge is a multiple of the step.
    const step = edges[1] - edges[0];
    expect(edges.every((e, i) => Math.abs(e - edges[0] - i * step) < 1e-6)).toBe(true);
    // More than two bars carry offers (the bug: 10 linear bars from 0 to p98 put nearly everything in the first two).
    expect(bars.filter((n) => n > 0).length).toBeGreaterThan(bars.length / 2);
  });
});

describe('storage TBW', () => {
  const tbw = STORAGE_RULES.extraFilters.find((x) => x.key === 'tbw')!;
  it('named buckets, only a stated TBW matches, and matchValue agrees with test', () => {
    expect(tbw.options([]).map((o) => o.value)).toEqual(TBW_BUCKETS.map((b) => b.value));
    const s = (v: number | null) => ({ tbw: v }) as StorageListing;
    expect([150, 151, 600, 1200, 2400].map((v) => tbwBucket(v))).toEqual(['le150', '151-400', '401-800', '801-1600', 'gt1600']);
    expect(tbwBucket(null)).toBeNull();
    for (const v of [null, 80, 600, 1601]) for (const b of TBW_BUCKETS) expect(tbw.test(s(v), b.value)).toBe(tbw.matchValue!(s(v)) === b.value);
  });
  it('comma multi-select in the address', () => {
    const cfg = cfgOf('storage');
    const f = decodeFilters(new URLSearchParams('tbw=401-800,801-1600'), cfg);
    expect(f.extra.tbw).toBe('401-800,801-1600');
    expect(encodeFilters(f, cfg)).toBe('tbw=401-800,801-1600');
  });
  it('the list line shows the TBW when it is stated, and nothing about it when not', () => {
    const l = { media: 'SSD', iface: 'NVMe', formFactor: 'M.2 2280', capacity: 1000, readMBs: 7000, price: 80 } as unknown as StorageListing;
    const line = (x: StorageListing) => productSpecs('storage', x, 'el').map((s) => s.value).filter(Boolean).slice(0, 3);
    expect(line({ ...l, tbw: 600 })).toContain('600 TBW');
    expect(line(l).join(' ')).not.toMatch(/TBW/);
  });
});

describe('motherboard sockets', () => {
  it('the sidebar socket list is a tree under its platform', () => {
    const socket = MOBO_RULES.extraFilters.find((x) => x.key === 'socket')!;
    const opts = socket.options([{ socket: 'AM5' }, { socket: 'LGA1700' }, { socket: 'AM4' }, { socket: 'sTR5' }] as MoboListing[]);
    expect(Object.fromEntries(opts.map((o) => [o.value, o.group]))).toEqual({ am5: 'AMD', lga1700: 'Intel', am4: 'AMD', str5: 'AMD' });
    // The platform filter is the pills' (hidden in the sidebar); older links still decode.
    expect(MOBO_RULES.extraFilters.find((x) => x.key === 'platform')!.hidden).toBe(true);
    expect(decodeFilters(new URLSearchParams('platform=amd&sock=am5'), cfgOf('mobo'))).toMatchObject({ groups: ['AM5'], extra: { platform: 'amd' } });
  });
});
