// A search that names a category ("ακουστικά", "μητρική am5", "hdd 4tb") is that category's page with its filters:
// shared by the header dropdown and /search. Whole words only, and every word must be the category's name or one of
// its specs; anything else is a product search. The filter values mirror categoryRules, which is not imported (the
// header's search box is in the first download); tests/unit/categoryIntent.test.ts reads every address with the real rules.
import { CATS } from '../shell/nav';
import type { Category } from '../types';
import { tr } from './i18n';
import { CATEGORY_LIST } from './routes';
import { fold, matchCategories, search, type Group, type PreparedIndex } from './search';

/** Section words that are product names: they stay a product search. */
const PRODUCT_WORDS = new Set(['macbook', 'chromebook', 'airpods']);

/** Folded words; "750 w" and "4 tb" are one word, a dot stays only inside a number ("23.8"). */
const split = (s: string) =>
  fold(s)
    .replace(/(\d)\s+(w|gb|tb)(?![\p{L}\p{N}])/gu, '$1$2')
    .match(/\d+\.\d+[\p{L}\p{N}]*|[\p{L}\p{N}]+/gu) ?? [];

/** Each category's names and section words as word lists, longest first. */
const PHRASES = CATEGORY_LIST.map((cat) => {
  const { name, one = name, words } = CATS[cat];
  const all = [name, one].flatMap((n) => [tr('el', n), tr('en', n)]).concat(words).map((w) => split(w).join(' '));
  return { cat, phrases: [...new Set(all)].filter((p) => !PRODUCT_WORDS.has(p)).map((p) => p.split(' ')).sort((a, b) => b.length - a.length) };
});

/** Takes every whole phrase out of the words: the words taken and the ones left. */
function take(words: string[], phrases: string[][]) {
  const rest = [...words];
  const named: string[] = [];
  for (const p of phrases)
    for (let i = 0; i + p.length <= rest.length; i++)
      if (p.every((w, j) => rest[i + j] === w)) {
        named.push(...rest.splice(i, p.length));
        i--;
      }
  return { named, rest };
}

const capacityBucket = (gb: number) =>
  gb < 200 ? '120gb' : gb < 400 ? '250gb' : gb < 800 ? '500gb' : gb < 1500 ? '1tb' : gb < 3500 ? '2-3tb' : gb < 7000 ? '4-6tb' : gb < 15000 ? '8-14tb' : '16tb';
const monitorSize = (inch: number) => (inch <= 24.5 ? '24' : inch <= 27.5 ? '25-27' : inch <= 32.5 ? '28-32' : '34-+');

/** One spec word as the category's address parameter, or null when the category has no such filter. */
function spec(cat: Category, word: string): [string, string] | null {
  let m: RegExpExecArray | null;
  // The board sockets with a pill above the list are the pills' parameter, so clicking another pill replaces them.
  if (cat === 'mobo' && /^(am[45]|lga1700|lga1851)$/.test(word)) return ['sock', word];
  if ((cat === 'mobo' || cat === 'cpu') && /^(am[45]|lga\d{4}|str5)$/.test(word)) return ['socket', word];
  if (cat === 'mobo' && /^ddr[45]$/.test(word)) return ['memory', word];
  if (cat === 'ram' && /^ddr[2-5]$/.test(word)) return ['type', word];
  if (cat === 'ram' && /^\d+gb$/.test(word)) return ['cap', word];
  if (cat === 'psu' && (m = /^(\d{3,4})w?$/.exec(word))) return ['watts', Number(m[1]) <= 450 ? 'le450' : Number(m[1]) > 1000 ? 'gt1000' : `${m[1]}w`];
  if (cat === 'storage' && (m = /^(\d+(?:\.\d+)?)(gb|tb)$/.exec(word))) return ['cap', capacityBucket(Number(m[1]) * (m[2] === 'tb' ? 1000 : 1))];
  if (cat === 'monitor' && /^\d{2}(\.\d+)?$/.test(word)) return ['size', monitorSize(Number(word))];
  if (cat === 'cooler' && (m = /^(120|140|240|280|360|420)(?:mm)?$/.exec(word))) return ['rad', m[1]];
  if (cat === 'laptops' && (m = /^(rtx|gtx|rx)(\d{4}m?)(ti)?$/.exec(word))) return ['gpuModel', [m[1], m[2], m[3]].filter(Boolean).join('-')];
  return null;
}

/** The address parameters of a query that names this category, or null when a word is left unexplained. */
function filtersOf(cat: Category, named: string[], rest: string[]) {
  const p = new URLSearchParams();
  const has = (...words: string[]) => words.some((w) => named.includes(w));
  if (cat === 'storage') {
    if (has('nvme')) p.set('type', 'nvme');
    else if (has('ssd', 'ssds')) p.set('type', 'nvme,sata-ssd,sas-ssd');
    else if (has('hdd', 'hdds', 'σκληρος', 'σκληροι')) p.set('type', 'hdd');
  }
  // A laptop's one spec is its graphics card, typed as several words ("rtx 4060 ti").
  for (const word of cat === 'laptops' && rest.length ? [rest.join('')] : rest) {
    const s = spec(cat, word);
    if (!s) return null;
    p.set(...s);
  }
  if (cat === 'cooler' && has('aio', 'υδροψυξη') && !p.has('rad')) p.set('type', 'aio-120-140,aio-240-280,aio-360-420');
  return p;
}

/** How each Greek letter or pair gets typed in Latin (greeklish). */
const LATIN: Record<string, string> = {
  ου: '(?:ou|oy|u)', αι: '(?:ai|e)', ει: '(?:ei|i)', οι: '(?:oi|i)', μπ: '(?:mp|b)', ντ: '(?:nt|d)', γκ: '(?:gk|g)',
  α: 'a', β: '[vb]', γ: '(?:gh|g|y)', δ: 'dh?', ε: 'e', ζ: 'z', η: '[ihn]', θ: '(?:th|8)', ι: 'i', κ: '[kc]', λ: 'l', μ: 'm', ν: 'n',
  ξ: '(?:ks|x|3)', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: '[yui]', φ: '(?:ph|f)', χ: '(?:ch|x|h)', ψ: '(?:ps|4)', ω: '[wov]',
};
const GREEKLISH = [...new Set(PHRASES.flatMap((c) => c.phrases.flat()).filter((w) => /^[α-ω]+$/.test(w)))].map((word) => ({
  word,
  re: new RegExp(`^${word.replace(/ου|αι|ει|οι|μπ|ντ|γκ|./g, (g) => LATIN[g])}$`),
}));
/** "karta grafikon" → "καρτα γραφικων": only words of a category's Greek names change. */
const greek = (words: string[]) => words.map((w) => GREEKLISH.find((g) => g.re.test(w))?.word ?? w);

/** The category a query names, with the words that name it and the ones left over. */
export function namedCategory(query: string): { cat: Category; words: string[]; rest: string[] } | null {
  const words = split(query);
  for (const list of [words, greek(words)])
    for (const { cat, phrases } of PHRASES) {
      const { named, rest } = take(list, phrases);
      if (named.length) return { cat, words: list, rest };
    }
  return null;
}

export function categoryIntent(query: string): { cat: Category; href: string } | null {
  const typed = split(query);
  // Greeklish is read only when the words as typed name nothing.
  for (const words of [typed, greek(typed)]) for (const { cat, phrases } of PHRASES) {
    const { named, rest } = take(words, phrases);
    const p = named.length ? filtersOf(cat, named, rest) : null;
    const qs = p?.toString().replace(/%2C/g, ',');
    if (qs != null) return { cat, href: `/${cat}${qs && `?${qs}`}` };
  }
  return null;
}

/** The dropdown's models: the whole query's, else («οθόνη samsung») those of its other words (`q`) in the category it names, as /search does. */
export function suggest(index: PreparedIndex, query: string): { q: string; groups: Group[] } {
  const groups = search(index, query);
  const named = groups.length ? null : namedCategory(query);
  if (!named?.rest.length) return { q: query, groups };
  const q = named.rest.join(' ');
  return { q, groups: search(index, q).filter((g) => g.cat === named.cat) };
}

/** For a query that found nothing: the categories it names, else those a word of it starts or finds models in. */
export function closestCategories(index: PreparedIndex, query: string): Category[] {
  const words = split(query);
  // As typed, else read as greeklish.
  for (const list of [words, greek(words)]) {
    const named = PHRASES.filter((c) => take(list, c.phrases).named.length).map((c) => c.cat);
    if (named.length) return named;
  }
  const names = PHRASES.map(({ cat, phrases }) => ({ cat, words: phrases.flat() }));
  const near = words.filter((w) => w.length > 2).flatMap((w) => [...matchCategories(w, names), ...search(index, w, 0).map((g) => g.cat)]);
  return [...new Set(near)].slice(0, 3);
}
