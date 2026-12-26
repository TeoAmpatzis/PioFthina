import { describe, expect, it } from 'vitest';
import { dealIsFresh } from '../../src/lib/homeData';
import { dealRows } from '../../src/lib/dealsFile';
import { homeFile, keyLabel } from '../../src/lib/homeFile';
import { photoId } from '../../src/lib/images';
import { CATEGORY_LIST } from '../../src/lib/routes';
import type { AutoFile, BaseListing, Latest, ModelChunk, ModelEntry } from '../../src/types';
import type { BuilderFiles } from '../../src/lib/derive';
import { decodeShare } from '../../src/lib/share';

const now = Date.parse('2026-11-04T12:00:00Z');
const at = new Date(now).toISOString();
const listing = { id: 'one', source: 'skroutz', price: 80, title: 'Exact product', chip: 'Family', scrapedAt: at, shipping: null } as BaseListing;
const latest = { updatedAt: at, sources: { skroutz: { count: 1, ok: true, updatedAt: at } }, listings: [listing] } as Latest;
const history = Array.from({ length: 40 }, (_, i) => ({ d: new Date(now - (39 - i) * 864e5).toISOString().slice(0, 10), min: i === 39 ? 80 : 100, source: 'skroutz' as const }));
const entry = { key: 'family', slug: 'family', chip: 'Family', listings: [listing], history } as ModelEntry;
const chunks = (entries: ModelEntry[]) => [{ v: 1, builtAt: at, sources: {}, models: Object.fromEntries(entries.map((e) => [e.slug, e])) }] as ModelChunk[];
const auto = { v: 1, builtAt: at, grid: { from: 700, to: 2500, step: 50 }, slots: ['cpu'], keys: ['CPU|true'], builds: [[1, 0, 650]], uses: { 'gaming-1080p': [0], 'gaming-1440p': [], 'gaming-4k': [] }, min: { 'gaming-1080p': 0, 'gaming-1440p': -1, 'gaming-4k': -1 } } as unknown as AutoFile;
const slots = { cpu: { v: 2, builtAt: at, cols: ['id', 'source', 'chip', 'price', 'title', 'coolerIncluded'], rows: [['cpu', 'skroutz', 'CPU', 650, 'CPU product', true]] } } as unknown as BuilderFiles['slots'];

describe('homepage derived feed', () => {
  it('requires trusted history from today or yesterday and source evidence no older than 24 hours', () => {
    expect(dealIsFresh({ date: '2026-11-03', checkedAt: '2026-11-03T12:00:00Z' }, now)).toBe(true);
    for (const date of ['2026-11-02', '2026-11-05', '2026-02-30', 'garbage']) expect(dealIsFresh({ date, checkedAt: at }, now)).toBe(false);
    for (const checkedAt of ['2026-11-03T11:59:59Z', '2026-11-04T12:00:01Z', '', 'garbage']) expect(dealIsFresh({ date: '2026-11-04', checkedAt }, now)).toBe(false);
  });

  it('counts source listings and models, gives one entry per published category, and marks the new ones for 30 days', () => {
    const file = homeFile({ gpu: { ...latest, listings: [listing, { ...listing, source: 'bestprice', price: 90 }] } }, { gpu: chunks([entry]) }, auto, slots, at);
    expect(file.categories.map((c) => c.id)).toEqual(CATEGORY_LIST);
    expect(file.categories.find((c) => c.id === 'gpu')).toEqual({ id: 'gpu', count: 2, models: 1, isNew: false });
    expect(file.categories.find((c) => c.id === 'ram')).toEqual({ id: 'ram', count: 0, models: 0, isNew: false });
    // 2026-11-04 is before every peripheral went public: nothing is «Νέα» yet.
    expect(file.categories.filter((c) => c.isNew)).toEqual([]);
    const later = homeFile({}, {}, auto, slots, '2026-12-12T12:00:00Z');
    // monitor 2026-11-11 is 31 days old, mouse (11-12) 30 days: out; headphones (11-14), mousepads (11-17) and laptops (12-06) are in.
    expect(later.categories.filter((c) => c.isNew).map((c) => c.id)).toEqual(['headphones', 'mousepad', 'laptops']);
    expect(file.updatedAt).toBe(at);
    // The hero's age is the OLDEST source that supplies listings; an empty source does not count.
    const old = '2026-11-03T00:00:00Z';
    const aged = homeFile({ gpu: { ...latest, sources: { skroutz: { count: 1, ok: true, updatedAt: at }, shopflix: { count: 1, ok: true, updatedAt: old }, eshop: { count: 0, ok: false, updatedAt: '2026-10-01T00:00:00Z' } } as Latest['sources'] } }, {}, auto, slots, at);
    expect(aged.updatedAt).toBe(old);
  });

  it('names the builder keys and the ready builds briefly; a gaming build without a card has no tier', () => {
    expect(keyLabel('gpu', { chip: 'RTX 5060', vram: 8, partner: 'Zotac' })).toBe('RTX 5060 8GB (Zotac)');
    expect(keyLabel('ram', { chip: 'DDR5 16GB', capacity: 16, type: 'DDR5', speed: 5600, brand: 'Patriot' })).toBe('16GB DDR5 5600 (Patriot)');
    expect(keyLabel('cpu', { chip: 'Ryzen 5 7600' })).toBe('Ryzen 5 7600');
    const file = homeFile({}, {}, auto, slots, at);
    expect(file.keyLabels).toEqual({ 'CPU|true': 'CPU' });
    expect(file.builds[1]).toMatchObject({ short: ['CPU'], tier: null });
    expect(file.builds[0]).toMatchObject({ short: [], tier: null });
  });

  it('lists the deals the badges show (30-day reference), leaves out stale or dearer listings, and limits drops in stable order', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100 } as BaseListing;
    const other = { ...deal, id: 'two', source: 'bestprice', price: 99 } as BaseListing; // the second listing that confirms the price
    const entries = Array.from({ length: 7 }, (_, i) => ({ ...entry, listings: [deal, other], slug: `family-${i}`, key: `family-${i}` }));
    entries[0] = { ...entries[0], photo: true } as ModelEntry;
    const file = homeFile({ gpu: latest }, { gpu: chunks(entries) }, auto, slots, at);
    expect(file.deals).toHaveLength(6);
    expect(file.deals.map((d) => d.href)).toEqual(entries.slice(0, 6).map((e) => `/gpu/${e.slug}`));
    // n = trusted daily lows in the 30 days before today; pts = the deals page's 30-day line (today included), in cents.
    const pts = [...Array(29).fill(100), 80];
    expect(file.deals[0]).toMatchObject({ cat: 'gpu', price: 80, median: 100, percent: 20, checkedAt: at, date: '2026-11-04', n: 30, pts, img: `gpu/${photoId('gpu', 'family-0')}` });
    expect(file.deals[1].img).toBeNull();
    for (const bad of [
      { ...entry, listings: [listing, other] }, // no deal decided by the build
      { ...entry, listings: [{ ...deal, scrapedAt: '2026-11-02T12:00:00Z' }, other] }, // not checked in the last 24 hours
      { ...entry, listings: [{ ...deal, price: 95 }, other] }, // the model is at a deal, this offer is not
      { ...entry, listings: [{ ...deal, dealAlone: true }, { ...other, price: 110, dealAlone: true }] }, // at one price only: not Confirmed
      { ...entry, listings: [{ ...deal, price: 30 }, other] }, // an implausible drop
      { ...entry, listings: [{ ...deal, price: 4, dealRef: 8, dealPct: 50 }, { ...other, price: 5, dealRef: 8, dealPct: 50 }] }, // saves under HOME_MIN_SAVING euros
      { ...entry, listings: [deal] }, // no second listing confirms the price
      { ...entry, listings: [deal, { ...other, price: 161 }] }, // the next offer is more than twice the price
      { ...entry, listings: [{ ...deal, chip: 'RTX A2000' }, { ...other, chip: 'RTX A2000' }] }, // a workstation card: not in the default view
    ]) {
      const bare = homeFile({ gpu: latest }, { gpu: chunks([bad]) }, auto, slots, at);
      expect(bare.deals).toEqual([]);
    }
  });

  it('G3: a category tile reads its drop from the listed deals, so each category has its best deal listed even beyond the six', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100 } as BaseListing;
    const other = { ...deal, id: 'two', source: 'bestprice', price: 99 } as BaseListing;
    const many = Array.from({ length: 6 }, (_, i) => ({ ...entry, listings: [deal, other], slug: `family-${i}`, key: `family-${i}` }));
    // 10% sorts after the six 20% deals and fans have no tab, so it is not listed; it still reaches its tile
    const smaller = { ...entry, slug: 'smaller', key: 'smaller', listings: [{ ...deal, price: 90, dealPct: 10 }, other] };
    const declared = { ...entry, slug: 'declared', key: 'declared', listings: [{ ...listing, price: 60, drop: 40 } as BaseListing, other] };
    const file = homeFile({ gpu: latest, fan: latest }, { gpu: chunks([...many, declared]), fan: chunks([smaller]) }, auto, slots, at);
    const drop = (id: string) => Math.max(0, ...file.deals.filter((d) => d.cat === id).map((d) => d.percent));
    expect(file.deals.map((d) => d.href)).toContain('/fan/smaller');
    expect(drop('gpu')).toBe(20); // the shop's own 40% (declared) does not count
    expect(drop('fan')).toBe(10);
    expect(drop('ram')).toBe(0);
  });

  it('each deal tab keeps its own six besides the overall six, in the same order', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100 } as BaseListing;
    const other = { ...deal, id: 'two', source: 'bestprice', price: 99 } as BaseListing;
    const many = Array.from({ length: 7 }, (_, i) => ({ ...entry, listings: [deal, other], slug: `family-${i}`, key: `family-${i}` }));
    const smaller = { ...entry, slug: 'smaller', key: 'smaller', listings: [{ ...deal, price: 90, dealPct: 10 }, other] };
    const file = homeFile({ gpu: latest, cpu: latest }, { gpu: chunks(many), cpu: chunks([smaller]) }, auto, slots, at);
    expect(file.deals.map((d) => d.href)).toEqual([...many.slice(0, 6).map((e) => `/gpu/${e.slug}`), '/cpu/smaller']);
  });

  it('«Τρία εργαλεία» shows a real product: offers from three sources, cheapest first, with its shipping, and its 30-day line', () => {
    const kit = (source: string, price: number, ship: number | null) => ({ ...listing, id: `${source}-kit`, source, price, shipping: ship, total: ship == null ? null : price + ship }) as BaseListing;
    const ram = { ...entry, key: 'kit', slug: 'kit', chip: 'DDR5 32GB (2×16GB) 6000MHz', listings: [kit('shopflix', 120, null), kit('skroutz', 100, 0), kit('bestprice', 105, 3.5)] };
    const file = homeFile({ ram: latest }, { ram: chunks([ram]) }, auto, slots, at);
    expect(file.demo).toMatchObject({ href: '/ram/kit', name: ram.chip, price: 100, low: false, date: '2026-11-04', checkedAt: at });
    expect(file.demo?.offers).toEqual([{ source: 'skroutz', price: 100, shipping: 0 }, { source: 'bestprice', price: 105, shipping: 3.5 }, { source: 'shopflix', price: 120, shipping: null }]);
    expect(file.demo?.pts).toEqual([...Array(29).fill(100), 80]);
    // Two sources are not enough: no demo, and the page hides that panel (never a made-up price).
    expect(homeFile({ ram: latest }, { ram: chunks([{ ...ram, listings: ram.listings.slice(1) }]) }, auto, slots, at).demo).toBeNull();
  });

  it('the home deals are the same whether or not the deals page guards filtered the rows first', () => {
    const deal = { ...listing, dealPct: 20, dealRef: 100 } as BaseListing;
    const other = { ...deal, id: 'two', source: 'bestprice', price: 99 } as BaseListing;
    const variants = [
      [deal, other], // listed
      [deal], // no second listing
      [{ ...deal, price: 30 }, other], // an implausible drop
      [{ ...deal, chip: 'RTX A2000' }, { ...other, chip: 'RTX A2000' }], // a workstation card
      [{ ...listing, drop: 20 } as BaseListing], // declared only
    ];
    const all = { gpu: chunks(variants.map((listings, i) => ({ ...entry, listings, slug: `v${i}`, key: `v${i}` }))) };
    const guarded = homeFile({ gpu: latest }, all, auto, slots, at).deals;
    const unguarded = homeFile({ gpu: latest }, all, auto, slots, at, dealRows(all, at, false)).deals;
    expect(guarded.map((d) => d.href)).toEqual(['/gpu/v0']);
    expect(unguarded).toEqual(guarded);
  });

  it('G3: one ready build per use at the decision-14 budgets, through autoFor, with canonical keys and unknown shipping disclosed', () => {
    const file = homeFile({}, {}, auto, slots, at);
    expect(file.builds.map((b) => b.use)).toEqual(['everyday', 'gaming-1080p', 'gaming-1440p', 'creating']);
    expect(file.builds[1]).toMatchObject({ available: true, total: 650, parts: { cpu: 'CPU|true' } });
    const shared = decodeShare(new URL(file.builds[1].href, 'https://example.test').searchParams)?.build;
    expect(shared).toMatchObject({ use: 'gaming', res: '1080p', budget: 650, parts: { cpu: { key: 'CPU|true' } } });
    for (const i of [0, 2, 3]) expect(file.builds[i]).toMatchObject({ available: false, href: '/builder' });
    // A use without a gaming screen shares its own use and no resolution.
    const everyday = homeFile({}, {}, { ...auto, min: { ...auto.min, everyday: 0 } } as AutoFile, slots, at).builds[0];
    expect(everyday).toMatchObject({ use: 'everyday', available: true });
    expect(decodeShare(new URL(everyday.href, 'https://example.test').searchParams)?.build).toMatchObject({ use: 'everyday', budget: 650 }); // D2: the card's «~650 €», not the 900 € preset it was built at
    expect(decodeShare(new URL(everyday.href, 'https://example.test').searchParams)?.build.res).toBeUndefined();
  });
});
