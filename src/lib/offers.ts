// A product page's offers (step 4, task 6): the shops table's order and what each row shows beyond the listing.
import type { BaseListing, Latest, SourceName } from '../types';
import { ownTotal } from './data';

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/**
 * Far below the model's other offers (H7, price rule 4): under 0.6 × the median of at least 4 offers. Shown with
 * "Ασυνήθιστα χαμηλή, έλεγξε το κατάστημα", never hidden; the builder's rows (so Recommended and the automatic build)
 * take the next offer (builderData.rowListing).
 */
export const isUnusual = (m: { listings: readonly { price: number }[] }, l: { price: number }): boolean =>
  m.listings.length >= 4 && l.price < 0.6 * median(m.listings.map((x) => x.price));

/** The shops table shows this many offers until "Show all N" is pressed. */
export const FIRST_OFFERS = 20;

/**
 * The offer's total as the page shows it: price + shipping, when the offer's own shipping is known (data.ownTotal
 * accepts its total), so price + shipping = total on every row, as the price cell writes it; null when unknown.
 * The listing's cached `total` can differ from that sum by up to 2% (ownTotal's margin), so it is not shown itself.
 */
export function offerTotal(l: BaseListing): number | null {
  const own = ownTotal(l);
  return own.total != null && own.shipping != null ? own.price + own.shipping : null;
}

/**
 * The amount a price shows as its big number (decision 10): the final price when this offer's own shipping is known, else its product
 * price ("+ shipping"). The "Cheapest" sorts order by this, so the order matches the figures on the cards (QA audit #6).
 */
export const shownAmount = (l: BaseListing): number => offerTotal(l) ?? l.price;

/**
 * The shops table order (decision 10, owner 2026-11-17): product price, then offers with a known total first, then id.
 * Every offer still goes through ownTotal, so a cached total of another offer of the product is unknown here as it is
 * on the category page. The input is not changed.
 */
export function sortOffers<L extends BaseListing>(listings: L[]): L[] {
  return listings
    .map((l) => {
      const own = ownTotal(l);
      return { l: own, t: offerTotal(own) };
    })
    .sort((a, b) => compareOffers(a.l, a.t, b.l, b.t))
    .map(({ l }) => l);
}

function compareOffers(a: BaseListing, at: number | null, b: BaseListing, bt: number | null): number {
  if (a.price !== b.price) return a.price - b.price;
  const known = (at == null ? 1 : 0) - (bt == null ? 1 : 0);
  if (known !== 0) return known;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * The offer's availability as its site states it, or null. No source collects it yet (backlog B8), so the listings
 * have no such field today and the column stays hidden; once a source adds it, the column appears.
 */
export function availabilityOf(l: BaseListing): string | null {
  const v = (l as BaseListing & { availability?: unknown }).availability;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** The availability column is shown only when at least one offer states it. */
export const hasAvailability = (listings: BaseListing[]): boolean => listings.some((l) => availabilityOf(l) != null);

/** When the offer's price was read: its source's last update (the model chunk's `sources`), or null when unknown. */
export const checkedAt = (sources: Latest['sources'], source: SourceName): string | null => sources[source]?.updatedAt ?? null;
