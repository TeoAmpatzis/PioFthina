// Global search over every category's models (plan A1): the build writes one index file; the browser
// loads it only when the search box is used, prepares it once, and matches on every keystroke.
import type { Category } from '../types';
import { nameSlug } from './slug';

/**
 * A model of the index: [name, cheapest price] or, when its address isn't just the name as a slug (graphics
 * cards, processors, memory, power supplies and drives: their address is the model key), [name, price, slug].
 */
export type SearchModel = [string, number] | [string, number, string] | [string, number, string, string];

/**
 * The offers file (search-offers.json), loaded with the index only by the search page: per category, one row per
 * model of the index (same order), the model's offers per source as flat triples [source number in SOURCE_NAMES, listings, cheapest price].
 */
export interface SearchOffersFile {
  builtAt?: string;
  cats: Partial<Record<Category, number[][]>>;
}

/** The index file: per category, models in popularity order, and makers. */
export interface SearchIndexFile {
  builtAt?: string;
  cats: Partial<Record<Category, { m: SearchModel[]; mk: string[] }>>;
}

/** Lower-case, accents removed: "Μητρικές" → "μητρικες", "Ryzen 7 9800X3D" → "ryzen 7 9800x3d". */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

/** Makers as typed in Greek (folded). */
const GREEK_MAKERS: Record<string, string> = {
  κινγκστον: 'kingston', κορσερ: 'corsair', κορσαιρ: 'corsair', σαμσουνγκ: 'samsung', σαμσουγκ: 'samsung', λοτζιτεκ: 'logitech', λογκιτεκ: 'logitech',
  ασους: 'asus', γκιγκαμπαιτ: 'gigabyte', ιντελ: 'intel', κρουσιαλ: 'crucial', σιγκειτ: 'seagate', ραιζερ: 'razer', φιλιπς: 'philips',
  λενοβο: 'lenovo', ντελ: 'dell', σονι: 'sony', νοκτουα: 'noctua',
};

/** The one spelling both searches (and the catalogue's) compare: folded, "2 × 16" / "2χ16" → "2x16", Greek maker names in Latin. */
export const normText = (s: string) =>
  fold(s)
    .replace(/(?<![\p{L}\p{N}.])(\d{1,2})\s*[x×χ]\s*(?=\d)/gu, '$1x') // a count only: "SN850X 2TB" stays two words
    .replace(/(?<=\d)[×χ](?=\d)/g, 'x')
    .replace(/[α-ω]{3,}/g, (w) => GREEK_MAKERS[w] ?? w);

/** Words may occur in any order; a number with a unit always matches the whole quantity. The returned test takes `normText` text. */
export function compileQuery(query: string): (haystack: string) => boolean {
  const tests = (normText(query).match(/\d+(?:\.\d+)?\s*(?:w|gb|tb|mm)\b|\S+/g) ?? []).map((token) => {
    const unit = /^(\d+(?:\.\d+)?)\s*(w|gb|tb|mm)$/.exec(token);
    if (!unit) return (h: string) => h.includes(token);
    // "32gb" is a capacity, not the sticks of a "2x32gb" kit.
    const kit = unit[2] === 'gb' ? '(?<!\\dx)' : '';
    const re = new RegExp(`(?<![\\d.])${kit}${unit[1].replace('.', '\\.')}\\s*${unit[2]}(?![\\p{L}\\p{N}])`, 'u');
    return (h: string) => re.test(h);
  });
  return (haystack) => tests.every((t) => t(haystack));
}
/** The exact-spelling match ("16gb" also finds a "2x16GB" kit): kept, so the normalised one only ever adds results. */
function literalMatches(text: string, query: string): boolean {
  const haystack = fold(text);
  const tokens = fold(query).match(/\d+(?:\.\d+)?\s*(?:w|gb|tb|mm)\b|\S+/g) ?? [];
  return tokens.every((token) => {
    const unit = /^(\d+(?:\.\d+)?)\s*(w|gb|tb|mm)$/.exec(token);
    if (!unit) return haystack.includes(token);
    return new RegExp(`(?<![\\d.])${unit[1].replace('.', '\\.')}\\s*${unit[2]}(?![\\p{L}\\p{N}])`, 'u').test(haystack);
  });
}
export const pickerMatches = (text: string, query: string): boolean => literalMatches(text, query) || compileQuery(query)(normText(text));
const split = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const words = (s: string) => split(fold(s));

interface Entry {
  name: string;
  price: number;
  slug: string; // the model's address segment: /<category>/<slug>
  rank: number;
  words: string[];
  compact: string; // letters and digits only, for "990pro" / "rtx5070"
  /** The same read through `normText`, only when that differs ("2×16GB" → "2x16gb"). */
  alt?: { words: string[]; compact: string };
}
export interface PreparedIndex {
  /** The index file's build: the photo files must carry the same one. */
  builtAt?: string;
  cats: { cat: Category; entries: Entry[]; makers: string[] }[];
}

export function prepare(file: SearchIndexFile): PreparedIndex {
  return {
    builtAt: file.builtAt,
    cats: (Object.entries(file.cats) as [Category, { m: SearchModel[]; mk: string[] }][]).map(([cat, c]) => ({
      cat,
      makers: c.mk,
      entries: c.m.map(([name, price, slug, was], rank) => {
        const plain = words(name);
        const norm = normText(was ? `${name} ${was}` : name); // `was`: the shops' own name, searched too
        const alt = norm === fold(name) ? undefined : { words: split(norm), compact: split(norm).join('') };
        return { name, price, slug: slug ?? nameSlug(name), rank, words: plain, compact: plain.join(''), alt };
      }),
    })),
  };
}

const finders = new WeakMap<object, { m: string; f: string }[]>();
/**
 * The longest maker of the category the model's name starts with (mobo "Gigabyte B850 …" → Gigabyte), undefined for spec-named
 * models ("DDR5 32GB …", "850W Gold", "RTX 5070"). Asked per result by the search page only, never in `prepare`: the header's search
 * box prepares the same index and would pay about 80 ms for makers it never shows.
 */
export function makerOf(cat: { makers: string[] }, name: string): string | undefined {
  let list = finders.get(cat);
  if (!list) finders.set(cat, (list = cat.makers.map((m) => ({ m, f: fold(m) })).sort((a, b) => b.f.length - a.f.length)));
  const f = fold(name);
  return list.find((k) => f === k.f || f.startsWith(`${k.f} `))?.m;
}

export interface Hit {
  name: string;
  price: number;
  /** The address segment of the model's page. */
  slug: string;
  /** Its place in the category's list of the index and of the offers file. */
  rank: number;
}
export interface Group {
  cat: Category;
  total: number;
  hits: Hit[];
  makers: string[];
  best: number;
}

/** Every typed word must start a word of the name (3 if it is the whole word); digits may also match inside. */
function score(tokens: string[], e: { words: string[]; compact: string }): number {
  let s = 0;
  for (const t of tokens) {
    if (e.words.includes(t)) s += 3;
    else if (e.words.some((w) => w.startsWith(t))) s += 2;
    else if (/\d/.test(t) && e.compact.includes(t)) s += 1;
    else return 0;
  }
  return s;
}

/** Suggestions grouped by category, best group first; at most `perCat` models per group. */
export function search(index: PreparedIndex, query: string, perCat = 5): Group[] {
  const tokens = words(query);
  if (!tokens.length) return [];
  const norm = split(normText(query));
  const spellings = [fold(query.trim()), normText(query.trim())];
  const whole = tokens.join('');
  // A query with a number is a model: the category whose names are that model leads, not the one with most mentions of it.
  const model = /\d/.test(whole);
  const groups: (Group & { exact: number; starts: number; cover: number })[] = [];
  for (const c of index.cats) {
    const scored: { e: Entry; s: number; exact: number; starts: number }[] = [];
    for (const e of c.entries) {
      // As typed, or normalised: either finds the model.
      const s = Math.max(score(tokens, e), score(norm, e.alt ?? e));
      if (!s) continue;
      // The model itself, whatever its capacity: "RTX 5070 12GB" is "rtx 5070", "RTX 5070 Ti 16GB" is not.
      const exact = +(e.compact === whole || e.words.filter((w) => !/^\d+[gt]b$/.test(w)).join('') === whole);
      scored.push({ e, s, exact, starts: model ? +e.compact.startsWith(whole) : 0 });
    }
    const makers = spellings[0].length >= 2 ? c.makers.filter((m) => spellings.some((q) => fold(m).startsWith(q))).slice(0, 2) : [];
    if (!scored.length && !makers.length) continue;
    scored.sort((a, b) => b.exact - a.exact || b.s - a.s || b.starts - a.starts || a.e.rank - b.e.rank);
    groups.push({
      cat: c.cat,
      total: scored.length,
      hits: scored.slice(0, perCat).map(({ e }) => ({ name: e.name, price: e.price, slug: e.slug, rank: e.rank })),
      makers,
      best: Math.max(scored[0]?.s ?? 0, makers.length ? tokens.length * 3 : 0),
      exact: scored[0]?.exact ?? 0,
      starts: scored[0]?.starts ?? 0,
      // How much of the closest name the query is.
      cover: model ? scored.reduce((max, x) => Math.max(max, whole.length / x.e.compact.length), 0) : 0,
    });
  }
  groups.sort((a, b) => b.exact - a.exact || b.best - a.best || b.starts - a.starts || b.cover - a.cover || b.total - a.total);
  return groups.map(({ exact: _e, starts: _s, cover: _c, ...g }) => g);
}

/** Categories whose names (Greek, English or common words such as "vga", "ssd") start with the query. */
export function matchCategories<C extends string>(query: string, names: { cat: C; words: string[] }[]): C[] {
  const tokens = words(query);
  if (!tokens.length) return [];
  return names
    .filter((n) => {
      const ws = n.words.flatMap(words);
      return tokens.every((t) => ws.some((w) => w.startsWith(t)));
    })
    .map((n) => n.cat);
}
