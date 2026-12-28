// V4 category page texts (Category.dc.html / CategoryAny / MobList boards).
import type { Text } from '../../lib/i18n';
import type { Category } from '../../types';

export const CV = {
  clear: { el: 'Καθαρισμός', en: 'Clear' },
  clearAll: { el: 'Καθαρισμός όλων', en: 'Clear all' },
  price: { el: 'Τιμή', en: 'Price' },
  allPrices: { el: 'όλες οι τιμές', en: 'all prices' },
  priceBar: (from: string, to: string): Text => ({ el: `Από ${from} έως ${to}`, en: `From ${from} to ${to}` }),
  more: (n: number): Text => ({ el: `Δες άλλους ${n}`, en: `See ${n} more` }),
  less: { el: 'Λιγότερα', en: 'Fewer' },
  shop: { el: 'Κατάστημα', en: 'Shop' },
  dealsShip: { el: 'Προσφορές και μεταφορικά', en: 'Deals and shipping' },
  confirmedOnly: { el: 'Μόνο επιβεβαιωμένες προσφορές', en: 'Confirmed deals only' },
  declared: { el: 'Δηλωμένη από το κατάστημα', en: 'Declared by the shop' },
  ship: { el: 'Ξέρουμε τα μεταφορικά', en: 'Shipping known' },
  two: { el: 'Μόνο με 2+ τιμές', en: 'Only with 2+ prices' },
  low: { el: 'Οι χαμηλότερες που έχουμε καταγράψει', en: 'Lowest we have recorded' },
  active: { el: 'Ενεργά φίλτρα:', en: 'Active filters:' },
  quick: { el: 'Οι περισσότερες τιμές:', en: 'Most prices:' },
  sortBy: { el: 'Ταξινόμηση', en: 'Sort' },
  sortHow: { el: 'Πώς ταξινομούνται;', en: 'How is this sorted?' },
  noDrops: { el: 'Δεν υπάρχουν ακόμη επιβεβαιωμένες πτώσεις: το ιστορικό μας είναι κάτω από 30 ημέρες', en: 'No confirmed drops yet: our history is under 30 days' },
  modelsOf: (x: string, n: string): Text => ({ el: `${x} από ${n} μοντέλα`, en: `${x} of ${n} models` }),
  view: { el: 'Προβολή', en: 'View' },
  cards: { el: 'Κάρτες', en: 'Cards' },
  table: { el: 'Πίνακας', en: 'Table' },
  product: { el: 'Προϊόν', en: 'Product' },
  lowestPrice: { el: 'Χαμηλότερη τιμή', en: 'Lowest price' },
  actions: { el: 'Ενέργειες', en: 'Actions' },
  list: { el: 'Λίστα', en: 'List' },
  prices: (n: number): Text => ({ el: `${n} ${n === 1 ? 'τιμή' : 'τιμές'}`, en: `${n} ${n === 1 ? 'price' : 'prices'}` }),
  pricesFrom: (n: number, s: number): Text => ({
    el: `${n} ${n === 1 ? 'τιμή' : 'τιμές'} από ${s} ${s === 1 ? 'πηγή' : 'πηγές'}`,
    en: `${n} ${n === 1 ? 'price' : 'prices'} from ${s} ${s === 1 ? 'source' : 'sources'}`,
  }),
  makers: (n: number): Text => ({ el: `${n} ${n === 1 ? 'κατασκευαστής' : 'κατασκευαστές'}`, en: `${n} ${n === 1 ? 'maker' : 'makers'}` }),
  see: (n: number): Text => (n === 1 ? { el: 'Δες την τιμή →', en: 'See the price →' } : { el: `Δες τις ${n} τιμές →`, en: `See the ${n} prices →` }),
  filters: { el: 'Φίλτρα', en: 'Filters' },
  show: (n: string): Text => ({ el: `Δείξε ${n} μοντέλα`, en: `Show ${n} models` }),
  offersLine: (n: string): Text => ({ el: `${n} τιμές · το πλήθος αλλάζει καθώς διαλέγεις`, en: `${n} offers · the number changes as you pick` }),
  day30: { el: '30 ημέρες', en: '30 days' },
  day30Short: { el: '30ημ.', en: '30d' },
  day30Vs: { el: 'από πριν 30 ημ.', en: 'vs 30 days ago' },
  day30Change: { el: 'Μεταβολή 30 ημ.', en: '30-day change' },
  day30Since: { el: 'Σε σχέση με πριν από 30 ημέρες', en: 'Compared with 30 days ago' },
  noBase: { el: 'δεν έχουμε τιμή πριν από 30 ημέρες', en: 'no price from 30 days ago yet' },
  last30: { el: 'Τις τελευταίες 30 ημέρες:', en: 'In the last 30 days:' },
  isNew: { el: 'νέο', en: 'new' },
  offers: (n: number): Text => ({ el: `${n} ${n === 1 ? 'τιμή' : 'τιμές'}`, en: `${n} ${n === 1 ? 'offer' : 'offers'}` }),
  models: (n: number): Text => ({ el: `${n} ${n === 1 ? 'μοντέλο' : 'μοντέλα'}`, en: `${n} ${n === 1 ? 'model' : 'models'}` }),
  statedOnly: { el: 'Μόνο όσα το δηλώνουν', en: 'Only those that state it' },
  /** The page's one note on missing values (V4 R2: no per-row «δεν δηλώνεται»). */
  dash: { el: '«—» = δεν το ξέρουμε ακόμη (δεν το δηλώνει κανείς ή δεν έχουμε αρκετές τιμές).', en: '“—” = not known yet (nobody states it, or we do not have enough prices).' },
  pages: { el: 'Σελίδες αποτελεσμάτων', en: 'Result pages' },
  page: (n: string): Text => ({ el: `Σελίδα ${n}`, en: `Page ${n}` }),
  pageOf: (x: string, n: string): Text => ({ el: `Σελίδα ${x} από ${n}`, en: `Page ${x} of ${n}` }),
  prev: { el: 'Προηγούμενη', en: 'Previous' },
  next: { el: 'Επόμενη', en: 'Next' },
  shown: (a: string, b: string, n: string): Text => ({ el: `${a}–${b} από ${n}`, en: `${a}–${b} of ${n}` }),
  platform: { el: 'Πλατφόρμα:', en: 'Platform:' },
  sockets: { el: 'Socket:', en: 'Socket:' },
};

/** The one number format of the catalogue (hero count, insight card): explicit locales, so the text never depends on the environment. */
export const countText = (n: number, lang: 'el' | 'en') => n.toLocaleString(lang === 'el' ? 'el-GR' : 'en-IE');

/** The insight card's sentence (Category board): a share of the models, by the 30-day change of their cheapest price. */
export function trendSentence(t: { pct: number | null; up: number; down: number; n: number; since: string | null }): Text {
  if (t.pct == null || t.n < 1) {
    const d = t.since ? `${t.since.slice(8, 10)}/${t.since.slice(5, 7)}` : '';
    return { el: `νέα κατηγορία, μαζεύουμε ιστορικό${d ? ` από ${d}` : ''}`, en: `new category, collecting history${d ? ` since ${d}` : ''}` };
  }
  // `n` counts only the models that had a price 30 days ago, not every model on the page.
  const same = t.n - t.up - t.down;
  const one = t.n === 1;
  const sentence = (lang: 'el' | 'en'): string => {
    const c = (x: number) => countText(x, lang);
    const kind = t.up > t.n / 2 ? 'up' : t.down > t.n / 2 ? 'down' : same > t.n / 2 ? 'same' : 'mixed';
    const of = lang === 'el' ? `${one ? 'από το' : 'από τα'} ${c(t.n)} ${one ? 'μοντέλο' : 'μοντέλα'} με ιστορικό 30 ημερών.` : `of ${c(t.n)} ${one ? 'model' : 'models'} with 30 days of history.`;
    if (lang === 'el') {
      const head = { up: `ανέβηκε η τιμή σε ${c(t.up)}`, down: `έπεσε η τιμή σε ${c(t.down)}`, same: `οι τιμές έμειναν σταθερές στα ${c(same)}`, mixed: `ανέβηκε η τιμή σε ${c(t.up)} και έπεσε σε ${c(t.down)}` }[kind];
      return `${head} ${of}`;
    }
    const head = { up: `${c(t.up)} got dearer`, down: `${c(t.down)} got cheaper`, same: `prices held steady on ${c(same)}`, mixed: `${c(t.up)} got dearer and ${c(t.down)} cheaper,` }[kind];
    return `${head} ${of}`;
  };
  return { el: sentence('el'), en: sentence('en') };
}

/**
 * The help card per category (CategoryAny META): a question and one line; the button opens the guide. Each text says only
 * what the guide asks and does: a graphics card or processor goes to its budget step and ends at this list capped at
 * that amount; every other part has no guide of its own, so its card offers the whole-PC guide (use, screen for gaming,
 * budget; up to 3 builds). That includes storage and the peripherals (QA audit).
 */

/** What «Αξία για τα λεφτά» measures in each category that has it (src/lib/value.ts). */
export const VALUE_HELP: Partial<Record<Category, Text>> = {
  gpu: { el: 'Επιδόσεις στα παιχνίδια ανά ευρώ', en: 'Gaming performance per euro' },
  cpu: { el: 'Επίπεδο στα παιχνίδια ανά ευρώ', en: 'Gaming tier per euro' },
  ram: { el: 'GB ανά ευρώ· μετρούν και η ταχύτητα και η γενιά (η DDR5 περισσότερο)', en: 'GB per euro; speed and generation count too (DDR5 more)' },
  storage: { el: 'GB ανά ευρώ· οι σκληροί δίσκοι μετρούν λιγότερο από τα SSD', en: 'GB per euro; hard drives count less than SSDs' },
  psu: { el: 'Watt ανά ευρώ· μετρούν και το 80 PLUS και αν υπάρχουν 2+ τιμές', en: 'Watts per euro; the 80 PLUS rating and having 2+ prices count too' },
  fan: { el: 'Ανεμιστήρες ανά ευρώ', en: 'Fans per euro' },
  monitor: { el: 'Ανάλυση × Hz ανά ευρώ', en: 'Resolution × Hz per euro' },
};

/**
 * One line under a filter's heading (V4 boards), per category and filter key; `group` is the pills' heading. Here,
 * not in the shared rules (categoryRules.ts is in the product and compare scripts too), so only this page loads them.
 */
export const FILTER_HELP: Record<string, Record<string, Text>> = {
  gpu: {
    chip: { el: 'Το chip καθορίζει τη δύναμη. Άνοιξε μια εταιρεία και διάλεξε όσα θες.', en: 'The chip decides the power. Open a brand and pick as many as you like.' },
    vram: { el: 'Για νέα παιχνίδια σε 1080p, 8GB είναι το ελάχιστο. Τα 12–16GB αντέχουν περισσότερα χρόνια.', en: 'For new games at 1080p, 8GB is the minimum. 12–16GB last more years.' },
    memType: { el: 'Πιο νέος τύπος σημαίνει πιο γρήγορη μνήμη. Η GDDR7 υπάρχει μόνο στις νέες NVIDIA.', en: 'A newer type means faster memory. GDDR7 is only on the new NVIDIA cards.' },
    psu: { el: 'Πόσα watt έχει το τροφοδοτικό σου. Δείχνουμε τις κάρτες που αντέχει.', en: 'The watts of your power supply. We show the cards it can power.' },
  },
  cpu: {
    socket: { el: 'Η «υποδοχή» στη μητρική. Ο επεξεργαστής και η μητρική πρέπει να έχουν το ίδιο socket.', en: 'The "slot" on the motherboard. The processor and the board must have the same socket.' },
    cores: { el: 'Περισσότεροι πυρήνες βοηθούν σε μοντάζ και 3D. Για gaming φτάνουν 6–8.', en: 'More cores help with editing and 3D. For gaming 6–8 are enough.' },
    igpu: { el: 'Με «Ναι» μπορείς να δουλέψεις χωρίς κάρτα γραφικών.', en: 'With "Yes" you can work without a graphics card.' },
    packaging: { el: 'Το Box έχει συνήθως εγγύηση από την εταιρεία και κάποιες φορές ψύκτρα.', en: "A Box usually has the maker's warranty and sometimes a cooler." },
  },
  mobo: {
    socket: { el: 'Πρέπει να είναι ίδιο με του επεξεργαστή σου.', en: "It must match your processor's." },
    chipset: { el: 'Καθορίζει τι δυνατότητες έχει η μητρική (θύρες, overclock).', en: 'It decides what the board can do (ports, overclocking).' },
    formFactor: { el: 'ATX = κανονική, Micro ATX = μικρότερη, Mini ITX = πολύ μικρή.', en: 'ATX = regular, Micro ATX = smaller, Mini ITX = very small.' },
    memory: { el: 'Ο τύπος RAM που δέχεται.', en: 'The RAM type it takes.' },
  },
  ram: {
    capacity: { el: 'Για gaming σήμερα 16GB, για πολλά χρόνια 32GB.', en: 'For gaming today 16GB, for many years 32GB.' },
  },
  psu: {
    watts: { el: 'Πόσα watt δίνει. Δες πόσα θέλει η κάρτα γραφικών σου.', en: 'How many watts it gives. Check what your graphics card needs.' },
    modular: { el: 'Με αποσπώμενα καλώδια το PC είναι πιο τακτοποιημένο.', en: 'With detachable cables the PC is tidier.' },
  },
  monitor: {
    hz: { el: 'Πόσες εικόνες το δευτερόλεπτο. Για gaming τουλάχιστον 144 Hz.', en: 'How many pictures a second. For gaming at least 144 Hz.' },
  },
};

/** One line under the pills' heading (V4 boards), per category. */
export const GROUP_HELP: Record<string, Text> = {
  ram: { el: 'Πρέπει να ταιριάζει με τη μητρική: οι νέες είναι DDR5.', en: 'It must match the motherboard: new ones are DDR5.' },
  psu: { el: 'Gold ή καλύτερο = λιγότερη σπατάλη ρεύματος και ζέστη.', en: 'Gold or better = less wasted power and heat.' },
  case: { el: 'Midi Tower = το πιο συνηθισμένο μέγεθος.', en: 'Midi Tower = the most common size.' },
  fan: { el: '120 και 140 mm είναι τα πιο συνηθισμένα.', en: '120 and 140 mm are the most common.' },
  cooler: { el: 'Οι ψύκτρες αέρα είναι απλές και φθηνές. Η υδρόψυξη είναι για δυνατούς επεξεργαστές.', en: 'Air coolers are simple and cheap. Water cooling is for strong processors.' },
  storage: { el: 'Τα NVMe είναι τα πιο γρήγορα. Οι HDD είναι φθηνοί για πολλά αρχεία.', en: 'NVMe drives are the fastest. HDDs are cheap for many files.' },
};
