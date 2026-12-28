// A search that names a category opens that category, with its filters. Every address is decoded with the real category
// config: decodeFilters drops an unknown value silently, so comparing the text of the address is not enough.
import { describe, expect, it } from 'vitest';
import { CATEGORIES, type CategoryConfig } from '../../src/lib/categories';
import { categoryIntent, closestCategories, suggest } from '../../src/lib/categoryIntent';
import { CATEGORY_LIST } from '../../src/lib/routes';
import { CATS } from '../../src/shell/nav';
import { tr } from '../../src/lib/i18n';
import { MOBO_SOCKETS, MONITOR_RULES, STORAGE_RULES } from '../../src/lib/categoryRules';
import { decodeFilters } from '../../src/lib/filterUrl';
import { prepare } from '../../src/lib/search';
import { slug } from '../../src/lib/slug';
import type { BaseListing, Category, MonitorListing, StorageListing } from '../../src/types';

/** What the category page reads from the address: the ticked extra filters, and the ticked pills (none = all). */
function open(query: string): Record<string, unknown> | null {
  const hit = categoryIntent(query);
  if (!hit) return null;
  const url = new URL(hit.href, 'https://x');
  const cfg = CATEGORIES[hit.cat] as unknown as CategoryConfig<BaseListing>;
  const f = decodeFilters(url.searchParams, cfg);
  expect(url.pathname).toBe(`/${hit.cat}`);
  return { cat: hit.cat, ...f.extra, ...(f.groups.length ? { groups: f.groups } : {}) };
}

const SSD = ['NVMe', 'SATA SSD', 'SAS SSD'];

describe('a query that names a category', () => {
  it.each<[string, Record<string, unknown>]>([
    // The owner's table.
    ['ακουστικά', { cat: 'headphones' }],
    ['ψύκτρα', { cat: 'cooler' }],
    ['κουτί', { cat: 'case' }],
    ['φορητός', { cat: 'laptops' }],
    ['σκληρός δίσκος', { cat: 'storage', groups: ['HDD'] }],
    ['nvme', { cat: 'storage', groups: ['NVMe'] }],
    ['μητρική am5', { cat: 'mobo', groups: ['AM5'] }],
    ['am5 motherboard', { cat: 'mobo', groups: ['AM5'] }],
    ['τροφοδοτικο 750w', { cat: 'psu', watts: '750w' }],
    ['hdd 4tb', { cat: 'storage', capacity: '4-6tb', groups: ['HDD'] }],
    ['aio 360', { cat: 'cooler', radiator: '360' }],
    ['laptop rtx 4060', { cat: 'laptops', gpuModel: 'rtx-4060' }],
    ['οθονη 27', { cat: 'monitor', groups: ['25–27"'] }],
    ['monitor', { cat: 'monitor' }],
    ['οθόνη', { cat: 'monitor' }],
    ['ssd', { cat: 'storage', groups: SSD }],
    ['ram', { cat: 'ram' }],
    ['laptop', { cat: 'laptops' }],
    ['psu', { cat: 'psu' }],
    // Accents, capitals, plurals, phrases, spaced units.
    ['ΦΟΡΗΤΟΙ', { cat: 'laptops' }],
    ['ψύκτρες', { cat: 'cooler' }],
    ['μητρικες', { cat: 'mobo' }],
    ['Κουτιά', { cat: 'case' }],
    ['σκληροί δίσκοι', { cat: 'storage', groups: ['HDD'] }],
    ['cpu cooler', { cat: 'cooler' }],
    ['case fan', { cat: 'fan' }],
    ['mouse pad', { cat: 'mousepad' }],
    ['κάρτες γραφικών', { cat: 'gpu' }],
    ['μνήμη ram 32 gb', { cat: 'ram', capacity: '32gb' }],
    ['ram ddr5', { cat: 'ram', groups: ['DDR5'] }],
    ['psu 750 w', { cat: 'psu', watts: '750w' }],
    ['psu 1200w', { cat: 'psu', watts: 'gt1000' }],
    ['psu 400', { cat: 'psu', watts: 'le450' }],
    ['motherboard sTR5', { cat: 'mobo', socket: 'str5' }],
    ['am5 cpu', { cat: 'cpu', socket: 'am5' }],
    ['υδρόψυξη', { cat: 'cooler', groups: ['AIO 120–140', 'AIO 240–280', 'AIO 360–420'] }],
    ['1tb nvme', { cat: 'storage', capacity: '1tb', groups: ['NVMe'] }],
    ['laptop rtx4060 ti', { cat: 'laptops', gpuModel: 'rtx-4060-ti' }],
  ])('%s', (query, expected) => {
    expect(open(query)).toEqual(expected);
  });

  // Every other word must be one of the category's specs; anything else stays a product search.
  it.each(['cooler master', 'Marshall Monitor III', 'Rampage', 'airpods', 'macbook', 'ryzen 5', 'rtx5070', 'rtx 5060', 'am5', '750w gold', '32gb ddr5', 'samsung monitor', 'monitor 3', 'ψύκτρα am5', 'ssd ram', 'ra', ''])(
    'not a category: «%s»',
    (query) => {
      expect(categoryIntent(query)).toBeNull();
    },
  );

  it('every name and word of every category opens that category, in both languages', () => {
    const products = ['macbook', 'chromebook', 'airpods'];
    for (const cat of CATEGORY_LIST) {
      const { name, one = name, words } = CATS[cat];
      for (const w of [tr('el', name), tr('en', name), tr('el', one), tr('en', one), ...words])
        if (!products.includes(w)) expect(categoryIntent(w)?.cat, `${cat}: ${w}`).toBe(cat);
    }
  });

  it('opens every socket pill of the boards as that pill', () => {
    for (const socket of MOBO_SOCKETS) expect(open(`motherboard ${socket}`)).toEqual({ cat: 'mobo', groups: [socket] });
  });

  it('picks the monitor size and drive capacity the category filters would', () => {
    for (const size of [24, 24.5, 27, 27.5, 32, 34, 49])
      expect(new URL(categoryIntent(`monitor ${size}`)!.href, 'https://x').searchParams.get('size')).toBe(slug(MONITOR_RULES.group({ size } as MonitorListing)));
    const capacity = STORAGE_RULES.extraFilters.find((f) => f.key === 'capacity')!;
    for (const [q, gb] of [['128gb', 128], ['240gb', 240], ['500gb', 500], ['1tb', 1000], ['2tb', 2000], ['4tb', 4000], ['8tb', 8000], ['18tb', 18000]] as const)
      expect(capacity.test({ capacity: gb } as StorageListing, open(`hdd ${q}`)!.capacity as string)).toBe(true);
  });
});

describe('a query that found nothing', () => {
  const index = prepare({ cats: { mouse: { m: [['Logitech G502', 40]], mk: ['Logitech'] } } });
  it('the dropdown shows the other words inside the named category', () => {
    expect(suggest(index, 'ποντίκι logitech')).toMatchObject({ q: 'logitech', groups: [{ cat: 'mouse' }] });
    expect(suggest(index, 'οθόνη logitech').groups).toEqual([]);
    expect(suggest(index, 'logitech').q).toBe('logitech');
  });
  const close = (q: string): Category[] => closestCategories(index, q);
  it('points at the categories it names, else where one of its words finds models', () => {
    expect(close('samsung monitor')).toEqual(['monitor']);
    expect(close('ψύκτρα am5')).toEqual(['cooler']);
    expect(close('logitech zzz')).toEqual(['mouse']);
    expect(close('zzzz')).toEqual([]);
  });
});
