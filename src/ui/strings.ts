// Text of the v2 design system and site shell, Greek and English (docs/phase1/glossary.md decides the
// words). Category names live in src/shell/nav.ts.
import type { Lang } from '../lib/i18n';

/** No-break space: a number never wraps away from its unit or word. */
export const NBSP = String.fromCharCode(0xa0);

export const UI = {
  // Beside the total of a PC whose graphics card power connection cannot be confirmed (owner's decision).
  unconfirmedTotal: {
    el: 'Το σύνολο περιλαμβάνει μη επιβεβαιωμένη τιμή: μπορεί να αλλάξει αν χρειαστεί άλλο τροφοδοτικό ή καλώδιο.',
    en: 'The total includes an unconfirmed price: it may change if another power supply or cable is needed.',
  },
  // The automatic build at the top of its use: a bigger budget proposes the same one (D16; the guide and the builder's start).
  strongestBuild: {
    el: 'Είναι το πιο δυνατό PC που προτείνουμε για αυτή τη χρήση. Με περισσότερα χρήματα η πρόταση δεν αλλάζει.',
    en: 'This is the strongest PC we suggest for this use. More money does not change the suggestion.',
  },
  catalogueAdd: { el: 'Στο build', en: 'Add to build' },
  cataloguePrice: { el: "Τιμή", en: "Price" },
  catalogueProducts: { el: "προϊόντα", en: "products" },
  catalogueCards: { el: "Κάρτες", en: "Cards" },
  catalogueFrom: { el: "Από", en: "From" },
  catalogueTo: { el: "Έως", en: "To" },
  catalogueFamilyLow: {
    el: "Χαμηλό της οικογένειας",
    en: "Model-family low",
  },

  // Compatibility (glossary): colour + icon + word
  compatError: { el: 'Ασύμβατο', en: 'Incompatible' },
  compatWarning: { el: 'Θέλει προσοχή', en: 'Needs attention' },
  compatLikely: { el: 'Πιθανότατα χωράει', en: 'Likely fits' },
  compatUnverified: { el: 'Δεν επιβεβαιώθηκε', en: 'Not verified' },
  compatPass: { el: 'Συμβατό', en: 'Compatible' },
  compatFits: { el: 'Χωράει', en: 'Fits' },

  // Price cell
  via: { el: 'μέσω', en: 'via' },
  shippingPlus: { el: 'μεταφορικά', en: 'shipping' },
  freeShipping: { el: 'Δωρεάν μεταφορικά', en: 'Free shipping' },
  noShipping: { el: 'Μεταφορικά: άγνωστα', en: 'Shipping: unknown' },
  total: { el: 'σύνολο', en: 'total' },
  checked: { el: 'Ελέγχθηκε', en: 'Checked' },
  stale: { el: 'μπορεί να έχει αλλάξει', en: 'may have changed' },
  in7days: { el: `σε${NBSP}7${NBSP}ημέρες`, en: `in${NBSP}7${NBSP}days` },
  steady7days: { el: 'Ίδια τιμή εδώ και 7 ημέρες', en: 'Same price for 7 days' },
  unusualLow: { el: 'Ασυνήθιστα χαμηλή, έλεγξε το κατάστημα', en: 'Unusually low, check the shop' },
  inStock: { el: 'Άμεσα διαθέσιμο', en: 'In stock' },

  unknown: { el: "άγνωστο", en: "unknown" },

  // Filters
  showMore: { el: 'Περισσότερα', en: 'Show more' },
  showLess: { el: 'Λιγότερα', en: 'Show less' },
  searchIn: { el: 'Αναζήτηση σε', en: 'Search in' },
  searchShort: { el: 'Αναζήτηση…', en: 'Search…' },
  noOptions: { el: 'Καμία επιλογή', en: 'No options' },
  min: { el: 'Από', en: 'Min' },
  max: { el: 'Έως', en: 'Max' },
  rangeInvalid: { el: 'Το «Από» είναι μεγαλύτερο από το «Έως».', en: '"Min" is higher than "Max".' },
  showMissing: { el: 'Εμφάνιση χωρίς στοιχεία', en: 'Show items without data' },
  knownFor: { el: 'γνωστό για', en: 'known for' },

  // Compatibility (glossary): colour + icon + word

  // Price cell


  // Filters
  removeFilter: { el: 'Αφαίρεση φίλτρου', en: 'Remove filter' },
  clearFilters: { el: 'Καθαρισμός φίλτρων', en: 'Clear filters' },

  // Tables, lists
  sortAsc: { el: 'αύξουσα', en: 'ascending' },
  sortDesc: { el: 'φθίνουσα', en: 'descending' },
  sortBy: { el: 'Ταξινόμηση κατά', en: 'Sort by' },
  offers: { el: 'Τιμές', en: 'Offers' },
  model: { el: 'Μοντέλο', en: 'Model' },
  price: { el: 'Τιμή', en: 'Price' },
  change: { el: 'Αλλαγή', en: 'Change' },
  remove: { el: 'Αφαίρεση', en: 'Remove' },
  choose: { el: 'Επιλογή', en: 'Choose' },
  offerForms: { el: ['τιμή', 'τιμές'], en: ['offer', 'offers'] } as { el: [string, string]; en: [string, string] },
  sourceForms: { el: ['πηγή', 'πηγές'], en: ['source', 'sources'] } as { el: [string, string]; en: [string, string] },
  partForms: { el: ['εξάρτημα', 'εξαρτήματα'], en: ['part', 'parts'] } as { el: [string, string]; en: [string, string] },
  less: { el: 'Μείωση ποσότητας', en: 'Decrease quantity' },
  more: { el: 'Αύξηση ποσότητας', en: 'Increase quantity' },
  quantity: { el: 'Ποσότητα', en: 'Quantity' },
  noLongerSold: { el: 'Δεν πωλείται πλέον', en: 'No longer sold' },

  // Pagination
  pages: { el: 'Σελίδες αποτελεσμάτων', en: 'Result pages' },
  page: { el: 'Σελίδα', en: 'Page' },
  of: { el: 'από', en: 'of' },
  prev: { el: 'Προηγούμενη σελίδα', en: 'Previous page' },
  next: { el: 'Επόμενη σελίδα', en: 'Next page' },
  perPage: { el: 'Ανά σελίδα', en: 'Per page' },

  // Tables, lists

  // Pagination

  // Overlays, states
  close: { el: 'Κλείσιμο', en: 'Close' },
  cancel: { el: 'Άκυρο', en: 'Cancel' },
  undo: { el: 'Αναίρεση', en: 'Undo' },
  retry: { el: 'Δοκίμασε ξανά', en: 'Try again' },
  details: { el: 'Τεχνικές λεπτομέρειες', en: 'Technical details' },
  loadErrorTitle: { el: 'Κάτι δεν φόρτωσε', en: "Something didn't load" },
  loadErrorText: {
    el: 'Δοκίμασε ξανά. Αν συνεχίζει, έλεγξε τη σύνδεσή σου ή ενημέρωσέ μας.',
    en: 'Try again. If it keeps happening, check your connection or let us know.',
  },
  emptyTitle: { el: 'Κανένα αποτέλεσμα', en: 'No results' },
  emptyText: { el: 'Κανένα προϊόν δεν ταιριάζει με όλα τα φίλτρα.', en: 'No product matches all the filters.' },
  // 404 (Pages board notfound): «Σφάλμα 404», «Αυτή η σελίδα δεν υπάρχει» with the last words in the gradient.
  notFoundKicker: { el: 'Σφάλμα', en: 'Error' },
  notFoundA: { el: 'Αυτή η σελίδα ', en: 'This page ' },
  notFoundB: { el: 'δεν υπάρχει', en: 'does not exist' },
  goHome: { el: 'Πήγαινε στην αρχική', en: 'Go to the home page' },
  notFoundText: {
    el: 'Ο σύνδεσμος μπορεί να είναι παλιός ή λάθος. Ψάξε ένα προϊόν ή διάλεξε κατηγορία.',
    en: 'The link may be old or wrong. Search for a product or pick a category.',
  },
  goneTitle: { el: 'Αυτό το προϊόν δεν είναι διαθέσιμο', en: 'This product is not available' },
  goneCrumb: { el: 'Προϊόν', en: 'Product' }, // neutral: the address may be a removed product or one that never existed
  goneAction: { el: 'Δες την κατηγορία', en: 'See the category' },
  home: { el: 'Αρχική', en: 'Home' },
  breadcrumb: { el: 'Διαδρομή', en: 'Breadcrumb' },
  loading: { el: 'Φόρτωση…', en: 'Loading…' },
  shopsTitle: { el: 'Τιμές στα καταστήματα', en: 'Prices at the shops' },
  offerShop: { el: 'Κατάστημα', en: 'Shop' },
  offerShipping: { el: 'Μεταφορικά', en: 'Shipping' },
  offerAvailability: { el: 'Διαθεσιμότητα', en: 'Availability' },
  offerChecked: { el: 'Ελέγχθηκε', en: 'Checked' },
  showAllOffers: { el: 'Δες και τις {n}', en: 'Show all {n}' },
  keySpecs: { el: 'Βασικά χαρακτηριστικά', en: 'Key specs' },
  specYes: { el: 'Ναι', en: 'Yes' },
  noRgb: { el: 'χωρίς RGB', en: 'no RGB' }, // as the fan spec line (ui/specs.ts)
  // Product page: variants, alternatives, full specs, report a mistake
  alternativesTitle: { el: 'Εναλλακτικές', en: 'Alternatives' },
  specsTitle: { el: 'Πλήρη χαρακτηριστικά', en: 'Full specs' },
  specGeneral: { el: 'Γενικά', en: 'General' },
  specDimensions: { el: 'Διαστάσεις', en: 'Dimensions' },
  specPower: { el: 'Ισχύς', en: 'Power' },
  specConnections: { el: 'Συνδέσεις', en: 'Connections' },
  reportError: { el: 'Βλέπεις λάθος τιμή ή στοιχείο; Ανάφερέ το', en: 'See a wrong price or spec? Report it' },
  openShop: { el: 'Άνοιγμα στο κατάστημα', en: 'Open at the shop' },
  newTab: { el: 'ανοίγει σε νέα καρτέλα', en: 'opens in a new tab' },
  // Price history (product page)
  historyTitle: { el: 'Ιστορικό τιμής', en: 'Price history' },
  // The low's origin: our own record (5 shops) or only Skroutz's own history (its import has no date for the low).
  historyLowOwn: {
    el: 'Χαμηλότερη τιμή που έχουμε καταγράψει: {p} ({d}) · από τις {n} πηγές μας, από {s}',
    en: "Lowest price we've recorded: {p} ({d}) · from our {n} sources since {s}",
  },
  historyLowSkroutz: {
    el: 'Χαμηλότερη τιμή: {p} στο Skroutz, πριν ξεκινήσουμε την καταγραφή',
    en: 'Lowest price: {p} on Skroutz, before our own tracking began',
  },
  // An imported Skroutz daily point ("i": 1) as the low: Skroutz's too, but with its day (owner, 18/10).
  historyLowSkroutzDay: {
    el: 'Χαμηλότερη τιμή: {p} στο Skroutz, στις {d}',
    en: 'Lowest price: {p} on Skroutz on {d}',
  },
  historyLowOutside: { el: ' · πριν από αυτό το διάγραμμα', en: ' · before this chart' },

  // Status line (sources, not shops: UX-04)
  sources: { el: 'Πηγές', en: 'Sources' },
  olderThan24: { el: 'παλαιότερη από 24 ώρες', en: 'older than 24 hours' },
  someStale: { el: 'Κάποιες τιμές είναι παλαιότερες από 24 ώρες', en: 'Some prices are older than 24 hours' },
  staleDetails: { el: 'Λεπτομέρειες', en: 'Details' },
  categoryOne: { el: 'κατηγορία', en: 'category' },
  categoryMany: { el: 'κατηγορίες', en: 'categories' },

  // Product page (step 4): header and the shops table
  // Product page: variants, alternatives, full specs, report a mistake
  // Price history (product page)
  // The low's origin: our own record (5 shops) or only Skroutz's own history (its import has no date for the low).
  // An imported Skroutz daily point ("i": 1) as the low: Skroutz's too, but with its day (owner, 18/10).

  // Status line (sources, not shops: UX-04)

  // Search
  search: { el: 'Αναζήτηση', en: 'Search' },
  searchPlaceholder: { el: 'Ψάξε προϊόν, π.χ. RTX 5060', en: 'Search a product, e.g. RTX 5060' },
  searchLabel: { el: 'Αναζήτηση σε όλα τα εξαρτήματα', en: 'Search all parts' },
  searchLoading: { el: 'Φόρτωση αναζήτησης…', en: 'Loading search…' },
  clearSearch: { el: 'Καθαρισμός αναζήτησης', en: 'Clear search' },
  searchNone: { el: 'Κανένα αποτέλεσμα για', en: 'No results for' },
  searchSuggest: { el: 'Αναζητήσεις', en: 'Searches' },
  searchRecent: { el: 'Πρόσφατα', en: 'Recent' },
  searchRecentClear: { el: 'Καθαρισμός', en: 'Clear' },
  searchRecentClearAll: { el: 'Καθαρισμός πρόσφατων αναζητήσεων', en: 'Clear recent searches' },
  searchRecentRemove: { el: 'Αφαίρεσε την αναζήτηση', en: 'Remove the search' },
  seeAllIn: { el: 'Όλα τα αποτελέσματα σε', en: 'All results in' },
  categories: { el: 'Κατηγορίες', en: 'Categories' },
  categoryShortcuts: { el: 'Συντομεύσεις κατηγοριών', en: 'Category shortcuts' },
  maker: { el: 'Κατασκευαστής', en: 'Maker' },
  from: { el: 'από', en: 'from' },

  // Shell
  skip: { el: 'Μετάβαση στο περιεχόμενο', en: 'Skip to content' },
  parts: { el: 'Εξαρτήματα', en: 'Parts' },
  builder: 'PC Builder',
  theme: { el: 'Θέμα', en: 'Theme' },
  themeDark: { el: 'Σκούρο', en: 'Dark' },
  themeLight: { el: 'Φωτεινό', en: 'Light' },
  language: { el: 'Γλώσσα', en: 'Language' },
  mainMenu: { el: 'Κύριο μενού', en: 'Main menu' },
  back: { el: 'Πίσω', en: 'Back' },
  toEnglish: { el: 'Switch to English', en: 'Αλλαγή σε Ελληνικά' },
  modelForms: { el: ['μοντέλο', 'μοντέλα'], en: ['model', 'models'] } as { el: [string, string]; en: [string, string] },
  homeLink: { el: 'PioFthina, αρχική σελίδα', en: 'PioFthina, home page' },
  about: { el: 'Σχετικά', en: 'About' },
  contact: { el: 'Επικοινωνία', en: 'Contact' },
  privacy: { el: 'Απόρρητο', en: 'Privacy' },
  notAffiliated: {
    el: 'Δεν σχετίζεται με τα καταστήματα ή τις πηγές τιμών.',
    en: 'Not affiliated with the shops or price sources.',
  },
} as const;

/** 1.234 in Greek, 1,234 in English. */
export const num = (lang: Lang, n: number, digits = 0) =>
  n.toLocaleString(lang === 'el' ? 'el-GR' : 'en-IE', { maximumFractionDigits: digits });

/** "1 εξάρτημα" / "3 εξαρτήματα" (UX-47): the one helper lives in lib/text.ts (i18n.ts re-exports it). */
export { plural } from '../lib/text';
