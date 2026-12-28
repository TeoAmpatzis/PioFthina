import { MINS } from '../../lib/dealsView';
import { CONFIRMED_MIN_DAYS, DEAL_THRESHOLD, HOME_MAX_DROP, HOME_MIN_SAVING, LOWEST_MARGIN, LOWEST_MIN_DAYS, MIN_POINTS, MIN_SHOPS, REFERENCE_DAYS } from '../../lib/deals';
import type { Text } from '../../lib/i18n';
import { SOURCE_NAMES, SOURCES } from '../../lib/sources';

const pc = (x: number) => `${Math.round(x * 100)}%`;
const n = SOURCE_NAMES.length;
const names = SOURCE_NAMES.map((s) => SOURCES[s].label);
const list = (and: string) => `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`;

/**
 * The «Πώς» steps (Deals board L275–283), true to src/lib/deals.ts and dealsFile.ts: the board says only the home asks
 * for a second listing and a drop up to 50%, but DEALS_PAGE_GUARDS applies both here too (as /how-prices#deals says).
 */
const HOW_STEPS: [Text, Text][] = [
  [
    { el: `Σήμερα, από ${n} πηγές`, en: `Today, from ${n} sources` },
    { el: `Παίρνουμε τη χαμηλότερη τιμή προϊόντος από ${list('και')}.`, en: `We take the lowest product price from ${list('and')}.` },
  ],
  [
    { el: 'Η συνηθισμένη τιμή', en: 'The usual price' },
    {
      el: `Είναι η μεσαία από τις ημερήσιες χαμηλές των τελευταίων ${REFERENCE_DAYS} ημερών. Μια πτώση είναι «Επιβεβαιωμένη» όταν η τιμή είναι τουλάχιστον ${pc(DEAL_THRESHOLD)} κάτω από αυτήν, με τουλάχιστον ${MIN_POINTS} ημέρες δεδομένων, τουλάχιστον ${MIN_SHOPS} πηγές και παρακολούθηση τουλάχιστον ${CONFIRMED_MIN_DAYS} ημερών.`,
      en: `It is the middle of the daily lows of the last ${REFERENCE_DAYS} days. A drop is "Confirmed" when the price is at least ${pc(DEAL_THRESHOLD)} below it, with at least ${MIN_POINTS} days of data, at least ${MIN_SHOPS} sources and at least ${CONFIRMED_MIN_DAYS} days of our own tracking.`,
    },
  ],
  [
    { el: 'Τι δεν μετράμε', en: 'What we leave out' },
    {
      el: 'Η σημερινή μέρα δεν μπαίνει στη σύγκριση, οι τιμές-λάθη αφαιρούνται και τα μεταφορικά δεν μετρούν.',
      en: 'Today is left out of the comparison, price errors are removed, and shipping does not count.',
    },
  ],
  [
    { el: 'Τι κρύβουμε', en: 'What we hide' },
    {
      el: `Πτώσεις πάνω από ${HOME_MAX_DROP}% (συνήθως είναι λάθος καταχώριση) και όσες γλιτώνουν λιγότερα από ${HOME_MIN_SAVING} €. Κάθε «Επιβεβαιωμένη» χρειάζεται και δεύτερη προσφορά που τη στηρίζει.`,
      en: `Drops above ${HOME_MAX_DROP}% (usually a wrong listing) and those that save under €${HOME_MIN_SAVING}. A "Confirmed" deal also needs a second offer that backs it up.`,
    },
  ],
  [
    { el: 'Νέο χαμηλό: η χαμηλότερη που έχουμε καταγράψει', en: 'New low: the lowest we have recorded' },
    {
      el: `Η τιμή είναι χαμηλότερη από κάθε προηγούμενη και τουλάχιστον ${pc(LOWEST_MARGIN)} κάτω από τη συνηθισμένη, με τουλάχιστον ${LOWEST_MIN_DAYS} ημέρες ιστορικού.`,
      en: `The price is lower than any earlier one and at least ${pc(LOWEST_MARGIN)} below the usual, with at least ${LOWEST_MIN_DAYS} days of history.`,
    },
  ],
  [
    { el: 'Δηλωμένη από το κατάστημα', en: 'Declared by the shop' },
    {
      el: 'Οι εκπτώσεις που δηλώνουν τα ίδια τα καταστήματα έχουν δικό τους σήμα. Δεν τις έχουμε ελέγξει με το ιστορικό μας.',
      en: 'Discounts stated by the shops themselves get their own badge. We have not checked them against our history.',
    },
  ],
];
export { HOW_STEPS };

/** The deals page (/deals). {n}, {shown}, {total}, {source}, {name}, {a}, {b}, {m} are filled by DealsPage. */
export const DEALS = {
  crumb: { el: 'Προσφορές', en: 'Deals' },
  h1: { el: 'Προσφορές,', en: 'Deals,' },
  h1b: { el: 'και πόσο αληθινές είναι', en: 'and how real they are' },
  lead: {
    el: `Πρώτα οι πτώσεις που μετρήσαμε εμείς: τιμές τουλάχιστον ${pc(DEAL_THRESHOLD)} κάτω από τη συνηθισμένη των τελευταίων ${REFERENCE_DAYS} ημερών. Οι εκπτώσεις που μόνο δηλώνουν τα καταστήματα έχουν δικό τους σήμα και αριθμό. Οι τιμές είναι χωρίς μεταφορικά.`,
    en: `Drops we measured come first: prices at least ${pc(DEAL_THRESHOLD)} below their usual price of the last ${REFERENCE_DAYS} days. Discounts only stated by shops have their own badge and count. Prices exclude shipping.`,
  },
  statDeals: { el: 'επιβεβαιωμένες πτώσεις τώρα', en: 'confirmed price drops now' },
  statOthers: { el: '+ {a} με μία τόσο χαμηλή τιμή · {d} δηλωμένες', en: '+ {a} with one price this low · {d} declared' },
  statAge: { el: 'από τον τελευταίο έλεγχο', en: 'since the last check' },
  how: { el: 'Πώς τις βρίσκουμε', en: 'How we find them' },
  howTitle: { el: 'Πώς βρίσκουμε τις προσφορές', en: 'How we find deals' },
  close: { el: 'Κλείσε', en: 'Close' },
  example: { el: 'Παράδειγμα: {name}', en: 'Example: {name}' },
  exMedian: { el: `Διάμεσος ${REFERENCE_DAYS} ημερών`, en: `${REFERENCE_DAYS}-day median` },
  exToday: { el: `Σήμερα, η χαμηλότερη από τις ${n} πηγές`, en: `Today, the lowest of the ${n} sources` },
  exBelow: { el: 'Κάτω από τη συνηθισμένη', en: 'Below the usual' },
  method: { el: 'Διάβασε όλη τη μέθοδο στο «Πώς βγαίνουν οι τιμές» →', en: 'Read the whole method in "How prices work" →' },
  all: { el: 'Όλες', en: 'All' },
  categories: { el: 'Κατηγορίες', en: 'Categories' },
  tabsPrev: { el: 'Προηγούμενες κατηγορίες', en: 'Previous categories' },
  tabsNext: { el: 'Επόμενες κατηγορίες', en: 'Next categories' },
  dropFrom: { el: 'Πτώση από', en: 'Drop from' },
  minLabel: { el: 'Ελάχιστη πτώση', en: 'Minimum drop' },
  lowOnly: { el: 'Μόνο νέα χαμηλά', en: 'New lows only' },
  twoSources: { el: 'Μόνο από 2+ πηγές', en: 'Only from 2+ sources' },
  noPro: { el: 'Χωρίς server', en: 'No server parts' },
  kind: { el: 'Είδος', en: 'Kind' },
  sort: { el: 'Ταξινόμηση', en: 'Sort' },
  sortPct: { el: 'Μεγαλύτερη πτώση %', en: 'Biggest drop %' },
  sortEur: { el: 'Μεγαλύτερη πτώση σε €', en: 'Biggest drop in €' },
  sortNew: { el: 'Πιο πρόσφατες', en: 'Most recent' },
  sortCheap: { el: 'Φθηνότερα', en: 'Cheapest' },
  showing: { el: 'Δείχνουμε {shown} από {total}', en: 'Showing {shown} of {total}' },
  by_pct: { el: 'ταξινόμηση με τη μεγαλύτερη πτώση', en: 'sorted by the biggest drop' },
  by_eur: { el: 'ταξινόμηση με τη μεγαλύτερη πτώση σε €', en: 'sorted by the biggest drop in €' },
  by_new: { el: 'ταξινόμηση με τις πιο πρόσφατες', en: 'sorted by the most recent' },
  by_cheap: { el: 'ταξινόμηση από τα φθηνότερα', en: 'sorted from the cheapest' },
  confirmedFirst: { el: 'πρώτα οι επιβεβαιωμένες', en: 'confirmed first' },
  withoutPro: { el: 'χωρίς εξαρτήματα server, workstation και NAS', en: 'without server, workstation and NAS parts' },
  usual: { el: `συνηθισμένη τιμή των τελευταίων ${REFERENCE_DAYS} ημερών`, en: `usual price of the last ${REFERENCE_DAYS} days` },
  confirmedLine: { el: `{n}% κάτω από τη συνηθισμένη τιμή των τελευταίων ${REFERENCE_DAYS} ημερών`, en: `{n}% below the usual price of the last ${REFERENCE_DAYS} days` },
  declaredTag: { el: 'Δηλωμένη −{n}%', en: 'Declared −{n}%' },
  declaredLine: { el: 'Έκπτωση {n}% όπως τη δηλώνει το κατάστημα', en: 'A {n}% discount as the shop states it' },
  shops: { el: '{source} · {n} καταστήματα', en: '{source} · {n} shops' },
  shop: { el: '{source} · 1 κατάστημα', en: '{source} · 1 shop' },
  seePrices: { el: 'Δες τιμές', en: 'See prices' },
  seePricesOf: { el: 'Δες τιμές: {name}', en: 'See prices: {name}' },
  showingRange: { el: 'Δείχνουμε {from}–{to} από {total}', en: 'Showing {from}–{to} of {total}' },
  spark: { el: `Τιμή ${REFERENCE_DAYS} ημερών: υψηλότερη {a}, σήμερα {b}`, en: `${REFERENCE_DAYS}-day price: highest {a}, today {b}` },
  empty: { el: 'Δεν υπάρχουν προσφορές με αυτά τα φίλτρα.', en: 'No deals match these filters.' },
  emptyText: {
    el: 'Χαλάρωσε τα φίλτρα, ή αποθήκευσε προϊόντα στη λίστα σου και δες αργότερα αν έπεσε η τιμή τους.',
    en: 'Loosen the filters, or save products to your list and check later whether their price fell.',
  },
  relax: { el: `Δείξε με πτώση ${MINS[0]}%+ ({n})`, en: `Show ${MINS[0]}%+ drops ({n})` },
  reset: { el: 'Επαναφορά φίλτρων ({n})', en: 'Reset filters ({n})' },
  allCats: { el: 'Όλες οι κατηγορίες ({n})', en: 'All categories ({n})' },
  nearest: { el: 'Πιο κοντινές τώρα', en: 'Closest now' },
} satisfies Record<string, Text>;
