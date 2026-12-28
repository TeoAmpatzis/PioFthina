// Text of the About, How prices, Contact, Privacy and Terms pages, in Greek and English (rendered by InfoPage.tsx).
// Paragraphs may contain [links](https://…) and **bold**; everything else is plain text.
// The rules «Πώς βγαίνουν οι τιμές» explains are never retyped here: the UI's own texts and numbers are imported, so the page and
// the screens cannot disagree (tests/unit/infoPages.test.ts, tests/e2e/static-pages.spec.ts).

import { Bug, Cpu, Database, Gauge, Heart, History, Info, Link as LinkIcon, Mail, Monitor, Receipt, Scale, Server, ShieldCheck, ShoppingCart, Tag, TrendingDown, TriangleAlert, User, X, type LucideIcon } from 'lucide-react';
import { PRODUCT } from '../components/product/productStrings';
import { CONFIRMED_MIN_DAYS, DEAL_THRESHOLD, HOME_MAX_DROP, HOME_MIN_SAVING, LOWEST_MARGIN, LOWEST_MIN_DAYS, MIN_POINTS, MIN_SHOPS, NEXT_OFFER_MAX, REFERENCE_DAYS, USUAL_HIGH } from '../lib/deals';
import type { Lang, Text } from '../lib/i18n';
import { MEDIAN_DAYS, MEDIAN_MIN_POINTS } from '../lib/priceSummary';
import { CONTACT_EMAIL, OWNER_LOCATION, OWNER_NAME, PRIVACY_UPDATED, REPO_URL, TERMS_UPDATED } from '../lib/site';
import { PEER_LOW } from '../lib/sanity';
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
// The one statement of the update frequency: the scrape workflows' gate (5 h, woken every 2 h) lets at most 4 runs a day through; measured about 3.
const updates = { el: 'περίπου 3 φορές τη μέρα (συνήθως κάθε 6–10 ώρες)', en: 'about 3 times a day (usually every 6–10 hours)' };
const keep = { el: 'μέχρι τη διαγραφή του από τον χρήστη', en: 'until deleted by the user' };
const contactSide = (title: Text, text: Text, link: Text) => ({ title, text, link, href: '/contact' });

export const HOW_PRICES: InfoPageContent = {
  sections: [
    {
      id: 'sources',
      icon: Database,
      heading: { el: `Οι ${SOURCE_NAMES.length} πηγές`, en: `The ${SOURCE_NAMES.length} sources` },
      paragraphs: [
        {
          el: 'Διαβάζονται οι δημόσιες σελίδες των ιστοτόπων αυτών. Κάθε γραμμή στις τιμές δείχνει τη χαμηλότερη τιμή που διαθέτει η πηγή για το προϊόν και, όπου η πηγή το παρέχει, πόσα καταστήματα το πωλούν εκεί.',
          en: 'The public pages of these websites are read. Each line in the prices shows the lowest price the source holds for the product and, where the source provides it, how many shops sell it there.',
        },
      ],
      table: {
        head: [{ el: 'Πηγή', en: 'Source' }, { el: 'Είδος', en: 'Type' }, { el: 'Ενημέρωση', en: 'Updated' }],
        rows: [
          ['[Skroutz](https://www.skroutz.gr)', compareSite, updates],
          ['[BestPrice](https://www.bestprice.gr)', compareSite, updates],
          ['[Shopflix](https://shopflix.gr)', 'marketplace', updates],
          ['[e-shop.gr](https://www.e-shop.gr)', { el: 'κατάστημα', en: 'shop' }, updates],
          ['[Plaisio](https://www.plaisio.gr)', { el: 'κατάστημα', en: 'shop' }, updates],
          ['[PowerPC.gr](https://powerpc.gr)', { el: 'κατάστημα', en: 'shop' }, updates],
          ['[Kotsovolos](https://www.kotsovolos.gr)', { el: 'κατάστημα (laptops)', en: 'shop (laptops)' }, updates],
        ].map((r) => r.map((c) => (typeof c === 'string' ? { el: c, en: c } : c))),
      },
    },
    {
      id: 'big-price',
      icon: Receipt,
      heading: { el: 'Η μεγάλη τιμή', en: 'The big price' },
      paragraphs: [
        {
          el: 'Η μεγάλη τιμή είναι η τιμή προϊόντος του καταστήματος με τη χαμηλότερη προσφορά. Οι τιμές περιλαμβάνουν ΦΠΑ. Ο πίνακας των τιμών ταξινομείται με βάση την τιμή προϊόντος, ώστε η πρώτη γραμμή να συμφωνεί πάντοτε με τη μεγάλη τιμή.',
          en: 'The big price is the product price of the shop with the lowest offer. Prices include VAT. The table of prices is sorted by product price, so that its first row always agrees with the big price.',
        },
      ],
      bullets: [
        {
          el: `Όταν τα μεταφορικά του καταστήματος είναι γνωστά, η μεγάλη τιμή είναι η «${PRICE.finalPrice.el}» (τιμή προϊόντος + μεταφορικά). Από κάτω εμφανίζονται χωριστά η τιμή προϊόντος και τα μεταφορικά· όταν η μεταφορά είναι δωρεάν, αναγράφεται μόνο αυτό.`,
          en: `When the shipping of that offer is known, the big price is the "${PRICE.finalPrice.en}" (product price + shipping). Below it the product price and the shipping are shown separately; when shipping is free, only that is stated.`,
        },
        {
          el: `Όταν δεν είναι γνωστά, εμφανίζεται η τιμή προϊόντος με «${PRICE.plusShipping.el}». Δεν αναγράφεται τίμημα άλλου καταστήματος: κάθε ποσό που εμφανίζεται ανήκει στο ίδιο κατάστημα.`,
          en: `When it is not known, the product price is shown with "${PRICE.plusShipping.en}". The total of another shop is never stated: every amount shown belongs to the same offer.`,
        },
        {
          el: 'Τα άγνωστα μεταφορικά δεν σημαίνουν δωρεάν μεταφορά. Τα μεταφορικά ελέγχονται για τις χαμηλότερες τιμές κάθε προϊόντος και, όπου δεν είναι γνωστά, αναγράφεται σχετικά. Για το e-shop.gr και το Πλαίσιο ισχύουν οι χρεώσεις που δημοσιεύουν: δωρεάν από 90 € και 85 € αντίστοιχα, αλλιώς 3,50 € και 3 €· για κουτιά κάτω από αυτά τα ποσά θεωρούνται άγνωστα. Σε δυσπρόσιτες περιοχές, εκτός του δικτύου διανομής τους ή για ογκώδη προϊόντα η χρέωση μπορεί να είναι μεγαλύτερη.',
          en: 'Unknown shipping does not mean free shipping. Shipping is checked for the lowest offers of each product and, where it is not known, this is stated. For e-shop.gr and Plaisio the charges they publish are used: free from €90 and €85 respectively, otherwise €3.50 and €3; for cases below those amounts it is treated as unknown. In remote areas, outside their delivery network or for bulky products the charge can be higher.',
        },
        {
          el: 'Η ταξινόμηση «Φθηνότερα», το φίλτρο τιμής και ο ρυθμιστής τιμής των κατηγοριών ακολουθούν όλα τη μεγάλη τιμή της κάρτας: με τα μεταφορικά όπου είναι γνωστά, αλλιώς την τιμή προϊόντος («+ μεταφορικά»). Όπου τα μεταφορικά δεν είναι γνωστά, το τελικό ποσό στο κατάστημα μπορεί να είναι υψηλότερο.',
          en: 'The "Cheapest" sort, the price filter and the price slider of the categories all follow the big price of the card: with shipping where it is known, otherwise the product price ("+ shipping"). Where shipping is not known, the final amount at the shop can be higher.',
        },
        { el: 'Πριν από την αγορά, το τελικό ποσό και η διαθεσιμότητα πρέπει να επιβεβαιώνονται στο κατάστημα.', en: 'Before purchase, the final amount and the availability should be confirmed at the shop.' },
      ],
    },
    {
      id: 'usual',
      icon: TrendingDown,
      heading: { el: 'Συνηθισμένη τιμή', en: 'Usual price' },
      paragraphs: [
        {
          el: `Στη σελίδα προϊόντος η τιμή συγκρίνεται με τη συνηθισμένη τιμή των τελευταίων ${MEDIAN_DAYS} ημερών, δηλαδή τη διάμεσο των ημερήσιων χαμηλότερων τιμών, χωρίς μεταφορικά και χωρίς τιμές που αποτελούν προφανή σφάλματα των πηγών. Όταν το προϊόν παρακολουθείται από τον ιστότοπο λιγότερο από ${CONFIRMED_MIN_DAYS} ημέρες ή υπάρχουν λιγότερες από ${MEDIAN_MIN_POINTS} ημέρες στοιχείων, αναγράφεται από πότε παρακολουθείται. Παράδειγμα: «${usualBelow.el}».`,
          en: `On the product page the price is compared with the usual price of the last ${MEDIAN_DAYS} days, that is, the median of the daily lowest prices, without shipping and without prices that are obvious errors of the sources. Where the product has been tracked by the website for less than ${CONFIRMED_MIN_DAYS} days, or there are fewer than ${MEDIAN_MIN_POINTS} days of data, the date from which it is tracked is stated. Example: "${usualBelow.en}".`,
        },
        {
          el: 'Το ιστορικό αφορά οικογένειες μοντέλων και όχι αναγκαστικά ένα συγκεκριμένο προϊόν.',
          en: 'The history relates to model families and not necessarily to one specific product.',
        },
      ],
    },
    {
      id: 'deals',
      icon: Tag,
      heading: { el: 'Προσφορές', en: 'Deals' },
      paragraphs: [
        {
          el: 'Η προσφορά προκύπτει από το ιστορικό τιμών που τηρείται και όχι από τις ετικέτες των καταστημάτων. Υπάρχουν δύο σήματα:',
          en: 'A deal results from the price history that is kept and not from the shops\' own labels. There are two badges:',
        },
      ],
      bullets: [
        {
          el: `**${DEAL_NAME.confirmed.el}**: ${DEAL.confirmedHelp.el} Συγκεκριμένα, η τιμή είναι τουλάχιστον ${percent(DEAL_THRESHOLD)} κάτω από τη διάμεσο των ημερήσιων χαμηλότερων τιμών των ${REFERENCE_DAYS} προηγούμενων ημερών (χωρίς τη σημερινή και χωρίς τιμές που αποτελούν προφανή σφάλματα των πηγών) και υπάρχουν τουλάχιστον ${MIN_POINTS} ημέρες στοιχείων στο διάστημα αυτό. Πρέπει επίσης μια δεύτερη προσφορά να κοστίζει το πολύ ${percent(NEXT_OFFER_MAX - 1)} περισσότερο· αλλιώς η πτώση εμφανίζεται ως «${DEAL_NAME.alone.el}». Δεν χαρακτηρίζεται ως τέτοια όταν η πτώση υπερβαίνει το ${HOME_MAX_DROP}% (συνήθως πρόκειται για εσφαλμένη καταχώριση), όταν το προϊόν πωλείται από λιγότερες από ${MIN_SHOPS} πηγές ή όταν παρακολουθείται από τον ιστότοπο λιγότερο από ${CONFIRMED_MIN_DAYS} ημέρες.`,
          en: `**${DEAL_NAME.confirmed.en}**: ${DEAL.confirmedHelp.en} Specifically, the price is at least ${percent(DEAL_THRESHOLD)} below the median of the daily lowest prices of the previous ${REFERENCE_DAYS} days (not counting today or prices that are obvious errors of the sources) and we have at least ${MIN_POINTS} days of data in that window. A second offer must also cost at most ${percent(NEXT_OFFER_MAX - 1)} more; otherwise the drop is shown as "${DEAL_NAME.alone.en}". It is not designated as such when the drop exceeds ${HOME_MAX_DROP}% (usually an erroneous listing), when fewer than ${MIN_SHOPS} sources sell the product, or when the product has been tracked by the website for less than ${CONFIRMED_MIN_DAYS} days.`,
        },
        {
          el: `**${DEAL_NAME.declared.el}**: εμφανίζεται η έκπτωση που αναγράφει η ίδια η πηγή στη χαμηλότερη τιμή του προϊόντος. Παράδειγμα: «${declared.el}» Όταν ισχύουν και τα δύο, εμφανίζεται η «${DEAL_NAME.confirmed.el}».`,
          en: `**${DEAL_NAME.declared.en}**: the discount stated by the source itself on the product's lowest offer is shown. Example: "${declared.en}" Where both apply, "${DEAL_NAME.confirmed.en}" is shown.`,
        },
        {
          el: `Πτώση πάνω από ${HOME_MAX_DROP}% δεν εμφανίζεται πουθενά: συνήθως πρόκειται για εσφαλμένη καταχώριση. Στην αρχική και στη σελίδα «Προσφορές» μια «${DEAL_NAME.confirmed.el}» περιλαμβάνεται μόνο όταν αφορά εξάρτημα της προεπιλεγμένης προβολής της κατηγορίας (όχι workstation, server ή NAS). Η ένδειξη «${DEAL_NAME.alone.el}» δεν εμφανίζεται στην αρχική· στις «Προσφορές» περιλαμβάνεται για τα ίδια εξαρτήματα, όσο κι αν απέχει η επόμενη τιμή, και έχει δική της επιλογή στο φίλτρο «Είδος». Στις «Προσφορές» και στην αρχική δεν εμφανίζονται πτώσεις με όφελος κάτω από ${HOME_MIN_SAVING} €.`,
          en: `A drop above ${HOME_MAX_DROP}% is not shown anywhere: it is usually an erroneous listing. On the home page and the Deals page a "${DEAL_NAME.confirmed.en}" deal is included only when it concerns a part of the category's default view (not workstation, server or NAS). "${DEAL_NAME.alone.en}" is not shown on the home page; the Deals page includes it for the same parts, however far the next price is, and it has its own choice in the "Kind" filter. Drops that save under €${HOME_MIN_SAVING} are not shown on the Deals page or the home page.`,
        },
      ],
    },
    {
      id: 'lowest',
      icon: History,
      heading: DEAL.low,
      paragraphs: [
        {
          el: `Ο κανόνας είναι ένας για όλες τις σελίδες: η ετικέτα «${DEAL.low.el}» (στις «Προσφορές» σύντομα «${DEAL.lowShort.el}») σημαίνει ότι η τιμή είναι χαμηλότερη από κάθε προηγούμενη τιμή που ξέρουμε (την καταγεγραμμένη από τον ιστότοπο και, όπου υπάρχει, του Skroutz για το μοντέλο), τουλάχιστον ${percent(LOWEST_MARGIN)} κάτω από τη συνηθισμένη τιμή των ${REFERENCE_DAYS} ημερών, και ότι υπάρχει ιστορικό τουλάχιστον ${LOWEST_MIN_DAYS} ημερών.`,
          en: `One rule applies on every page: the "${DEAL.low.en}" label ("${DEAL.lowShort.en}" for short on the Deals page) means the price is lower than every earlier price known (the one recorded by the website and, where there is one, Skroutz's for the model), at least ${percent(LOWEST_MARGIN)} below the usual price of ${REFERENCE_DAYS} days, and that there are at least ${LOWEST_MIN_DAYS} days of history.`,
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
          el: "Τα επίπεδα απόδοσης (1–10) επεξεργαστών και καρτών γραφικών αποτελούν ομαδοποίηση του ιστότοπου, με βάση τις δημοσιευμένες κατατάξεις των Tom's Hardware ([επεξεργαστές](https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html), [κάρτες γραφικών](https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html)), PC Games Hardware ([επεξεργαστές](https://www.pcgameshardware.de/CPU-CPU-154106/Tests/Rangliste-Bestenliste-1143392/2/), [κάρτες γραφικών](https://www.pcgameshardware.de/Grafikkarten-Grafikkarte-97980/Specials/Rangliste-GPU-Grafikchip-Benchmark-1174201/)) και ComputerBase ([επεξεργαστές](https://www.computerbase.de/artikel/prozessoren/rangliste.89909/), [κάρτες γραφικών](https://www.computerbase.de/artikel/grafikkarten/rangliste.2487/)), και, για επεξεργαστές που λείπουν από αυτές, τις δοκιμές μεμονωμένων επεξεργαστών των PC Games Hardware και ComputerBase. Ένας επεξεργαστής F ή KF παίρνει το επίπεδο του ίδιου μοντέλου χωρίς F μόνο όταν οι πίνακες χαρακτηριστικών της αγγλικής Wikipedia ([Intel Core](https://en.wikipedia.org/wiki/List_of_Intel_Core_processors), [Arrow Lake](https://en.wikipedia.org/wiki/Arrow_Lake_%28microprocessor%29)) δείχνουν ίδιους πυρήνες, νήματα, συχνότητες και cache· τα στοιχεία αυτά της Wikipedia διατίθενται με την άδεια [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).",
          en: "The performance tiers (1–10) of processors and graphics cards are a grouping made by the website, based on the published rankings of Tom's Hardware ([processors](https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html), [graphics cards](https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html)), PC Games Hardware ([processors](https://www.pcgameshardware.de/CPU-CPU-154106/Tests/Rangliste-Bestenliste-1143392/2/), [graphics cards](https://www.pcgameshardware.de/Grafikkarten-Grafikkarte-97980/Specials/Rangliste-GPU-Grafikchip-Benchmark-1174201/)) and ComputerBase ([processors](https://www.computerbase.de/artikel/prozessoren/rangliste.89909/), [graphics cards](https://www.computerbase.de/artikel/grafikkarten/rangliste.2487/)), and, for processors those rankings lack, on single-processor reviews by PC Games Hardware and ComputerBase. An F or KF processor takes the tier of the same model without the F only when English Wikipedia's specification tables ([Intel Core](https://en.wikipedia.org/wiki/List_of_Intel_Core_processors), [Arrow Lake](https://en.wikipedia.org/wiki/Arrow_Lake_%28microprocessor%29)) show the same cores, threads, clock speeds and cache; that Wikipedia data is available under the [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license.",
        },
      ],
    },
    {
      id: 'ranking',
      icon: TrendingDown,
      heading: { el: 'Πώς ταξινομούνται τα προϊόντα', en: 'How products are sorted' },
      paragraphs: [
        {
          el: 'Η προεπιλεγμένη ταξινόμηση «Προτεινόμενα» βασίζεται σε τέσσερα κριτήρια, με διαφορετικό βάρος ανά κατηγορία: τη δημοφιλία (πόσα καταστήματα και πόσες πηγές πουλούν το προϊόν), τη σύγχρονη γενιά ή πλατφόρμα (π.χ. DDR5, AM5, RTX 50), το κατά πόσο η τιμή βρίσκεται σε λογικό εύρος για την κατηγορία και, όπου μπορεί να μετρηθεί, την αξία για τα χρήματα. Μια επιβεβαιωμένη προσφορά προσθέτει ένα μικρό πλεονέκτημα. Τα προϊόντα workstation και server εμφανίζονται μετά τα υπόλοιπα.',
          en: 'The default sort order, “Recommended”, rests on four criteria, weighted differently in each category: popularity (how many shops and sources sell the product), current generation or platform (e.g. DDR5, AM5, RTX 50), whether the price lies within a sensible range for the category and, where it can be measured, value for money. A confirmed deal adds a small advantage. Workstation and server products appear after the rest.',
        },
        {
          el: 'Η σειρά δεν επηρεάζεται από εμπορική σχέση, χρηματοδότηση ή αμοιβή κανενός καταστήματος ή κατασκευαστή. Οι υπόλοιπες επιλογές ταξινόμησης (π.χ. χαμηλότερη τιμή) εφαρμόζουν αποκλειστικά το κριτήριο που αναγράφουν· στην «Αξία για τα λεφτά» αυτό διαφέρει ανά κατηγορία (π.χ. στις RAM GB ανά ευρώ, με βάρος στην ταχύτητα και στη γενιά) και γράφεται στο μενού της ταξινόμησης.',
          en: 'The order is not affected by any commercial relationship, funding or payment from any shop or manufacturer. The other sort options (e.g. lowest price) apply only the criterion they state; for “Value for money” it differs by category (e.g. for RAM, GB per euro weighted by speed and generation) and is written in the sort menu.',
        },
      ],
    },
    {
      id: 'limits',
      icon: TriangleAlert,
      heading: { el: 'Περιορισμοί και αποποίηση εγγυήσεων', en: 'Limitations and disclaimer' },
      mark: 'dot',
      bullets: [
        {
          el: 'Η τιμή ενδέχεται να έχει μεταβληθεί μετά την τελευταία ενημέρωση και μια αποτυχημένη συλλογή ενδέχεται να αφήσει παλαιότερα στοιχεία. Η τελική τιμή είναι αυτή που ορίζει το κατάστημα. Οι ώρες ενημέρωσης κάθε πηγής εμφανίζονται στο κάτω μέρος κάθε σελίδας.',
          en: 'The price may have changed since the last update, and a failed collection may leave older data. The final price is the one set by the shop. The update times of each source are shown at the bottom of every page.',
        },
        { el: 'Η άμεση διαθεσιμότητα ενός προϊόντος δεν είναι πάντοτε γνωστή.', en: 'The immediate availability of a product is not always known.' },
        {
          el: `Μια οικογένεια μοντέλων μπορεί να περιλαμβάνει διαφορετικές εκδόσεις· παρόμοιες ονομασίες δεν αποδεικνύουν ότι πρόκειται για το ίδιο προϊόν. Σε περίπτωση εσφαλμένης ενοποίησης δύο προϊόντων, μπορείτε να ενημερώσετε στο ${mail}.`,
          en: `A model family may include different variants; similar names do not prove that products are identical. In case of an erroneous matching of two products, this may be reported to the website at ${mail}.`,
        },
        {
          el: 'Τα χαρακτηριστικά προέρχονται από τις πηγές και τους κατασκευαστές· όσα λείπουν παραμένουν άγνωστα. Ο PC Builder διακρίνει την επιβεβαιωμένη συμβατότητα, τις εκτιμήσεις, τα μη επαληθευμένα στοιχεία και την ασυμβατότητα. Η κατανάλωση ισχύος αποτελεί εκτίμηση.',
          en: 'Specifications come from the sources and manufacturers; missing values remain unknown. The PC Builder distinguishes verified fit, estimates, unverified data and incompatibility. Power consumption is an estimate.',
        },
      ],
    },
    {
      id: 'changes',
      icon: Info,
      heading: { el: 'Αλλαγές μεθόδου', en: 'Method changes' },
      paragraphs: [
        {
          el: 'Όταν μεταβάλλεται ο τρόπος διαμόρφωσης μιας τιμής ή ενός σήματος (όριο προσφοράς, κανόνας συμβατότητας), η αλλαγή καταγράφεται εδώ με ημερομηνία. Η πιο πρόσφατη αλλαγή εμφανίζεται πρώτη.',
          en: 'When the way a price or a badge is worked out changes (the deal threshold, a compatibility rule), the change is recorded here with its date. The newest change comes first.',
        },
      ],
      mark: 'dot',
      bullets: [
        {
          el: `2026-12-28: σε μοντέλα με δύο ή τρεις τιμές, μια τιμή που απέχει πολύ και από τις άλλες και από το ιστορικό του μοντέλου εμφανίζεται χωριστά με την ένδειξη «${DEAL.unusual.el}». Αν ένα μοντέλο με έως τρεις τιμές έχει χαμηλότερη τιμή κάτω από το ${percent(PEER_LOW)} της συνηθισμένης και δεν την επιβεβαιώνει άλλη πηγή, παίρνει την ίδια ένδειξη και δεν μετρά ως προσφορά ή νέο χαμηλό. Όταν τα καταστήματα δίνουν άλλη ισχύ για το ίδιο τροφοδοτικό, ο PC Builder υπολογίζει με τη μικρότερη.`,
          en: `2026-12-28: for models with two or three prices, a price far from both the others and the model's own history is shown apart, marked "${DEAL.unusual.en}". When the lowest price of a model with up to three prices is under ${percent(PEER_LOW)} of its usual one and no other source confirms it, it gets the same mark and counts neither as a deal nor as a new low. When shops state different power for the same power supply, the PC Builder counts the lowest.`,
        },
        {
          el: `2026-12-28: η ετικέτα «${DEAL.low.el}» βγαίνει με τον ίδιο κανόνα σε όλες τις σελίδες, και στη σελίδα προϊόντος. Το φίλτρο και ο ρυθμιστής τιμής μετρούν το ίδιο ποσό με την κάρτα, με τα μεταφορικά όπου είναι γνωστά.`,
          en: `2026-12-28: the "${DEAL.low.en}" label follows one rule on every page, the product page included. The price filter and slider count the same amount as the card, with shipping where it is known.`,
        },
        {
          el: `2026-12-27: μια πτώση με «${DEAL_NAME.alone.el}» μένει στις «Προσφορές» και όταν η επόμενη τιμή ξεπερνά το διπλάσιο. Οι ύποπτες τιμές, που πριν παραλείπονταν, εμφανίζονται στη σελίδα του προϊόντος με την ένδειξη «${DEAL.unusual.el}».`,
          en: `2026-12-27: a drop marked "${DEAL_NAME.alone.en}" stays on the Deals page also when the next price is more than double. Suspect prices, left out before, are shown on the product page marked "${DEAL.unusual.en}".`,
        },
        {
          el: `2026-12-26: η «${DEAL_NAME.confirmed.el}» απαιτεί και δεύτερη προσφορά έως ${percent(NEXT_OFFER_MAX - 1)} ακριβότερη. Τιμή πάνω από ${USUAL_HIGH} φορές τη συνηθισμένη επισημαίνεται ως «${DEAL.high.el}».`,
          en: `2026-12-26: "${DEAL_NAME.confirmed.en}" also needs a second offer at most ${percent(NEXT_OFFER_MAX - 1)} dearer. A price over ${USUAL_HIGH} times the usual one is marked "${DEAL.high.en}".`,
        },
        {
          el: '2026-12-05: ένας κανόνας φρεσκάδας για κάθε πηγή (κεντρική, υποσέλιδο, «Προσφορές», PC Builder): η ηλικία μιας πηγής είναι η παλαιότερη ανάγνωσή της σε όλες τις κατηγορίες.',
          en: '2026-12-05: one freshness rule for every source (home, footer, Deals, PC Builder): the age of a source is its oldest read across the categories.',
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
    { el: 'Εντοπίστηκε λανθασμένη τιμή;', en: 'Has an incorrect price been found?' },
    { el: 'Τα καταστήματα μεταβάλλουν συχνά τις τιμές τους. Η αναφορά εξετάζεται και ελέγχεται.', en: 'Shops change their prices frequently. A report is examined and checked.' },
    { el: 'Επικοινωνία', en: 'Contact' },
  ),
};

export const ABOUT: InfoPageContent = {
  sections: [
    {
      id: 'what',
      icon: Info,
      heading: { el: 'Αντικείμενο', en: 'Purpose' },
      paragraphs: [
        {
          el: 'Το PioFthina συγκεντρώνει τις τιμές εξαρτημάτων υπολογιστή και περιφερειακών από ελληνικά καταστήματα και υπηρεσίες σύγκρισης τιμών. Για κάθε προϊόν παρουσιάζει τη χαμηλότερη τιμή, τα μεταφορικά όπου είναι γνωστά, τις προσφορές και την εξέλιξη της τιμής στον χρόνο.',
          en: 'PioFthina collects the prices of computer parts and peripherals from Greek shops and price-comparison services. For each product it presents the lowest price, the shipping costs where known, the deals and the development of the price over time.',
        },
        {
          el: 'Περιλαμβάνει επίσης εργαλείο συναρμολόγησης υπολογιστή (PC Builder), το οποίο ελέγχει τη συμβατότητα των εξαρτημάτων με βάση τα χαρακτηριστικά που δηλώνουν τα καταστήματα και οι κατασκευαστές. Ο έλεγχος έχει ενημερωτικό χαρακτήρα (βλ. [Όροι χρήσης](/terms)).',
          en: 'It also includes a PC assembly tool (PC Builder) that checks the compatibility of components on the basis of the specifications stated by the shops and manufacturers. The check is for information only (see the [Terms of use](/terms)).',
        },
      ],
    },
    {
      id: 'how',
      icon: Database,
      heading: { el: 'Τρόπος λειτουργίας', en: 'How it works' },
      cards: [
        {
          k: '1',
          title: { el: 'Συλλογή τιμών', en: 'Collection of prices' },
          text: {
            el: 'Σε τακτά διαστήματα διαβάζονται οι δημόσιες λίστες τιμών από 7 πηγές: [Skroutz](https://www.skroutz.gr), [BestPrice](https://www.bestprice.gr), [Shopflix](https://shopflix.gr), [e-shop.gr](https://www.e-shop.gr), [Plaisio](https://www.plaisio.gr), [PowerPC.gr](https://powerpc.gr) και [Kotsovolos](https://www.kotsovolos.gr) (laptops).',
            en: 'At regular intervals the public price lists of 7 sources are read: [Skroutz](https://www.skroutz.gr), [BestPrice](https://www.bestprice.gr), [Shopflix](https://shopflix.gr), [e-shop.gr](https://www.e-shop.gr), [Plaisio](https://www.plaisio.gr), [PowerPC.gr](https://powerpc.gr) and [Kotsovolos](https://www.kotsovolos.gr) (laptops).',
          },
        },
        {
          k: '2',
          title: { el: 'Ενοποίηση προϊόντων', en: 'Matching of products' },
          text: { el: 'Το ίδιο προϊόν φέρει διαφορετική ονομασία σε κάθε κατάστημα· οι αντίστοιχες καταχωρίσεις ενοποιούνται σε ένα προϊόν.', en: 'The same product bears a different name in each shop; the corresponding listings are matched into one product.' },
        },
        {
          k: '3',
          title: { el: 'Παρουσίαση της χαμηλότερης τιμής', en: 'Presentation of the lowest price' },
          text: { el: 'Παρουσιάζεται η χαμηλότερη τιμή, με τα μεταφορικά όπου είναι γνωστά. Βλ. [Πώς βγαίνουν οι τιμές](/how-prices).', en: 'The lowest price is presented, with the shipping costs where known. See [How prices work](/how-prices).' },
        },
      ],
    },
    {
      id: 'promises',
      icon: Heart,
      heading: { el: 'Αρχές λειτουργίας', en: 'Operating principles' },
      bullets: [
        { el: '**Δωρεάν, χωρίς λογαριασμό.** Η χρήση δεν απαιτεί εγγραφή ούτε παροχή στοιχείων.', en: '**Free, no account.** Use does not require registration or the provision of any details.' },
        { el: `**${PRODUCT.history.el}.** Για κάθε προϊόν εμφανίζεται η εξέλιξη της τιμής του από τη στιγμή που παρακολουθείται.`, en: `**${PRODUCT.history.en}.** For every product the development of its price is shown from the moment it is tracked.` },
        {
          el: '**Καμία προμήθεια από καταστήματα.** Οι σύνδεσμοι προς τα καταστήματα δεν είναι διαφημιστικοί (affiliate) και η σειρά των τιμών δεν επηρεάζεται από πληρωμή.',
          en: '**No commission from shops.** Links to shops are not affiliate links and the order of prices is not influenced by payment.',
        },
        {
          el: '**Σαφής αναφορά των άγνωστων στοιχείων.** Για παράδειγμα, τα άγνωστα μεταφορικά δεν εμφανίζονται ως μηδενικά.',
          en: '**Clear indication of unknown data.** For example, unknown shipping costs are never shown as zero.',
        },
      ],
    },
    {
      id: 'independence',
      icon: ShieldCheck,
      heading: { el: 'Ανεξαρτησία', en: 'Independence' },
      paragraphs: [
        {
          el: 'Το PioFthina **δεν συνδέεται** με τα Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr και Kotsovolos, ούτε με κάποιον κατασκευαστή ή κατάστημα, και δεν χρηματοδοτείται από αυτούς. Τα εμπορικά σήματα ανήκουν στους αντίστοιχους δικαιούχους.',
          en: 'PioFthina is **not affiliated** with Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr or Kotsovolos, nor with any manufacturer or shop, and is not funded by them. Trademarks belong to their respective holders.',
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
          en: `The product photographs shown on the website come from publicly accessible pages of shops and price-comparison services and are used solely to identify the products. The rights in the photographs belong to their respective holders (manufacturers, shops, photographers). Any rights holder or interested party may request the removal of a photograph at ${mail}; the request is examined and, where justified, the photograph is removed as soon as possible.`,
        },
      ],
    },
    {
      id: 'who',
      icon: User,
      heading: { el: 'Δημιουργός', en: 'Creator' },
      paragraphs: [
        {
          el: `Το PioFthina είναι μη κερδοσκοπικό έργο. Δημιουργός: ${OWNER_NAME.el}. Ο πηγαίος κώδικας διατίθεται στο [GitHub](${REPO_URL}) με την άδεια PolyForm Noncommercial 1.0.0.`,
          en: `PioFthina is a non-profit project. Creator: ${OWNER_NAME.en}. The source code is available on [GitHub](${REPO_URL}) under the PolyForm Noncommercial 1.0.0 license.`,
        },
      ],
    },
  ],
  side: contactSide(
    { el: 'Εντοπίστηκε σφάλμα;', en: 'Has an error been found?' },
    { el: 'Κάθε σελίδα προϊόντος διαθέτει σύνδεσμο για την αναφορά σφάλματος.', en: 'Every product page has a link for reporting an error.' },
    { el: 'Επικοινωνία', en: 'Contact' },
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
          el: `Για ερωτήματα, διορθώσεις ή προτάσεις μπορείτε να [αποστείλετε email](mailto:${CONTACT_EMAIL}) ή να αντιγράψετε τη διεύθυνση από την κορυφή της σελίδας.`,
          en: `For enquiries, corrections or suggestions you may [send an email](mailto:${CONTACT_EMAIL}) or copy the address from the top of the page.`,
        },
      ],
    },
    {
      id: 'topics',
      icon: Info,
      heading: { el: 'Θέματα επικοινωνίας', en: 'Subjects of correspondence' },
      bullets: [
        {
          el: 'Λανθασμένη τιμή ή τοποθέτηση προϊόντος σε λάθος κατηγορία (με αναφορά του συνδέσμου του προϊόντος).',
          en: 'A wrong price or a product placed in the wrong category (stating the link of the product).',
        },
        { el: 'Προτάσεις για νέες λειτουργίες ή καταστήματα.', en: 'Suggestions for new features or shops.' },
        {
          el: 'Αιτήματα που αφορούν προσωπικά δεδομένα (βλ. [Πολιτική απορρήτου](/privacy)).',
          en: 'Requests concerning personal data (see the [Privacy policy](/privacy)).',
        },
        {
          el: 'Αιτήματα καταστημάτων ή δικαιούχων εμπορικών σημάτων και αιτήματα αφαίρεσης φωτογραφιών.',
          en: 'Requests from shops or trademark holders, and requests for the removal of photographs.',
        },
      ],
    },
    {
      id: 'bugs',
      icon: Bug,
      heading: { el: 'Σφάλματα του ιστότοπου', en: 'Errors of the website' },
      paragraphs: [
        {
          el: `Τεχνικά προβλήματα μπορούν να αναφερθούν και στο [GitHub](${REPO_URL}/issues).`,
          en: `Technical problems may also be reported on [GitHub](${REPO_URL}/issues).`,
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
      heading: { el: 'Δεδομένα που δεν συλλέγονται', en: 'Data that is not collected' },
      mark: 'no',
      bullets: [
        { el: 'Δεν τηρούνται λογαριασμοί χρηστών ούτε κωδικοί πρόσβασης.', en: 'No user accounts or passwords are kept.' },
        { el: 'Δεν υπάρχουν φόρμες· η επικοινωνία γίνεται μέσω ηλεκτρονικού ταχυδρομείου.', en: 'There are no forms; communication takes place by email.' },
        { el: 'Δεν χρησιμοποιούνται cookies για στατιστικούς ή διαφημιστικούς σκοπούς.', en: 'No cookies are used for statistical or advertising purposes.' },
        { el: 'Δεν χρησιμοποιούνται Google Analytics, Facebook Pixel ή εργαλεία διαφημιστικής παρακολούθησης.', en: 'No Google Analytics, Facebook Pixel or advertising tracking tools are used.' },
        { el: 'Δεν ζητούνται όνομα, διεύθυνση ηλεκτρονικού ταχυδρομείου ή τοποθεσία και δεν πωλούνται δεδομένα σε τρίτους.', en: 'No name, email address or location is requested, and no data is sold to third parties.' },
      ],
    },
    {
      id: 'hosting',
      icon: Server,
      heading: { el: 'Φιλοξενία', en: 'Hosting' },
      paragraphs: [
        {
          el: '**Φιλοξενία (Cloudflare, Inc.)**: κατά την πρόσβαση στον ιστότοπο, ο πάροχος φιλοξενίας καταγράφει τεχνικά δεδομένα, ιδίως τη διεύθυνση IP, τον τύπο του προγράμματος περιήγησης, την ώρα και τη σελίδα που ζητήθηκε, για την παράδοση του περιεχομένου και την ασφάλεια των συστημάτων. Η Cloudflare δύναται να επεξεργάζεται δεδομένα εκτός ΕΕ βάσει του EU-US Data Privacy Framework ή τυποποιημένων συμβατικών ρητρών. Νομική βάση: έννομο συμφέρον (άρθρο 6 παρ. 1 στ΄ ΓΚΠΔ). Ο ιστότοπος δεν τηρεί δικό του αρχείο επισκέψεων· η διάρκεια τήρησης των δεδομένων από την Cloudflare ορίζεται στην [πολιτική απορρήτου της](https://www.cloudflare.com/privacypolicy/).',
          en: '**Hosting (Cloudflare, Inc.)**: when the website is accessed, the hosting provider records technical data, in particular the IP address, browser type, time and requested page, in order to deliver the content and secure its systems. Cloudflare may process data outside the EU under the EU-US Data Privacy Framework or standard contractual clauses. Legal basis: legitimate interest (Art. 6(1)(f) GDPR). The website keeps no log of visits of its own; the period for which Cloudflare retains the data is set out in its [privacy notice](https://www.cloudflare.com/privacypolicy/).',
        },
        {
          el: 'Ο ιστότοπος δεν δημιουργεί δικά του cookies. Η Cloudflare, όταν κάνει έλεγχο ασφαλείας για να διακρίνει τους επισκέπτες από την αυτοματοποιημένη κίνηση, μπορεί να αποθηκεύσει [cookies απολύτως απαραίτητα](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/) για τον έλεγχο, όπως το `cf_clearance`, ώστε να μην επαναλαμβάνεται σε κάθε σελίδα. Δεν χρησιμοποιούνται για στατιστικά ή διαφήμιση.',
          en: 'The website sets no cookies of its own. When Cloudflare runs a security check to tell visitors apart from automated traffic, it may store [cookies that are strictly necessary](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/) for the check, such as `cf_clearance`, so that it is not repeated on every page. They are not used for statistics or advertising.',
        },
        {
          el: 'Οι φωτογραφίες προϊόντων φορτώνονται απευθείας από το GitHub Pages (GitHub Inc.). Κατά τη φόρτωσή τους το πρόγραμμα περιήγησης συνδέεται με το GitHub, το οποίο ενδέχεται να καταγράψει τεχνικά στοιχεία του αιτήματος, όπως τη διεύθυνση IP, για λόγους ασφαλείας, και να επεξεργάζεται δεδομένα εκτός ΕΕ με τις εγγυήσεις που προβλέπει η [πολιτική του](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Νομική βάση: έννομο συμφέρον (άρθρο 6 παρ. 1 στ΄ ΓΚΠΔ).',
          en: 'Product photographs are loaded directly from GitHub Pages (GitHub Inc.). While they load, the browser connects to GitHub, which may record technical details of the request, such as the IP address, for security purposes, and may process data outside the EU under the safeguards provided in its [policy](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Legal basis: legitimate interest (Art. 6(1)(f) GDPR).',
        },
      ],
      note: {
        el: 'Οι γραμματοσειρές και τα αρχεία του ιστότοπου, εκτός από τις φωτογραφίες προϊόντων και το script στατιστικών της Cloudflare, φορτώνονται από τη διεύθυνση του ιστότοπου και όχι από τρίτους (Google, καταστήματα). Τα καταστήματα δεν λαμβάνουν πληροφορίες για τις σελίδες που επισκέπτεται ο χρήστης.',
        en: 'The fonts and files of the website, except the product photographs and the Cloudflare statistics script, are loaded from the address of the website and not from third parties (Google, shops). The shops do not receive information about the pages the user visits.',
      },
    },
    {
      id: 'browser',
      icon: Monitor,
      heading: { el: 'Δεδομένα που αποθηκεύονται στο πρόγραμμα περιήγησης', en: 'Data stored in the browser' },
      paragraphs: [
        {
          el: 'Ο ιστότοπος αποθηκεύει στο πρόγραμμα περιήγησης (localStorage) τις επιλογές του χρήστη και τα προϊόντα που άνοιξε, ώστε να είναι διαθέσιμα κατά την επόμενη επίσκεψη. Τα στοιχεία αυτά **παραμένουν στη συσκευή του χρήστη** και δεν αποστέλλονται πουθενά:',
          en: 'The website stores in the browser (localStorage) the choices of the user and the products opened, so that they are available at the next visit. These data **remain on the device of the user** and are not sent anywhere:',
        },
      ],
      // One row per STORED_KEYS key, the key in backticks (tests/unit/myData.test.ts reads this file). A cell's line break (\n) folds the rest of its text under «More» (InfoPage.tsx), so the table scans in one line per key and loses no fact.
      table: {
        head: [{ el: 'Στοιχείο', en: 'Item' }, { el: 'Περιεχόμενο', en: 'Content' }, { el: 'Διάρκεια', en: 'Duration' }],
        rows: [
          [{ el: 'Γλώσσα `lang`', en: 'Language `lang`' }, { el: 'Ελληνικά ή αγγλικά.', en: 'Greek or English.' }, keep],
          [{ el: 'Θέμα `theme`', en: 'Theme `theme`' }, { el: 'Το θέμα που επέλεξε ο χρήστης: σκούρο, φωτεινό ή σύμφωνα με τη συσκευή.', en: 'The theme chosen by the user: dark, light or in accordance with the device.' }, keep],
          [{ el: 'Τρέχον build `pcBuild`', en: 'Current build `pcBuild`' }, {
          el: 'Τα εξαρτήματα που έχουν επιλεγεί στο PC Builder, με τα τεχνικά στοιχεία συμβατότητας (π.χ. socket, μέγεθος, διαστάσεις).\nΕπίσης ο δεύτερος δίσκος, η ποσότητα ανεμιστήρων, τα καταστήματα που επέλεξε ο χρήστης, καθώς και η χρήση, η ανάλυση και το budget, εφόσον έχουν οριστεί. Ο σύνδεσμος κοινοποίησης ενός build περιέχει μόνο τα εξαρτήματα με τα ονόματά τους, τον δεύτερο δίσκο, την ποσότητα ανεμιστήρων, τα καταστήματα, τη χρήση, την ανάλυση και το budget, στη διεύθυνση της σελίδας (π.χ. `/builder?v=2&cpu=…`)· όπως κάθε διεύθυνση που ανοίγεται, εμφανίζεται στα αρχεία καταγραφής της φιλοξενίας (Cloudflare).',
          en: "The parts selected in the PC Builder, with technical details such as socket, size and dimensions.\nAlso the second drive, the number of fans, the shops chosen by the user, and the use, resolution and budget, if they have been set. A build's share link holds only the parts with their names, the second drive, the number of fans, the shops, the use, the resolution and the budget, in the page address (e.g. `/builder?v=2&cpu=…`); like any address that is opened, it appears in the hosting provider's logs (Cloudflare).",
          }, keep],
          [{ el: 'Αποθηκευμένα builds `pcBuilds`', en: 'Saved builds `pcBuilds`' }, {
          el: 'Τα builds που αποθηκεύονται με όνομα (έως 30): για καθένα το όνομα, τα εξαρτήματα όπως στο `pcBuild` και η ώρα της τελευταίας αλλαγής, καθώς και ποιο είναι ανοιχτό.\nΠαραμένουν μόνο στο πρόγραμμα περιήγησης· διαγράφονται με τον καθαρισμό των δεδομένων του ιστότοπου από το πρόγραμμα περιήγησης.',
          en: "The builds saved under a name (up to 30): for each, its name, the parts as in `pcBuild` and the time of the last change, and which one is open.\nThey remain only in the browser; clearing the data of the website in the browser deletes them.",
          }, keep],
          [{ el: 'Σύγκριση `pfCompare:v1` (παλιότερο όνομα `bdCompare:v1`)', en: 'Comparison `pfCompare:v1` (earlier name `bdCompare:v1`)' }, {
          el: 'Τα προϊόντα που προστέθηκαν στη σύγκριση (έως 4 ανά κατηγορία, σε έως 3 κατηγορίες) και ποια κατηγορία είναι ανοιχτή· μόνο τα ονόματα-διευθύνσεις των προϊόντων, όχι τιμές.\nΠαραμένουν μόνο στο πρόγραμμα περιήγησης· διαγράφονται με τον καθαρισμό των δεδομένων του ιστότοπου από το πρόγραμμα περιήγησης. Ο σύνδεσμος κοινοποίησης μιας σύγκρισης περιέχει μόνο αυτές τις διευθύνσεις προϊόντων, στη διεύθυνση της σελίδας (`/compare?v=1&cat=…&items=…`)· όπως κάθε διεύθυνση που ανοίγεται, εμφανίζεται στα αρχεία καταγραφής της φιλοξενίας (Cloudflare).',
          en: "The products added to the comparison (up to 4 per category, in up to 3 categories) and which category is open: only the products' page addresses, not prices.\nThey remain only in the browser; clearing the data of the website in the browser deletes them. A comparison's share link holds only those product addresses, in the page address (`/compare?v=1&cat=…&items=…`); like any address that is opened, it appears in the hosting provider's logs (Cloudflare).",
          }, keep],
          [{ el: 'Η λίστα μου `pfList:v1`', en: 'My list `pfList:v1`' }, {
          el: 'Η λίστα «Η λίστα μου» (έως 50 προϊόντα): για καθένα η διεύθυνση της σελίδας του (κατηγορία και όνομα-διεύθυνση), το όνομά του, η ημερομηνία αποθήκευσης και η χαμηλότερη τιμή του εκείνη την ημέρα, ώστε να εμφανίζεται η μεταβολή από τότε.\nΠαραμένει μόνο στο πρόγραμμα περιήγησης· διαγράφεται με τον καθαρισμό των δεδομένων του ιστότοπου από το πρόγραμμα περιήγησης. Ο σύνδεσμος κοινοποίησης της λίστας περιέχει μόνο τις διευθύνσεις των προϊόντων, στη διεύθυνση της σελίδας (`/list?items=…`)· όπως κάθε διεύθυνση που ανοίγεται, εμφανίζεται στα αρχεία καταγραφής της φιλοξενίας (Cloudflare). Όποιος ανοίξει τον σύνδεσμο βλέπει τη λίστα μόνο για ανάγνωση και δεν αποθηκεύεται τίποτα στο πρόγραμμα περιήγησής του, εκτός εάν επιλέξει «Πρόσθεσέ τα στη λίστα μου».',
          en: "The products behind \"My list\" (up to 50): for each, its page address (category and address name), its name, the date it was saved and its lowest price that day, so that the change since then can be shown.\nIt remains only in the browser; clearing the data of the website in the browser deletes it. The list's share link holds only the products' addresses, in the page address (`/list?items=…`); like any address that is opened, it appears in the hosting provider's logs (Cloudflare). Whoever opens the link sees the list read-only, and nothing is saved in their browser unless they choose \"Add them to my list\".",
          }, keep],
          [{ el: 'Είδες πρόσφατα `pfRecent:v1`', en: 'Recently viewed `pfRecent:v1`' }, {
          el: '«Είδες πρόσφατα» στην αρχική: τα τελευταία 8 προϊόντα που άνοιξε ο χρήστης, για καθένα η διεύθυνση της σελίδας του (κατηγορία και όνομα-διεύθυνση), το όνομά του και η ημερομηνία· όχι τιμές.\nΠαραμένει μόνο στο πρόγραμμα περιήγησης· το κουμπί «Καθάρισε» στην αρχική το διαγράφει, όπως και ο καθαρισμός των δεδομένων του ιστότοπου από το πρόγραμμα περιήγησης.',
          en: '"Recently viewed" on the home page: the last 8 products opened, for each its page address (category and address name), its name and the date; no prices.\nIt remains only in the browser; the "Clear" button on the home page deletes it, as does clearing the data of the website in the browser.',
          }, keep],
          [{ el: 'Πρόσφατες αναζητήσεις `pfSearches:v1`', en: 'Recent searches `pfSearches:v1`' }, {
          el: '«Πρόσφατα» στο πεδίο αναζήτησης: οι τελευταίες 8 αναζητήσεις που υποβλήθηκαν από το πεδίο (το κείμενο της αναζήτησης, έως 80 χαρακτήρες).\nΠαραμένει μόνο στο πρόγραμμα περιήγησης· το κουμπί «Καθαρισμός» στο πεδίο και το «Διάγραψε τα δεδομένα μου» το διαγράφουν, όπως και ο καθαρισμός των δεδομένων του ιστότοπου από το πρόγραμμα περιήγησης.',
          en: '"Recent" in the search box: the last 8 searches submitted from the box (the search text, up to 80 characters).\nIt remains only in the browser; the "Clear" button in the box and "Delete my data" remove it, as does clearing the data of the website in the browser.',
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
          el: '**Cloudflare Web Analytics (Cloudflare, Inc.)**: μετρά τις επισκέψεις συγκεντρωτικά. Συλλέγει τη διεύθυνση της σελίδας, τη σελίδα προέλευσης, τον τύπο προγράμματος περιήγησης και συσκευής, τη χώρα και τους χρόνους φόρτωσης. Δεν χρησιμοποιεί cookies ούτε localStorage και δεν παρακολουθεί τους επισκέπτες από επίσκεψη σε επίσκεψη. Νομική βάση: έννομο συμφέρον (άρθρο 6 παρ. 1 στοιχ. στ΄ ΓΚΠΔ). Μπορείτε να αντιταχθείτε γράφοντας στο email επικοινωνίας.',
          en: '**Cloudflare Web Analytics (Cloudflare, Inc.)**: measures visits in aggregate. It collects the page address, the referring page, the type of browser and device, the country and load times. It uses neither cookies nor localStorage and does not track visitors from one visit to the next. Legal basis: legitimate interest (Art. 6(1)(f) GDPR). You may object by writing to the contact email.',
        },
      ],
    },
    {
      id: 'links',
      icon: LinkIcon,
      heading: { el: 'Σύνδεσμοι προς πηγές και καταστήματα', en: 'Links to sources and shops' },
      paragraphs: [
        {
          el: 'Οι σύνδεσμοι οδηγούν σε ιστότοπους τρίτων (Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr και Kotsovolos), οι οποίοι διέπονται από τις δικές τους πολιτικές απορρήτου και cookies. Ο ιστότοπος δεν λαμβάνει προμήθεια και δεν προσθέτει κωδικούς παρακολούθησης στους συνδέσμους.',
          en: 'Links lead to third-party websites (Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr and Kotsovolos), which are governed by their own privacy and cookie policies. The website receives no commission and adds no tracking codes to the links.',
        },
      ],
    },
    {
      id: 'emails',
      icon: Mail,
      heading: { el: 'Επικοινωνία μέσω email', en: 'Communication by email' },
      paragraphs: [
        {
          el: 'Εάν αποστείλετε μήνυμα στη διεύθυνση επικοινωνίας του ιστότοπου, η διεύθυνση ηλεκτρονικού ταχυδρομείου σας και το περιεχόμενο του μηνύματος χρησιμοποιούνται αποκλειστικά για την απάντηση στο αίτημά σας. Το γραμματοκιβώτιο τηρείται σε λογαριασμό Proton Mail της Proton AG (Ελβετία). Η Proton επεξεργάζεται τα μηνύματα σύμφωνα με τη δική της [Πολιτική απορρήτου](https://proton.me/mail/privacy-policy) και τα αποθηκεύει σε διακομιστές στην Ελβετία, τη Γερμανία ή τη Νορβηγία. Για την Ελβετία, που βρίσκεται εκτός ΕΕ και ΕΟΧ, ισχύει απόφαση επάρκειας της Ευρωπαϊκής Επιτροπής. Νομική βάση: έννομο συμφέρον για την απάντηση σε ερώτημα που απευθύνθηκε στον ιστότοπο (άρθρο 6 παρ. 1 στ΄ ΓΚΠΔ). Το μήνυμα διατηρείται όσο απαιτείται για την εξυπηρέτηση του αιτήματος και, στη συνέχεια, για διάστημα έως 12 μηνών, εκτός εάν υφίσταται νομική υποχρέωση διατήρησης· μετά το πέρας του διαστήματος διαγράφεται.',
          en: 'If you send a message to the contact address of the website, your email address and the content of the message are used solely to respond to your request. The mailbox is kept in a Proton Mail account of Proton AG (Switzerland). Proton processes the messages in accordance with its own [Privacy Policy](https://proton.me/mail/privacy-policy) and stores them on servers in Switzerland, Germany or Norway. Switzerland, which is outside the EU and EEA, is covered by an adequacy decision of the European Commission. Legal basis: legitimate interest in answering an enquiry addressed to the website (Art. 6(1)(f) GDPR). The message is kept for as long as needed to handle the request and thereafter for up to 12 months, unless a legal obligation requires longer retention; after that period it is deleted.',
        },
      ],
    },
    {
      id: 'rights',
      icon: ShieldCheck,
      heading: { el: 'Δικαιώματα των υποκειμένων των δεδομένων', en: 'Rights of data subjects' },
      paragraphs: [
        {
          el: 'Σύμφωνα με τον Γενικό Κανονισμό Προστασίας Δεδομένων (ΓΚΠΔ), το υποκείμενο των δεδομένων έχει δικαίωμα:',
          en: 'Under the General Data Protection Regulation (GDPR) the data subject has the right to:',
        },
      ],
      bullets: [
        { el: 'πρόσβασης στα δεδομένα του και διόρθωσής τους,', en: 'access and rectify their data,' },
        { el: 'διαγραφής ή περιορισμού της επεξεργασίας,', en: 'have it erased or its processing restricted,' },
        {
          el: 'εναντίωσης στην επεξεργασία που βασίζεται σε έννομο συμφέρον,',
          en: 'object to processing based on legitimate interest,',
        },
        { el: 'φορητότητας των δεδομένων,', en: 'data portability,' },
        {
          el: 'υποβολής καταγγελίας στην [Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα](https://www.dpa.gr).',
          en: 'lodge a complaint with the Hellenic [Data Protection Authority](https://www.dpa.gr).',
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
    { el: 'Ερώτημα για τα δεδομένα;', en: 'A question about data?' },
    { el: 'Για κάθε ζήτημα που αφορά τα προσωπικά δεδομένα μπορείτε να επικοινωνήσετε με τον υπεύθυνο επεξεργασίας.', en: 'For any matter concerning personal data, you may contact the data controller.' },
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
      heading: { el: 'Τιμές και στοιχεία', en: 'Prices and data' },
      paragraphs: [
        {
          el: 'Οι τιμές και τα στοιχεία που παρουσιάζονται στον ιστότοπο έχουν ενδεικτικό χαρακτήρα και παρέχονται χωρίς εγγύηση· ενδέχεται να έχουν μεταβληθεί μετά την τελευταία ενημέρωση ή να περιέχουν σφάλματα. Ο τρόπος διαμόρφωσης των τιμών περιγράφεται στη σελίδα [Πώς βγαίνουν οι τιμές](/how-prices). Σε περίπτωση που διαπιστωθεί σφάλμα, μπορεί να γνωστοποιηθεί μέσω της σελίδας [Επικοινωνία](/contact).',
          en: 'The prices and data presented on the website are indicative and are provided with no guarantee; they may have changed since the last update or may contain errors. The way prices are worked out is described on the page [How prices work](/how-prices). If an error is found, it may be reported through the [Contact](/contact) page.',
        },
      ],
    },
    {
      id: 'purchase',
      icon: ShoppingCart,
      heading: { el: 'Αγορά', en: 'Purchases' },
      paragraphs: [
        {
          el: 'Ο ιστότοπος δεν πωλεί προϊόντα και λειτουργεί ως πληροφοριακό εργαλείο· δεν αποτελεί μέρος της σύμβασης πώλησης μεταξύ του χρήστη και του καταστήματος. Η αγορά πραγματοποιείται στο κατάστημα, με την τιμή και τους όρους του εκάστοτε καταστήματος. Πριν από την αγορά, ο χρήστης οφείλει να ελέγχει την τιμή, τα μεταφορικά και τη διαθεσιμότητα στο κατάστημα.',
          en: 'The website does not sell products and operates as an information tool; it is not a party to the sales contract between the user and the shop. The purchase takes place at the shop, at the price and on the terms of the respective shop. Before buying, the user should verify the price, the shipping costs and the availability at the shop.',
        },
      ],
    },
    {
      id: 'objectivity',
      icon: Scale,
      heading: { el: 'Αντικειμενικότητα και αξιοπιστία', en: 'Objectivity and reliability' },
      paragraphs: [
        {
          el: 'Ο ιστότοπος παρουσιάζει τις τιμές και τα στοιχεία των καταστημάτων με ουδέτερο τρόπο, χωρίς προτίμηση προς κάποιο κατάστημα, πηγή ή κατασκευαστή. Η σειρά εμφάνισης των προϊόντων και των προσφορών προκύπτει από αντικειμενικά κριτήρια (όπως η τιμή, η δημοφιλία και τα χαρακτηριστικά) και όχι από εμπορική σχέση, χρηματοδότηση ή αμοιβή. Σε περίπτωση που στο μέλλον υπάρξει οποιαδήποτε εμπορική σχέση με κατάστημα, αυτή θα γνωστοποιείται ρητά στους χρήστες.',
          en: 'The website presents the prices and data of the shops in a neutral manner, without preference for any shop, source or manufacturer. The order in which products and deals are shown results from objective criteria (such as price, popularity and specifications) and not from a commercial relationship, funding or payment. Should any commercial relationship with a shop arise in the future, it will be disclosed expressly to users.',
        },
        {
          el: 'Τα στοιχεία συλλέγονται αυτοματοποιημένα από δημοσίως διαθέσιμες σελίδες καταστημάτων και υπηρεσιών σύγκρισης τιμών και ανανεώνονται σε τακτά διαστήματα· ο χρόνος της τελευταίας ενημέρωσης εμφανίζεται στον ιστότοπο. Καταβάλλεται εύλογη προσπάθεια για την ακρίβεια και την πληρότητά τους, χωρίς ωστόσο να παρέχεται εγγύηση (βλ. «Τιμές και στοιχεία»). Η τελική τιμή, η διαθεσιμότητα και οι όροι της αγοράς καθορίζονται πάντοτε από το κατάστημα.',
          en: 'The data are collected automatically from publicly available pages of shops and price-comparison services and are updated at regular intervals; the time of the last update is shown on the website. Reasonable effort is made to ensure their accuracy and completeness, without however any guarantee (see “Prices and data”). The final price, the availability and the terms of purchase are always determined by the shop.',
        },
      ],
    },
    {
      id: 'compatibility',
      icon: Cpu,
      heading: { el: 'Έλεγχος συμβατότητας (PC Builder)', en: 'Compatibility check (PC Builder)' },
      paragraphs: [
        {
          el: 'Οι έλεγχοι συμβατότητας του PC Builder έχουν ενημερωτικό χαρακτήρα και βασίζονται σε στοιχεία των καταστημάτων και των κατασκευαστών, τα οποία ενδέχεται να είναι ελλιπή ή να μην είναι επικαιροποιημένα· πριν από την αγορά συνιστάται η επιβεβαίωση της συμβατότητας των εξαρτημάτων από τον κατασκευαστή τους. Ο ιστότοπος δεν φέρει ευθύνη για επιλογές ή αγορές που βασίστηκαν αποκλειστικά στα αποτελέσματα του εργαλείου.',
          en: 'The compatibility checks of the PC Builder are for information only and are based on data from shops and manufacturers, which may be incomplete or out of date; before buying, the compatibility of the components should be confirmed with their manufacturer. The website bears no responsibility for choices or purchases made solely on the results of the tool.',
        },
      ],
    },
    {
      id: 'license',
      icon: Scale,
      heading: { el: 'Άδεια κώδικα', en: 'Code license' },
      paragraphs: [
        {
          el: `Ο πηγαίος κώδικας του PioFthina διατίθεται στο [GitHub](${REPO_URL}) με την άδεια PolyForm Noncommercial 1.0.0, η οποία επιτρέπει την ανάγνωση και τη χρήση του για μη εμπορικούς σκοπούς. Για εμπορική χρήση απαιτείται η άδεια του δημιουργού.`,
          en: `The source code of PioFthina is available on [GitHub](${REPO_URL}) under the PolyForm Noncommercial 1.0.0 license, which permits it to be read and used for non-commercial purposes. Commercial use requires the permission of the creator.`,
        },
      ],
    },
    {
      id: 'trademarks',
      icon: ShieldCheck,
      heading: { el: 'Εμπορικά σήματα', en: 'Trademarks' },
      paragraphs: [
        {
          el: 'Τα ονόματα, τα εμπορικά σήματα και οι φωτογραφίες των προϊόντων ανήκουν στους αντίστοιχους δικαιούχους. Το PioFthina δεν συνδέεται με κανένα κατάστημα, πηγή τιμών ή κατασκευαστή.',
          en: 'Names, trademarks and product photographs belong to their respective holders. PioFthina is not affiliated with any shop, price source or manufacturer.',
        },
        {
          el: 'Για την προστασία των προσωπικών δεδομένων βλ. την [Πολιτική απορρήτου](/privacy)· για κάθε άλλο ζήτημα, τη σελίδα [Επικοινωνία](/contact).',
          en: 'For the protection of personal data see the [Privacy policy](/privacy); for any other matter, see the [Contact](/contact) page.',
        },
      ],
    },
  ],
};
