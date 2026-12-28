// Suspect prices (design 2026-11-08 WS1). One wrong price (a PSU class at €28.66 among ~€140, a 4 GB RAM kit at
// €465) sets a model's cheapest price, its Recommended score, its "value" and the builder's pick. A listing whose price is
// far from the other listings of its own model (PSU and RAM models are spec classes, so their listings are peers too)
// is a probable wrong price: the product page shows it apart, marked (ModelEntry.suspects), and it is left out of every
// other derived file and reported, so it is never a lowest price or a deal.

/** Below this share of the peers' median price. (0.4 flagged 1.2% of the real data, mostly natural spread inside RAM and PSU classes; 0.25 flags 0.4%.) */
export const PEER_LOW = 0.25;
/** Above this multiple of the peers' median price. */
export const PEER_HIGH = 5;
/** With at least this many OTHER listings the peers alone judge a price; with fewer the model's own history must agree. */
export const MIN_PEERS = 3;
/** A low price another source gives within this share is confirmed and shown (owner 2026-12-26). */
export const AGREE = 0.05;

export const confirmedLow = (l: { source: string; price: number }, group: { source: string; price: number }[]) =>
  group.some((o) => o.source !== l.source && Math.abs(o.price - l.price) <= l.price * AGREE);

/** Past days this near a price are days at about that price. */
export const ABOUT = 0.25;

export type Odd = 'low' | 'high' | null;
export const oddFrom = (price: number, usual: number): Odd => (price < usual * PEER_LOW ? 'low' : price > usual * PEER_HIGH ? 'high' : null);

export interface Suspect {
  id: string;
  source: string;
  price: number;
  peerMedian: number;
  rule: 'low' | 'high';
}

interface Priced {
  id: string;
  source: string;
  price: number;
}

/** Same key the site uses to tell one source's product from another's. */
export const listingKey = (l: { id: string; source: string }) => `${l.source}\u0000${l.id}`;

const median = (sorted: number[]) => {
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * The suspect listings by `listingKey`, in input order. `modelKey` groups listings into models. With `confirm`, a second
 * source excuses a low price; leave it off where a "model" is a spec class of different products (RAM, PSU).
 * `past`: how a listing stands against its model's own history (deals.oddAgainstPast). In a model of 2 or 3 listings it
 * must say the same as the others: the history alone may have been set by the wrong listing. Never all of a model's
 * listings, and never a lone one (deals.withDeals marks those), or it would lose its page.
 */
export function suspectListings<L extends Priced>(
  listings: L[], modelKey: (l: L) => string, confirm = false, past: (key: string, l: L) => Odd = () => null,
): Map<string, Suspect> {
  const groups = new Map<string, L[]>();
  for (const l of listings) {
    const k = modelKey(l);
    const g = groups.get(k);
    if (g) g.push(l);
    else groups.set(k, [l]);
  }
  const out = new Map<string, Suspect>();
  for (const [key, g] of groups) {
    const small = g.length <= MIN_PEERS;
    if (g.length < 2) continue;
    const found: Suspect[] = [];
    const sorted = g.map((l) => l.price).sort((a, b) => a - b);
    for (const l of g) {
      // Median of the OTHER listings: remove one occurrence of this price from the sorted prices.
      const without = sorted.slice();
      without.splice(without.indexOf(l.price), 1);
      const peers = median(without);
      const rule = oddFrom(l.price, peers);
      if (!rule || (small && past(key, l) !== rule)) continue;
      if (rule === 'low' && confirm && confirmedLow(l, g)) continue;
      found.push({ id: l.id, source: l.source, price: l.price, peerMedian: peers, rule });
    }
    if (small && found.length === g.length) continue;
    for (const s of found) out.set(listingKey(s), s);
  }
  return out;
}
