import type { Res } from '../../engine/data/tiers';
import type { BaseListing, Category, GpuListing, ModelEntry } from '../../types';
import { pick } from '../../ui/specs';
import { specGroups, SPEC_GROUP_ORDER, type SpecGroupId } from '../../ui/specGroups';
import { num } from '../../ui/strings';
import { historyLow } from '../data';
import { formatPrice } from '../format';
import { tr, type Lang, type Text } from '../i18n';
import { availabilityOf } from '../offers';
import { headlinePrice } from '../priceHeadline';
import { SOURCES } from '../sources';
import { categoryTrend } from '../trend';
import type { CompareRef } from './refs';

/** One compared product: the listings it stands for (a family's all, or just the exact listing selected), and its model's history. */
export interface CompareItem {
  ref: CompareRef;
  listings: readonly BaseListing[];
  /** The model chunk's history (all-time low, 30-day change); without it those two rows say there is too little history. */
  entry?: Pick<ModelEntry, 'history' | 'imported' | 'dips'>;
}

/** same: every item states it and they are equal; differs: all state it, not equal; partial: some items do not state it. */
export type RowStatus = 'same' | 'differs' | 'partial' | 'none';

/** The board's row groups (Compare.dc.html): price, performance, then a card's memory and size, else the product page's spec groups. */
export type RowGroup = SpecGroupId | 'price' | 'performance' | 'memory' | 'size';

export interface CompareRow {
  id: string;
  label: string;
  group: RowGroup;
  values: (string | null)[];
  /** Per item, e.g. "from the shop page" (specs.ts); undefined = none. */
  tags: (string | undefined)[];
  status: RowStatus;
  /** Price row only: the one item whose shown amount is strictly lowest, when every item's amount is known and of the same kind. */
  lower?: number;
  /** A line under the label (what the row is for). */
  hint?: string;
  /** Per item, a line under the value (source and offers, the low's month). */
  subs?: (string | null)[];
  /** Per item, the 30-day change's direction: down = cheaper. */
  tones?: ('down' | 'up' | null)[];
  /** What a cell without a value says (default: not stated). */
  empty?: string;
}

const statusOf = (values: (string | null)[]): RowStatus => {
  const known = values.filter((v) => v != null);
  if (known.length === 0) return 'none';
  if (known.length < values.length) return 'partial';
  return known.every((v) => v === known[0]) ? 'same' : 'differs';
};

/** Index of the single lowest amount, when all amounts are known and there is no tie for it. */
function strictLowest(amounts: (number | null)[]): number | undefined {
  if (amounts.length < 2 || amounts.some((n) => n == null)) return undefined;
  const nums = amounts as number[];
  const min = Math.min(...nums);
  return nums.filter((n) => n === min).length === 1 ? nums.indexOf(min) : undefined;
}

export const ROW_TEXT = {
  price: { el: 'Χαμηλότερη τιμή', en: 'Lowest price' },
  availability: { el: 'Διαθεσιμότητα', en: 'Availability' },
  low: { el: 'Χαμηλότερη που έχουμε καταγράψει', en: 'Lowest we have recorded' },
  change: { el: 'Αλλαγή σε 30 ημέρες', en: 'Change in 30 days' },
  prices: { el: '{n} τιμές', en: '{n} prices' },
  price1: { el: '1 τιμή', en: '1 price' },
  nowAbove: { el: 'τώρα +{p}', en: 'now +{p}' },
  atLow: { el: 'τώρα στο χαμηλό', en: 'at the low now' },
  fewDays: { el: 'λίγες ημέρες ιστορικού', en: 'too little history' },
  notStated: { el: 'Δεν δηλώνεται', en: 'Not stated' },
  tierAt: { el: 'Επίπεδο σε {r}', en: 'Tier at {r}' },
  vram: { el: 'Μνήμη κάρτας (VRAM)', en: 'Card memory (VRAM)' },
  vramHint: { el: 'πόσο χωράνε υφές και ρυθμίσεις', en: 'room for textures and settings' },
  memType: { el: 'Τύπος μνήμης', en: 'Memory type' },
  length: { el: 'Μήκος', en: 'Length' },
  lengthHint: { el: 'να χωράει στο κουτί σου', en: 'so it fits your case' },
  psu: { el: 'Προτεινόμενο τροφοδοτικό', en: 'Recommended PSU' },
  psuFrom: { el: 'από {n} W', en: 'from {n} W' },
} satisfies Record<string, Text>;

/** The tier rows: a card has one per resolution, a CPU one (its tier does not depend on the resolution). */
const TIER_ROWS = { gpu: ['1080p', '1440p', '4k'], cpu: ['1440p'] } as const satisfies Record<'gpu' | 'cpu', readonly Res[]>;
const CPU_TIER_LABEL = { el: 'Στα παιχνίδια', en: 'In games' };

/** What a tier cell says, from lib/tierText (loaded after the first paint: its table is large). */
export type TierText = (kind: 'gpu' | 'cpu', chip: string, res: Res, vram?: number) => string;

const monthYear = (d: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'el' ? 'el-GR' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));

/**
 * A model's change over the last 30 days, in whole percent, by the category list's own rule (lib/trend categoryTrend: our
 * own scraped daily lows only, no imported Skroutz points, no dips or import glitches), so a model never shows two numbers.
 */
export function change30(entry: CompareItem['entry'], day: string): number | null {
  if (!entry) return null;
  const own = entry.history.filter((p) => !p.i && !p.g && !entry.dips.includes(p.d));
  return categoryTrend({ m: own }, day).chg.m ?? null;
}

/**
 * The comparison rows of one category: the price rows, the tier rows (cards and CPUs, once `tier` is loaded), then a card's
 * memory and size rows (the board's short list) or the product page's spec rows (ui/specs.ts), aligned by label. No winner
 * is chosen: only the price row gets a "lower" marker, and only when every item's price is known and one is strictly lowest.
 * Availability is shown only when an offer actually states it. `day`: the data's day (the 30-day change counts back from it).
 */
export function buildTable(cat: Category, items: readonly CompareItem[], lang: Lang, tier?: TierText, day = new Date().toISOString().slice(0, 10)): { rows: CompareRow[] } {
  const t = (x: Text) => tr(lang, x);
  // The numbers the page shows (the big number of PriceBlock). The "lowest price" mark goes by those numbers, and only when
  // they are all the same kind (all final prices, or all product prices "+ shipping"): a mixed row is not comparable.
  const heads = items.map((it) => headlinePrice(it.listings));
  const amounts = heads.map((h) => h?.amount ?? null);
  const values = amounts.map((n) => (n == null ? null : formatPrice(n, lang)));
  const sameKind = heads.every((h) => h && h.kind === heads[0]?.kind);
  const offers = (it: CompareItem) => (it.listings.length === 1 ? t(ROW_TEXT.price1) : t(ROW_TEXT.prices).replace('{n}', String(it.listings.length)));
  const rows: CompareRow[] = [
    {
      id: 'price:price',
      label: t(ROW_TEXT.price),
      group: 'price',
      values,
      tags: [],
      status: statusOf(values),
      lower: sameKind ? strictLowest(amounts) : undefined,
      subs: items.map((it, i) => (heads[i] ? `${SOURCES[heads[i]!.listing.source].label} · ${offers(it)}` : null)),
    },
  ];
  const stock = items.map((it) => it.listings.map(availabilityOf).find((v) => v != null) ?? null);
  if (stock.some((v) => v != null)) {
    rows.push({ id: 'price:availability', label: t(ROW_TEXT.availability), group: 'price', values: stock, tags: [], status: statusOf(stock) });
  }
  // All-time low: the product page's (data.historyLow); a low that is Skroutz's own history is said to be Skroutz's (owner, 18/10).
  // "now +X" compares product prices (the history holds product prices, never totals).
  const lows = items.map((it) => (it.entry ? historyLow(it.entry.history, it.entry.imported ?? undefined) : null));
  rows.push({
    id: 'price:low',
    label: t(ROW_TEXT.low),
    group: 'price',
    values: lows.map((l) => (l ? formatPrice(l.price, lang) : null)),
    tags: [],
    status: statusOf(lows.map((l) => (l ? String(l.price) : null))),
    empty: t(ROW_TEXT.fewDays),
    subs: lows.map((l, i) => {
      if (!l) return null;
      const now = Math.min(...items[i].listings.map((x) => x.price));
      const when = [l.source === 'skroutz' ? 'Skroutz' : null, l.date ? monthYear(l.date, lang) : null].filter(Boolean).join(' ');
      const gap = now - l.price > 0.005 ? t(ROW_TEXT.nowAbove).replace('{p}', formatPrice(now - l.price, lang)) : t(ROW_TEXT.atLow);
      return [when, gap].filter(Boolean).join(' · ');
    }),
  });
  const changes = items.map((it) => change30(it.entry, day));
  const changeText = changes.map((c) => (c == null ? null : `${c > 0 ? '+' : c < 0 ? '−' : ''}${Math.abs(c)}%`));
  rows.push({ id: 'price:change', label: t(ROW_TEXT.change), group: 'price', values: changeText, tags: [], status: statusOf(changeText), empty: t(ROW_TEXT.fewDays), tones: changes.map((c) => (c == null || c === 0 ? null : c < 0 ? 'down' : 'up')) });

  if (cat === 'gpu' || cat === 'cpu') {
    for (const res of TIER_ROWS[cat]) {
      const tiers = items.map((it) => {
        const l = it.listings[0];
        return tier && l ? tier(cat, l.chip, res, cat === 'gpu' ? ((l as GpuListing).vram ?? undefined) : undefined) : null;
      });
      const label = cat === 'cpu' ? t(CPU_TIER_LABEL) : t(ROW_TEXT.tierAt).replace('{r}', res === '4k' ? '4K' : res);
      rows.push({ id: `tier:${res}`, label, group: 'performance', values: tiers, tags: [], status: statusOf(tiers) });
    }
  }
  if (cat === 'gpu') {
    // The board's short list for cards: memory, then size and power. A row no item states is not created.
    const ls = items.map((it) => it.listings as GpuListing[]);
    const spec = (id: string, group: RowGroup, label: Text, f: (l: GpuListing[]) => string | null, hint?: Text) => {
      const vals = ls.map(f);
      if (vals.some((v) => v != null)) rows.push({ id: `${group}:${id}`, label: t(label), group, values: vals, tags: [], status: statusOf(vals), ...(hint ? { hint: t(hint) } : {}) });
    };
    const n = <V>(l: GpuListing[], f: (x: GpuListing) => V | null | undefined) => pick(l, f) ?? null;
    spec('vram', 'memory', ROW_TEXT.vram, (l) => (n(l, (x) => x.vram) == null ? null : `${n(l, (x) => x.vram)} GB`), ROW_TEXT.vramHint);
    spec('memType', 'memory', ROW_TEXT.memType, (l) => n(l, (x) => x.memType));
    spec('length', 'size', ROW_TEXT.length, (l) => (n(l, (x) => x.lengthMm) == null ? null : `${num(lang, n(l, (x) => x.lengthMm)!)} mm`), ROW_TEXT.lengthHint);
    spec('psu', 'size', ROW_TEXT.psu, (l) => (n(l, (x) => x.minPsu) == null ? null : t(ROW_TEXT.psuFrom).replace('{n}', num(lang, n(l, (x) => x.minPsu)!))));
    return { rows };
  }
  const perItem = items.map((it) => specGroups(cat, [...it.listings], lang));
  for (const group of SPEC_GROUP_ORDER) {
    const labels: string[] = [];
    for (const groups of perItem) for (const g of groups) if (g.id === group) for (const i of g.items) if (!labels.includes(i.label)) labels.push(i.label);
    for (const label of labels) {
      const found = perItem.map((groups) => groups.find((g) => g.id === group)?.items.find((i) => i.label === label));
      const vals = found.map((f) => f?.value ?? null);
      rows.push({ id: `${group}:${label}`, label, group, values: vals, tags: found.map((f) => f?.tag), status: statusOf(vals) });
    }
  }
  return { rows };
}

/** «Μόνο διαφορές» hides the rows every item states with the same value. */
export const visibleRows = (rows: readonly CompareRow[], o: { hideIdentical: boolean }): CompareRow[] => rows.filter((r) => !(o.hideIdentical && r.status === 'same'));
