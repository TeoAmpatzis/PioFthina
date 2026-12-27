// A product page's alternatives (R2, owner 2026-11-28: «λίγες και φαίνονται άσχημα»): up to three groups taken from
// one pool, the models that can replace this one (derive.modelChunks builds the pool: the same socket / size / type
// bucket where the category has one, else the same segment and kind), each group at most ALT_PER_GROUP:
// - cheaper: at least CHEAPER_BY cheaper (and not under CHEAPER_FLOOR of the price), best Recommended score first;
// - similar: price within (−CHEAPER_BY, +SIMILAR_UP] of this one, best value first (src/lib/value.ts), then score;
// - stronger: only where the category has a strength (our gaming tier: graphics cards, processors), a higher tier
//   at most STRONGER_UP dearer, cheapest first.
// A model is in one group only (cheaper, similar, stronger: first that takes it). Pure: no data is read here.

export type AltKind = 'cheaper' | 'similar' | 'stronger';
export const ALT_KINDS: readonly AltKind[] = ['cheaper', 'similar', 'stronger'];

export interface AltCandidate {
  key: string;
  /** The cheapest listing's product price (what the category page shows). */
  price: number;
  /** The Recommended score (src/lib/ranking.ts); higher first. */
  rec: number;
  /** Value for money (src/lib/value.ts), null when the category has none. */
  value: number | null;
  /** Our tier (graphics cards, processors), null when the model has none. */
  strength: number | null;
}

export const ALT_PER_GROUP = 4;
export const CHEAPER_BY = 0.05;
export const CHEAPER_FLOOR = 0.35;
export const SIMILAR_UP = 0.12;
export const STRONGER_UP = 0.6;

const byKey = (a: AltCandidate, b: AltCandidate) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/** The first `n` of `list` in `cmp` order, by one pass (pools run to 10k+ models: no full sort per model). */
function topN<T>(list: readonly T[], n: number, keep: (o: T) => boolean, cmp: (a: T, b: T) => number): T[] {
  const out: T[] = [];
  for (const o of list) {
    if (!keep(o)) continue;
    if (out.length === n && cmp(o, out[n - 1]) >= 0) continue;
    let i = out.length < n ? out.length : n - 1;
    out[i] = o;
    while (i > 0 && cmp(out[i], out[i - 1]) < 0) {
      [out[i - 1], out[i]] = [out[i], out[i - 1]];
      i--;
    }
  }
  return out;
}

/**
 * The groups for `self` out of `pool` (self and the keys in `skip`, e.g. its own size variants, are left out). In each
 * group the models that can take its place come first (`fits`, lib/altFit.ts, D20); the others only fill the places
 * left, so no product shows fewer than without the rule (owner 2026-12-27: nothing is removed).
 */
export function pickAlternatives<T extends AltCandidate>(self: T, pool: readonly T[], skip: ReadonlySet<string> = new Set(), fits: (o: T) => boolean = () => true): { kind: AltKind; item: T }[] {
  const p = self.price;
  const taken = new Set<string>([self.key, ...skip]);
  const take = (kind: AltKind, keep: (o: T) => boolean, cmp: (a: T, b: T) => number) => {
    const free = (o: T) => !taken.has(o.key) && keep(o);
    const first = topN(pool, ALT_PER_GROUP, (o) => free(o) && fits(o), cmp);
    const rest = first.length < ALT_PER_GROUP ? topN(pool, ALT_PER_GROUP - first.length, (o) => free(o) && !fits(o), cmp) : [];
    return [...first, ...rest].map((item) => {
      taken.add(item.key);
      return { kind, item };
    });
  };
  const cheaper = take(
    'cheaper',
    (o) => o.price <= p * (1 - CHEAPER_BY) && o.price >= p * CHEAPER_FLOOR,
    (a, b) => b.rec - a.rec || a.price - b.price || byKey(a, b),
  );
  const similar = take(
    'similar',
    (o) => o.price > p * (1 - CHEAPER_BY) && o.price <= p * (1 + SIMILAR_UP),
    (a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || b.rec - a.rec || Math.abs(a.price - p) - Math.abs(b.price - p) || byKey(a, b),
  );
  const s = self.strength;
  const stronger =
    s == null
      ? []
      : take(
          'stronger',
          (o) => o.strength != null && o.strength > s && o.price <= p * (1 + STRONGER_UP),
          (a, b) => a.price - b.price || b.strength! - a.strength! || byKey(a, b),
        );
  return [...cheaper, ...similar, ...stronger];
}
