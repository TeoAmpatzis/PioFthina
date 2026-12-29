// scraper/category_moves.json is the one table of changed addresses: a product filed in another category, renamed, or merged
// into another one (any number of old addresses to one new). The price history stored under the old address joins the new
// one's here, when the build reads it: the scraper's files stay as they are, so taking a line out of the table undoes it.
// An address that leads to a category held several products: its days are nobody's, so they stay in the file, not shown.
// model_aliases.json (older renames) is different: the scraper moves those points for good (scraper/aliases.py).
import type { AliasFile, Category, HistoryPoint, Imported } from '../types';
import { CATEGORIES } from './categories';
import type { CategoryInput } from './derive';
import type { AliasSource } from '../data/modelAliases';
import { nameSlug, slugLookup } from './slug';
import { activeMoves, productMoves, renamedAddresses } from './staticPages';

/** scraper/merge_history.py KEEP: the most days a model has. */
const KEEP = 365;

/** Two points of one day (merge_history._pick): our own beats an imported one, else the lower price. */
const pick = (a: HistoryPoint, b: HistoryPoint) => (!!a.i !== !!b.i ? (a.i ? b : a) : b.min < a.min ? b : a);

export function unionPoints(a: readonly HistoryPoint[], b: readonly HistoryPoint[]): HistoryPoint[] {
  const days = new Map(a.map((p) => [p.d, p]));
  for (const p of b) {
    const at = days.get(p.d);
    days.set(p.d, at ? pick(at, p) : p);
  }
  return [...days.values()].sort((x, y) => (x.d < y.d ? -1 : 1)).slice(-KEEP);
}

/** merge_history._imported_rank: an entry with its low, then one without, then a bare date; then the newer. */
const rank = (v: Imported[string]) => (typeof v === 'string' ? `0${v}` : `${v.low === undefined ? 1 : 2}${v.d}`);

/** The lookup form of a key: a readable key's slug; else its letters and digits (slug.slugLookup). */
const keyForm = (cat: Category, key: string) => slugLookup(cat, nameSlug(key));
/** A pack's address ends in "x3" where its key ends in "3" ("… 120mm ×3"). */
const packForm = (slug: string) => slug.replace(/x(\d+)$/, '$1');

export interface Joined {
  cat: Category;
  oldKey: string;
  newCat: Category;
  newKey: string;
}

/** Joins in place (`history` and `imported` of the new address's category); returns the models joined. */
export function joinMovedHistory(inputs: Partial<Record<Category, CategoryInput>>, rawMoves: unknown, aliases: AliasFile['cats']): Joined[] {
  const live = new Map<string, string>(); // address of a model with listings, in every shop's spelling and as its key -> its key
  const stored = new Map<string, string>(); // address of a key in history.json -> the key
  for (const [cat, input] of Object.entries(inputs) as [Category, CategoryInput][]) {
    const modelKey = CATEGORIES[cat].modelKey as (l: object) => string;
    for (const l of input.latest.listings as { chip?: string; media?: string }[]) {
      const key = modelKey(l);
      live.set(`/${cat}/${keyForm(cat, key)}`, key);
      live.set(`/${cat}/${slugLookup(cat, nameSlug(cat === 'storage' ? `${l.chip ?? ''} ${l.media ?? ''}` : (l.chip ?? '')))}`, key);
    }
    for (const key of Object.keys(input.history)) stored.set(`/${cat}/${keyForm(cat, key)}`, key);
  }
  const joined: Joined[] = [];
  for (const [from, to] of Object.entries(productMoves(activeMoves(rawMoves, new Set(live.keys()), renamedAddresses(aliases))))) {
    const [, oldCat, oldSlug] = from.split('/') as [string, Category, string];
    const newCat = to.split('/')[1] as Category;
    const old = slugLookup(oldCat, oldSlug);
    const oldKey = stored.get(`/${oldCat}/${old}`) ?? stored.get(`/${oldCat}/${packForm(old)}`);
    const newKey = live.get(to)!;
    const source = inputs[oldCat];
    const target = inputs[newCat]!;
    if (oldKey === undefined || !source || (oldCat === newCat && oldKey === newKey)) continue;
    target.history[newKey] = unionPoints((target.history[newKey] ?? []) as HistoryPoint[], source.history[oldKey] as HistoryPoint[]);
    const was = source.imported[oldKey];
    const has = target.imported[newKey];
    if (was !== undefined && (has === undefined || rank(was) > rank(has))) target.imported[newKey] = was;
    joined.push({ cat: oldCat, oldKey, newCat, newKey });
  }
  return joined;
}

/** `source` with the joined models that stayed in their category, so saved builds and shared links find the new key too. */
export function withJoinedKeys(source: AliasSource, joined: readonly Joined[]): AliasSource {
  const out: AliasSource = { ...source };
  for (const { cat, oldKey, newCat, newKey } of joined) {
    if (cat !== newCat) continue;
    // The new key has listings, so an older rename away from it is void (and would close a cycle).
    out[cat] = Object.fromEntries([...Object.entries(out[cat] ?? {}).filter(([from]) => from !== newKey), [oldKey, newKey]]);
  }
  return out;
}
