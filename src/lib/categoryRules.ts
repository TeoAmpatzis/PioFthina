// The pure part of each category's config (step 4 task 3): what filtering, grouping and the facet counts read
// (pill groups, model key, segment, search text, spec filters), with no React, icons or table cells, so the facet
// worker (facets.worker.ts) can bundle it. categories.tsx spreads these into the full `CategoryConfig`.
import type {
  BaseListing,
  BoardSize,
  CaseListing,
  Category,
  CoolerListing,
  CpuListing,
  FanListing,
  GpuListing,
  HeadphonesListing,
  MoboListing,
  MonitorListing,
  MouseListing,
  MousepadListing,
  LaptopListing,
  PsuListing,
  RamListing,
  StorageListing,
} from '../types';
import { slug } from './slug';
import { NO, YES, type Text } from './text';

/**
 * A category-specific select in the filter sidebar. It is applied per listing, before listings are
 * grouped into models, so a model shows the price of a listing that actually matches.
 */
export interface ExtraFilter<L extends BaseListing> {
  key: string; // key in Filters.extra
  label: Text;
  /** Choices besides "any", in display order. `group`/`sub`: headings the sidebar nests them under (GPU: brand, series). */
  options: (listings: L[]) => { value: string; label: Text; group?: string; sub?: string }[];
  /** One value; `Filters.extra[key]` may hold several, comma-joined (V4: any of them matches, see data.ts `extraValues`). */
  test: (l: L, value: string) => boolean;
  /** Not in the sidebar: still read from addresses (older links) and shown as an active filter (quick chips, legacy). */
  hidden?: boolean;
  /** The section starts folded. */
  closed?: boolean;
  /** Thresholds: one choice at a time (a second tick replaces the first). */
  single?: boolean;
  /** The label of a value that is not one of the options (an older link's "≥ N"), or null. */
  legacy?: (value: string) => Text | null;
  /** What an older link's value is called now (used only when it is no current choice). */
  alias?: (value: string) => string;
  /**
   * Exact-match filters (`oneOf`): the one option value a listing matches (`test(l, v)` ⇔ `matchValue(l) === v`),
   * so the facet counts bucket a model's listings once instead of testing every option (163 makers × 2,600 cases).
   */
  matchValue?: (l: L) => string | null;
  /** How `sidebarOptions` orders the choices (none: as `options` gives them): most models first, numbers ascending, or
   *  thresholds ("≥ N" / "≤ N") with the repeats left out. */
  order?: 'models' | 'number' | 'atLeast' | 'atMost';
  /** Called with the listings about to be filtered or counted, before `test` (a bucket filter learns its buckets). */
  prepare?: (listings: L[]) => void;
}

/** What filtering and counting read of a category (the rest of `CategoryConfig` is display and sorting). */
export interface CategoryRules<L extends BaseListing> {
  id: Category;
  /** Added to a model's name when its chip comes in several variants (GPU: "16GB"). */
  variant?: (l: L) => string;
  /** Pill filter values (data keys), in display/sort order: brands for GPU/CPU, memory type for RAM… */
  groups: string[];
  group: (l: L) => string;
  /** Pill membership when a listing belongs to more than one pill (a dual-mode mouse); default: `group(l) === pill`. */
  matchesGroup?: (l: L, group: string) => boolean;
  /**
   * Split shown as a segmented control (main is the default view, then "All"); omitted when a
   * category has none (cases). `middle`: options between main and pro (storage: NAS), with
   * `segmentOf` saying which one a listing belongs to.
   */
  segments?: { main: Text; pro: Text; middle?: { value: string; label: Text }[] };
  segmentOf?: (l: L) => string;
  /** Same key as `model_key` in scraper/categories.py. */
  modelKey: (l: L) => string;
  isPro: (l: L) => boolean;
  searchText: (l: L) => string;
  extraFilters: ExtraFilter<L>[];
}

// Group keys that come from the data in Greek (see the scrapers) and need an English label.
export const OTHER = 'Άλλο';
export const NO_RATING = 'Χωρίς ένδειξη';
export const AIR = 'Αέρα';
export const GROUP_NAMES: Record<string, Text> = {
  [OTHER]: { el: 'Άλλο', en: 'Other' },
  [NO_RATING]: { el: 'Χωρίς ένδειξη', en: 'Not stated' },
  [AIR]: { el: 'Αέρα', en: 'Air' },
  wireless: { el: 'Ασύρματα', en: 'Wireless' },
  wired: { el: 'Ενσύρματα', en: 'Wired' },
  both: { el: 'Ασύρματα και ενσύρματα', en: 'Wireless and wired' },
  // Headphone pills: the scraper's form factor (bone conduction is listed under open-ear).
  'over-ear': { el: 'Over-ear', en: 'Over-ear' },
  'on-ear': { el: 'On-ear', en: 'On-ear' },
  'in-ear': { el: 'In-ear / ψείρες', en: 'In-ear / earbuds' },
  'open-ear': { el: 'Open-ear / οστική αγωγή', en: 'Open-ear / bone conduction' },
  'bone-conduction': { el: 'Οστική αγωγή', en: 'Bone conduction' },
  // Mousepad pills: the size word a seller states (it is part of the model).
  small: { el: 'Small', en: 'Small' },
  medium: { el: 'Medium', en: 'Medium' },
  large: { el: 'Large', en: 'Large' },
  xl: { el: 'XL', en: 'XL' },
  xxl: { el: 'XXL', en: 'XXL' },
  xxxl: { el: 'XXXL', en: 'XXXL' },
};

/** Whether a listing belongs to a pill: what the filter and the pill counts both use. */
export const matchesGroup = <L extends BaseListing>(cfg: CategoryRules<L>, l: L, group: string): boolean =>
  cfg.matchesGroup ? cfg.matchesGroup(l, group) : cfg.group(l) === group;

export const VENDOR: Text = { el: 'Κατασκευαστής', en: 'Manufacturer' };
export const SIZE: Text = { el: 'Μέγεθος', en: 'Size' };
const SERIES: Text = { el: 'Σειρά', en: 'Series' };
export const MEMORY: Text = { el: 'Μνήμη', en: 'Memory' };

// ---------- Filter builders ----------

type Value = string | number | null | undefined;

/**
 * Distinct values of `get` seen at least `minCount` times: most common first, or ascending. `merge` maps spellings of one
 * value to one key ("Ram"/"RAM"): their counts add up before `minCount` applies, and the commonest spelling stands for them.
 */
function distinct<L>(listings: L[], get: (l: L) => Value, order: 'count' | 'asc', minCount = 1, merge?: (v: string | number) => string): (string | number)[] {
  const counts = new Map<string | number, number>();
  for (const l of listings) {
    const v = get(l);
    if (v != null && v !== '') counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const groups = new Map<string | number, { v: string | number; n: number; top: number }>();
  for (const [v, c] of counts) {
    const k = merge ? merge(v) : v;
    const g = groups.get(k);
    if (!g) groups.set(k, { v, n: c, top: c });
    else {
      g.n += c;
      if (c > g.top) Object.assign(g, { v, top: c });
    }
  }
  const kept = [...groups.values()].filter((g) => g.n >= minCount);
  return order === 'asc' ? kept.sort((x, y) => Number(x.v) - Number(y.v)).map((g) => g.v) : kept.sort((x, y) => y.n - x.n).map((g) => g.v);
}

interface OneOfOptions {
  order?: 'count' | 'asc';
  minCount?: number;
  /** Fixed choices instead of the values found in the data. */
  fixed?: (string | number)[];
  /** Stable re-sort after `order` (e.g. current sockets first). */
  rank?: (v: string) => number;
  fmt?: (v: string) => Text;
}

/** Exact match on one value ("Chipset: B850"). Option values are URL slugs ("micro-atx"). */
function oneOf<L extends BaseListing>(key: string, label: Text, get: (l: L) => Value, o: OneOfOptions = {}): ExtraFilter<L> {
  const matchValue = (l: L) => {
    const x = get(l);
    return x != null ? slug(String(x)) : null;
  };
  return {
    key,
    label,
    options: (ls) => {
      const values = (o.fixed ?? distinct(ls, get, o.order ?? 'count', o.minCount, (v) => slug(String(v)))).map(String);
      if (o.rank) values.sort((a, b) => o.rank!(a) - o.rank!(b));
      // "Ram" and "RAM" (shops spell a maker two ways) are one slug, so one option: `distinct` merged them before minCount,
      // and the commonest spelling labels it (a fixed or ranked list is deduped here, first spelling wins).
      return values.filter((v, i) => values.findIndex((x) => slug(x) === slug(v)) === i).map((v) => ({ value: slug(v), label: o.fmt ? o.fmt(v) : v }));
    },
    test: (l, v) => matchValue(l) === v,
    matchValue,
    order: !o.fixed && !o.rank && o.order !== 'asc' ? 'models' : undefined,
  };
}

/** Numeric threshold: "≥ 16GB", or "≤ CL30" with `max`. */
function threshold<L extends BaseListing>(
  key: string,
  label: Text,
  get: (l: L) => number | null | undefined,
  fmt: (v: number) => Text,
  o: { fixed?: number[]; max?: boolean; minCount?: number } = {},
): ExtraFilter<L> {
  return {
    key,
    label,
    single: true,
    order: o.max ? 'atMost' : 'atLeast',
    // An older link's number that is no choice now.
    legacy: (v) => (/^\d+$/.test(v) ? fmt(Number(v)) : null),
    options: (ls) =>
      (o.fixed ?? (distinct(ls, get, 'asc', o.minCount) as number[])).map((v) => ({ value: String(v), label: fmt(v) })),
    test: (l, v) => {
      const x = get(l);
      return x != null && (o.max ? x <= Number(v) : x >= Number(v));
    },
  };
}

/**
 * V4 boards' named choices over a number: each value seen (most listings first), plus "up to `le`" and "over `gt`" ends.
 * Values carry a unit ("16gb", "le4", "gt16"), so a plain number keeps its older meaning: a link from before V4
 * ("?vram=16") still means "≥ 16" (`max`: "≤"), labelled by `legacyFmt`.
 */
function exact<L extends BaseListing>(
  key: string,
  label: Text,
  get: (l: L) => number | null | undefined,
  o: { unit: string; fmt: (v: number) => Text; le?: { at: number; label: Text }; gt?: { at: number; label: Text }; legacyFmt: (v: number) => Text; minCount?: number; max?: boolean },
): ExtraFilter<L> {
  const unit = new RegExp(`^(\\d+)${o.unit}$`);
  const middle = (v: number) => (!o.le || v > o.le.at) && (!o.gt || v <= o.gt.at);
  const keptOf = (ls: L[]) => (distinct(ls, get, 'count', o.minCount) as number[]).filter(middle);
  let kept: number[] = [];
  // A rare in-between value (under `minCount`) joins the nearest named choice (the commoner one on a tie), so the choices add up
  // to every listing. Without `prepare` (a bare `test`) a value is its own bucket.
  const fold = (x: number) => (kept.length && middle(x) && !kept.includes(x) ? kept.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b)) : x);
  return {
    key,
    label,
    order: 'number',
    options: (ls) => [
      ...keptOf(ls).map((v) => ({ value: `${v}${o.unit}`, label: o.fmt(v) })),
      ...(o.le ? [{ value: `le${o.le.at}`, label: o.le.label }] : []),
      ...(o.gt ? [{ value: `gt${o.gt.at}`, label: o.gt.label }] : []),
    ],
    prepare: (ls) => {
      kept = keptOf(ls);
    },
    test: (l, v) => {
      const x = get(l);
      if (x == null) return false;
      let m;
      if ((m = unit.exec(v))) return fold(x) === Number(m[1]);
      if (o.le && v === `le${o.le.at}`) return x <= o.le.at;
      if (o.gt && v === `gt${o.gt.at}`) return x > o.gt.at;
      return /^\d+$/.test(v) && (o.max ? x <= Number(v) : x >= Number(v));
    },
    legacy: (v) => (/^\d+$/.test(v) ? o.legacyFmt(Number(v)) : null),
  };
}

function yesNo<L extends BaseListing>(key: string, label: Text, get: (l: L) => boolean | undefined): ExtraFilter<L> {
  return {
    key,
    label,
    options: () => [
      { value: 'yes', label: YES },
      { value: 'no', label: NO },
    ],
    test: (l, v) => (v === 'yes') === !!get(l),
  };
}

// Makers an older link names as they were before `maker` (displayNames, B2) corrected them.
const OLD_MAKERS: Record<string, string> = { coolermaster: 'cooler-master', mobile: 'mobile-pixels' };
const vendorFilter = <L extends BaseListing>(): ExtraFilter<L> => ({
  ...oneOf<L>('brand', VENDOR, (l) => l.maker ?? l.brand),
  alias: (v) => OLD_MAKERS[v] ?? v,
});
const atLeastLabel = (label: Text): Text =>
  typeof label === 'string' ? label : { el: `${label.el} (τουλάχιστον)`, en: `${label.en} (at least)` };

// ---------- GPU ----------

export const GPU_WORKSTATION = /^(RTX PRO |RTX A\d|T\d|RTX \d{4} (Ada|\(Pro\)))/;

const GPU_BRANDS = ['NVIDIA', 'AMD', 'Intel'];
/** Newest series first in the chip tree: "RTX 50" > "RTX 40"…, workstation and other last. */
const seriesRank = (s: string) => {
  const m = s.match(/(\d+)/);
  return s === 'Workstation' || s === OTHER ? -1 : s.startsWith('Arc') ? (s.endsWith('B') ? 2 : 1) : m ? (s.startsWith('RX') ? Number(m[1]) / 100 : Number(m[1])) : 0;
};

/** A card's series as a number (newer is higher; compare within one brand only): "RTX 50" 50, "RX 9000" 90. */
export const gpuSeriesRank = (chip: string) => seriesRank(gpuSeries(chip));

const gpuBrand = (chip: string) => (/^RX /.test(chip) ? 'AMD' : /^Arc /.test(chip) ? 'Intel' : 'NVIDIA');
/** One generation scale across brands: RTX 50 / RX 9000 / Arc B 4, RTX 40 / RX 7000 / Arc A 3, RTX 30 / RX 6000 2, older 1. */
function gpuGen(chip: string): number {
  if (/^RTX 50|^RX 9\d{3}|^Arc B/.test(chip)) return 4;
  if (/^RTX 40|^RX 7\d{3}|^Arc A/.test(chip)) return 3;
  if (/^RTX 30|^RX 6\d{3}/.test(chip)) return 2;
  return 1;
}

const CPU_PLATFORMS = [['AM4', 'AM5'], ['LGA1151', 'LGA1200', 'LGA1700', 'LGA1851']];

/** Compare's "close price" suggestions: is `cand` a poor match for `me`? GPU: an older series of the same brand; CPU: two or more sockets older on its platform (AM4 under AM5 is fine, LGA1200 under LGA1851 is not); board: another socket; RAM: another DDR type. Other categories: never. */
export function staleSuggestion(cat: string, me: Record<string, unknown>, cand: Record<string, unknown>): boolean {
  if (cat === 'gpu') {
    const a = String(me.chip);
    const b = String(cand.chip);
    // Another brand: generations compare on one scale (RTX 50 = RX 9000 = Arc B); the same brand: the series number.
    return gpuBrand(a) === gpuBrand(b) ? gpuSeriesRank(b) < gpuSeriesRank(a) : gpuGen(b) < gpuGen(a);
  }
  if (cat === 'mobo') return !!me.socket && !!cand.socket && me.socket !== cand.socket;
  if (cat === 'ram') return !!me.type && !!cand.type && me.type !== cand.type;
  if (cat === 'cpu') {
    const sock = (l: Record<string, unknown>) => String(l.socket ?? '').toUpperCase();
    const list = CPU_PLATFORMS.find((p) => p.includes(sock(me)));
    return !!list && list.includes(sock(cand)) && list.indexOf(sock(me)) - list.indexOf(sock(cand)) >= 2;
  }
  return false;
}

/** "RTX 50", "GTX 16", "RX 9000", "Arc B". */
function gpuSeries(chip: string): string {
  let m;
  if (GPU_WORKSTATION.test(chip)) return 'Workstation';
  if ((m = chip.match(/^(RTX|GTX) (\d{2})\d{2}/))) return `${m[1]} ${m[2]}`;
  if ((m = chip.match(/^RX (\d)\d{3}/))) return `RX ${m[1]}000`;
  if ((m = chip.match(/^Arc ([AB])/))) return `Arc ${m[1]}`;
  return OTHER;
}

/** Board «Χαρακτηριστικά»: only what a shop's title says (OC, white, water cooling); nothing is guessed. */
const GPU_TAGS: { value: string; label: Text; re: RegExp }[] = [
  { value: 'oc', label: { el: 'Εργοστασιακό overclock (OC)', en: 'Factory overclock (OC)' }, re: /\bOC\b|\bO\d{1,2}G\b/i },
  { value: 'white', label: { el: 'Λευκή', en: 'White' }, re: /\bwhite\b|λευκ/i },
  { value: 'water', label: { el: 'Με υδρόψυξη', en: 'Water cooled' }, re: /\bwater\s?force\b|\bwaterblock\b|\bliquid\b|\bhydro\b|\bAIO\b/i },
];
const GPU_PSU = [450, 550, 650, 750, 850];

export const GPU_RULES: CategoryRules<GpuListing> = {
  id: 'gpu',
  groups: ['NVIDIA', 'AMD', 'Intel'],
  group: (l) => l.brand,
  segments: { main: 'Gaming', pro: 'Workstation' },
  modelKey: (l) => `${l.chip} ${l.vram}GB`,
  variant: (l) => `${l.vram}GB`,
  isPro: (l) => GPU_WORKSTATION.test(l.chip),
  searchText: (l) => `${l.chip} ${l.title} ${l.partner}`,
  extraFilters: [
    {
      ...oneOf<GpuListing>('chip', { el: 'Μοντέλο κάρτας', en: 'Card model' }, (l) => l.chip),
      // Brand, then series (newest first), then the chips from the slowest up, as the board's tree.
      options: (ls) => {
        const seen = new Map<string, GpuListing>();
        for (const l of ls) if (!seen.has(l.chip)) seen.set(l.chip, l);
        const num = (c: string) => Number(c.match(/\d+/)?.[0] ?? 0);
        return [...seen.values()]
          .map((l) => ({ value: slug(l.chip), label: l.chip, group: l.brand as string, sub: gpuSeries(l.chip) }))
          .sort((a, b) => GPU_BRANDS.indexOf(a.group) - GPU_BRANDS.indexOf(b.group) || seriesRank(b.sub) - seriesRank(a.sub) || num(a.label) - num(b.label) || a.label.localeCompare(b.label));
      },
    },
    exact('vram', { el: 'Μνήμη κάρτας (VRAM)', en: 'Card memory (VRAM)' }, (l) => l.vram, {
      unit: 'gb',
      fmt: (v) => `${v}GB`,
      le: { at: 4, label: { el: '4GB ή λιγότερο', en: '4GB or less' } },
      legacyFmt: (v) => `≥ ${v}GB`,
    }),
    // HBM, then GDDR, newest first.
    oneOf<GpuListing>('memType', { el: 'Τύπος μνήμης', en: 'Memory type' }, (l) => l.memType, { rank: (v) => (v.startsWith('HBM') ? -100 : 0) - parseInt(v.replace(/\D/g, ''), 10) * 2 - (v.endsWith('X') ? 1 : 0) }),
    {
      key: 'psu',
      label: { el: 'Τροφοδοτικό που έχεις', en: 'Power supply you have' },
      single: true, // one power supply
      options: () => [
        ...GPU_PSU.map((w) => ({ value: `${w}w`, label: `${w} W` })),
        { value: '1000w', label: { el: '1000 W και πάνω', en: '1000 W and up' } },
      ],
      // The maker's stated minimum only: a card without one matches no choice.
      test: (l, v) => l.minPsu != null && l.minPsu <= Number(v.replace('w', '')),
    },
    oneOf('partner', { el: 'Κατασκευαστής κάρτας', en: 'Card maker' }, (l) => l.partner),
    {
      key: 'tag',
      label: { el: 'Χαρακτηριστικά', en: 'Features' },
      options: () => GPU_TAGS.map(({ value, label }) => ({ value, label })),
      test: (l, v) => GPU_TAGS.find((t) => t.value === v)?.re.test(l.title) ?? false,
    },
    // Before V4 a sidebar filter; the chip tree's series headings replaced it. Older links still work.
    { ...oneOf<GpuListing>('series', SERIES, (l) => gpuSeries(l.chip), { fmt: (v) => GROUP_NAMES[v] ?? v }), hidden: true },
  ],
};

// ---------- CPU ----------

/** "Ryzen 7", "Core Ultra 5", "Core i5", "Xeon Gold", "Threadripper PRO". */
function cpuSeries(chip: string): string {
  const xeon = chip.match(/^Xeon (Platinum|Gold|Silver|Bronze|w\d)/);
  if (xeon) return `Xeon ${xeon[1]}`;
  return chip.match(/^(Threadripper PRO|Threadripper|EPYC|Ryzen \d|Core Ultra \d|Core i\d|Core \d|Xeon|Athlon|Pentium|Celeron)/)?.[1] ?? OTHER;
}

// AMD then Intel, each newest first: desktop, then workstation, then server.
// shortcut: a socket not listed goes last; add it here when one ships.
const SOCKET_ORDER = [
  'am5', 'am4', 'am3+', 'am3', 'fm2+', 'fm2', 'str5', 'swrx8', 'tr4', 'sp6', 'sp5', 'sp3',
  'lga1851', 'lga1700', 'lga1200', 'lga1151', 'lga1150', 'lga1155', 'lga1156', 'lga775', 'lga7529', 'lga4710', 'lga4677', 'lga4189', 'lga3647', 'lga2066', 'lga2011', 'lga1366',
];
const socketRank = (s: string) => {
  const i = SOCKET_ORDER.indexOf(s.toLowerCase());
  return i >= 0 ? i : SOCKET_ORDER.length;
};

export const CPU_RULES: CategoryRules<CpuListing> = {
  id: 'cpu',
  groups: ['AMD', 'Intel'],
  group: (l) => l.brand,
  segments: { main: 'Desktop', pro: 'Server / HEDT' },
  modelKey: (l) => l.chip,
  isPro: (l) => /^(EPYC|Threadripper|Xeon)/.test(l.chip),
  searchText: (l) => `${l.chip} ${l.title} ${l.socket ?? ''}`,
  extraFilters: [
    oneOf<CpuListing>('socket', 'Socket', (l) => l.socket, { rank: socketRank }),
    exact('cores', { el: 'Πυρήνες', en: 'Cores' }, (l) => l.cores, {
      unit: 'core',
      fmt: (v) => ({ el: `${v} πυρήνες`, en: `${v} cores` }),
      le: { at: 4, label: { el: 'έως 4', en: 'up to 4' } },
      gt: { at: 16, label: { el: 'πάνω από 16', en: 'over 16' } },
      legacyFmt: (v) => ({ el: `≥ ${v} πυρήνες`, en: `≥ ${v} cores` }),
    }),
    yesNo<CpuListing>('igpu', { el: 'Γραφικά μέσα στον επεξεργαστή', en: 'Graphics in the processor' }, (l) => l.igpu),
    oneOf<CpuListing>('packaging', { el: 'Συσκευασία', en: 'Packaging' }, (l) => l.packaging, {
        fixed: ['Tray', 'Box'],
        fmt: (v) => (v === 'Box' ? { el: 'Box (κουτί)', en: 'Box (retail)' } : { el: 'Tray (χωρίς κουτί)', en: 'Tray (OEM)' }),
      }),
    // Not on the V4 board; older links still work.
    { ...oneOf<CpuListing>('series', SERIES, (l) => cpuSeries(l.chip), { fmt: (v) => GROUP_NAMES[v] ?? v }), hidden: true },
  ],
};

// ---------- Motherboards ----------
// Like cases, a board is its own model (vendor + board name); pills are the CPU socket.

export const moboPlatform = (socket: string | null) =>
  !socket ? null : /^LGA/.test(socket) ? 'Intel' : /^(AM|s?TR|SP|sWRX)/i.test(socket) ? 'AMD' : null;
const DESKTOP_SOCKETS = /^(AM5|AM4|AM3\+?|LGA(1851|1700|1200|1151|1150|1155))$/;
export const MOBO_SOCKETS = ['AM5', 'AM4', 'LGA1851', 'LGA1700'];
const BOARD_SIZES: BoardSize[] = ['Mini ITX', 'Micro ATX', 'ATX', 'E-ATX'];

/** Chipsets: AMD then Intel (the platform most of its boards have), desktop before workstation and server, newest first. */
function chipsetFilter(): ExtraFilter<MoboListing> {
  const x = oneOf<MoboListing>('chipset', 'Chipset', (l) => l.chipset);
  return {
    ...x,
    order: undefined,
    options: (ls) => {
      const amd = new Map<string, number>();
      for (const l of ls) if (l.chipset) amd.set(slug(l.chipset), (amd.get(slug(l.chipset)) ?? 0) + (moboPlatform(l.socket) === 'AMD' ? 1 : -1));
      const rank = (v: string) => {
        const c = v.toUpperCase();
        const use = /^(TRX|WRX|W\d)/.test(c) ? 1 : /^(C\d|X[23]99)/.test(c) ? 2 : 0;
        return ((amd.get(v) ?? 0) > 0 ? 0 : 1e5) + use * 1e4 - Number(c.match(/\d+/)?.[0] ?? 0) * 10 - (c.endsWith('E') ? 1 : 0);
      };
      return x.options(ls).sort((a, b) => rank(a.value) - rank(b.value));
    },
  };
}

/** Same as `model_key` in scraper/names.py: letters and digits only. */
const productKey = (chip: string) => chip.toLowerCase().replace(/[^a-z0-9]/g, '');

export const MOBO_RULES: CategoryRules<MoboListing> = {
  id: 'mobo',
  groups: [...MOBO_SOCKETS, OTHER],
  group: (l) => (l.socket && MOBO_SOCKETS.includes(l.socket) ? l.socket : OTHER),
  segments: { main: 'Desktop', pro: 'Server / Workstation' },
  modelKey: (l) => productKey(l.chip),
  // Server/HEDT sockets, workstation chipsets (W790, C266…) and server boards without a chipset name.
  isPro: (l) => !DESKTOP_SOCKETS.test(l.socket ?? '') || !l.chipset || /^[WC]/.test(l.chipset),
  searchText: (l) => `${l.chip} ${l.title} ${l.chipset ?? ''} ${l.socket ?? ''} ${l.formFactor}`,
  extraFilters: [
    vendorFilter(),
    // V4 R2: every socket under its platform (the GPU chip tree's heads); the platform and main-socket pills sit above the list.
    ((x) => ({ ...x, options: (ls: MoboListing[]) => x.options(ls).map((o) => ({ ...o, group: moboPlatform(String(o.label)) ?? OTHER })) }))(
      oneOf<MoboListing>('socket', 'Socket', (l) => l.socket, { rank: socketRank }),
    ),
    chipsetFilter(),
    oneOf<MoboListing>('formFactor', SIZE, (l) => l.formFactor, { fixed: BOARD_SIZES }),
    oneOf<MoboListing>('memory', MEMORY, (l) => l.memory, { fixed: ['DDR5', 'DDR4'] }),
    yesNo('wifi', 'WiFi', (l) => l.wifi),
    // The platform pills above the list (CategoryLayout); hidden from the sidebar, older links still work.
    { ...oneOf<MoboListing>('platform', { el: 'Πλατφόρμα', en: 'Platform' }, (l) => moboPlatform(l.socket), { fixed: ['AMD', 'Intel'] }), hidden: true },
    { ...oneOf<MoboListing>('ramSlots', { el: 'Υποδοχές RAM', en: 'RAM slots' }, (l) => l.ramSlots, { order: 'asc' }), closed: true },
  ],
};

// ---------- RAM ----------
// Models are kits by spec across vendors ("DDR5 32GB (2×16GB) 6000MHz"), split by form factor.

export const RAM_RULES: CategoryRules<RamListing> = {
  id: 'ram',
  groups: ['DDR5', 'DDR4', 'DDR3', 'DDR2'],
  group: (l) => l.type,
  segments: { main: { el: 'Επιτραπέζιοι', en: 'Desktop' }, pro: { el: 'Φορητοί / Διακομιστές', en: 'Laptop / Server' } },
  modelKey: (l) => `${l.chip} ${l.formFactor}`,
  isPro: (l) => l.formFactor !== 'Desktop',
  searchText: (l) => `${l.chip} ${l.modules}x${l.capacity / l.modules}GB ${l.title} ${l.brand}`,
  extraFilters: [
    exact('capacity', { el: 'Χωρητικότητα', en: 'Capacity' }, (l) => l.capacity, {
      unit: 'gb',
      fmt: (v) => `${v}GB`,
      legacyFmt: (v) => `≥ ${v}GB`,
    }),
    // Speeds seen on at least 10 listings, so odd one-offs don't flood the list.
    exact('speed', { el: 'Ταχύτητα', en: 'Speed' }, (l) => l.speed, {
      unit: 'mhz',
      fmt: (v) => `${v} MT/s`,
      le: { at: 2666, label: { el: 'έως 2666 MT/s', en: 'up to 2666 MT/s' } },
      gt: { at: 6000, label: { el: 'πάνω από 6000 MT/s', en: 'over 6000 MT/s' } },
      legacyFmt: (v) => `≥ ${v}MHz`,
      minCount: 10,
    }),
    oneOf('modules', { el: 'Κομμάτια', en: 'Sticks' }, (l) => l.modules, {
      order: 'asc',
      fmt: (v) => ({ el: `${v} ${Number(v) === 1 ? 'τεμάχιο' : 'τεμάχια'}`, en: `${v} ${Number(v) === 1 ? 'stick' : 'sticks'}` }),
    }),
    threshold('cas', { el: 'Καθυστέρηση CL (το πολύ)', en: 'Latency (at most)' }, (l) => l.cas, (v) => `≤ CL${v}`, {
      max: true,
      fixed: [16, 18, 22, 30, 32, 36, 40],
    }),
    vendorFilter(),
  ],
};

// ---------- PSU ----------
// Models are specs across vendors ("850W Gold"), split by form factor like RAM.

export const MODULAR_LABEL: Record<string, Text> = {
  Full: { el: 'Πλήρως αρθρωτό', en: 'Fully modular' },
  Semi: { el: 'Ημι-αρθρωτό', en: 'Semi-modular' },
  Non: { el: 'Μη αρθρωτό', en: 'Non-modular' },
};

export const PSU_RULES: CategoryRules<PsuListing> = {
  id: 'psu',
  groups: ['Diamond', 'Titanium', 'Platinum', 'Gold', 'Silver', 'Bronze', 'Standard', NO_RATING],
  group: (l) => l.efficiency ?? NO_RATING,
  segments: { main: 'ATX', pro: 'SFX / TFX / Flex' },
  modelKey: (l) => `${l.chip} ${l.formFactor}`,
  isPro: (l) => l.formFactor !== 'ATX',
  searchText: (l) => `${l.chip} ${l.title} ${l.brand} ${l.formFactor}`,
  extraFilters: [
    exact('watts', { el: 'Ισχύς', en: 'Wattage' }, (l) => l.watts, {
      unit: 'w',
      fmt: (v) => `${v} W`,
      le: { at: 450, label: { el: 'έως 450 W', en: 'up to 450 W' } },
      gt: { at: 1000, label: { el: 'πάνω από 1000 W', en: 'over 1000 W' } },
      legacyFmt: (v) => `≥ ${v}W`,
      minCount: 5,
    }),
    oneOf<PsuListing>('modular', { el: 'Καλώδια', en: 'Cables' }, (l) => l.modular, { fixed: ['Full', 'Semi', 'Non'], fmt: (v) => MODULAR_LABEL[v] }),
    vendorFilter(),
  ],
};

// ---------- Cases, fans, coolers ----------
// The product is its own model: listings are grouped by vendor + model name, colours merged.

const BOARD_RANK: BoardSize[] = ['Mini ITX', 'Micro ATX', 'ATX', 'E-ATX'];
/** The usual largest board for a case size, when the case doesn't state it (a guess). */
export const BOARD_BY_CASE_SIZE: Record<CaseListing['size'], BoardSize> = {
  'Full Tower': 'E-ATX', 'Midi Tower': 'ATX', 'Mini Tower': 'Micro ATX', 'SFF / Cube': 'Mini ITX', [OTHER]: 'ATX',
};
/** Largest board a case takes: as stated (Skroutz), else the usual one for its size. */
export const caseMaxBoard = (l: CaseListing): BoardSize => l.maxBoard ?? BOARD_BY_CASE_SIZE[l.size];

export const CASE_RULES: CategoryRules<CaseListing> = {
  id: 'case',
  groups: ['SFF / Cube', 'Mini Tower', 'Midi Tower', 'Full Tower', OTHER],
  group: (l) => l.size,
  modelKey: (l) => productKey(l.chip),
  isPro: () => false,
  searchText: (l) => `${l.chip} ${l.title} ${l.size}`,
  extraFilters: [
    {
      key: 'fits',
      label: { el: 'Χωράει μητρική', en: 'Fits motherboard' },
      options: () => BOARD_RANK.map((b) => ({ value: slug(b), label: b })),
      test: (l, v) => BOARD_RANK.indexOf(caseMaxBoard(l)) >= BOARD_RANK.findIndex((b) => slug(b) === v),
    },
    yesNo('window', { el: 'Πλαϊνό παράθυρο', en: 'Side window' }, (l) => l.window),
    yesNo('rgb', 'RGB', (l) => l.rgb),
    vendorFilter(),
  ],
};

const fanGroup = (size: number) =>
  size === 120 ? '120mm' : size === 140 ? '140mm' : size === 80 || size === 92 ? '80–92mm' : size >= 180 ? '180mm+' : OTHER;

export const FAN_RULES: CategoryRules<FanListing> = {
  id: 'fan',
  groups: ['80–92mm', '120mm', '140mm', '180mm+', OTHER],
  group: (l) => fanGroup(l.size),
  modelKey: (l) => productKey(l.chip),
  isPro: () => false,
  searchText: (l) => `${l.chip} ${l.title}`,
  extraFilters: [
    oneOf('pack', { el: 'Τεμάχια στη συσκευασία', en: 'Fans in pack' }, (l) => l.pack, { order: 'asc', minCount: 3 }),
    yesNo('rgb', 'RGB', (l) => l.rgb),
    yesNo('pwm', { el: 'PWM (έλεγχος στροφών)', en: 'PWM (speed control)' }, (l) => l.pwm),
    vendorFilter(),
  ],
};

const coolerGroup = (l: CoolerListing) =>
  l.type === 'Air'
    ? AIR
    : (l.radiator ?? 0) <= 140
      ? 'AIO 120–140'
      : (l.radiator ?? 0) <= 280
        ? 'AIO 240–280'
        : 'AIO 360–420';

export const COOLER_RULES: CategoryRules<CoolerListing> = {
  id: 'cooler',
  groups: [AIR, 'AIO 120–140', 'AIO 240–280', 'AIO 360–420'],
  group: coolerGroup,
  modelKey: (l) => productKey(l.chip),
  isPro: () => false,
  searchText: (l) => `${l.chip} ${l.title}`,
  extraFilters: [
    // A cooler takes several sockets (comma-joined `sockets`): a listing matches any of them.
    {
      key: 'socket',
      label: 'Socket',
      options: () => MOBO_SOCKETS.map((v) => ({ value: v.toLowerCase(), label: v })),
      test: (l, v) => (l.sockets ?? '').toLowerCase().split(',').includes(v),
    },
    oneOf('radiator', { el: 'Ακριβές μέγεθος ψυγείου AIO', en: 'Exact AIO radiator size' }, (l) => l.radiator, {
      order: 'asc',
      minCount: 3,
      fmt: (v) => `${v}mm`,
    }),
    yesNo('rgb', 'RGB', (l) => l.rgb),
    vendorFilter(),
  ],
};

// ---------- Storage ----------
// A model is one drive at one capacity ("Samsung 990 Pro 1TB"), like cases; the tier (consumer /
// NAS / server) comes from the scraper (scraper/normalize_storage.py, owner's rules).

/** Type pill: NVMe, SATA SSD, SAS SSD or HDD (an M.2 drive whose interface isn't stated counts as NVMe). */
export function storageType(l: StorageListing): string {
  if (l.media === 'HDD') return 'HDD';
  if (l.iface === 'SAS') return 'SAS SSD';
  if (l.iface === 'NVMe' || (l.iface == null && /^M\.2/.test(l.formFactor ?? ''))) return 'NVMe';
  return 'SATA SSD';
}

const STORAGE_TIER_SEGMENT: Record<StorageListing['tier'], string> = { Consumer: 'main', NAS: 'nas', Server: 'pro' };

// Capacity choices (owner, 2026-10-03): sizes in between share a range ("2–3TB").
const CAPACITY_BUCKETS: { value: string; label: string; min: number; max: number }[] = [
  { value: '120gb', label: '120GB', min: 0, max: 200 },
  { value: '250gb', label: '250GB', min: 200, max: 400 },
  { value: '500gb', label: '500GB', min: 400, max: 800 },
  { value: '1tb', label: '1TB', min: 800, max: 1500 },
  { value: '2-3tb', label: '2–3TB', min: 1500, max: 3500 },
  { value: '4-6tb', label: '4–6TB', min: 3500, max: 7000 },
  { value: '8-14tb', label: '8–14TB', min: 7000, max: 15000 },
  { value: '16tb', label: '16TB+', min: 15000, max: Infinity },
];

const CAPACITY: Text = { el: 'Χωρητικότητα', en: 'Capacity' };

// Small to large; one not listed goes last.
const FORM_FACTORS = ['M.2 2230', 'M.2 2242', 'M.2 2280', 'mSATA', '1.8"', '2.5"', 'U.2', '3.5"', 'PCIe card'];
const formFactorRank = (v: string) => (FORM_FACTORS.indexOf(v) + 1 || FORM_FACTORS.length + 1);

/** TBW choices (V4 R2), about one per capacity class (250GB ≈ 150, 1TB ≈ 600, 2TB ≈ 1200 TBW); only a stated TBW matches. */
export const TBW_BUCKETS: { value: string; label: string; max: number }[] = [
  { value: 'le150', label: '≤ 150 TBW', max: 150 },
  { value: '151-400', label: '151–400 TBW', max: 400 },
  { value: '401-800', label: '401–800 TBW', max: 800 },
  { value: '801-1600', label: '801–1600 TBW', max: 1600 },
  { value: 'gt1600', label: '> 1600 TBW', max: Infinity },
];
export const tbwBucket = (tbw: number | null | undefined) => (tbw != null && tbw > 0 ? TBW_BUCKETS.find((b) => tbw <= b.max)!.value : null);

export const STORAGE_RULES: CategoryRules<StorageListing> = {
  id: 'storage',
  groups: ['NVMe', 'SATA SSD', 'SAS SSD', 'HDD'],
  group: storageType,
  segments: { main: { el: 'Οικιακοί', en: 'Consumer' }, middle: [{ value: 'nas', label: 'NAS' }], pro: 'Server' },
  segmentOf: (l) => STORAGE_TIER_SEGMENT[l.tier] ?? 'main',
  // Same as model_key in scraper/categories.py: the type is in the key (WD Blue is an SSD and an HDD).
  modelKey: (l) => productKey(`${l.chip} ${l.media}`),
  isPro: (l) => l.tier === 'Server',
  searchText: (l) => `${l.chip} ${l.title} ${l.formFactor ?? ''} ${l.iface ?? ''}`,
  extraFilters: [
    {
      key: 'capacity',
      label: CAPACITY,
      options: () => CAPACITY_BUCKETS.map((b) => ({ value: b.value, label: b.label })),
      test: (l, v) => {
        const b = CAPACITY_BUCKETS.find((x) => x.value === v);
        return !!b && l.capacity >= b.min && l.capacity < b.max;
      },
    },
    oneOf('pcie', { el: 'Γενιά PCIe (NVMe)', en: 'PCIe generation (NVMe)' }, (l) => l.pcie, {
      fixed: [5, 4, 3],
      fmt: (v) => `PCIe ${v}.0`,
    }),
    oneOf('formFactor', { el: 'Μορφή', en: 'Form factor' }, (l) => l.formFactor, { minCount: 3, rank: formFactorRank }),
    {
      key: 'dram',
      label: { el: 'Cache DRAM (SSD)', en: 'DRAM cache (SSD)' },
      options: () => [
        { value: 'yes', label: YES },
        { value: 'no', label: NO },
      ],
      // Only what is stated: an SSD whose DRAM isn't known matches neither.
      test: (l, v) => (v === 'yes' ? l.dram === true : l.dram === false),
    },
    {
      key: 'tbw',
      label: { el: 'Αντοχή εγγραφών (TBW)', en: 'Write endurance (TBW)' },
      options: () => TBW_BUCKETS.map(({ value, label }) => ({ value, label })),
      test: (l, v) => tbwBucket(l.tbw) === v,
      matchValue: (l) => tbwBucket(l.tbw),
    },
    vendorFilter(),
  ],
};

// Monitors (hidden until Phase 3 designs the real filters): pills by diagonal, a model is the scraper's `chip`
// (scraper/normalize_monitor.py settle names it "<brand> <code>", plus size/panel/refresh when a code has several).
const monitorGroup = (l: MonitorListing) =>
  l.size == null ? OTHER : l.size <= 24.5 ? '≤24"' : l.size <= 27.5 ? '25–27"' : l.size <= 32.5 ? '28–32"' : '34"+';

// Resolution by pixel height (the name shops use); a height not listed here is "Other" (e.g. 1024p, 768p).
const MONITOR_RES: Record<number, string> = { 1080: 'FHD', 1200: 'WUXGA', 1440: 'QHD', 1600: 'WQXGA', 2160: '4K', 2880: '5K' };
const monitorRes = (l: MonitorListing) => (l.height == null ? null : (MONITOR_RES[l.height] ?? 'Other'));

export const MONITOR_RULES: CategoryRules<MonitorListing> = {
  id: 'monitor',
  groups: ['≤24"', '25–27"', '28–32"', '34"+', OTHER],
  group: monitorGroup,
  modelKey: (l) => l.chip,
  isPro: () => false,
  searchText: (l) => `${l.chip} ${l.title}`,
  // Launch filters read only what the title (and Skroutz's list spec line) states, so an unknown value never matches.
  // Page-based filters (HDR, ports, curvature…) come later, tri-state, once enough models state them.
  extraFilters: [
    vendorFilter(),
    oneOf('res', { el: 'Ανάλυση', en: 'Resolution' }, monitorRes, {
      fixed: [...Object.values(MONITOR_RES), 'Other'],
      fmt: (v) => (v === 'Other' ? GROUP_NAMES[OTHER] : v),
    }),
    exact('hz', { el: 'Συχνότητα', en: 'Refresh rate' }, (l) => l.hz, {
      unit: 'hz',
      fmt: (v) => `${v} Hz`,
      le: { at: 75, label: { el: 'έως 75 Hz', en: 'up to 75 Hz' } },
      gt: { at: 240, label: { el: 'πάνω από 240 Hz', en: 'over 240 Hz' } },
      legacyFmt: (v) => `≥ ${v} Hz`,
      minCount: 3,
    }),
    oneOf('panel', { el: 'Τύπος πάνελ', en: 'Panel type' }, (l) => l.panel, { fixed: ['IPS', 'VA', 'TN', 'OLED'] }),
  ],
};

// ---------- Mice ----------
// A model is the scraper's `chip` (scraper/normalize_mouse.py: maker + name + connection); colours are offers of one
// model. Every filter reads only what a source states: a mouse with an unknown value matches neither choice.

/** Yes / No on a stated value only (null = not stated, matches neither). "No" is offered once a source states it. */
function stated<L extends BaseListing>(key: string, label: Text, get: (l: L) => boolean | null): ExtraFilter<L> {
  return {
    key,
    label,
    options: (ls) => [{ value: 'yes', label: YES }, ...(ls.some((l) => get(l) === false) ? [{ value: 'no', label: NO }] : [])],
    test: (l, v) => (v === 'yes' ? get(l) === true : v === 'no' && get(l) === false),
  };
}

// Colour keys are the scraper's (normalize_mouse.py): English words joined by "-" ("black-red", "light-blue").
const COLOUR_EL: Record<string, string> = {
  black: 'Μαύρο', white: 'Λευκό', grey: 'Γκρι', blue: 'Μπλε', red: 'Κόκκινο', pink: 'Ροζ', silver: 'Ασημί',
  green: 'Πράσινο', graphite: 'Γραφίτης', purple: 'Μωβ', multicolour: 'Πολύχρωμο', orange: 'Πορτοκαλί',
  gold: 'Χρυσό', rose: 'Ροζέ', beige: 'Μπεζ', brown: 'Καφέ', anthracite: 'Ανθρακί', yellow: 'Κίτρινο',
  turquoise: 'Τιρκουάζ', transparent: 'Διάφανο', mint: 'Μέντα', lilac: 'Λιλά', bronze: 'Μπρονζέ',
  light: 'Ανοιχτό', dark: 'Σκούρο', pale: 'Απαλό', matte: 'Ματ', space: 'Space', off: 'Off',
};
const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
/** A colour key as text: "black-red" → Μαύρο / Κόκκινο, "light-blue" → Ανοιχτό Μπλε; an unlisted word stays English. */
export function mouseColourName(key: string): Text {
  const words = key.split('-');
  const shade = (w: string) => ['light', 'dark', 'pale', 'matte', 'space', 'off'].includes(w);
  const join = (name: (w: string) => string) =>
    words.map((w, i) => name(w) + (i === words.length - 1 ? '' : shade(w) ? ' ' : ' / ')).join('');
  return { el: join((w) => COLOUR_EL[w] ?? capital(w)), en: join(capital) };
}

/** A mouse's connection as a spec value (the pills use the plural group names). */
export const MOUSE_CONNECTION: Record<NonNullable<MouseListing['connection']>, Text> = {
  wireless: { el: 'Ασύρματο', en: 'Wireless' },
  wired: { el: 'Ενσύρματο', en: 'Wired' },
  both: { el: 'Ασύρματο και ενσύρματο', en: 'Wireless and wired' },
};

/** A mouse's stated connection: the title's word completed by Skroutz's connection filter, as the filter, pills, cards
 *  and spec rows all show it (`connection` alone stays the title's word, which names the model). */
export const mouseConnection = (l: Pick<MouseListing, 'connection' | 'statedConnection'>): MouseListing['connection'] =>
  l.statedConnection === undefined ? l.connection : l.statedConnection;

const MOUSE_DPI = [1600, 3200, 6400, 8000, 12000, 16000, 26000, 30000];
const MOUSE_HZ = [125, 500, 1000, 2000, 4000, 8000];

export const MOUSE_RULES: CategoryRules<MouseListing> = {
  id: 'mouse',
  groups: ['wireless', 'wired', 'both'],
  group: (l) => mouseConnection(l) ?? OTHER,
  // A mouse that works both ways is in the wireless and the wired pills and has its own «both» pill; one with no stated connection is in none.
  matchesGroup: (l, g) => {
    const c = mouseConnection(l);
    return g === 'both' ? c === 'both' : c === g || c === 'both';
  },
  modelKey: (l) => productKey(l.chip),
  isPro: () => false,
  searchText: (l) => `${l.chip} ${l.title}`,
  extraFilters: [
    vendorFilter(),
    {
      key: 'use',
      label: { el: 'Χρήση', en: 'Use' },
      options: () => [
        { value: 'gaming', label: 'Gaming' },
        { value: 'office', label: { el: 'Γραφείου', en: 'Office' } },
      ],
      test: (l, v) => (v === 'gaming' ? l.gaming === true : v === 'office' && l.gaming === false),
    },
    stated('bluetooth', 'Bluetooth', (l) => l.bluetooth),
    stated('rf', { el: 'Δέκτης 2.4 GHz', en: '2.4 GHz receiver' }, (l) => l.rf),
    stated('rechargeable', { el: 'Επαναφορτιζόμενο', en: 'Rechargeable' }, (l) => l.rechargeable),
    threshold('dpi', atLeastLabel('DPI'), (l) => l.dpi, (v) => `≥ ${v.toLocaleString('en-US')} DPI`, { fixed: MOUSE_DPI }),
    threshold('pollingHz', atLeastLabel('Polling rate'), (l) => l.pollingHz, (v) => `≥ ${v} Hz`, { fixed: MOUSE_HZ }),
    threshold('buttons', atLeastLabel({ el: 'Κουμπιά', en: 'Buttons' }), (l) => l.buttons, (v) => `≥ ${v}`, { fixed: [5, 6, 7, 8, 10, 12] }),
    stated('rgb', 'RGB', (l) => l.rgb),
    stated('silent', { el: 'Αθόρυβο', en: 'Silent' }, (l) => l.silent),
    stated('ergonomic', { el: 'Εργονομικό', en: 'Ergonomic' }, (l) => l.ergonomic),
    oneOf('colour', { el: 'Χρώμα', en: 'Colour' }, (l) => l.colour, { minCount: 5, fmt: mouseColourName }),
  ],
};

// ---------- Headphones and earphones ----------
// A model is the scraper's `chip` (scraper/normalize_headphones.py: brand + model name); colours are offers of one
// model. Pills are the form factor; every filter reads only what a source states, so an unknown value matches neither
// choice. No filter for the 2.4 GHz receiver or water resistance: the 2026-11-14 collection
// states them for under 0.5% of the models (docs/peripherals/HEADPHONES_DATA_REVIEW.md); a model page still shows them.

export const HEADPHONES_TYPE: Record<NonNullable<HeadphonesListing['productType']>, Text> = {
  headphones: { el: 'Ακουστικά κεφαλής', en: 'Headphones' },
  earphones: { el: 'Ακουστικά ψείρες', en: 'Earphones' },
  earbuds: { el: 'Ασύρματα earbuds', en: 'True wireless earbuds' },
  headset: { el: 'Headset με μικρόφωνο', en: 'Headset' },
};

const HEADPHONES_BATTERY_H = [10, 20, 30, 40, 60];

export const HEADPHONES_RULES: CategoryRules<HeadphonesListing> = {
  id: 'headphones',
  groups: ['over-ear', 'on-ear', 'in-ear', 'open-ear'],
  group: (l) => (l.formFactor === 'bone-conduction' ? 'open-ear' : (l.formFactor ?? OTHER)),
  modelKey: (l) => productKey(l.chip),
  isPro: () => false,
  searchText: (l) => l.chip, // the list rows carry no shop title (derive.ts LIST_SKIP_BY_CATEGORY); the chip is brand + model,
  extraFilters: [
    vendorFilter(),
    {
      key: 'connection',
      label: { el: 'Σύνδεση', en: 'Connection' },
      options: () => [
        { value: 'wireless', label: GROUP_NAMES.wireless },
        { value: 'wired', label: GROUP_NAMES.wired },
      ],
      // A pair that works both ways is under both; one with no stated connection is under neither.
      test: (l, v) => l.connection === v || l.connection === 'both',
    },
    stated('anc', { el: 'Ενεργή ακύρωση θορύβου (ANC)', en: 'Active noise cancelling (ANC)' }, (l) => l.anc),
    stated('trueWireless', { el: 'Πραγματικά ασύρματα (TWS)', en: 'True wireless (TWS)' }, (l) => l.trueWireless),
    stated('microphone', { el: 'Μικρόφωνο', en: 'Microphone' }, (l) => l.microphone),
    stated('gaming', 'Gaming', (l) => l.gaming),
    stated('bluetooth', 'Bluetooth', (l) => l.bluetooth),
    threshold('batteryHours', atLeastLabel({ el: 'Αυτονομία', en: 'Battery life' }), (l) => l.batteryHours, (v) => `≥ ${v} h`, { fixed: HEADPHONES_BATTERY_H }),
    oneOf('colour', { el: 'Χρώμα', en: 'Colour' }, (l) => l.colour, { minCount: 5, fmt: mouseColourName }),
  ],
};

// ---------- Mousepads ----------
// A model is the scraper's `chip` (scraper/normalize_mousepad.py: maker + model + size), so a Medium and an XXL of one
// series are two models and colours are offers of one. Pills are the size word. Every filter reads only what a title
// states: an unknown value matches no choice. No filter for shape, surface, thickness, USB, wireless charging, anti-slip
// or stitched edges: the 2026-11-14 trial states each for under 4% of the listings
// (docs/peripherals/MOUSEPAD_DATA_REVIEW.md); a model page still shows them.

const MOUSEPAD_LENGTH_MM = [300, 400, 600, 800, 900];

/** "900 × 400 mm", or "900 mm" when only the long side is stated; null when no title gives a size. */
export const padSize = (l: Pick<MousepadListing, 'widthMm' | 'heightMm'>) =>
  l.widthMm ? (l.heightMm ? `${l.widthMm} × ${l.heightMm} mm` : `${l.widthMm} mm`) : null;

export const MOUSEPAD_RULES: CategoryRules<MousepadListing> = {
  id: 'mousepad',
  groups: ['small', 'medium', 'large', 'xl', 'xxl', 'xxxl'],
  group: (l) => (l.size ? l.size.toLowerCase() : OTHER),
  modelKey: (l) => productKey(l.chip),
  isPro: () => false,
  searchText: (l) => l.chip, // the list rows carry no shop title (derive.ts LIST_SKIP_BY_CATEGORY); the chip is brand + model + size
  extraFilters: [
    vendorFilter(),
    stated('gaming', 'Gaming', (l) => l.gaming),
    stated('rgb', 'RGB', (l) => l.rgb),
    stated('wristRest', { el: 'Στήριγμα καρπού', en: 'Wrist rest' }, (l) => l.wristRest),
    threshold('widthMm', atLeastLabel({ el: 'Μήκος', en: 'Length' }), (l) => l.widthMm, (v) => `≥ ${v} mm`, { fixed: MOUSEPAD_LENGTH_MM }),
    oneOf('colour', { el: 'Χρώμα', en: 'Colour' }, (l) => l.colour, { minCount: 5, fmt: mouseColourName }),
  ],
};

// ---------- Laptops ----------
// A model is the scraper's `chip` (scraper/normalize_laptop.py): one exact configuration (brand, family, CPU, RAM, SSD,
// dedicated GPU). Pills are the screen size. Every filter reads only what a title states: an unknown value matches no
// choice. OS, layout and colour are specs of a listing, not identity (docs/laptops/LAPTOPS_DESIGN.md).

// Pills = the screen-size choices of the shops' boards, contiguous so no size falls between two of them.
const LAPTOP_SIZES: [string, number, number][] = [
  ['<13.3"', 0, 13.3],
  ['13.3–13.9"', 13.3, 14],
  ['14–14.9"', 14, 15],
  ['15–15.9"', 15, 16],
  ['16–17.2"', 16, 17.3],
  ['17.3"+', 17.3, Infinity],
];
const LAPTOP_GROUPS = [...LAPTOP_SIZES.map(([g]) => g), OTHER];
const laptopGroup = (l: LaptopListing) => (l.screenInch == null ? OTHER : LAPTOP_SIZES.find(([, lo, hi]) => l.screenInch! >= lo && l.screenInch! < hi)![0]);

/** The maker of a laptop's CPU, from its folded name (scraper: "ryzen 7 7840hs", "i5 12450h", "ultra 5 125h", "m4 pro"). */
export const laptopCpuMaker = (cpu: string | null) =>
  cpu == null ? null : /^ryzen|^athlon/.test(cpu) ? 'AMD' : /^m\d|^a1\d/.test(cpu) ? 'Apple' : /^snapdragon/.test(cpu) ? 'Qualcomm' : /^n1x/.test(cpu) ? 'NVIDIA' : 'Intel';

/** A folded CPU name as shown: "ryzen 7 7840hs" → "Ryzen 7 7840HS". */
export const laptopCpuName = (cpu: string) => cpu.split(' ').map((t) => (/\d/.test(t) && t.length > 1 ? t.toUpperCase() : t.charAt(0).toUpperCase() + t.slice(1))).join(' ');

/** The product family the shops' boards list ("Intel Core Ultra 7", "AMD Ryzen 5", "Apple M5 Pro"); null when the name fits none. */
export const laptopCpuFamily = (cpu: string | null): string | null => {
  if (cpu == null) return null;
  let m: RegExpMatchArray | null;
  if ((m = cpu.match(/^ultra x?(\d)\b/))) return `Intel Core Ultra ${m[1]}`;
  if ((m = cpu.match(/^i([3579])\b/))) return `Intel Core i${m[1]}`;
  if ((m = cpu.match(/^core (\d)\b/))) return `Intel Core ${m[1]}`;
  if ((m = cpu.match(/^ryzen ai (\d)\b/))) return `AMD Ryzen AI ${m[1]}`;
  if ((m = cpu.match(/^ryzen (\d)\b/))) return `AMD Ryzen ${m[1]}`;
  if ((m = cpu.match(/^(m\d)( pro| max| ultra)?\b/))) return `Apple ${m[1].toUpperCase()}${m[2] ? m[2].replace(/^ (.)/, (_, c: string) => ` ${c.toUpperCase()}`) : ''}`;
  if (/^ryzen ai max/.test(cpu)) return 'AMD Ryzen AI Max';
  if (/^ryzen ai/.test(cpu)) return 'AMD Ryzen AI'; // "Ryzen AI 350" states no 3/5/7/9 tier: not guessed from the number
  if (/^a1\d/.test(cpu)) return `Apple ${cpu.split(' ').map((t, i) => (i ? t.charAt(0).toUpperCase() + t.slice(1) : t.toUpperCase())).join(' ')}`;
  if (/^n\d{3,4}$/.test(cpu)) return 'Intel N-series';
  if (/^snapdragon/.test(cpu)) return 'Qualcomm Snapdragon';
  if (/^n1x/.test(cpu)) return 'NVIDIA N1X';
  return null;
};

/** The graphics maker: the dedicated chip's, else (the title says integrated) the CPU maker's; Apple and Qualcomm have no choice here. */
export const laptopGpuMaker = (l: LaptopListing): string | null => {
  if (l.gpu) return /^(rtx|gtx)/.test(l.gpu) ? 'NVIDIA' : /^rx/.test(l.gpu) ? 'AMD' : /^arc/.test(l.gpu) ? 'Intel' : null;
  if (l.gpuIntegrated !== true) return null;
  const maker = laptopCpuMaker(l.cpu);
  return maker === 'Intel' || maker === 'AMD' ? maker : null;
};

// AMD, Intel, Apple, then the rest; within a company the newer line first, then the higher tier.
const CPU_LINES = [/^AMD Ryzen AI Max/, /^AMD Ryzen AI/, /^AMD Ryzen/, /^Intel Core Ultra/, /^Intel Core \d/, /^Intel Core i/, /^Intel/, /^Apple M/, /^Apple/];
const laptopCpuRank = (family: string) => {
  const line = CPU_LINES.findIndex((re) => re.test(family));
  const sub = family.endsWith('Max') ? 3 : family.endsWith('Pro') ? 2 : 0;
  return (line < 0 ? CPU_LINES.length : line) * 1000 - Number(family.match(/\d+/)?.[0] ?? 0) * 10 - sub;
};

/** Like the GPU page's tree: maker, newest series first, slowest chip first; workstation cards (rtx 500, rtx 2000, rtx a550) last. */
const laptopGpuRank = (g: string) => {
  const n = Number(g.match(/\d+/)?.[0] ?? 0);
  const maker = /^(rtx|gtx)/.test(g) ? 0 : g.startsWith('rx') ? 1 : 2;
  const series = g.startsWith('arc') ? (g.includes(' b') ? 2 : 1) : /^rtx (a|\d{3}\b|\d000)/.test(g) ? 0 : Math.floor(n / (maker ? 1000 : 100));
  return maker * 1e7 - series * 1e5 + n * 10 + (/ (ti|xt)\b/.test(g) ? 1 : 0);
};

// Sizes sold as one: a "500GB" drive sits with 512GB, 1.92TB with 2TB.
const SSD_AS: Record<number, number> = { 500: 512, 1920: 2000, 4100: 4000 };

/** Storage choices; «500GB» and «over 1TB» were choices before, so links that carry them keep working. */
function laptopStorage(): ExtraFilter<LaptopListing> {
  const x = exact<LaptopListing>('ssdGB', { el: 'Αποθήκευση', en: 'Storage' }, (l) => l.ssdGB && (SSD_AS[l.ssdGB] ?? l.ssdGB), {
    unit: 'gb',
    fmt: (v) => (v >= 1000 ? `${v / 1000}TB` : `${v}GB`),
    le: { at: 256, label: { el: 'Έως 256GB', en: 'Up to 256GB' } },
    legacyFmt: (v) => (v >= 1000 ? `≥ ${v / 1000} TB` : `≥ ${v} GB`),
    minCount: 5,
  });
  return {
    ...x,
    test: (l, v) => (v === 'gt1000' ? (l.ssdGB ?? 0) > 1000 : x.test(l, v === '500gb' ? '512gb' : v)),
    legacy: (v) => (v === 'gt1000' ? { el: 'Άνω του 1TB', en: 'Over 1TB' } : v === '500gb' ? '500–512GB' : x.legacy!(v)),
  };
}

/** The product lines shown as choices (order = priority when two match: the first one in the name). */
const LAPTOP_SERIES = [
  'MacBook Air', 'MacBook Pro', 'MacBook Neo', 'ThinkPad', 'ThinkBook', 'IdeaPad', 'Legion', 'LOQ', 'Yoga', 'Vivobook', 'Zenbook', 'ExpertBook', 'ProArt',
  'ROG', 'TUF', 'Inspiron', 'XPS', 'Latitude', 'Vostro', 'Precision', 'Alienware', 'Pavilion', 'OmniBook', 'EliteBook', 'ProBook', 'Envy', 'Spectre', 'Omen',
  'Victus', 'Aspire', 'Swift', 'Nitro', 'Predator', 'TravelMate', 'Extensa', 'Chromebook', 'Katana', 'Thin', 'Modern', 'Prestige', 'Raider', 'Stealth', 'Cyborg',
  'Vector', 'Gram', 'Galaxy Book', 'Surface',
];
const SERIES_RE = LAPTOP_SERIES.map((name) => [name, new RegExp(`(?<![\\w-])${name.replace(' ', '\\s+')}(?![\\w-])`, 'i')] as const);
export const laptopSeries = (chip: string): string | null => SERIES_RE.find(([, re]) => re.test(chip))?.[0] ?? null;

export const LAPTOP_OS: Record<NonNullable<LaptopListing['os']>, Text> = {
  Windows: 'Windows',
  macOS: 'macOS',
  ChromeOS: 'ChromeOS',
  Linux: 'Linux',
  None: { el: 'Χωρίς λειτουργικό', en: 'No OS' },
};
/** What the OS choices read: the stated Windows edition, else the other systems; a Windows title with no edition matches none. */
const laptopOsChoice = (l: LaptopListing) => l.osEdition ?? (l.os === 'Windows' ? null : l.os);

const LAPTOP_TYPES: Record<string, Text> = {
  Gaming: 'Gaming',
  Notebook: 'Notebook',
  '2in1': '2 in 1',
  Workstation: 'Workstation',
  Chromebook: 'Chromebook',
};
const LAPTOP_LAYOUTS: Record<string, Text> = {
  GR: { el: 'Ελληνικό (GR)', en: 'Greek (GR)' },
  US: { el: 'Αγγλικό (US)', en: 'English (US)' },
  UK: { el: 'Αγγλικό (UK)', en: 'English (UK)' },
  INTL: { el: 'Διεθνές Αγγλικό', en: 'International English' },
};
const upperGpu = (g: string) => g.replace(/\b(rtx|gtx|rx|arc|ti|xt)\b/g, (w) => w.toUpperCase()).replace(/\b(a\d{3,4}m?|b\d{3}|\d{4}m?s?)\b/g, (w) => w.toUpperCase());

/** A filter that shows only when some listing states what it reads (data scraped before a spec was read shows no empty choices). */
const whenStated = <L extends BaseListing>(f: ExtraFilter<L>, has: (l: L) => boolean): ExtraFilter<L> => ({ ...f, options: (ls) => (ls.some(has) ? f.options(ls) : []) });

export const LAPTOP_RULES: CategoryRules<LaptopListing> = {
  id: 'laptops',
  groups: LAPTOP_GROUPS,
  group: laptopGroup,
  modelKey: (l) => productKey(l.chip),
  isPro: () => false,
  searchText: (l) => l.chip, // the list rows carry no shop title (derive.ts LIST_SKIP_BY_CATEGORY); the chip is brand + family + CPU + memory
  extraFilters: [
    vendorFilter(),
    oneOf('cpu', { el: 'Επεξεργαστής', en: 'Processor' }, (l) => laptopCpuFamily(l.cpu), { rank: laptopCpuRank }),
    exact('ramGB', 'RAM', (l) => l.ramGB, { unit: 'gb', fmt: (v) => `${v}GB`, legacyFmt: (v) => `≥ ${v} GB`, minCount: 20 }),
    laptopStorage(),
    { ...oneOf<LaptopListing>('gpuBrand', { el: 'Κάρτα γραφικών', en: 'Graphics' }, laptopGpuMaker, { fixed: ['NVIDIA', 'AMD', 'Intel'] }), closed: false },
    {
      key: 'gpu',
      closed: false,
      label: { el: 'Τύπος γραφικών', en: 'Graphics type' },
      options: () => [
        { value: 'dedicated', label: { el: 'Ανεξάρτητη κάρτα γραφικών', en: 'Dedicated graphics card' } },
        { value: 'integrated', label: { el: 'Ενσωματωμένη', en: 'Integrated' } },
      ],
      // Only what is stated: a title that names neither matches neither choice.
      test: (l, v) => (v === 'dedicated' ? l.gpu != null : v === 'integrated' && l.gpu == null && l.gpuIntegrated === true),
    },
    { ...oneOf<LaptopListing>('gpuModel', { el: 'Μοντέλο κάρτας γραφικών', en: 'Graphics card model' }, (l) => l.gpu, { minCount: 3, fmt: upperGpu, rank: laptopGpuRank }), closed: true },
    { ...oneOf<LaptopListing>('laptopType', { el: 'Τύπος laptop', en: 'Laptop type' }, (l) => l.laptopType, { fixed: Object.keys(LAPTOP_TYPES), fmt: (v) => LAPTOP_TYPES[v] ?? v }), closed: false },
    oneOf('os', { el: 'Λειτουργικό σύστημα', en: 'Operating system' }, laptopOsChoice, { fmt: (v) => LAPTOP_OS[v as keyof typeof LAPTOP_OS] ?? v }),
    whenStated(
      threshold('resolutionW', atLeastLabel({ el: 'Ανάλυση οθόνης', en: 'Screen resolution' }), (l) => l.resolutionW, (v) => (v >= 3840 ? '4K UHD' : v >= 2560 ? 'QHD' : 'FHD'), { fixed: [1920, 2560, 3840] }),
      (l) => l.resolutionW != null,
    ),
    oneOf('panel', { el: 'Τύπος οθόνης', en: 'Panel type' }, (l) => l.panel, { fixed: ['OLED', 'IPS'] }),
    threshold('refreshHz', atLeastLabel({ el: 'Συχνότητα οθόνης', en: 'Refresh rate' }), (l) => l.refreshHz, (v) => `≥ ${v} Hz`, { fixed: [90, 120, 144, 165] }),
    stated('touch', { el: 'Οθόνη αφής', en: 'Touchscreen' }, (l) => l.touch),
    oneOf('series', { el: 'Δημοφιλείς σειρές', en: 'Popular series' }, (l) => laptopSeries(l.chip), { minCount: 5 }),
    oneOf('layout', { el: 'Γλώσσα πληκτρολογίου', en: 'Keyboard language' }, (l) => l.layout, { fixed: Object.keys(LAPTOP_LAYOUTS), fmt: (v) => LAPTOP_LAYOUTS[v] ?? v }),
  ],
};

/** The quick chips' filter («Οι περισσότερες τιμές»): models by key; not in the sidebar (GPU uses its chip facet). */
const modelFilter = <L extends BaseListing>(key: (l: L) => string): ExtraFilter<L> => ({
  ...oneOf<L>('model', { el: 'Μοντέλο', en: 'Model' }, key),
  // The model's name for its active-filter chip: one per key, as the first listing names it.
  options: (ls) => [...new Map(ls.map((l) => [slug(key(l)), l.label ?? l.chip] as const).reverse()).entries()].map(([value, label]) => ({ value, label })),
  hidden: true,
});
for (const r of [CPU_RULES, MOBO_RULES, RAM_RULES, PSU_RULES, CASE_RULES, FAN_RULES, COOLER_RULES, STORAGE_RULES, MONITOR_RULES, MOUSE_RULES, HEADPHONES_RULES, MOUSEPAD_RULES, LAPTOP_RULES] as unknown as CategoryRules<BaseListing>[])
  r.extraFilters.push(modelFilter(r.modelKey));

export const RULES = {
  gpu: GPU_RULES, cpu: CPU_RULES, mobo: MOBO_RULES, ram: RAM_RULES, storage: STORAGE_RULES, psu: PSU_RULES,
  case: CASE_RULES, fan: FAN_RULES, cooler: COOLER_RULES, monitor: MONITOR_RULES, mouse: MOUSE_RULES, headphones: HEADPHONES_RULES, mousepad: MOUSEPAD_RULES, laptops: LAPTOP_RULES,
} as const;

/** A category's rules for code that handles every category alike (the facet worker and its fallback). */
export const rulesOf = (cat: Category) => RULES[cat] as unknown as CategoryRules<BaseListing>;

/** `none`: no product of the category has it, so the sidebar leaves it out unless it is ticked (B4). */
export type SidebarOption = { value: string; label: Text; group?: string; sub?: string; folded?: boolean; none?: true };

/** A long flat list shows this many values (the popular ones) until «Δες άλλους N»; one more is not worth folding. */
const SHORT = 6;
const LAST = new Set([slug(OTHER), slug(NO_RATING), 'other']);

/**
 * The sidebar's choices, one order for every category (`ExtraFilter.order`), «Άλλο» last. A long list folds its less
 * common values without moving them. Trees (`group`) and hidden filters stay as `options` gives them.
 */
export function sidebarOptions<L extends BaseListing>(cfg: CategoryRules<L>, listings: L[]): Record<string, SidebarOption[]> {
  const keys = listings.map(cfg.modelKey);
  const sidebar = (x: ExtraFilter<L>): SidebarOption[] => {
    let opts: SidebarOption[] = x.options(listings);
    if (x.hidden || opts.some((o) => o.group)) return opts;
    x.prepare?.(listings);
    const found = new Map(opts.map((o) => [o.value, { listings: 0, models: new Set<string>() }]));
    listings.forEach((l, i) => {
      for (const v of x.matchValue ? [x.matchValue(l)] : opts.filter((o) => x.test(l, o.value)).map((o) => o.value)) {
        const hit = v == null ? undefined : found.get(v);
        if (hit) {
          hit.listings++;
          hit.models.add(keys[i]);
        }
      }
    });
    const count = (o: SidebarOption) => found.get(o.value)!;
    const models = (o: SidebarOption) => count(o).models.size;
    // "le4" is just under 4, "gt16" just over 16.
    const amount = (v: string) => parseInt(v.replace(/^\D+/, ''), 10) + (v.startsWith('le') ? -0.5 : v.startsWith('gt') ? 0.5 : 0);
    if (x.order === 'models') opts.sort((a, b) => models(b) - models(a));
    if (x.order === 'number') opts.sort((a, b) => amount(a.value) - amount(b.value));
    // Two thresholds that list the same parts are one choice: the stricter one.
    if (x.order === 'atLeast' || x.order === 'atMost') {
      const step = x.order === 'atLeast' ? 1 : -1;
      opts = opts.filter((o, i) => !opts[i + step] || !count(o).listings || count(o).listings !== count(opts[i + step]).listings);
    }
    opts.sort((a, b) => Number(LAST.has(a.value)) - Number(LAST.has(b.value)));
    opts = opts.map((o) => (count(o).listings ? o : { ...o, none: true }));
    if (opts.filter((o) => !o.none).length <= SHORT + 1) return opts;
    // By prices where models are specs shared across makers ("850W Gold" says little); makers keep the order shown.
    const weight = x.order === 'models' ? models : (o: SidebarOption) => count(o).listings;
    const top = new Set([...opts].sort((a, b) => weight(b) - weight(a)).slice(0, SHORT));
    return opts.map((o) => (top.has(o) ? o : { ...o, folded: true }));
  };
  return Object.fromEntries(cfg.extraFilters.map((x) => [x.key, sidebar(x)]));
}
