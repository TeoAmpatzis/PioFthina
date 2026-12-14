// Text of the About, How prices, Contact, Privacy and Terms pages, in Greek and English (rendered by InfoPage.tsx).
// Paragraphs may contain [links](https://…) and **bold**; everything else is plain text.
// The rules «Πώς βγαίνουν οι τιμές» explains are never retyped here: the UI's own texts and numbers are imported, so the page and
// the screens cannot disagree (tests/unit/infoPages.test.ts, tests/e2e/static-pages.spec.ts).

import { Bug, Database, Gauge, Heart, History, Info, Link as LinkIcon, Mail, Monitor, Receipt, Scale, Server, ShieldCheck, ShoppingCart, Tag, TrendingDown, TriangleAlert, User, X, type LucideIcon } from 'lucide-react';
import { PRODUCT } from '../components/product/productStrings';
import { CONFIRMED_MIN_DAYS, DEAL_THRESHOLD, HOME_MAX_DROP, LOWEST_MARGIN, LOWEST_MIN_DAYS, MIN_POINTS, MIN_SHOPS, REFERENCE_DAYS } from '../lib/deals';
import type { Lang, Text } from '../lib/i18n';
import { MEDIAN_DAYS, MEDIAN_MIN_POINTS } from '../lib/priceSummary';
import { CONTACT_EMAIL, OWNER_LOCATION, OWNER_NAME, PRIVACY_UPDATED, REPO_URL, TERMS_UPDATED } from '../lib/site';
import { TIER_HELP } from '../lib/tierText';
import { DEAL, DEAL_NAME } from '../ui/dealStrings';
import { SOURCE_NAMES } from '../lib/sources';
import { PRICE } from '../ui/priceStrings';
import { PAGE } from '../shell/texts';

/** Pages board (V4) blocks, drawn in this order: paragraphs, cards, bullets, table, note. */
export interface InfoSection {
  /** The section's anchor (/how-prices#deals) and its link in the contents. */
  id: string;
  icon?: LucideIcon;
  heading: Text;
  paragraphs?: Text[];
  /** Numbered cards (About «Πώς δουλεύει»): `k` is the big number. */
  cards?: { k: string; title: Text; text: Text }[];
  bullets?: Text[];
  /** The bullets' mark: ✓ (default), ✕ for what we do not do, a dot for limits. */
  mark?: 'ok' | 'no' | 'dot';
  /** A small table: one heading per column, rows of cells. */
  table?: { head: Text[]; rows: Text[][] };
  /** A tinted box with an info icon under the text. */
  note?: Text;
}

export interface InfoPageContent {
  sections: InfoSection[];
  /** The card under the contents on desktop (board side card): title, line and a link. */
  side?: { title: Text; text: Text; link: Text; href: string };
}

const mail = `[${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL})`;
const percent = (n: number) => `${Math.round(n * 100)}%`;
/** A shared text with its placeholder shown as an example value. */
const example = (t: { el: string; en: string }, key: string, value: string) => ({ el: t.el.replace(key, value), en: t.en.replace(key, value) });
const declared = example(DEAL.declaredHelp, '{source}', 'Skroutz');
const usualBelow = example(PRODUCT.usualBelow, '{n}', '12');
const compareSite = { el: 'σύγκριση τιμών', en: 'price comparison' };
const every6 = { el: 'περίπου 3 φορές τη μέρα (κάθε 5–8 ώρες)', en: 'about 3 times a day (every 5–8 hours)' };
const keep = { el: 'μέχρι να το σβήσεις', en: 'until you delete it' };
const contactSide = (title: Text, text: Text, link: Text) => ({ title, text, link, href: '/contact' });

export const HOW_PRICES: InfoPageContent = {
  sections: [
    {
      id: 'sources',
      icon: Database,
      heading: { el: `Οι ${SOURCE_NAMES.length} πηγές μας`, en: `Our ${SOURCE_NAMES.length} sources` },
      paragraphs: [
        {
          el: 'Διαβάζουμε τις δημόσιες σελίδες αυτών των sites. Κάθε γραμμή στις τιμές δείχνει τη φθηνότερη τιμή που έχει η πηγή για το προϊόν και, όπου η πηγή το δίνει, πόσα καταστήματα το πουλάνε εκεί.',
          en: 'We read the public pages of these sites. Each line in the prices shows the cheapest price the source has for the product and, where the source gives it, how many shops sell it there.',
        },
      ],
      table: {
        head: [{ el: 'Πηγή', en: 'Source' }, { el: 'Τι είναι', en: 'What it is' }, { el: 'Ενημέρωση', en: 'Updated' }],
        rows: [
          ['[Skroutz](https://www.skroutz.gr)', compareSite, every6],
          ['[BestPrice](https://www.bestprice.gr)', compareSite, every6],
          ['[Shopflix](https://shopflix.gr)', 'marketplace', every6],
          ['[e-shop.gr](https://www.e-shop.gr)', { el: 'κατάστημα', en: 'shop' }, every6],
          ['[Plaisio](https://www.plaisio.gr)', { el: 'κατάστημα', en: 'shop' }, every6],
          ['[PowerPC.gr](https://powerpc.gr)', { el: 'κατάστημα', en: 'shop' }, every6],
          ['[Kotsovolos](https://www.kotsovolos.gr)', { el: 'κατάστημα (laptops)', en: 'shop (laptops)' }, every6],
        ].map((r) => r.map((c) => (typeof c === 'string' ? { el: c, en: c } : c))),
      },
    },
    {
      id: 'big-price',
      icon: Receipt,
      heading: { el: 'Η μεγάλη τιμή', en: 'The big price' },
      paragraphs: [
        {
          el: 'Η μεγάλη τιμή είναι η τιμή προϊόντος του φθηνότερου καταστήματος. Οι τιμές περιλαμβάνουν ΦΠΑ. Ο πίνακας των τιμών ταξινομείται με την τιμή προϊόντος, ώστε η πρώτη γραμμή να συμφωνεί πάντα με τη μεγάλη τιμή.',
          en: 'The big price is the product price of the cheapest offer. Prices include VAT. The table of prices is sorted by product price, so its first row always agrees with the big price.',
        },
      ],
      bullets: [
        {
          el: `Όταν ξέρουμε τα μεταφορικά αυτού του καταστήματος, η μεγάλη τιμή είναι η «${PRICE.finalPrice.el}» (τιμή προϊόντος + μεταφορικά). Από κάτω γράφουμε χωριστά την τιμή προϊόντος και τα μεταφορικά.`,
          en: `When we know the shipping of that offer, the big price is the "${PRICE.finalPrice.en}" (product price + shipping). Below it we show the product price and the shipping separately.`,
        },
        {
          el: `Όταν δεν τα ξέρουμε, δείχνουμε την τιμή προϊόντος με «${PRICE.plusShipping.el}». Δεν γράφουμε τίμημα άλλου καταστήματος: κάθε ποσό που βλέπεις ανήκει στο ίδιο κατάστημα.`,
          en: `When we do not, we show the product price with "${PRICE.plusShipping.en}". We do not write another shop's total: every amount you see belongs to the same offer.`,
        },
        {
          el: 'Άγνωστα μεταφορικά δεν σημαίνουν δωρεάν. Τα μεταφορικά τα ελέγχουμε για τις φθηνότερες τιμές κάθε προϊόντος και, όπου δεν τα ξέρουμε, το γράφουμε. Το e-shop.gr δίνει δωρεάν μεταφορικά από 90 €· κάτω από αυτό τα θεωρούμε άγνωστα.',
          en: 'Unknown shipping does not mean free. We check shipping for the cheapest offers of each product and, where we do not know it, we say so. e-shop.gr gives free shipping from €90; below that we treat it as unknown.',
        },
        { el: 'Πριν αγοράσεις, έλεγξε το τελικό ποσό και τη διαθεσιμότητα στο κατάστημα.', en: 'Before you buy, check the final amount and availability at the shop.' },
      ],
    },
    {
      id: 'usual',
      icon: TrendingDown,
      heading: { el: 'Συνηθισμένη τιμή', en: 'Usual price' },
      paragraphs: [
        {
          el: `Στη σελίδα προϊόντος συγκρίνουμε την τιμή με τη συνηθισμένη τιμή των τελευταίων ${MEDIAN_DAYS} ημερών: τη διάμεσο των ημερήσιων χαμηλότερων τιμών, χωρίς μεταφορικά και χωρίς τιμές που είναι προφανή λάθη των πηγών. Αν το παρακολουθούμε εμείς λιγότερο από ${CONFIRMED_MIN_DAYS} ημέρες ή έχουμε λιγότερες από ${MEDIAN_MIN_POINTS} ημέρες στοιχείων, γράφουμε από πότε το παρακολουθούμε. Παράδειγμα: «${usualBelow.el}».`,
          en: `On the product page we compare the price with the usual price of the last ${MEDIAN_DAYS} days: the median of the daily lowest prices, without shipping and without prices that are obvious mistakes of the sources. When we have followed it ourselves for less than ${CONFIRMED_MIN_DAYS} days, or have fewer than ${MEDIAN_MIN_POINTS} days of data, we say since when we track it. Example: "${usualBelow.en}".`,
        },
        {
          el: 'Το ιστορικό αφορά οικογένειες μοντέλων, όχι απαραίτητα ένα συγκεκριμένο προϊόν.',
          en: 'The history describes model families, not necessarily one exact product.',
        },
      ],
    },
    {
      id: 'deals',
      icon: Tag,
      heading: { el: 'Προσφορές', en: 'Deals' },
      paragraphs: [
        {
          el: 'Μια προσφορά βγαίνει από το ιστορικό τιμών που κρατάμε, όχι από τις ετικέτες των καταστημάτων. Υπάρχουν δύο σήματα:',
          en: 'A deal comes from the price history we keep, not from the shops\' own labels. There are two badges:',
        },
      ],
      bullets: [
        {
          el: `**${DEAL_NAME.confirmed.el}**: ${DEAL.confirmedHelp.el} Συγκεκριμένα, η τιμή είναι τουλάχιστον ${percent(DEAL_THRESHOLD)} κάτω από τη διάμεσο των ημερήσιων χαμηλότερων τιμών των ${REFERENCE_DAYS} προηγούμενων ημερών (χωρίς τη σημερινή) και έχουμε τουλάχιστον ${MIN_POINTS} ημέρες στοιχείων σε αυτό το διάστημα. Δεν την ανακηρύσσουμε αν η πτώση είναι πάνω από ${HOME_MAX_DROP}% (συνήθως είναι λάθος καταχώριση), αν το προϊόν το πουλούν λιγότερες από ${MIN_SHOPS} πηγές, ή αν το παρακολουθούμε εμείς λιγότερο από ${CONFIRMED_MIN_DAYS} ημέρες.`,
          en: `**${DEAL_NAME.confirmed.en}**: ${DEAL.confirmedHelp.en} Specifically, the price is at least ${percent(DEAL_THRESHOLD)} below the median of the daily lowest prices of the previous ${REFERENCE_DAYS} days (not counting today) and we have at least ${MIN_POINTS} days of data in that window. We do not call it that when the drop is above ${HOME_MAX_DROP}% (usually a wrong listing), when fewer than ${MIN_SHOPS} sources sell the product, or when we have followed it ourselves for less than ${CONFIRMED_MIN_DAYS} days.`,
        },
        {
          el: `**${DEAL_NAME.declared.el}**: δείχνουμε την έκπτωση που δείχνει η ίδια η πηγή στη φθηνότερη τιμή του προϊόντος. Παράδειγμα: «${declared.el}» Αν ισχύουν και τα δύο, δείχνουμε την «${DEAL_NAME.confirmed.el}».`,
          en: `**${DEAL_NAME.declared.en}**: we show the discount the source itself shows on the product's cheapest offer. Example: "${declared.en}" If both apply, we show "${DEAL_NAME.confirmed.en}".`,
        },
        {
          el: `Δεν δείχνουμε πουθενά πτώση πάνω από ${HOME_MAX_DROP}%: συνήθως είναι λάθος καταχώριση. Στην αρχική και στη σελίδα «Προσφορές» μια «${DEAL_NAME.confirmed.el}» μπαίνει εκεί μόνο όταν είναι εξάρτημα της προεπιλεγμένης προβολής της κατηγορίας (όχι workstation, server ή NAS) και τη στηρίζει δεύτερη προσφορά (η επόμενη φθηνότερη τιμή δεν είναι πάνω από το διπλάσιο).`,
          en: `We show no drop above ${HOME_MAX_DROP}% anywhere: it is usually a wrong listing. On the home page and the Deals page a "${DEAL_NAME.confirmed.en}" deal appears there only when it is a part of the category's default view (not workstation, server or NAS) and a second offer backs it up (the next cheapest price is not more than double).`,
        },
      ],
    },
    {
      id: 'lowest',
      icon: History,
      heading: DEAL.low,
      paragraphs: [
        {
          el: `Δύο κανόνες, ανάλογα με τη σελίδα. Στη σελίδα «Προσφορές» και στην αρχική η ετικέτα «${DEAL.low.el}» σημαίνει ότι η τιμή είναι χαμηλότερη από κάθε προηγούμενη τιμή που ξέρουμε (τη δική μας και, όπου υπάρχει, του Skroutz για το μοντέλο), τουλάχιστον ${percent(LOWEST_MARGIN)} κάτω από τη συνηθισμένη τιμή των ${REFERENCE_DAYS} ημερών, και ότι έχουμε ιστορικό τουλάχιστον ${LOWEST_MIN_DAYS} ημερών.`,
          en: `Two rules, depending on the page. On the Deals page and the home page the "${DEAL.low.en}" label means the price is lower than every earlier price we know (ours and, where there is one, Skroutz's for the model), at least ${percent(LOWEST_MARGIN)} below the usual price of ${REFERENCE_DAYS} days, and that we have at least ${LOWEST_MIN_DAYS} days of history.`,
        },
        {
          el: `Στις λίστες κατηγοριών και στη σελίδα προϊόντος ο κανόνας είναι πιο απλός: η σημερινή τιμή είναι ίση ή χαμηλότερη από κάθε προηγούμενη ημερήσια χαμηλή, με ιστορικό τουλάχιστον ${LOWEST_MIN_DAYS} ημερών, χωρίς το περιθώριο του ${percent(LOWEST_MARGIN)}.`,
          en: `In the category lists and on the product page the rule is simpler: today's price is equal to or lower than every earlier daily low, with at least ${LOWEST_MIN_DAYS} days of history, without the ${percent(LOWEST_MARGIN)} margin.`,
        },
      ],
    },
    {
      id: 'tier',
      icon: Gauge,
      heading: { el: 'Επίπεδο', en: 'Tier' },
      paragraphs: [
        TIER_HELP.gpu,
        TIER_HELP.cpu,
        {
          el: "Τα επίπεδα απόδοσης (1–10) επεξεργαστών και καρτών γραφικών είναι δική μας ομαδοποίηση, με βάση τις δημοσιευμένες κατατάξεις των Tom's Hardware ([επεξεργαστές](https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html), [κάρτες γραφικών](https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html)), PC Games Hardware ([επεξεργαστές](https://www.pcgameshardware.de/CPU-CPU-154106/Tests/Rangliste-Bestenliste-1143392/2/), [κάρτες γραφικών](https://www.pcgameshardware.de/Grafikkarten-Grafikkarte-97980/Specials/Rangliste-GPU-Grafikchip-Benchmark-1174201/)) και ComputerBase ([επεξεργαστές](https://www.computerbase.de/artikel/prozessoren/rangliste.89909/), [κάρτες γραφικών](https://www.computerbase.de/artikel/grafikkarten/rangliste.2487/)), και, για επεξεργαστές που λείπουν από αυτές, τις δοκιμές μεμονωμένων επεξεργαστών των PC Games Hardware και ComputerBase. Ένας επεξεργαστής F ή KF παίρνει το επίπεδο του ίδιου μοντέλου χωρίς F μόνο όταν οι πίνακες χαρακτηριστικών της αγγλικής Wikipedia ([Intel Core](https://en.wikipedia.org/wiki/List_of_Intel_Core_processors), [Arrow Lake](https://en.wikipedia.org/wiki/Arrow_Lake_%28microprocessor%29)) δείχνουν ίδιους πυρήνες, νήματα, συχνότητες και cache· τα στοιχεία αυτά της Wikipedia διατίθενται με την άδεια [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).",
          en: "The performance tiers (1–10) of processors and graphics cards are our own grouping, based on the published rankings of Tom's Hardware ([processors](https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html), [graphics cards](https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html)), PC Games Hardware ([processors](https://www.pcgameshardware.de/CPU-CPU-154106/Tests/Rangliste-Bestenliste-1143392/2/), [graphics cards](https://www.pcgameshardware.de/Grafikkarten-Grafikkarte-97980/Specials/Rangliste-GPU-Grafikchip-Benchmark-1174201/)) and ComputerBase ([processors](https://www.computerbase.de/artikel/prozessoren/rangliste.89909/), [graphics cards](https://www.computerbase.de/artikel/grafikkarten/rangliste.2487/)), and, for processors those rankings lack, on single-processor reviews by PC Games Hardware and ComputerBase. An F or KF processor takes the tier of the same model without the F only when English Wikipedia's specification tables ([Intel Core](https://en.wikipedia.org/wiki/List_of_Intel_Core_processors), [Arrow Lake](https://en.wikipedia.org/wiki/Arrow_Lake_%28microprocessor%29)) show the same cores, threads, clock speeds and cache; that Wikipedia data is available under the [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license.",
        },
      ],
    },
    {
      id: 'limits',
      icon: TriangleAlert,
      heading: { el: 'Τι δεν μπορούμε να εγγυηθούμε', en: 'What we cannot guarantee' },
      mark: 'dot',
      bullets: [
        {
          el: 'Η τιμή μπορεί να άλλαξε από την τελευταία ενημέρωση, και μια αποτυχημένη συλλογή μπορεί να αφήσει παλιότερα στοιχεία. Η τελική τιμή είναι αυτή του καταστήματος. Οι ώρες ενημέρωσης κάθε πηγής φαίνονται στο κάτω μέρος κάθε σελίδας.',
          en: 'The price may have changed since the last update, and a failed collection can leave older data. The final price is the shop\'s. The update times of each source are shown at the bottom of every page.',
        },
        { el: 'Δεν ξέρουμε πάντα αν ένα προϊόν είναι διαθέσιμο αμέσως.', en: 'We do not always know whether a product is available right away.' },
        {
          el: `Μια οικογένεια μοντέλων μπορεί να έχει διαφορετικές εκδόσεις· παρόμοια ονόματα δεν αποδεικνύουν ότι είναι το ίδιο προϊόν. Αν δεις δύο προϊόντα ενωμένα λάθος, πες μας: ${mail}.`,
          en: `A model family can include different variants; similar names do not prove an exact product match. If you see two products joined by mistake, tell us: ${mail}.`,
        },
        {
          el: 'Τα χαρακτηριστικά προέρχονται από τις πηγές και τους κατασκευαστές· όσα λείπουν μένουν άγνωστα. Ο builder ξεχωρίζει την επιβεβαιωμένη συμβατότητα, τις εκτιμήσεις, τα μη επαληθευμένα στοιχεία και την ασυμβατότητα. Η κατανάλωση είναι εκτίμηση.',
          en: 'Specifications come from the sources and manufacturers; missing values remain unknown. The builder distinguishes verified fit, estimates, unverified data and incompatibility. Power usage is an estimate.',
        },
      ],
    },
    {
      id: 'changes',
      icon: Info,
      heading: { el: 'Αλλαγές μεθόδου', en: 'Method changes' },
      paragraphs: [
        {
          el: 'Όταν αλλάζει ο τρόπος που βγαίνει μια τιμή ή ένα σήμα (όριο προσφοράς, κανόνας συμβατότητας), το γράφουμε εδώ με ημερομηνία. Η πιο πρόσφατη αλλαγή είναι πρώτη.',
          en: 'When the way a price or a badge is worked out changes (the deal threshold, a compatibility rule), we write it here with its date. The newest change is first.',
        },
      ],
      mark: 'dot',
      bullets: [
        {
          el: '2026-12-05: ένας κανόνας φρεσκάδας για κάθε πηγή (κεντρική, υποσέλιδο, «Προσφορές», PC Builder): η ηλικία μιας πηγής είναι η παλαιότερη ανάγνωσή της σε όλες τις κατηγορίες· η ανανέωση περιγράφεται ως «έως 4 φορές τη μέρα (συνήθως κάθε 6–12 ώρες)».',
          en: '2026-12-05: one freshness rule for every source (home, footer, Deals, PC Builder): the age of a source is its oldest read across the categories; the refresh is described as "up to 4 times a day (usually every 6–12 hours)".',
        },
        {
          el: `2026-11-29: ένας κανόνας για την «${DEAL_NAME.confirmed.el}»: όχι πτώση πάνω από ${HOME_MAX_DROP}% πουθενά, τουλάχιστον ${MIN_SHOPS} πηγές στο προϊόν και τουλάχιστον ${CONFIRMED_MIN_DAYS} ημέρες δικού μας ιστορικού.`,
          en: `2026-11-29: one rule for "${DEAL_NAME.confirmed.en}": no drop above ${HOME_MAX_DROP}% anywhere, at least ${MIN_SHOPS} sources selling the product and at least ${CONFIRMED_MIN_DAYS} days of our own record.`,
        },
        { el: '2026-11-18: νέα εμφάνιση· η μεγάλη τιμή είναι η φθηνότερη τιμή προϊόντος.', en: '2026-11-18: new look; the big price is the cheapest product price.' },
      ],
    },
  ],
  side: contactSide(
    { el: 'Είδες λάθος τιμή;', en: 'Seen a wrong price?' },
    { el: 'Τα καταστήματα αλλάζουν τιμές συνέχεια. Πες μας και το ελέγχουμε.', en: 'Shops change prices all the time. Tell us and we will check it.' },
    { el: 'Γράψε μας', en: 'Write to us' },
  ),
};

export const ABOUT: InfoPageContent = {
  sections: [
    {
      id: 'what',
      icon: Info,
      heading: { el: 'Τι κάνει', en: 'What it does' },
      paragraphs: [
        {
          el: 'Το PioFthina συγκεντρώνει τις τιμές εξαρτημάτων υπολογιστή και περιφερειακών από ελληνικά καταστήματα και sites σύγκρισης τιμών. Για κάθε προϊόν δείχνει τη φθηνότερη τιμή, τα μεταφορικά όπου τα ξέρουμε, τις προσφορές και πώς άλλαξε η τιμή στον χρόνο.',
          en: 'PioFthina collects the prices of computer parts and peripherals from Greek shops and price-comparison sites. For each product it shows the cheapest price, the shipping where we know it, the deals and how the price has changed over time.',
        },
        {
          el: 'Περιλαμβάνει και εργαλείο συναρμολόγησης υπολογιστή, που ελέγχει τη συμβατότητα των εξαρτημάτων με βάση τα χαρακτηριστικά που δηλώνουν τα καταστήματα.',
          en: 'It also includes a PC builder that checks whether parts fit together, based on the specifications the shops list.',
        },
      ],
    },
    {
      id: 'how',
      icon: Database,
      heading: { el: 'Πώς δουλεύει', en: 'How it works' },
      cards: [
        {
          k: '1',
          title: { el: 'Μαζεύουμε τιμές', en: 'We collect prices' },
          text: {
            el: 'Κάθε λίγες ώρες διαβάζουμε τις δημόσιες λίστες τιμών από 7 πηγές: [Skroutz](https://www.skroutz.gr), [BestPrice](https://www.bestprice.gr), [Shopflix](https://shopflix.gr), [e-shop.gr](https://www.e-shop.gr), [Plaisio](https://www.plaisio.gr), [PowerPC.gr](https://powerpc.gr) και [Kotsovolos](https://www.kotsovolos.gr) (laptops).',
            en: 'Every few hours we read the public price lists of 7 sources: [Skroutz](https://www.skroutz.gr), [BestPrice](https://www.bestprice.gr), [Shopflix](https://shopflix.gr), [e-shop.gr](https://www.e-shop.gr), [Plaisio](https://www.plaisio.gr), [PowerPC.gr](https://powerpc.gr) and [Kotsovolos](https://www.kotsovolos.gr) (laptops).',
          },
        },
        {
          k: '2',
          title: { el: 'Ενώνουμε τα ίδια προϊόντα', en: 'We join the same products' },
          text: { el: 'Η ίδια κάρτα έχει άλλο όνομα σε κάθε κατάστημα. Τα ενώνουμε σε ένα.', en: 'The same card has a different name in every shop. We join them into one.' },
        },
        {
          k: '3',
          title: { el: 'Σου δείχνουμε τη φθηνότερη', en: 'We show you the cheapest' },
          text: { el: 'Με τα μεταφορικά όπου τα ξέρουμε. Δες [πώς βγαίνουν οι τιμές](/how-prices).', en: 'With the shipping where we know it. See [how prices work](/how-prices).' },
        },
      ],
    },
    {
      id: 'promises',
      icon: Heart,
      heading: { el: 'Τι υποσχόμαστε', en: 'What we promise' },
      bullets: [
        { el: '**Δωρεάν, χωρίς λογαριασμό.** Δεν χρειάζεται εγγραφή και δεν ζητάμε στοιχεία.', en: '**Free, no account.** There is no sign-up and we ask for no details.' },
        { el: `**${PRODUCT.history.el}.** Σε κάθε προϊόν βλέπεις πώς άλλαξε η τιμή του από τότε που το παρακολουθούμε.`, en: `**${PRODUCT.history.en}.** On every product you see how its price changed since we started tracking it.` },
        {
          el: '**Καμία προμήθεια από καταστήματα.** Οι σύνδεσμοι προς τα καταστήματα δεν είναι διαφημιστικοί (affiliate) και η σειρά των τιμών δεν πληρώνεται.',
          en: '**No commission from shops.** Links to shops are not affiliate links and the order of prices is not paid for.',
        },
        {
          el: '**Λέμε καθαρά όταν δεν ξέρουμε κάτι.** Για παράδειγμα, άγνωστα μεταφορικά δεν γράφονται ως μηδέν.',
          en: '**We say plainly when we do not know something.** For example, unknown shipping is never written as zero.',
        },
      ],
    },
    {
      id: 'independence',
      icon: ShieldCheck,
      heading: { el: 'Ανεξαρτησία', en: 'Independence' },
      paragraphs: [
        {
          el: 'Το PioFthina **δεν σχετίζεται** με τα Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr και Kotsovolos, ούτε με κάποιον κατασκευαστή ή κατάστημα, και δεν χρηματοδοτείται από αυτούς. Τα εμπορικά σήματα ανήκουν στους κατόχους τους.',
          en: 'PioFthina is **not affiliated** with Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr or Kotsovolos, nor with any manufacturer or shop, and is not funded by them. Trademarks belong to their owners.',
        },
      ],
    },
    {
      id: 'photos',
      icon: Monitor,
      heading: { el: 'Φωτογραφίες και ονόματα', en: 'Photos and names' },
      paragraphs: [
        {
          el: `Οι φωτογραφίες προϊόντων που εμφανίζονται στον ιστότοπο προέρχονται από δημοσίως προσβάσιμες σελίδες καταστημάτων και υπηρεσιών σύγκρισης τιμών και χρησιμοποιούνται αποκλειστικά για την αναγνώριση των προϊόντων. Τα δικαιώματα επί των φωτογραφιών ανήκουν στους αντίστοιχους δικαιούχους (κατασκευαστές, καταστήματα, φωτογράφους). Κάθε δικαιούχος ή ενδιαφερόμενος μπορεί να ζητήσει την αφαίρεση μιας φωτογραφίας στο ${mail}· το αίτημα εξετάζεται και, όπου δικαιολογείται, η φωτογραφία αφαιρείται το συντομότερο δυνατό.`,
          en: `The product photographs shown on the website come from publicly accessible pages of shops and price-comparison services and are used solely to identify the products. The rights in the photographs belong to their respective holders (manufacturers, shops, photographers). Any rights holder or interested party may request the removal of a photograph at ${mail}; the request is examined and, where justified, the photograph is removed as soon as we can.`,
        },
      ],
    },
    {
      id: 'who',
      icon: User,
      heading: { el: 'Ποιος το φτιάχνει', en: 'Who makes it' },
      paragraphs: [
        {
          el: `Το PioFthina είναι μη κερδοσκοπικό έργο. Δημιουργός: ${OWNER_NAME.el}. Ο κώδικας είναι διαθέσιμος στο [GitHub](${REPO_URL}) με την άδεια PolyForm Noncommercial 1.0.0.`,
          en: `PioFthina is a non-profit project by ${OWNER_NAME.en}. The code is available on [GitHub](${REPO_URL}) under the PolyForm Noncommercial 1.0.0 license.`,
        },
      ],
    },
  ],
  side: contactSide(
    { el: 'Βρήκες λάθος;', en: 'Found a mistake?' },
    { el: 'Κάθε σελίδα προϊόντος έχει σύνδεσμο για να μας το πεις.', en: 'Every product page has a link to tell us.' },
    { el: 'Γράψε μας', en: 'Write to us' },
  ),
};

export const CONTACT: InfoPageContent = {
  sections: [
    {
      id: 'email',
      icon: Mail,
      heading: { el: 'Email', en: 'Email' },
      paragraphs: [
        {
          el: `Για ερωτήσεις, διορθώσεις ή προτάσεις, [στείλε email](mailto:${CONTACT_EMAIL}) ή αντίγραψε τη διεύθυνση από την κορυφή της σελίδας.`,
          en: `For questions, corrections or suggestions, [send an email](mailto:${CONTACT_EMAIL}) or copy the address from the top of the page.`,
        },
      ],
    },
    {
      id: 'topics',
      icon: Info,
      heading: { el: 'Τι μπορείς να μας στείλεις', en: 'What you can write about' },
      bullets: [
        {
          el: 'Λάθος τιμή ή προϊόν σε λάθος κατηγορία (στείλε τον σύνδεσμο του προϊόντος).',
          en: 'A wrong price or a product in the wrong category (include the product link).',
        },
        { el: 'Προτάσεις για νέες λειτουργίες ή καταστήματα.', en: 'Ideas for new features or shops.' },
        {
          el: 'Αιτήματα για τα προσωπικά σου δεδομένα (δες την [Πολιτική απορρήτου](/privacy)).',
          en: 'Requests about your personal data (see the [Privacy policy](/privacy)).',
        },
        {
          el: 'Αιτήματα καταστημάτων ή κατόχων εμπορικών σημάτων.',
          en: 'Requests from shops or trademark owners.',
        },
      ],
    },
    {
      id: 'bugs',
      icon: Bug,
      heading: { el: 'Σφάλματα στο site', en: 'Bugs on the site' },
      paragraphs: [
        {
          el: `Τεχνικά προβλήματα μπορείς να τα αναφέρεις και στο [GitHub](${REPO_URL}/issues).`,
          en: `You can also report technical problems on [GitHub](${REPO_URL}/issues).`,
        },
      ],
    },
  ],
};

export const PRIVACY: InfoPageContent = {
  sections: [
    {
      id: 'controller',
      icon: User,
      heading: { el: 'Υπεύθυνος επεξεργασίας', en: 'Data controller' },
      paragraphs: [
        {
          el: `Υπεύθυνος για την επεξεργασία δεδομένων στο PioFthina είναι ο ${OWNER_NAME.el} (${OWNER_LOCATION.el}). Επικοινωνία: ${mail}.`,
          en: `The data controller for PioFthina is ${OWNER_NAME.en} (${OWNER_LOCATION.en}). Contact: ${mail}.`,
        },
      ],
    },
    {
      id: 'data',
      icon: X,
      heading: { el: 'Τι δεν μαζεύουμε', en: 'What we do not collect' },
      mark: 'no',
      bullets: [
        { el: 'Δεν έχουμε λογαριασμούς χρηστών ή κωδικούς.', en: 'We have no user accounts or passwords.' },
        { el: 'Δεν έχουμε φόρμες: η επικοινωνία γίνεται από το δικό σου email.', en: 'We have no forms: you write to us from your own email.' },
        { el: 'Δεν βάζουμε cookies, ούτε για στατιστικά ούτε για διαφημίσεις.', en: 'We set no cookies, neither for statistics nor for advertising.' },
        { el: 'Δεν χρησιμοποιούμε Google Analytics, Facebook Pixel ή κάτι παρόμοιο.', en: 'We use no Google Analytics, Facebook Pixel or anything like them.' },
        { el: 'Δεν ζητάμε όνομα, email ή τοποθεσία και δεν πουλάμε στοιχεία σε κανέναν.', en: 'We ask for no name, email or location, and we sell no data to anyone.' },
      ],
    },
    {
      id: 'hosting',
      icon: Server,
      heading: { el: 'Φιλοξενία', en: 'Hosting' },
      paragraphs: [
        {
          el: '**Φιλοξενία (Vercel Inc.)**: κατά την πρόσβαση στον ιστότοπο, ο πάροχος φιλοξενίας καταγράφει τεχνικά δεδομένα, ιδίως τη διεύθυνση IP, τον τύπο του προγράμματος περιήγησης, την ώρα και τη σελίδα που ζητήθηκε, για την παράδοση του περιεχομένου και την ασφάλεια των συστημάτων. Η Vercel δύναται να επεξεργάζεται δεδομένα εκτός ΕΕ βάσει του EU-US Data Privacy Framework ή τυποποιημένων συμβατικών ρητρών. Νομική βάση: έννομο συμφέρον (άρθρο 6 παρ. 1 στ΄ ΓΚΠΔ). Ο ιστότοπος δεν τηρεί δικό του αρχείο επισκέψεων· η διάρκεια τήρησης των δεδομένων από τη Vercel ορίζεται στην [πολιτική απορρήτου της](https://vercel.com/legal/privacy-policy).',
          en: '**Hosting (Vercel Inc.)**: when the website is accessed, the hosting provider records technical data, in particular the IP address, browser type, time and requested page, in order to deliver the content and secure its systems. Vercel may process data outside the EU under the EU-US Data Privacy Framework or standard contractual clauses. Legal basis: legitimate interest (Art. 6(1)(f) GDPR). The website keeps no log of visits of its own; the period for which Vercel retains the data is set out in its [privacy notice](https://vercel.com/legal/privacy-policy).',
        },
        {
          el: 'Οι φωτογραφίες προϊόντων διατίθενται μέσω της διεύθυνσης του ιστότοπου, αλλά αποθηκεύονται στο GitHub Pages (GitHub Inc.). Όταν μια φωτογραφία δεν βρίσκεται στην προσωρινή μνήμη (cache) του παρόχου φιλοξενίας, το αίτημα προωθείται στο GitHub, το οποίο ενδέχεται να καταγράψει τεχνικά στοιχεία του αιτήματος, όπως τη διεύθυνση IP, για λόγους ασφαλείας, και να επεξεργάζεται δεδομένα εκτός ΕΕ με τις εγγυήσεις που προβλέπει η [πολιτική του](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).',
          en: 'Product photographs are delivered through the address of the website but are stored on GitHub Pages (GitHub Inc.). When a photograph is not held in the hosting provider’s cache, the request is forwarded to GitHub, which may record technical details of the request, such as the IP address, for security purposes, and may process data outside the EU under the safeguards provided in its [policy](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).',
        },
      ],
      note: {
        el: 'Οι γραμματοσειρές και τα αρχεία του ιστότοπου φορτώνονται από τη διεύθυνση του ιστότοπου και όχι από τρίτους (Google, καταστήματα). Τα καταστήματα δεν λαμβάνουν πληροφορίες για τις σελίδες που επισκέπτεστε.',
        en: 'The fonts and files of the website are loaded from the address of the website and not from third parties (Google, shops). The shops do not receive information about the pages you visit.',
      },
    },
    {
      id: 'browser',
      icon: Monitor,
      heading: { el: 'Τι αποθηκεύεται στον browser σου', en: 'What is stored in your browser' },
      paragraphs: [
        {
          el: 'Το site αποθηκεύει τις επιλογές σου και τα προϊόντα που άνοιξες στον browser (localStorage), ώστε να τα θυμάται την επόμενη φορά. Τα στοιχεία αυτά **μένουν στη συσκευή σου** και δεν στέλνονται πουθενά:',
          en: 'The site keeps your choices and the products you opened in your browser (localStorage) so it remembers them next time. They **stay on your device** and are not sent anywhere:',
        },
      ],
      // One row per STORED_KEYS key, the key in backticks (tests/unit/myData.test.ts reads this file). A cell's line break (\n) folds the rest of its text under «More» (InfoPage.tsx), so the table scans in one line per key and loses no fact.
      table: {
        head: [{ el: 'Τι', en: 'What' }, { el: 'Τι κρατά', en: 'What it keeps' }, { el: 'Πόσο', en: 'How long' }],
        rows: [
          [{ el: 'Γλώσσα `lang`', en: 'Language `lang`' }, { el: 'Ελληνικά ή αγγλικά.', en: 'Greek or English.' }, keep],
          [{ el: 'Θέμα `theme`', en: 'Theme `theme`' }, { el: 'Το θέμα που διάλεξες: σκούρο, φωτεινό ή όπως η συσκευή σου.', en: 'The theme you chose: dark, light or the same as your device.' }, keep],
          [{ el: 'Τρέχον build `pcBuild`', en: 'Current build `pcBuild`' }, {
          el: 'Τα εξαρτήματα που έχεις διαλέξει στο PC Builder, με τα τεχνικά στοιχεία συμβατότητας (π.χ. socket, μέγεθος, διαστάσεις).\nΕπίσης ο δεύτερος δίσκος, η ποσότητα ανεμιστήρων, τα καταστήματα που διάλεξες, και η χρήση, η ανάλυση και το budget, αν τα όρισες. Ο σύνδεσμος κοινοποίησης ενός build περιέχει μόνο τα εξαρτήματα με τα ονόματά τους, τον δεύτερο δίσκο, την ποσότητα ανεμιστήρων, τα καταστήματα που διάλεξες, τη χρήση, την ανάλυση και το budget, στη διεύθυνση της σελίδας (π.χ. `/builder?v=2&cpu=…`)· όπως κάθε διεύθυνση που ανοίγεις, εμφανίζεται στα αρχεία καταγραφής της φιλοξενίας (Vercel).',
          en: "The parts you picked in the PC Builder, with technical details such as socket, size and dimensions.\nAlso the second drive, the number of fans, the shops you chose, and the use, resolution and budget, if you set them. A build's share link holds only the parts with their names, the second drive, the number of fans, the shops you chose, the use, the resolution and the budget, in the page address (e.g. `/builder?v=2&cpu=…`); like any address you open, it appears in the hosting provider's logs (Vercel).",
          }, keep],
          [{ el: 'Αποθηκευμένα builds `pcBuilds`', en: 'Saved builds `pcBuilds`' }, {
          el: 'Τα builds που αποθηκεύεις με όνομα (έως 30): για καθένα το όνομα, τα εξαρτήματα όπως στο `pcBuild` και η ώρα της τελευταίας αλλαγής, και ποιο είναι ανοιχτό.\nΜένουν μόνο στον browser σου· σβήνονται αν καθαρίσεις τα δεδομένα του site στον browser.',
          en: "The builds you save under a name (up to 30): for each, its name, the parts as in `pcBuild` and the time of the last change, and which one is open.\nThey stay only in your browser; clearing the site's data in your browser deletes them.",
          }, keep],
          [{ el: 'Σύγκριση `pfCompare:v1` (παλιότερο όνομα `bdCompare:v1`)', en: 'Comparison `pfCompare:v1` (earlier name `bdCompare:v1`)' }, {
          el: 'Τα προϊόντα που πρόσθεσες στη σύγκριση (έως 4 ανά κατηγορία, σε έως 3 κατηγορίες) και ποια κατηγορία είναι ανοιχτή· μόνο τα ονόματα-διευθύνσεις των προϊόντων, όχι τιμές.\nΜένουν μόνο στον browser σου· σβήνονται αν καθαρίσεις τα δεδομένα του site στον browser. Ο σύνδεσμος κοινοποίησης μιας σύγκρισης περιέχει μόνο αυτές τις διευθύνσεις προϊόντων, στη διεύθυνση της σελίδας (`/compare?v=1&cat=…&items=…`)· όπως κάθε διεύθυνση που ανοίγεις, εμφανίζεται στα αρχεία καταγραφής της φιλοξενίας (Vercel).',
          en: "The products you added to the comparison (up to 4 per category, in up to 3 categories) and which category is open: only the products' page addresses, not prices.\nThey stay only in your browser; clearing the site's data in your browser deletes them. A comparison's share link holds only those product addresses, in the page address (`/compare?v=1&cat=…&items=…`); like any address you open, it appears in the hosting provider's logs (Vercel).",
          }, keep],
          [{ el: 'Η λίστα μου `pfList:v1`', en: 'My list `pfList:v1`' }, {
          el: 'Η λίστα «Η λίστα μου» (έως 50 προϊόντα): για καθένα η διεύθυνση της σελίδας του (κατηγορία και όνομα-διεύθυνση), η ημερομηνία που το αποθήκευσες και η χαμηλότερη τιμή του εκείνη τη μέρα, ώστε να δείχνουμε πόσο άλλαξε από τότε.\nΜένει μόνο στον browser σου· σβήνεται αν καθαρίσεις τα δεδομένα του site στον browser. Ο σύνδεσμος κοινοποίησης της λίστας περιέχει μόνο τις διευθύνσεις των προϊόντων, στη διεύθυνση της σελίδας (`/list?items=…`)· όπως κάθε διεύθυνση που ανοίγεις, εμφανίζεται στα αρχεία καταγραφής της φιλοξενίας (Vercel). Όποιος ανοίξει τον σύνδεσμο βλέπει τη λίστα μόνο για ανάγνωση και τίποτα δεν αποθηκεύεται στον browser του αν δεν πατήσει «Πρόσθεσέ τα στη λίστα μου».',
          en: "The products behind \"My list\" (up to 50): for each, its page address (category and address name), the date you saved it and its lowest price that day, so we can show how much it changed since.\nIt stays only in your browser; clearing the site's data in your browser deletes it. The list's share link holds only the products' addresses, in the page address (`/list?items=…`); like any address you open, it appears in the hosting provider's logs (Vercel). Whoever opens the link sees the list read-only, and nothing is saved in their browser unless they press \"Add them to my list\".",
          }, keep],
          [{ el: 'Είδες πρόσφατα `pfRecent:v1`', en: 'Recently viewed `pfRecent:v1`' }, {
          el: '«Είδες πρόσφατα» στην αρχική: τα τελευταία 8 προϊόντα που άνοιξες, για καθένα η διεύθυνση της σελίδας του (κατηγορία και όνομα-διεύθυνση), το όνομά του και η ημερομηνία· όχι τιμές.\nΜένει μόνο στον browser σου· το κουμπί «Καθάρισε» στην αρχική το σβήνει, όπως και το καθάρισμα των δεδομένων του site στον browser.',
          en: '"Recently viewed" on the home page: the last 8 products you opened, for each its page address (category and address name), its name and the date; no prices.\nIt stays only in your browser; the "Clear" button on the home page deletes it, as does clearing the site\'s data in your browser.',
          }, keep],
          [{ el: 'Πρόσφατες αναζητήσεις `pfSearches:v1`', en: 'Recent searches `pfSearches:v1`' }, {
          el: '«Πρόσφατα» στο πεδίο αναζήτησης: οι τελευταίες 8 αναζητήσεις που έστειλες από το πεδίο (το κείμενο της αναζήτησης, έως 80 χαρακτήρες).\nΜένει μόνο στον browser σου· το κουμπί «Καθαρισμός» στο πεδίο και το «Διάγραψε τα δεδομένα μου» το σβήνουν, όπως και το καθάρισμα των δεδομένων του site στον browser.',
          en: '"Recent" in the search box: the last 8 searches you submitted from the box (the search text, up to 80 characters).\nIt stays only in your browser; the "Clear" button in the box and "Delete my data" remove it, as does clearing the site\'s data in your browser.',
          }, keep],
        ],
      },
    },
    {
      id: 'statistics',
      icon: Gauge,
      heading: { el: 'Στατιστικά επισκεψιμότητας', en: 'Visitor statistics' },
      paragraphs: [
        {
          el: 'Προς το παρόν δεν χρησιμοποιούνται εργαλεία στατιστικών (analytics). Αν προστεθούν, αυτή η ενότητα θα ενημερωθεί με το εργαλείο, τα δεδομένα που συλλέγει, τη νομική βάση και τον τρόπο συγκατάθεσης, πριν ενεργοποιηθούν.',
          en: 'No analytics tools are used at the moment. If they are added, this section will be updated with the tool, the data it collects, the legal basis and how consent works, before they are switched on.',
        },
      ],
    },
    {
      id: 'links',
      icon: LinkIcon,
      heading: { el: 'Σύνδεσμοι προς πηγές και καταστήματα', en: 'Links to sources and shops' },
      paragraphs: [
        {
          el: 'Οι σύνδεσμοι οδηγούν σε sites τρίτων (Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr και Kotsovolos), που έχουν τις δικές τους πολιτικές απορρήτου και cookies. Δεν παίρνουμε προμήθεια και δεν προσθέτουμε κωδικούς παρακολούθησης στους συνδέσμους.',
          en: 'Links lead to third-party sites (Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr and Kotsovolos), which have their own privacy and cookie policies. We take no commission and add no tracking codes to the links.',
        },
      ],
    },
    {
      id: 'emails',
      icon: Mail,
      heading: { el: 'Επικοινωνία μέσω email', en: 'Communication by email' },
      paragraphs: [
        {
          el: 'Εάν αποστείλετε μήνυμα στη διεύθυνση επικοινωνίας του ιστότοπου, η διεύθυνση ηλεκτρονικού ταχυδρομείου σας και το περιεχόμενο του μηνύματος χρησιμοποιούνται αποκλειστικά για την απάντηση στο αίτημά σας. Το γραμματοκιβώτιο τηρείται σε λογαριασμό Gmail· η Google επεξεργάζεται τα μηνύματα σύμφωνα με τη δική της [Πολιτική απορρήτου](https://policies.google.com/privacy) και ενδέχεται να τα επεξεργάζεται εκτός ΕΕ με τις εγγυήσεις που αυτή προβλέπει. Νομική βάση: έννομο συμφέρον για την απάντηση σε ερώτημα που απευθύνθηκε στον ιστότοπο (άρθρο 6 παρ. 1 στ΄ ΓΚΠΔ). Το μήνυμα διατηρείται όσο απαιτείται για την εξυπηρέτηση του αιτήματος και, στη συνέχεια, για διάστημα έως 12 μηνών, εκτός εάν υφίσταται νομική υποχρέωση διατήρησης· μετά το πέρας του διαστήματος διαγράφεται.',
          en: 'If you send a message to the contact address of the website, your email address and the content of the message are used solely to respond to your request. The mailbox is kept in a Gmail account; Google processes the messages in accordance with its own [Privacy Policy](https://policies.google.com/privacy) and may process them outside the EU under the safeguards that policy provides. Legal basis: legitimate interest in answering an enquiry addressed to the website (Art. 6(1)(f) GDPR). The message is kept for as long as needed to handle the request and thereafter for up to 12 months, unless a legal obligation requires longer retention; after that period it is deleted.',
        },
      ],
    },
    {
      id: 'rights',
      icon: ShieldCheck,
      heading: { el: 'Τα δικαιώματά σου', en: 'Your rights' },
      paragraphs: [
        {
          el: 'Σύμφωνα με τον Γενικό Κανονισμό Προστασίας Δεδομένων (ΓΚΠΔ), έχεις δικαίωμα:',
          en: 'Under the General Data Protection Regulation (GDPR) you have the right to:',
        },
      ],
      bullets: [
        { el: 'πρόσβασης στα δεδομένα σου και διόρθωσής τους,', en: 'access and correct your data,' },
        { el: 'διαγραφής ή περιορισμού της επεξεργασίας,', en: 'have it erased or its processing restricted,' },
        {
          el: 'εναντίωσης στην επεξεργασία που βασίζεται σε έννομο συμφέρον,',
          en: 'object to processing based on legitimate interest,',
        },
        { el: 'φορητότητας των δεδομένων,', en: 'data portability,' },
        {
          el: 'υποβολής καταγγελίας στην [Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα](https://www.dpa.gr).',
          en: 'lodge a complaint with the Greek [Data Protection Authority](https://www.dpa.gr).',
        },
      ],
    },
    {
      id: 'exercise',
      icon: Mail,
      heading: { el: 'Άσκηση δικαιωμάτων', en: 'Using your rights' },
      paragraphs: [
        {
          el: `Το PioFthina δεν συλλέγει προσωπικά δεδομένα των επισκεπτών, με εξαίρεση τα μηνύματα ηλεκτρονικού ταχυδρομείου που αποστέλλονται στον ιστότοπο· τα λοιπά αιτήματα αφορούν κυρίως τα αρχεία καταγραφής του παρόχου φιλοξενίας. Τα αιτήματα απευθύνονται στο ${mail} και απαντώνται εντός ενός μηνός. Τα δεδομένα που είναι αποθηκευμένα στο πρόγραμμα περιήγησης μπορούν να διαγραφούν από τον ίδιο τον χρήστη μέσω των ρυθμίσεων του προγράμματος περιήγησης.`,
          en: `PioFthina does not collect personal data of visitors, except for the emails sent to the website; other requests mostly concern the logs of the hosting provider. Requests are addressed to ${mail} and are answered within one month. Data stored in the browser can be deleted by the user through the settings of the browser.`,
        },
      ],
    },
    {
      id: 'changes',
      icon: History,
      heading: { el: 'Αλλαγές στην πολιτική', en: 'Changes to this policy' },
      paragraphs: [
        {
          el: 'Αν η πολιτική αλλάξει, η νέα εκδοχή θα δημοσιεύεται εδώ, με νέα ημερομηνία στην κορυφή της σελίδας.',
          en: 'If this policy changes, the new version will be published here, with a new date at the top of the page.',
        },
      ],
    },
  ],
  side: contactSide(
    { el: 'Έχεις ερώτηση;', en: 'Have a question?' },
    { el: 'Γράψε μας για ό,τι αφορά τα δεδομένα σου.', en: 'Write to us about anything to do with your data.' },
    PAGE.contact.title,
  ),
};

/** «Last updated: 28 November 2026» (the hero line of Privacy and Terms). */
export const updatedOn = (lang: Lang, iso: string) =>
  `${lang === 'el' ? 'Τελευταία ενημέρωση' : 'Last updated'}: ${new Date(iso).toLocaleDateString(lang === 'el' ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`;

/** The privacy page's hero line (board meta): the date of this text and who is responsible for it. */
export const PRIVACY_META = (lang: Lang) => `${updatedOn(lang, PRIVACY_UPDATED)} · ${lang === 'el' ? 'Υπεύθυνος' : 'Controller'}: ${OWNER_NAME[lang]}`;

/** The terms page's hero line: the date of this text. */
export const TERMS_META = (lang: Lang) => updatedOn(lang, TERMS_UPDATED);

/** Terms of use (G1). Short on purpose: the four points of the brief and nothing more; the owner approves the wording. */
export const TERMS: InfoPageContent = {
  sections: [
    {
      id: 'prices',
      icon: Tag,
      heading: { el: 'Οι τιμές', en: 'Prices' },
      paragraphs: [
        {
          el: 'Οι τιμές και τα στοιχεία που δείχνουμε είναι ενδεικτικά και δίνονται χωρίς εγγύηση: μπορεί να έχουν αλλάξει από την τελευταία ενημέρωση ή να περιέχουν λάθη. Δες [πώς βγαίνουν οι τιμές](/how-prices). Αν δεις λάθος, [πες μας](/contact).',
          en: 'The prices and details we show are indicative and given with no guarantee: they may have changed since the last update or contain mistakes. See [how prices work](/how-prices). If you spot a mistake, [tell us](/contact).',
        },
      ],
    },
    {
      id: 'purchase',
      icon: ShoppingCart,
      heading: { el: 'Η αγορά', en: 'Buying' },
      paragraphs: [
        {
          el: 'Δεν πουλάμε προϊόντα. Η αγορά γίνεται στο κατάστημα, με την τιμή και τους όρους του καταστήματος. Πριν αγοράσεις, έλεγξε την τιμή, τα μεταφορικά και τη διαθεσιμότητα στο κατάστημα.',
          en: 'We do not sell products. The purchase happens at the shop, at the shop’s own price and on its own terms. Before you buy, check the price, the shipping and the availability at the shop.',
        },
      ],
    },
    {
      id: 'license',
      icon: Scale,
      heading: { el: 'Άδεια του κώδικα', en: 'Code license' },
      paragraphs: [
        {
          el: `Ο κώδικας του PioFthina είναι διαθέσιμος στο [GitHub](${REPO_URL}) με την άδεια PolyForm Noncommercial 1.0.0: μπορείς να τον διαβάσεις και να τον χρησιμοποιήσεις για μη εμπορικούς σκοπούς. Για εμπορική χρήση χρειάζεται η άδεια του δημιουργού.`,
          en: `The PioFthina code is available on [GitHub](${REPO_URL}) under the PolyForm Noncommercial 1.0.0 license: you may read it and use it for non-commercial purposes. Commercial use needs the creator's permission.`,
        },
      ],
    },
    {
      id: 'trademarks',
      icon: ShieldCheck,
      heading: { el: 'Εμπορικά σήματα', en: 'Trademarks' },
      paragraphs: [
        {
          el: 'Τα ονόματα, τα εμπορικά σήματα και οι φωτογραφίες των προϊόντων ανήκουν στους κατόχους τους. Το PioFthina δεν σχετίζεται με κανένα κατάστημα, πηγή τιμών ή κατασκευαστή.',
          en: 'Names, trademarks and product photos belong to their owners. PioFthina is not affiliated with any shop, price source or manufacturer.',
        },
        {
          el: 'Για τα δεδομένα σου δες την [Πολιτική απορρήτου](/privacy)· για οτιδήποτε άλλο, την [Επικοινωνία](/contact).',
          en: 'For your data see the [Privacy policy](/privacy); for anything else, see [Contact](/contact).',
        },
      ],
    },
  ],
};
