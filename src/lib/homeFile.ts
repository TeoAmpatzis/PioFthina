// Build-only homepage derivation; never import this module from browser components.
import type { Res } from '../engine/data/tiers';
import type { AutoFile, BaseListing, BuilderUseKey, Category, DealRow, Latest, ModelChunk, ModelEntry } from '../types';
import { REFERENCE_DAYS } from './deals';
import { untrustedPoints } from './dips';
import { photoId } from './images';
import { offerTotal, sortOffers } from './offers';
import type { UseKind } from './buildStore';
import { autoFor } from './autoPick';
import { fromColumns } from './columns';
import { slotModels } from './builderData';
import { HOME_MIN_SAVING } from './deals';
import { confirmed, dealRows, HOME_MAX_DROP } from './dealsFile';
import type { BuilderFiles } from './derive';
import { dealIsFresh, type HomeBuild, type HomeDeal, type HomeDemo, type HomeFile } from './homeData';
import { BUDGET_PRESETS } from './guide';
import { oldestUpdatedAt } from './manifest';
import { CATEGORY_LIST } from './routes';
import { encodeShare } from './share';
import { SLOTS, type Slot } from './slots';

// The home page's guards live with the deal rows (src/lib/dealsFile.ts), which the deals page applies too.
export { HOME_MAX_DROP };

/** G3: the home page's four ready builds, one per use, at the guide's budget presets (BUDGET_PRESETS, decision 14; the owner checks them on screen). */
const READY: [BuilderUseKey, number][] = (['everyday', 'gaming-1080p', 'gaming-1440p', 'creating'] as const).map((use, i) => [use, BUDGET_PRESETS[i]]);

/** «Νέα» on a mosaic tile for this many days after the category went public (SINCE). */
export const NEW_DAYS = 30;
/** The day each category went public (the registry's comments; only the recent ones matter). */
export const SINCE: Partial<Record<Category, string>> = { monitor: '2026-11-11', mouse: '2026-11-12', headphones: '2026-11-14', mousepad: '2026-11-17', laptops: '2026-12-06' };
/** The deal tabs' categories (board «Πέφτουν τώρα»): each keeps up to DEALS_SHOWN of its own deals besides the overall ones. */
export const DEAL_TAB_CATS: Category[] = ['gpu', 'cpu', 'ram', 'storage', 'cooler'];
export const DEALS_SHOWN = 6;

const cents = (n: number) => Math.round(n * 100) / 100;
const size = (gb: number) => (gb >= 1000 ? `${+(gb / 1000).toFixed(1)}TB` : `${gb}GB`);
type Row = Record<string, unknown> & { chip: string };

/** A builder key's short name (the hero stage's tags), e.g. «RTX 5060 8GB (Zotac)», «16GB DDR5 5600 (Patriot)». */
export function keyLabel(slot: Slot, row: Row): string {
  if (slot === 'gpu') return `${row.chip} ${row.vram}GB${row.partner ? ` (${row.partner})` : ''}`;
  if (slot === 'ram') return `${row.capacity}GB ${row.type}${row.speed ? ` ${row.speed}` : ''}${row.brand ? ` (${row.brand})` : ''}`;
  return row.chip;
}

/** A ready build's one-line summary: CPU · card · memory · disk, and the power supply when there is no card. */
function shortOf(rows: Partial<Record<Slot, Row>>): string[] {
  const { cpu, gpu, ram, storage, psu } = rows;
  return [
    cpu?.chip,
    gpu && `${gpu.chip} ${gpu.vram}GB`,
    ram && `${ram.capacity}GB ${ram.type}`,
    storage && size(Number(storage.capacity)),
    !gpu && psu?.watts ? `${psu.watts}W` : undefined,
  ].filter((x): x is string => !!x);
}

/** Trusted daily lows in the 30 days before today: the window and filter of deals.ts reference(). */
function windowPoints(model: ModelEntry, today: string): number {
  const from = new Date(Date.parse(today) - REFERENCE_DAYS * 864e5).toISOString().slice(0, 10);
  const bad = untrustedPoints(model.history);
  return model.history.filter((p) => p.d >= from && p.d < today && !bad.has(p)).length;
}

/** «Τρία εργαλεία»'s real product: the first listed deal, else the most-listed RAM kit, with offers from 3+ sources and a 30-day line. */
function demoOf(models: Map<string, ModelEntry>, deals: HomeDeal[], rows: DealRow[], today: string): HomeDemo | null {
  const spark = new Map(rows.map((r) => [`${r.cat}/${r.slug}`, r.spark]));
  const ram = [...models].filter(([k]) => k.startsWith('ram/')).sort((a, b) => b[1].listings.length - a[1].listings.length).slice(0, 20);
  const from = new Date(Date.parse(today) - REFERENCE_DAYS * 864e5).toISOString().slice(0, 10);
  for (const key of [...deals.map((d) => d.href.slice(1)), ...ram.map(([k]) => k)]) {
    const model = models.get(key);
    if (!model) continue;
    const cheapest = new Map<string, BaseListing>();
    for (const l of sortOffers(model.listings)) if (!cheapest.has(l.source)) cheapest.set(l.source, l);
    const offers = [...cheapest.values()].slice(0, 4).map((l) => {
      const total = offerTotal(l);
      return { source: l.source, price: l.price, shipping: total == null ? null : cents(total - l.price) };
    });
    const bad = untrustedPoints(model.history);
    const pts = spark.get(key) ?? model.history.filter((p) => p.d > from && p.d <= today && !bad.has(p)).map((p) => p.min);
    if (offers.length < 3 || pts.length < 10) continue;
    const row = model.listings.reduce((m, l) => (l.price < m.price ? l : m));
    const checkedAt = row.scrapedAt || '';
    return { href: `/${key}`, name: model.chip, price: row.price, date: checkedAt.slice(0, 10), checkedAt, low: row.lowestSince != null, pts: pts.map(cents), offers };
  }
  return null;
}

/** Uses already validated inputs, trusted model histories and the existing automatic outputs. */
/** `dealsRows`: the build's deal rows (dealRows, also written to deals.json), so a deal is decided once. */
export function homeFile(latest: Partial<Record<Category, Latest>>, chunks: Partial<Record<Category, ModelChunk[]>>, auto: AutoFile, slots: BuilderFiles['slots'], builtAt: string, dealsRows: DealRow[] = dealRows(chunks, builtAt)): HomeFile {
  const now = Date.parse(builtAt);
  const today = builtAt.slice(0, 10);
  const models = new Map<string, ModelEntry>();
  const modelCount: Partial<Record<Category, number>> = {};
  for (const id of CATEGORY_LIST) for (const chunk of chunks[id] ?? []) for (const model of Object.values(chunk.models)) {
    models.set(`${id}/${model.slug}`, model);
    modelCount[id] = (modelCount[id] ?? 0) + 1;
  }
  const deals: HomeDeal[] = [];
  for (const deal of dealsRows) {
    // The same deal the list and product badges show (src/lib/deals.ts: 30-day typical price, decided at build time).
    const id = deal.cat;
    const model = deal.kind === 'confirmed' && !deal.alone ? models.get(`${id}/${deal.slug}`) : undefined;
    const row = model?.listings.reduce<BaseListing | undefined>((m, l) => (!m || l.price < m.price ? l : m), undefined);
    if (!model || !row?.dealRef || deal.pct > HOME_MAX_DROP || row.dealRef - row.price < HOME_MIN_SAVING || !confirmed(id, row, model.listings)) continue;
    const checkedAt = row.scrapedAt || latest[id]?.sources[row.source]?.updatedAt || '';
    const sourceAt = latest[id]?.sources[row.source]?.updatedAt || '';
    const date = checkedAt.slice(0, 10);
    if (!dealIsFresh({ date, checkedAt }, now) || !dealIsFresh({ date, checkedAt: sourceAt }, now)) continue;
    deals.push({
      href: `/${id}/${model.slug}`, cat: id, name: model.chip, date, checkedAt, price: row.price, median: cents(row.dealRef), percent: deal.pct,
      n: windowPoints(model, today), pts: deal.spark.map(cents), img: model.photo ? `${id}/${photoId(id, model.key)}` : null,
    });
  }
  deals.sort((a, b) => b.percent - a.percent || a.href.localeCompare(b.href));
  // The «Όλα» tab's six, then each tab category's own six (already in that order), so every tab can fill its grid.
  // Every category's best deal too: a tile's «έως −N%» is read from the listed deals, which the page rechecks for freshness.
  const shown = new Set([...deals.slice(0, DEALS_SHOWN), ...DEAL_TAB_CATS.flatMap((c) => deals.filter((d) => d.cat === c).slice(0, DEALS_SHOWN)), ...CATEGORY_LIST.flatMap((c) => deals.filter((d) => d.cat === c).slice(0, 1))]);
  const categories = CATEGORY_LIST.map((id) => {
    const age = now - Date.parse(SINCE[id] ?? '');
    return {
      id, count: latest[id]?.listings.length ?? 0, models: modelCount[id] ?? 0, isNew: age >= 0 && age < NEW_DAYS * 864e5,
    };
  });
  // The oldest source that supplies listings (the one freshness rule, src/lib/manifest.ts): a stale or failed source keeps its old data, so the page must not look fresher.
  const updatedAt = oldestUpdatedAt({ cats: latest }) ?? builtAt;
  const rows = Object.fromEntries(SLOTS.map((slot) => [slot, slots[slot] ? slotModels(slot, fromColumns(slots[slot]) as never) : []]));
  const keyLabels: Record<string, string> = {};
  for (const slot of SLOTS) for (const m of rows[slot] ?? []) if (auto.keys.includes(m.key)) keyLabels[m.key] = keyLabel(slot, m.cheapest as unknown as Row);
  const builds: HomeBuild[] = READY.map(([use, budget]) => {
    const choice = autoFor(auto, use, budget);
    const empty: HomeBuild = { use, available: false, parts: {}, short: [], tier: null, total: null, href: '/builder' };
    if (choice.kind !== 'build') return empty;
    const { build } = choice;
    const labels: Partial<Record<Slot, string>> = {};
    const picked: Partial<Record<Slot, Row>> = {};
    for (const [slot, key] of Object.entries(build.parts) as [Slot, string][]) {
      const model = rows[slot]?.find((m) => m.key === key);
      if (!model) return empty;
      const row = model.cheapest;
      picked[slot] = row as unknown as Row;
      labels[slot] = row.title || model.chip;
    }
    const parts = Object.fromEntries(Object.entries(build.parts).map(([s, key]) => [s, { key }]));
    const [kind, res] = use.split('-') as [UseKind, Res | undefined];
    // D2: the builder opens with the amount the card shows (rounded up to 5), not the preset the build was picked at.
    const href = encodeShare({ parts, fanQty: build.fanQty, use: kind, res, budget: Math.ceil(build.total / 5) * 5 }, labels);
    const gpu = picked.gpu;
    const tier = kind === 'gaming' && res && gpu ? { chip: gpu.chip, vram: Number(gpu.vram) || undefined, res } : null;
    return { use, available: true, parts: build.parts, short: shortOf(picked), tier, total: build.total, href };
  });
  const list = deals.filter((d) => shown.has(d));
  return { builtAt, updatedAt, categories, deals: list, builds, keyLabels, demo: demoOf(models, list, dealsRows, today) };
}
