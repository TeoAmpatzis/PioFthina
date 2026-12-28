// Build-only: the rows of /data/deals.json (gate G4). The home page's offers come from the same rows
// (src/lib/homeFile.ts), so a deal is decided once per build. Never import this module from browser components.
import type { BaseListing, Category, DealRow, ModelChunk } from '../types';
import { rulesOf } from './categoryRules';
import { aloneOf, saleOf } from './data';
import { dealSince, HOME_MAX_DROP, REFERENCE_DAYS } from './deals';
import { untrustedPoints } from './dips';
import { photoId } from './images';
import { CATEGORY_LIST } from './routes';

export { HOME_MAX_DROP };

/**
 * The deals page keeps the home page's guards (ruling 2026-11-18): no row above HOME_MAX_DROP, and a confirmed row only
 * when `confirmed()` holds (one that only one offer gives stays, under its own label). Set to false to list every deal the badges show.
 */
export const DEALS_PAGE_GUARDS = true;

/** Outside the category's default view: a workstation, server or NAS part (the deals page's «Χωρίς server» switch). */
const isProRow = (id: Category, row: BaseListing): boolean => {
  const rules = rulesOf(id);
  return rules.isPro(row) || (rules.segmentOf?.(row) ?? 'main') !== 'main';
};

/**
 * A drop a visitor can check: a part of the category's default view (no workstation, server or NAS parts) with a second
 * listing at most twice the price (a backstop: the build's own Confirmed rule is the tighter NEXT_OFFER_MAX).
 */
export function confirmed(id: Category, row: BaseListing, listings: BaseListing[]): boolean {
  if (isProRow(id, row)) return false;
  const next = listings.filter((l) => l !== row).reduce<number | null>((m, l) => (m == null || l.price < m ? l.price : m), null);
  return next != null && next <= row.price * 2;
}

/**
 * Every model whose cheapest offer is at our own deal (confirmed, src/lib/deals.ts through saleOf) or carries the
 * shop's own drop (declared, the `badgeFor` rule): a drop on a dearer offer is not the model's deal.
 */
export function dealRows(chunks: Partial<Record<Category, ModelChunk[]>>, builtAt: string, guards = DEALS_PAGE_GUARDS): DealRow[] {
  const today = builtAt.slice(0, 10);
  const from = new Date(Date.parse(today) - REFERENCE_DAYS * 864e5).toISOString().slice(0, 10);
  const rows: DealRow[] = [];
  for (const cat of CATEGORY_LIST) for (const chunk of chunks[cat] ?? []) for (const model of Object.values(chunk.models)) {
    const row = model.listings.reduce<BaseListing | undefined>((m, l) => (!m || l.price < m.price ? l : m), undefined);
    if (!row || row.lowRef != null) continue; // an unusually low price is no deal, the shop's own drop included
    // Ours either way (the 30-day rule); `alone` = no second offer near it, so the page does not call it Confirmed.
    const alone = !!aloneOf(row);
    const sale = aloneOf(row) ?? saleOf(model.listings, row);
    const pct = sale?.pct ?? row.drop ?? 0;
    if (!(pct > 0)) continue;
    if (guards && (pct > HOME_MAX_DROP || (sale && (alone ? isProRow(cat, row) : !confirmed(cat, row, model.listings))))) continue;
    const bad = untrustedPoints(model.history);
    const spark = model.history.filter((p) => p.d > from && p.d <= today && !bad.has(p)).sort((a, b) => a.d.localeCompare(b.d)).map((p) => p.min);
    rows.push({
      cat,
      slug: model.slug,
      name: model.chip,
      price: row.price,
      pct,
      kind: sale ? 'confirmed' : 'declared',
      ...(alone && { alone: true as const }),
      low: row.lowestSince != null,
      sources: new Set(model.listings.map((l) => l.source)).size,
      source: row.source,
      shops: row.source === 'skroutz' ? null : (row.shopCount ?? null),
      spark,
      img: model.photo ? `${cat}/${photoId(cat, model.key)}` : null,
      ref: sale && row.dealRef ? Math.round(row.dealRef * 100) / 100 : null,
      pro: isProRow(cat, row),
      ...(sale && { since: dealSince(model.history, today) }),
    });
  }
  return rows;
}
