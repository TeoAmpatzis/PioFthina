// Text of the PC builder screens, Greek and English. Kept apart from strings.ts (which is in every page's first
// download) so these load only with the builder code.
import { USE_LABEL } from '../lib/uses';
import type { Forms, Text } from '../lib/text';
import type { BuilderUseKey } from '../types';

export const BUILDER = {
  hddSystem: { el: 'Ένας σκληρός δίσκος ως δίσκος συστήματος είναι αργός· για το σύστημα διάλεξε SSD.', en: 'An HDD as the system drive is slow; choose an SSD for the system.' },
  noEfficiency: { el: 'χωρίς δηλωμένη απόδοση', en: 'no stated efficiency' },
  fullModular: { el: 'Πλήρως αρθρωτό', en: 'Fully modular' },
  semiModular: { el: 'Ημι-αρθρωτό', en: 'Semi-modular' },
  nonModular: { el: 'Μη αρθρωτό', en: 'Non-modular' },
  otherShop: { el: 'Άλλο κατάστημα', en: 'Other shop' },
  offersRetry: { el: 'Οι τιμές δεν φόρτωσαν. Δοκίμασε ξανά.', en: 'Offers did not load. Try again.' },
  noOffers: { el: 'Δεν βρέθηκαν τιμές για αυτή την έκδοση.', en: 'No offers found for this version.' },
  shopLink: { el: 'Κατάστημα', en: 'Shop' },
  fewerFans: { el: 'Οι επιλεγμένοι ανεμιστήρες είναι λιγότεροι από την πρόταση.', en: 'The chosen fans are fewer than the plan.' },

  // The automatic build and the budget (task 10; rendered by tasks 11–13). Placeholders as in strings.ts: the caller
  // replaces {pc} with PC_FOR[use], {x} / {n} / {max} with formatted prices.
  minimum: { el: '{pc} κοστίζει σήμερα τουλάχιστον {x}.', en: '{pc} costs at least {x} today.' },
  minimumOver: { el: '{pc} κοστίζει σήμερα τουλάχιστον {x}, {over} πάνω από το budget σου.', en: '{pc} costs at least {x} today, {over} over your budget.' },
  seeMinimum: { el: 'Δες αυτό το build', en: 'See that build' },
  overPlan: { el: '+{n} πάνω από το σχέδιο για αυτό το εξάρτημα', en: '+{n} over the plan for this part' },
  aboveRange: {
    el: 'Για budget πάνω από {max} δεν φτιάχνουμε αυτόματο build· διάλεξε τα εξαρτήματα ένα ένα.',
    en: "Above {max} we don't make an automatic build; choose the parts one by one.",
  },
  // The start screen (task 11).
  useQ: { el: 'Για τι θα χρησιμοποιηθεί ο υπολογιστής;', en: 'What is the PC for?' },
  resQ: { el: 'Ανάλυση οθόνης', en: 'Screen resolution' },
  budgetQ: { el: 'Budget', en: 'Budget' },
  budgetOther: { el: 'Άλλο ποσό', en: 'Other amount' },
  // Opens from the guide (V3 Task 3.8): {amount} is the build's budget, else its total; the guide's tier name is not in the address.
  fromGuide: { el: 'Ήρθες από τον οδηγό: {amount}. Άλλαξε ό,τι θέλεις.', en: 'You came from the guide: {amount}. Change anything you like.' },
  backToGuide: { el: 'Πίσω στον οδηγό', en: 'Back to the guide' },
  budgetHint: {
    el: 'Δεν κρύβει εξαρτήματα· δείχνει πόσα μένουν και ταξινομεί τις προτάσεις.',
    en: "It never hides parts; it shows what's left and orders the suggestions.",
  },
  buildForMe: { el: "Φτιάξ' το για μένα", en: 'Build it for me' },
  stepByStep: { el: 'Βήμα-βήμα', en: 'Step by step' },
  partList: { el: 'Λίστα εξαρτημάτων', en: 'Part list' },
  needUseBudget: {
    el: 'Για αυτόματο build διάλεξε χρήση και budget.',
    en: 'For an automatic build choose a use and a budget.',
  },
  // What the automatic build is (audit P3-001): said instead of spending the whole budget.
  autoHint: {
    el: 'Το αυτόματο build δίνει τα περισσότερα χρήματα στην κάρτα γραφικών και στον επεξεργαστή· τα υπόλοιπα είναι τα φθηνότερα που ταιριάζουν και περνούν τα ελάχιστα ποιότητας. Ό,τι περισσεύει, το βάζεις όπου θες.',
    en: 'The automatic build puts most of the money into the graphics card and the processor; the rest are the cheapest parts that fit and meet our minimum quality. Spend what is left wherever you like.',
  },
  autoFailed: { el: 'Το αυτόματο build δεν φορτώθηκε.', en: "The automatic build didn't load." },
  // The measurement notice: full on the start screen, one line in the steps and the part list (C9).
  notice: {
    el: 'Προσθέτουμε σταδιακά τις διαστάσεις για τον έλεγχο συμβατότητας. Όσα κομμάτια δεν τις έχουν ακόμα δείχνουν «Χωρίς επιβεβαίωση».',
    en: 'We are adding the measurements for the compatibility check day by day. Parts without them show "Fit not verified".',
  },
  noticeShort: { el: 'Οι διαστάσεις συλλέγονται σταδιακά.', en: 'Measurements are being collected gradually.' },
  known: { el: 'Γνωστές σήμερα:', en: 'Known today:' },
  knownGpu: { el: 'κάρτες γραφικών', en: 'graphics cards' },
  knownCase: { el: 'κουτιά', en: 'cases' },
  knownCooler: { el: 'ψύκτρες', en: 'coolers' },
  // The steps and the part list (task 11).
  mode: { el: 'Τρόπος συναρμολόγησης', en: 'Builder mode' },
  useBudget: { el: 'Χρήση και budget', en: 'Use and budget' },
  stepOf: { el: 'Βήμα {n}/{total}', en: 'Step {n}/{total}' },
  steps: { el: 'Βήματα', en: 'Steps' },
  prevStep: { el: 'Προηγούμενο βήμα', en: 'Previous step' },
  nextStep: { el: 'Επόμενο βήμα', en: 'Next step' },
  more: { el: 'Περισσότερα', en: 'More' },
  less: { el: 'Λιγότερα', en: 'Less' },
  fansSection: { el: 'Ανεμιστήρες κουτιού (προαιρετικό)', en: 'Case fans (optional)' },
  quantity: { el: 'Ποσότητα', en: 'Quantity' },
  fewer: { el: 'Ένα πακέτο λιγότερο', en: 'One pack fewer' },
  morePacks: { el: 'Ένα πακέτο περισσότερο', en: 'One pack more' },
  storage2: { el: 'Δεύτερος δίσκος', en: 'Second drive' },
  stepFailed: { el: 'Τα εξαρτήματα αυτού του βήματος δεν φορτώθηκαν.', en: "This step's parts didn't load." },
  notLoaded: { el: 'Η τιμή δεν φορτώθηκε ακόμη: {parts}', en: 'Price not loaded yet: {parts}' },
  // The budget line of the summary (task 14, #30): {x} is formatPrice, "€22.02 left" in English.
  left: { el: 'απομένουν {x} πριν τα μεταφορικά', en: '{x} left before shipping' },
  over: { el: 'υπέρβαση {x}', en: '{x} over' },
  // Review, Copy list and the share link (task 13).
  myBuild: { el: 'Το build μου', en: 'My build' },
  total: { el: 'Σύνολο', en: 'Total' },
  pricesOf: { el: 'Τιμές της', en: 'Prices of' },
  noShipping: { el: 'χωρίς μεταφορικά', en: 'shipping not included' },
  offerGone: {
    el: 'Η τιμή του καταστήματος που διάλεξες δεν υπάρχει πια. Διάλεξε διαθέσιμη εναλλακτική.',
    en: 'The offer you chose is no longer listed. Choose an available alternative.',
  },
  offerLoading: { el: 'Φόρτωση του καταστήματος που διάλεξες…', en: 'Loading the shop you chose…' },
  offerFailed: {
    el: 'Δεν φορτώθηκε το κατάστημα που διάλεξες. Δοκίμασε ξανά.',
    en: "Couldn't load the shop you chose. Try again.",
  },
  gone: { el: 'Δεν πωλείται πια: {name} ({step})', en: 'No longer sold: {name} ({step})' },
  missing: { el: 'Λείπει', en: 'Missing' },
  choose: { el: 'Επιλογή', en: 'Choose' },
  copyList: { el: 'Αντιγραφή λίστας', en: 'Copy list' },
  linksLoading: { el: 'Φόρτωση συνδέσμων καταστημάτων…', en: 'Loading shop links…' },
  linksMissing: {
    el: 'Οι σύνδεσμοι των καταστημάτων δεν φορτώθηκαν· η λίστα αντιγράφεται χωρίς αυτούς.',
    en: "Shop links didn't load; the list is copied without them.",
  },
  copyLink: { el: 'Αντιγραφή συνδέσμου', en: 'Copy link' },
  copied: { el: 'Αντιγράφηκε', en: 'Copied' },
  link: { el: 'Σύνδεσμος του build', en: 'Link to this build' },
  linkHint: {
    el: 'Όποιος τον ανοίξει βλέπει αυτό το build, με τα καταστήματα που διάλεξες. Το δικό του build δεν αλλάζει.',
    en: 'Anyone who opens it sees this build with your chosen shops. Their own build does not change.',
  },
  errors: { el: 'Ασυμβατότητες', en: 'Incompatible' },
  warnings: { el: 'Προς έλεγχο', en: 'To check' },
  notes: { el: 'Σημειώσεις', en: 'Notes' },
  allFit: { el: 'Κανένα πρόβλημα συμβατότητας.', en: 'No compatibility problems.' },
  bios: { el: 'BIOS', en: 'BIOS' },
  // The same three names as the engine's finding (rule 14): the draw, the whole-build estimate, what the maker asks.
  powerSum: { el: 'Κατανάλωση ρεύματος', en: 'Power draw' },
  headroom: { el: 'Εκτίμηση για όλο το build', en: 'Whole-build estimate' },
  headroomHow: { el: 'Η εκτίμηση είναι η κατανάλωση + 30% περιθώριο, στρογγυλεμένη προς τα πάνω στα 50 W.', en: 'The estimate is the draw + 30% headroom, rounded up to 50 W.' },
  makerPsu: { el: 'Ο κατασκευαστής ζητά', en: 'The maker asks for' },
  recommendedPsu: { el: 'Προτεινόμενο τροφοδοτικό', en: 'Recommended PSU' },
  powerMissing: { el: 'Η εκτίμηση για όλο το build λείπει: δεν ξέρουμε {what}.', en: "The whole-build estimate is missing: we don't know {what}." },
  // Named saved builds (task 13, owner answer 12).
  savedBuilds: { el: 'Αποθηκευμένες', en: 'Saved builds' },
  saveAs: { el: 'Αποθήκευση ως νέα', en: 'Save as new' },
  name: { el: 'Όνομα', en: 'Name' },
  nameRequired: { el: 'Γράψε ένα όνομα για το build.', en: 'Enter a name for the build.' },
  defaultName: { el: 'Build {n}', en: 'Build {n}' },
  open: { el: 'Άνοιγμα', en: 'Open' },
  rename: { el: 'Μετονομασία', en: 'Rename' },
  duplicate: { el: 'Αντίγραφο', en: 'Duplicate' },
  delete: { el: 'Διαγραφή', en: 'Delete' },
  save: { el: 'Αποθήκευση', en: 'Save' },
  continue: { el: 'Συνέχεια', en: 'Continue' },
  isOpen: { el: 'ανοιχτή', en: 'open' },
  changed: { el: 'αλλαγή', en: 'changed' },
  noSaved: { el: 'Δεν έχεις αποθηκευμένα builds ακόμα.', en: 'No saved builds yet.' },
  confirmDelete: { el: 'Διαγραφή της «{name}»; Δεν αναιρείται.', en: 'Delete "{name}"? This can\'t be undone.' },
  confirmReplace: {
    el: 'Το build που έχεις ανοιχτό δεν είναι αποθηκευμένο με όνομα και θα αντικατασταθεί. Αποθήκευσέ το πρώτα αν το θέλεις.',
    en: "Your current build isn't saved under a name and will be replaced. Save it first if you want to keep it.",
  },
  savedToast: { el: 'Αποθηκεύτηκε: {name}', en: 'Saved: {name}' },
  openedToast: { el: 'Άνοιξε: {name}', en: 'Opened: {name}' },
  deletedToast: { el: 'Διαγράφηκε: {name}', en: 'Deleted: {name}' },
  renamedToast: { el: 'Μετονομάστηκε: {name}', en: 'Renamed: {name}' },
  autoTitle: { el: 'Νέο αυτόματο build', en: 'New automatic build' },
  autoKeeps: {
    el: 'Τα κομμάτια της «{name}» μένουν αποθηκευμένα· το αυτόματο build ανοίγει ως νέο build χωρίς όνομα.',
    en: 'The parts of "{name}" stay saved; the automatic build opens as a new, unnamed build.',
  },

  // V3 part list and summary (Task 3.6)
  pcTotal: { el: 'Σύνολο PC', en: 'PC total' },
  verdictFit: { el: 'Ταιριάζουν', en: 'Fit together' },
  verdictEmpty: { el: 'Άδειο', en: 'Empty' },
  partsOf: { el: '{n} από {all} κομμάτια', en: '{n} of {all} parts' },
  plusFans: { el: ' + ανεμιστήρες', en: ' + fans' },
  fromSources: { el: 'Από: {sources}.', en: 'From: {sources}.' },
  addParts: { el: 'Πρόσθεσε κομμάτια για να δεις το σύνολο.', en: 'Add parts to see the total.' },
  savedHere: { el: 'Αποθηκεύεται στη συσκευή σου. Δεν χρειάζεται λογαριασμός.', en: 'Saved on your device. No account needed.' },
  partsLabel: { el: 'Κομμάτια του PC', en: 'Parts of the PC' },
  colPart: { el: 'Κομμάτι', en: 'Part' },
  colChoice: { el: 'Επιλογή', en: 'Choice' },
  colPrice: { el: 'Χαμηλότερη τιμή', en: 'Lowest price' },
  required: { el: 'Απαραίτητο', en: 'Required' },
  optionalPart: { el: 'Προαιρετικό', en: 'Optional' },
  notSelected: { el: 'Δεν επιλέχθηκε', en: 'Not selected' },
  change: { el: 'Αλλαγή', en: 'Change' },
  remove: { el: 'Αφαίρεση', en: 'Remove' },
  listFoot: { el: 'Τιμές με ΦΠΑ, χωρίς μεταφορικά.', en: 'Prices include VAT, shipping not included.' },
  tierTitle: { el: 'Πόσο γρήγορα είναι', en: 'How fast it is' },
  resolution: { el: 'Ανάλυση', en: 'Resolution' },
  checksTitle: { el: 'Έλεγχος συμβατότητας', en: 'Compatibility check' },
  powerDraw: { el: 'Κατανάλωση ρεύματος', en: 'Power draw' },
  buyTitle: { el: 'Πού θα τα αγοράσεις', en: 'Where you buy them' },
  buyHint: { el: 'Το κατάστημα που διάλεξες για κάθε κομμάτι. Άλλαξέ το από το «Άλλο κατάστημα» στη λίστα.', en: 'The offer you chose for each part. Change it with "Other shop" in the list.' },
  buyNone: { el: 'Διάλεξε κομμάτια για να δεις πού θα τα αγοράσεις.', en: 'Choose parts to see where to buy them.' },
  buyShip: { el: 'Μεταφορικά: {price}', en: 'Shipping: {price}' },
  buyShipUnknown: { el: 'Άγνωστα μεταφορικά', en: 'Shipping unknown' },
  buyFoot: { el: 'Τα μεταφορικά δεν μαζεύονται σε ένα καλάθι. Δες το τελικό κόστος στο κατάστημα.', en: 'Shipping is not combined into one basket. Check the final cost at the shop.' },
} satisfies Record<string, Text>;

/** Counts in the summary's badge: "1 σημείωση" / "2 σημειώσεις". */
export const NOTE_FORMS: Forms = { el: ['σημείωση', 'σημειώσεις'], en: ['note', 'notes'] };
export const PROBLEM_FORMS: Forms = { el: ['πρόβλημα', 'προβλήματα'], en: ['problem', 'problems'] };
/** The uses on the start screen: name and one line. */
export const USE_TEXT = {
  gaming: { label: USE_LABEL.gaming, desc: { el: 'Η κάρτα γραφικών παίρνει το μεγαλύτερο μέρος.', en: 'The graphics card takes the biggest share.' } },
  everyday: {
    label: USE_LABEL.everyday,
    desc: { el: 'Γραφείο, σπουδές, internet· αρκούν ενσωματωμένα γραφικά.', en: 'Office, study, web; integrated graphics are enough.' },
  },
  creating: {
    label: USE_LABEL.creating,
    desc: { el: 'Μοντάζ, 3D, φωτογραφία· επεξεργαστής και μνήμη μετράνε.', en: 'Video, 3D, photos; CPU and memory matter.' },
  },
  unsure: { label: USE_LABEL.unsure, desc: { el: 'Ένα ισορροπημένο build.', en: 'A balanced build.' } },
} satisfies Record<string, { label: Text; desc: Text }>;

/** Fills a string's placeholders: fill('Step {n}/{total}', { n: 2, total: 9 }). */
export { fill } from '../lib/i18n';

/** "A 1440p gaming PC with 32 GB" per use (the RAM of useMinimums.USE_MINIMUMS), for BUILDER.minimum's {pc}. */
export const PC_FOR = {
  'gaming-1080p': { el: 'Ένα gaming PC 1080p με 16 GB', en: 'A 1080p gaming PC with 16 GB' },
  'gaming-1440p': { el: 'Ένα gaming PC 1440p με 32 GB', en: 'A 1440p gaming PC with 32 GB' },
  'gaming-4k': { el: 'Ένα gaming PC 4K με 32 GB', en: 'A 4K gaming PC with 32 GB' },
  everyday: { el: 'Ένα PC για σπίτι και γραφείο με 16 GB', en: 'A home and office PC with 16 GB' },
  creating: { el: 'Ένα PC για δημιουργία και streaming με 32 GB', en: 'A creating and streaming PC with 32 GB' },
  // "Not sure" has the 1080p gaming minimums.
  unsure: { el: 'Ένα gaming PC 1080p με 16 GB', en: 'A 1080p gaming PC with 16 GB' },
} satisfies Record<BuilderUseKey, Text>;
