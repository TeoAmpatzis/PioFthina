// The home texts that come with the sections chunk (after the first paint). Copy: Main / MainEn boards.
import type { Text } from '../../lib/i18n';
import { DEAL_THRESHOLD, REFERENCE_DAYS } from '../../lib/deals';
import type { BuilderUseKey } from '../../types';

const pct = Math.round(DEAL_THRESHOLD * 100);

export const S = {
  // hero stage (Main 302–322, 648–668)
  cpu: { el: 'Επεξεργαστής', en: 'Processor' },
  ram: { el: 'Μνήμη', en: 'Memory' },
  gpu: { el: 'Κάρτα γραφικών', en: 'Graphics card' },
  storage: { el: 'Δίσκος', en: 'Storage' },
  igpu: { el: 'Γραφικά μέσα στον επεξεργαστή', en: 'Graphics built into the processor' },
  included: { el: 'περιλαμβάνεται', en: 'included' },
  under: { el: '{n} κάτω από το budget', en: '{n} under budget' },
  over: { el: '{n} πάνω από το budget', en: '{n} over budget' },
  parts: { el: 'Δες τα {n} κομμάτια', en: 'See the {n} parts' },
  partsAny: { el: 'Δες τα κομμάτια', en: 'See the parts' },
  tooLow: { el: 'Δεν φτάνουν για αυτή τη χρήση', en: 'Too little for this use' },
  closest: { el: 'Το πιο κοντινό PC', en: 'The closest PC' },
  // Under the graphics card's tag: no source states its power connector (src/engine rule 15).
  connector: { el: 'Βύσμα: ανεπιβεβαίωτο', en: 'Connector unconfirmed' },
  raise: { el: 'Ανέβασε το ποσό', en: 'Raise the amount' },
  // stats (Main 327–336; four tiles with a second line, owner round 2)
  statsLabel: { el: 'Τα νούμερα του PioFthina', en: 'PioFthina in numbers' },
  statPrices: { el: 'τιμές που ελέγχουμε κάθε μέρα', en: 'prices we check every day' },
  statUpdated: { el: 'Ενημέρωση {t}', en: 'Updated {t}' },
  statModels: { el: 'μοντέλα σε {n} κατηγορίες', en: 'models in {n} categories' },
  statNew: { el: 'Νέες: {l}', en: 'New: {l}' },
  statRange: { el: 'από κάρτες γραφικών μέχρι ακουστικά', en: 'from graphics cards to headphones' },
  statHistory: { el: 'ημερήσιες χαμηλές τιμές στο ιστορικό', en: 'daily lows in our price history' },
  /** scraper/main.py HISTORY_DAYS: one daily low per model, the last 365 days. */
  statHistoryP: { el: 'Για κάθε μοντέλο, έως 365 ημέρες πίσω', en: 'For every model, up to 365 days back' },
  statSources: { el: 'πηγές τιμών σε μία λίστα', en: 'price sources in one list' },
  // three tools (Main 338–387)
  toolsA: { el: 'Τρία εργαλεία, ', en: 'Three tools, ' },
  toolsB: { el: 'μία σελίδα', en: 'one page' },
  toolsP: {
    el: 'Σε κάθε προϊόν βλέπεις αν η τιμή είναι καλή, πού κοστίζει λιγότερο και αν ταιριάζει με τα υπόλοιπα κομμάτια.',
    en: 'On every product you see if the price is good, where it costs least, and whether it fits your other parts.',
  },
  finderA: { el: 'Βρες το laptop σου, ', en: 'Find your laptop, ' },
  finderB: { el: 'με ένα κλικ', en: 'in one click' },
  finderP: { el: 'Διάλεξε τι θα το κάνεις και σε πηγαίνουμε κατευθείαν στα laptops που ταιριάζουν, με τις χαμηλότερες τιμές.', en: 'Pick what it is for and we take you to the matching laptops, at the lowest prices.' },
  finderGo: { el: 'Δες τα laptops', en: 'See the laptops' },
  history: { el: 'Ιστορικό τιμής', en: 'Price history' },
  historyP: { el: 'Έως ένας χρόνος τιμών για κάθε προϊόν.', en: 'Up to a year of prices for every product.' },
  days30: { el: '30 ημέρες', en: '30 days' },
  allTimeLow: { el: 'Χαμηλότερη που έχουμε καταγράψει', en: 'Lowest we have recorded' },
  final: { el: 'Τελικό κόστος', en: 'Final cost' },
  finalP: { el: 'Η τελική τιμή με τα μεταφορικά, όπου τα ξέρουμε.', en: 'The final price with shipping, where we know it.' },
  freeShip: { el: 'δωρεάν μεταφορικά', en: 'free shipping' },
  plusShip: { el: '+ μεταφορικά {n}', en: '+ shipping {n}' },
  unknownShip: { el: 'μεταφορικά άγνωστα', en: 'shipping unknown' },
  compat: { el: 'Συμβατότητα', en: 'Compatibility' },
  example: { el: 'Παράδειγμα', en: 'Example' },
  exclShip: { el: 'χωρίς μεταφορικά', en: 'excl. shipping' },
  buildsNote: {
    el: 'Τα ποσά είναι χωρίς μεταφορικά. Σε PC με κάρτα γραφικών, το βύσμα ρεύματος της κάρτας δεν επιβεβαιώνεται και το σύνολο περιλαμβάνει μη επιβεβαιωμένη τιμή: μπορεί να αλλάξει αν χρειαστεί άλλο τροφοδοτικό ή καλώδιο.',
    en: "Amounts exclude shipping. In a PC with a graphics card, the card's power connector is not confirmed and the total includes an unconfirmed price: it may change if another power supply or cable is needed.",
  },
  compatP: { el: 'Δεν προτείνουμε ό,τι ξέρουμε ότι δεν ταιριάζει.', en: 'We never suggest parts we know don’t fit.' },
  // deals (Main 389–439)
  dropsA: { el: 'Πέφτουν ', en: 'Falling ' },
  dropsB: { el: 'τώρα', en: 'now' },
  dropsP: {
    el: `Προϊόντα που κοστίζουν τώρα τουλάχιστον ${pct}% λιγότερο από τη συνηθισμένη τιμή των τελευταίων ${REFERENCE_DAYS} ημερών, χωρίς μεταφορικά.`,
    en: `Products that now cost at least ${pct}% less than their usual price of the last ${REFERENCE_DAYS} days, excluding shipping.`,
  },
  dealFilter: { el: 'Φίλτρο κατηγορίας', en: 'Category filter' },
  all: { el: 'Όλα', en: 'All' },
  confirmed: { el: 'Επιβεβαιωμένη', en: 'Confirmed' },
  usual: { el: `συνηθισμένη τιμή ${REFERENCE_DAYS} ημερών {m} · {n} τιμές`, en: `usual price over ${REFERENCE_DAYS} days {m} · {n} prices` },
  chart: { el: `{a}: {n}% κάτω από τη συνηθισμένη τιμή ${REFERENCE_DAYS} ημερών`, en: `{a}: {n}% below the usual ${REFERENCE_DAYS}-day price` },
  seePrices: { el: 'Δες τιμές', en: 'See prices' },
  // mosaic (Main 441–472)
  catsA: { el: '{n} κατηγορίες, ', en: '{n} categories, ' },
  catsB: { el: '{n} τιμές', en: '{n} prices' },
  allCats: { el: 'Όλες οι κατηγορίες', en: 'All categories' },
  models: { el: '{n} μοντέλα', en: '{n} models' },
  upTo: { el: 'έως −{n}%', en: 'up to −{n}%' },
  isNew: { el: 'Νέα', en: 'New' },
  buildOwn: { el: 'Φτιάξε το δικό σου PC', en: 'Build your own PC' },
  buildOwnP: { el: 'Διαλέγεις κομμάτια, εμείς ελέγχουμε τη συμβατότητα.', en: 'You pick the parts, we check compatibility.' },
  openBuilder: { el: 'Άνοιξε το PC Builder', en: 'Open the PC Builder' },
  // ready builds (Main 474–494)
  readyA: { el: 'Προτάσεις PC, ', en: 'PC suggestions, ' },
  readyB: { el: 'ένα κλικ', en: 'one click' },
  noGpu: { el: 'χωρίς κάρτα γραφικών', en: 'no graphics card' },
  card: { el: 'κάρτα', en: 'card' },
  video: { el: 'video, 3D', en: 'video, 3D' },
  openIt: { el: 'Άνοιξέ το στο PC Builder', en: 'Open it in the PC Builder' },
  unavailable: { el: 'Δεν υπάρχει κατάλληλη αυτόματη πρόταση σε αυτό το budget σήμερα.', en: 'No suitable automatic build at this budget today.' },
  // my list + recently viewed (Main 496–525)
  myList: { el: 'Η λίστα μου', en: 'My list' },
  wholeList: { el: 'Όλη η λίστα', en: 'The whole list' },
  saved: { el: 'Αποθηκεύτηκε {d} στα {p}', en: 'Saved {d} at {p}' },
  local: { el: 'Μένει μόνο σε αυτόν τον browser, χωρίς λογαριασμό.', en: 'Stays only in this browser, no account needed.' },
  recent: { el: 'Είδες πρόσφατα', en: 'Recently viewed' },
  clear: { el: 'Καθάρισε', en: 'Clear' },
  // guide banner (Main 527–536)
  bannerH: { el: 'Δεν ξέρεις από υπολογιστές;', en: 'Don’t know much about computers?' },
  bannerP: { el: 'Ακολούθησε λίγα απλά βήματα και δες έως 3 προτάσεις PC.', en: 'Follow a few simple steps and see up to 3 PC suggestions.' },
  bannerCta: { el: 'Ξεκίνα βήμα-βήμα', en: 'Start step by step' },
  // feed
  loadFailed: { el: 'Δεν φορτώθηκαν τα στοιχεία της αρχικής σελίδας.', en: 'Homepage data could not be loaded.' },
  retry: { el: 'Δοκίμασε ξανά', en: 'Try again' },
} as const satisfies Record<string, Text>;

/** The four uses of the ready builds and the stage (A2-12), in this order; keys are auto.json's (BuilderUseKey). */
export const USE_NAME = {
  everyday: { el: 'Σπίτι και γραφείο', en: 'Home and office' },
  'gaming-1080p': { el: 'Gaming 1080p', en: 'Gaming 1080p' },
  'gaming-1440p': { el: 'Gaming 1440p', en: 'Gaming 1440p' },
  creating: { el: 'Δημιουργία και streaming', en: 'Creating and streaming' },
} satisfies Partial<Record<BuilderUseKey, Text>>;

/** The deal tabs' short names (board: «Κάρτες», «Μνήμες»…), in DEAL_TAB_CATS order. */
export const TAB_NAME = {
  gpu: { el: 'Κάρτες', en: 'Cards' },
  cpu: { el: 'Επεξεργαστές', en: 'Processors' },
  ram: { el: 'Μνήμες', en: 'Memory' },
  storage: { el: 'Δίσκοι', en: 'Storage' },
  cooler: { el: 'Ψύκτρες', en: 'Coolers' },
} as const satisfies Record<string, Text>;

/** The compatibility card's sample checks (board copy; they name no product and no price). */
export const CHECKS: [Text, Text, boolean][] = [
  [{ el: 'Επεξεργαστής και μητρική: socket AM5', en: 'Processor and motherboard: AM5 socket' }, { el: 'ταιριάζει', en: 'fits' }, true],
  [{ el: 'Μνήμη DDR5 στη μητρική', en: 'DDR5 memory in the motherboard' }, { el: 'ταιριάζει', en: 'fits' }, true],
  [{ el: 'Μήκος κάρτας 249 mm, κουτί 360 mm', en: 'Card length 249 mm, case 360 mm' }, { el: 'χωράει', en: 'fits' }, true],
  [{ el: 'Τροφοδοτικό 650 W, χρειάζεται 550 W', en: '650 W power supply, needs 550 W' }, { el: 'αρκεί', en: 'is enough' }, true],
  [{ el: 'Ύψος ψύκτρας στο κουτί', en: 'Cooler height in the case' }, { el: 'πιθανό', en: 'likely' }, false],
];

/**
 * The laptop finder's presets: a title, a line, and the /laptops filters they open (filter keys of LAPTOP_RULES).
 * «Everyday use» also has a price cap and leaves out Celeron and N-series: with only 8 GB / 256 GB it opened 96% of the laptops (D11).
 * shortcut: the 700 € is fixed (326 of 4,115 models on 2026-12-28); raise it when prices move.
 */
export const FINDER: { title: Text; line: Text; query: string }[] = [
  { title: { el: 'Καθημερινή χρήση', en: 'Everyday use' }, line: { el: 'Έως 700 €, για διαδίκτυο, γραφείο και ταινίες. Επεξεργαστής Core ή Ryzen, τουλάχιστον 8 GB RAM και 256 GB δίσκος.', en: 'Up to €700, for web, office and streaming. A Core or Ryzen processor, at least 8 GB RAM and a 256 GB drive.' }, query: 'cpu=intel-core-3,intel-core-5,intel-core-7,intel-core-i3,intel-core-i5,intel-core-i7,intel-core-ultra-5,intel-core-ultra-7,amd-ryzen-3,amd-ryzen-5,amd-ryzen-7,amd-ryzen-ai&ramGB=8&ssdGB=256&max=700&sort=price-asc' },
  { title: { el: 'Ελαφρύ για μετακινήσεις', en: 'Light for travel' }, line: { el: 'Οθόνη 14 ιντσών και τουλάχιστον 16 GB RAM.', en: '14-inch screen and at least 16 GB RAM.' }, query: 'screen=14-14.9&ramGB=16&sort=price-asc' },
  { title: { el: 'Gaming', en: 'Gaming' }, line: { el: 'Αποκλειστική κάρτα γραφικών, οθόνη 120 Hz ή παραπάνω, 16 GB RAM.', en: 'Dedicated graphics, a 120 Hz screen or more, 16 GB RAM.' }, query: 'gpu=dedicated&refreshHz=120&ramGB=16&sort=price-asc' },
  { title: { el: 'Δουλειά και δημιουργία', en: 'Work and creative' }, line: { el: '32 GB RAM και 1 TB δίσκος για βαριά προγράμματα.', en: '32 GB RAM and a 1 TB drive for heavy software.' }, query: 'ramGB=32&ssdGB=1000&sort=price-asc' },
  { title: { el: 'Apple MacBook', en: 'Apple MacBook' }, line: { el: 'Όλα τα MacBook με macOS.', en: 'Every MacBook with macOS.' }, query: 'os=macos&sort=price-asc' },
  { title: { el: 'Χωρίς λειτουργικό', en: 'Without an OS' }, line: { el: 'Χωρίς Windows ή με Linux: φθηνότερα, για όσους εγκαθιστούν δικό τους λειτουργικό.', en: 'No Windows, or Linux: cheaper, for those who install their own.' }, query: 'os=none,linux&sort=price-asc' },
];
