// The product page's offers as the board's accordion (V4 boards Product / ProductAny «Τιμές»): one row per version of
// the product, each opening its offers. A version is what the data states, never guessed from titles:
// graphics cards by card maker (`partner`), processors by Box / Tray, mice / headphones / mousepads / monitors by colour (when the
// offers name more than one), every other category by maker (`brand`; one row for a single maker's product).
// Groups keep the order of the offers they get (lib/offers.sortOffers), so the first row's first offer is the page's
// big price.
import { headlinePrice } from '../../lib/priceHeadline';
import type { BaseListing, Category } from '../../types';

export interface OfferGroup<L extends BaseListing = BaseListing> {
  /** The version's name as the data states it; null = the offers do not say (the page writes «δεν αναφέρεται»). */
  key: string | null;
  offers: L[];
  /** The third column's distinct values, smallest first: card lengths (mm), CL, socket, PSU modularity. */
  col3: (string | number)[];
  /** Title words the board tags: a white version, a low-profile card, an ITX-sized card; only when every offer of the group says it. */
  white: boolean;
  lowProfile: boolean;
  itx: boolean;
}

const COLOUR_CATS = new Set<Category>(['mouse', 'headphones', 'mousepad', 'monitor']);

type Fields = BaseListing & Record<string, unknown>;
const field = (l: BaseListing, k: string) => (l as Fields)[k];

/** The field a category's versions are told apart by. */
export function groupField(cat: Category, offers: readonly BaseListing[]): string {
  if (cat === 'cpu') return 'packaging';
  if (COLOUR_CATS.has(cat) && new Set(offers.map((l) => field(l, 'colour') ?? null)).size > 1) return 'colour';
  return cat === 'gpu' ? 'partner' : 'brand';
}

/** The third column's field per category (the boards' col3h); null = no third column. */
export const COL3: Partial<Record<Category, string>> = { gpu: 'lengthMm', cpu: 'socket', ram: 'cas', psu: 'modular' };

export function offerGroups<L extends BaseListing>(cat: Category, offers: readonly L[]): OfferGroup<L>[] {
  const by = groupField(cat, offers);
  const col = COL3[cat];
  const groups = new Map<string | null, OfferGroup<L>>();
  for (const l of offers) {
    const raw = field(l, by);
    const key = raw == null || raw === '' ? null : String(raw);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, offers: [], col3: [], white: true, lowProfile: true, itx: true }));
    g.offers.push(l);
    const v = col ? field(l, col) : null;
    if ((typeof v === 'number' || typeof v === 'string') && !g.col3.includes(v)) g.col3.push(v);
    g.white &&= /\bwhite\b|λευκ/i.test(l.title);
    g.lowProfile &&= /low[ -]?profile/i.test(l.title);
    g.itx &&= /\bitx\b/i.test(l.title);
  }
  for (const g of groups.values()) g.col3.sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))));
  return [...groups.values()];
}

/**
 * A version's «Από» (A9): the big price's rule (lib/priceHeadline) on the version's offers, so it always agrees with its
 * first offer; with the «Με μεταφορικά» switch off, that offer's product price.
 */
export function groupFrom(offers: readonly BaseListing[], withShipping: boolean) {
  const h = headlinePrice(offers)!;
  return { amount: withShipping ? h.amount : h.listing.price, plus: withShipping && h.kind === 'plus', listing: h.listing };
}

/** The maker names for the filter chips: only when the versions are makers (card maker / brand) and there are 3 or more, all named. */
export function makerChips(by: string, groups: readonly OfferGroup[]): string[] | null {
  if ((by !== 'partner' && by !== 'brand') || groups.length < 3 || groups.some((g) => g.key == null)) return null;
  return groups.map((g) => g.key as string);
}
