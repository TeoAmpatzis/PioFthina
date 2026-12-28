// Names as the visitor reads them (C2, C6, C12) and the maker the filters show (B2), worked out at build time over a
// whole category (telling "#2" from its sibling needs both) and carried on the listings as `label` / `maker`.
// Display only: `chip` and `brand` stay as the scraper wrote them, so keys, addresses, history and saved PCs don't move.
import type { BaseListing } from '../types';

const GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/;
/** Greek capitals typed where Latin ones belong ("Ζ13"). */
const LOOKALIKE: Record<string, string> = { Α: 'A', Β: 'B', Ε: 'E', Ζ: 'Z', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Υ: 'Y', Χ: 'X' };
/** Lower case, no accents, Latin "o"/"a" inside a Greek word read as the Greek letter. */
const plain = (w: string) => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/o/g, 'ο').replace(/a/g, 'α');
const WORDS = new Map(
  (
    [
      ['Purple', 'μοβ'], ['White', 'λευκος λευκο λευκη λευκου ασπρος ασπρο'], ['Black', 'μαυρος μαυρο μαυρη μαυρου'], ['Grey', 'γκρι'],
      ['Burgundy', 'μπορντο μπορντω'], ['Anthracite', 'ανθρακι'], ['Camo', 'καμουφλαζ'], ['Pastel', 'παστελ'], ['Vertical', 'καθετο'], ['pcs', 'τεμ'], ['Green', 'πρασινος πρασινο πρασινη πρασινες'], ['Khaki', 'χακι'], ['Lilac', 'λιλα'],
      ['Multicolour', 'πολυχρωμα πολυχρωμο'], ['Transparent', 'διαφανη διαφανο διαφανες'], ['Dark', 'σκουρο σκουρα'],
      ['Petrol', 'πετου πετρολ'], ['Mint', 'μεντας μεντα'], ['Royal', 'ρουα'], ['Cream', 'κρεμ'], ['Pink', 'ροζ'], ['Blue', 'μπλε'], ['Red', 'κοκκινο κοκκινη κοκκινα'],
      ['Yellow', 'κιτρινο'], ['Orange', 'πορτοκαλι'], ['Brown', 'καφε'], ['Gold', 'χρυσο'], ['Silver', 'ασημι'], ['Beige', 'μπεζ'], ['Turquoise', 'τιρκουαζ'], ['Fuchsia', 'φουξια'],
      ['Cover', 'καλυμμα'], ['Wrist-rest', 'καρπο καρπου'], ['Buttons', 'πληκτρα πληκτρων'], ['h', 'ωρες ωρων'], ['Leather', 'δερμα δερματινο'],
    ] as const
  ).flatMap(([en, el]) => el.split(' ').map((w) => [plain(w), en] as const)),
);

/** C12: Greek words translated where they tell products apart (colours, buttons, hours), else left out. */
function noGreek(name: string, brand: string): string {
  if (!GREEK.test(name)) return name;
  const out: string[] = [];
  // "4τμχ", "250χ210χ3μμ": pack and size written with Greek letters.
  const written = name.replace(/(\d)\s*τμχ/gi, '$1 pcs').replace(/(\d)χ(?=\d)/g, '$1×').replace(/(\d)μμ/g, '$1mm');
  for (const raw of written.split(/\s+/)) {
    let w = raw;
    if (GREEK.test(w) && /[A-Za-z0-9]/.test(w) && [...w].every((c) => !GREEK.test(c) || c in LOOKALIKE)) w = [...w].map((c) => LOOKALIKE[c] ?? c).join('');
    if (GREEK.test(w)) {
      const bare = w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
      const en = WORDS.get(plain(bare));
      // "23cm(μήκος)" keeps its number; any other word the dictionary doesn't know goes.
      const rest = w.replace(/[\u0370-\u03ff\u1f00-\u1fff]+/g, '').replace(/\(\)|[/:]+$/g, '');
      if (!en && !/\d[A-Za-z]/.test(rest)) continue;
      if (en === 'h') {
        if (/^\d+$/.test(out[out.length - 1] ?? '')) out[out.length - 1] += 'h';
        continue;
      }
      w = en ? w.replace(bare, en) : rest;
    }
    if (w.toLowerCase() !== out[out.length - 1]?.toLowerCase()) out.push(w);
  }
  const cleaned = out.join(' ').replace(/\(\s*\)/g, '').replace(/(^|\s)[-+/&,|]+(?=\s|$)/g, '').replace(/[\s,+/&-]+$/, '').replace(/\s+/g, ' ').trim();
  // Nothing left to know it by (the maker alone): keep it as it was.
  return cleaned.split(' ').length > 1 && cleaned.toLowerCase() !== brand.toLowerCase() ? cleaned : name;
}

/** Words that are written in capitals by their maker. */
const KEEP_CAPS = new Set(['AORUS', 'ROG', 'NZXT', 'ARGB', 'WQHD', 'UWQHD']);
/** A whole word of letters, brackets or a comma aside: never part of a code ("SP-PAD-GAME-M", "WH-ARGB"). */
const WORD = /(?<=^|[\s(])\p{L}{4,}(?=$|[\s),])/gu;

/** C6: how the category's other names write each word ("Gaming", "ThinkBook"), for those shouting it. */
function spellings(names: string[]): Map<string, string> {
  const seen = new Map<string, Map<string, number>>();
  for (const name of names) {
    for (const w of name.match(WORD) ?? []) {
      if (w === w.toUpperCase() || w === w.toLowerCase()) continue;
      const at = seen.get(w.toUpperCase()) ?? seen.set(w.toUpperCase(), new Map()).get(w.toUpperCase())!;
      at.set(w, (at.get(w) ?? 0) + 1);
    }
  }
  const out = new Map<string, string>();
  for (const [upper, at] of seen) {
    const [best, n] = [...at].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    if (n > 1 && !KEEP_CAPS.has(upper)) out.set(upper, best);
  }
  return out;
}

const tidy = (name: string, brand: string, as: Map<string, string>) =>
  noGreek(name, brand)
    .replace(/(\S+) \(\1\)/gi, '$1') // "v2 (v2)"
    .replace(WORD, (w) => (w === w.toUpperCase() ? (as.get(w) ?? w) : w));

type Row = BaseListing & Record<string, unknown>;
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
const title = (s: string) => s.replace(/(^|[-\s])(\p{L})/gu, (_, a: string, b: string) => (a ? ' ' : '') + b.toUpperCase());
const RES: Record<number, string> = { 1920: 'FHD', 2560: 'QHD', 2880: '2.8K', 3840: '4K' };
/** C2: what can tell two numbered siblings apart, in the owner's order: screen, Windows, keyboard, colour, maker code. */
const DIFFERENCES: ((l: Row) => string | undefined)[] = [
  (l) => text(l.panel),
  (l) => (typeof l.resolutionW === 'number' ? (RES[l.resolutionW] ?? `${l.resolutionW}px`) : undefined),
  (l) => (typeof l.width === 'number' && typeof l.height === 'number' ? `${l.width}×${l.height}` : undefined),
  (l) => (typeof l.refreshHz === 'number' ? `${l.refreshHz}Hz` : undefined),
  (l) => (l.touch === true ? 'Touch' : undefined),
  (l) => text(l.osEdition),
  (l) => (l.os === 'None' ? 'no OS' : text(l.os)),
  (l) => (text(l.layout) ? `${l.layout === 'INTL' ? 'International' : String(l.layout)} keyboard` : undefined),
  (l) => (text(l.colour) ? title(String(l.colour)) : undefined),
  (l) => text(l.partNumber) ?? text(l.code),
];

const NUMBER = / #\d+$/;
const form = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu, '');

interface Model {
  listings: Row[];
  was: string;
  name: string;
}

/** One value the model's shops state, or none (they state nothing, or disagree). */
function stated(m: Model, get: (l: Row) => string | undefined): string | undefined {
  const all = new Set(m.listings.map(get).filter((v): v is string => !!v));
  return all.size === 1 ? [...all][0] : undefined;
}

/** "#2" becomes the first difference all its siblings state; failing that, the first where only one of them states none. */
function tellApart(models: Model[]): void {
  const groups = new Map<string, Model[]>();
  for (const m of models) {
    const k = form(m.was.replace(NUMBER, '').split(/\s+/).filter((w) => !GREEK.test(w)).join(' '));
    groups.set(k, [...(groups.get(k) ?? []), m]);
  }
  for (const group of groups.values()) {
    if (group.length < 2 || !group.some((m) => NUMBER.test(m.was))) continue;
    // Judged by the names it gives: a value the name already has tells nothing apart.
    const told = DIFFERENCES.map((get) => {
      const values = group.map((m) => stated(m, get));
      const names = group.map((m, i) => {
        const base = m.name.replace(NUMBER, '');
        const v = values[i];
        return v && !form(base).includes(form(v)) ? `${base} ${v}` : base;
      });
      return { values, names };
    }).filter((t) => new Set(t.names.map(form)).size === group.length);
    const best = told.find((t) => !t.values.includes(undefined)) ?? told[0];
    if (best) group.forEach((m, i) => (m.name = best.names[i]));
  }
}

/** B2: the maker a filter shows where the listing's `brand` is not one; undefined = `brand` is right or unknown. */
function makerOf(cat: string, l: Row, brands: Map<string, string>): string | undefined {
  if (cat === 'psu' && l.brand === 'PSU') return brands.get(l.title.split(/\s+/)[1]?.toLowerCase() ?? ''); // "PSU Corsair …"
  if (cat === 'monitor' && l.brand === 'Coolermaster') return 'Cooler Master';
  if (cat === 'monitor' && l.brand === 'Mobile' && /mobile pixels/i.test(l.title)) return 'Mobile Pixels';
  return undefined;
}

/** A category's listings with `label` (the shown name, where it differs) and `maker`. `modelKey` as the site's. */
export function withDisplayNames<L extends BaseListing>(cat: string, listings: L[], modelKey: (l: L) => string): L[] {
  // Chip names are the normalizers' own canonical ones, and tiers, watts and cooling rules read them.
  if (cat === 'gpu' || cat === 'cpu') return listings;
  const byKey = new Map<string, L[]>();
  for (const l of listings) {
    const k = modelKey(l);
    const at = byKey.get(k);
    if (at) at.push(l);
    else byKey.set(k, [l]);
  }
  // A model is named as groupModels names it: by its cheapest listing.
  const cheapest = (ls: L[]) => ls.reduce((a, b) => (b.price < a.price ? b : a));
  const as = spellings([...byKey.values()].map((ls) => cheapest(ls).chip));
  const models = [...byKey].map(([key, ls]) => {
    const { chip, brand } = cheapest(ls);
    return { key, listings: ls as unknown as Row[], was: chip, name: tidy(chip, brand, as) };
  });
  tellApart(models);
  // A number with nothing left to be numbered against goes.
  const bare = new Map<string, number>();
  for (const m of models) bare.set(form(m.name.replace(NUMBER, '')), (bare.get(form(m.name.replace(NUMBER, ''))) ?? 0) + 1);
  for (const m of models) if (NUMBER.test(m.name) && bare.get(form(m.name.replace(NUMBER, ''))) === 1) m.name = m.name.replace(NUMBER, '');
  // Two products never read the same: a change that would is taken back (again, as a restored name can meet another).
  for (let again = true; again; ) {
    again = false;
    const uses = new Map<string, number>();
    for (const m of models) uses.set(form(m.name), (uses.get(form(m.name)) ?? 0) + 1);
    for (const m of models) {
      if (m.name !== m.was && uses.get(form(m.name))! > 1) {
        m.name = m.was;
        again = true;
      }
    }
  }
  const label = new Map(models.filter((m) => m.name !== m.was).map((m) => [m.key, m.name]));
  const brands = new Map(listings.map((l) => [l.brand.toLowerCase(), l.brand]));
  return listings.map((l) => {
    const name = label.get(modelKey(l));
    const maker = makerOf(cat, l as unknown as Row, brands);
    return name === undefined && maker === undefined ? l : { ...l, ...(name !== undefined && { label: name }), ...(maker !== undefined && { maker }) };
  });
}
