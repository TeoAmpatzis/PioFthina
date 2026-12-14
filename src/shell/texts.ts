// Page titles and subtitles the shell shows, the categories' included. Greek in the "εσύ" register
// (docs/phase1/glossary.md).
import type { Text } from '../lib/i18n';
import { SOURCE_NAMES } from '../lib/sources';
import type { InfoPage } from '../lib/routes';
import type { Category } from '../types';

export const PAGE: Record<'home' | 'builder' | 'parts' | 'search' | 'compare' | 'deals' | 'list' | 'guide' | 'notFound' | InfoPage, { title: Text; /** The page's h1 when it differs from the title in menus and tabs (About: «Τι είναι το PioFthina»). */ heading?: Text; subtitle?: Text }> = {
  search: { title: { el: 'Αναζήτηση', en: 'Search' } },
  'how-prices': {
    title: { el: 'Πώς βγαίνουν οι τιμές', en: 'How prices work' },
    subtitle: { el: 'Η προέλευση των στοιχείων που εμφανίζονται, η συχνότητα ενημέρωσής τους και τα κριτήρια για τον χαρακτηρισμό μιας τιμής ως «προσφορά».', en: 'Where the data shown comes from, how often it is updated and the criteria for designating a price as a «deal».' },
  },
  home: {
    title: { el: 'Τιμές εξαρτημάτων PC στην Ελλάδα', en: 'PC part prices in Greece' },
    subtitle: {
      el: 'Σύγκρινε τιμές από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα, ή φτιάξε PC με συμβατά εξαρτήματα.',
      en: 'Compare prices from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops, or build a PC from compatible parts.',
    },
  },
  builder: {
    title: 'PC Builder',
    subtitle: {
      el: 'Διάλεξε συμβατά εξαρτήματα με τις τρέχουσες τιμές της ελληνικής αγοράς.',
      en: 'Pick compatible parts at current Greek market prices.',
    },
  },
  parts: { title: { el: 'Όλες οι κατηγορίες', en: 'All categories' } },
  compare: {
    title: { el: 'Σύγκριση προϊόντων', en: 'Compare products' },
    subtitle: { el: 'Δες τα χαρακτηριστικά και τις τιμές δίπλα δίπλα. Μέχρι 4 προϊόντα της ίδιας κατηγορίας.', en: 'See specs and prices side by side. Up to 4 products of the same category.' },
  },
  deals: {
    title: { el: 'Προσφορές τώρα', en: 'Deals now' },
    subtitle: { el: `Τιμές κάτω από τη συνηθισμένη, από ${SOURCE_NAMES.length} πηγές.`, en: `Prices below the usual, from ${SOURCE_NAMES.length} sources.` },
  },
  list: { title: { el: 'Η λίστα μου', en: 'My list' } },
  guide: {
    title: { el: 'Οδηγός βήμα-βήμα', en: 'Step-by-step guide' },
    subtitle: { el: 'Λίγες ερωτήσεις, έως τρία PC μέσα στο budget σου.', en: 'A few questions, up to three PCs within your budget.' },
  },
  notFound: { title: { el: 'Η σελίδα δεν βρέθηκε', en: 'Page not found' } },
  about: {
    title: { el: 'Σχετικά', en: 'About' },
    heading: { el: 'Τι είναι το PioFthina', en: 'What PioFthina is' },
    subtitle: {
      el: 'Ιστότοπος που συγκεντρώνει και συγκρίνει τις τιμές εξαρτημάτων υπολογιστή στην Ελλάδα και υποστηρίζει τη συναρμολόγηση υπολογιστή από συμβατά εξαρτήματα.',
      en: 'A website that collects and compares the prices of computer parts in Greece and supports the assembly of a PC from compatible components.',
    },
  },
  contact: {
    title: { el: 'Επικοινωνία', en: 'Contact' },
    subtitle: { el: 'Ερωτήματα, διορθώσεις και προτάσεις.', en: 'Enquiries, corrections and suggestions.' },
  },
  privacy: {
    title: { el: 'Πολιτική απορρήτου', en: 'Privacy policy' },
    subtitle: { el: 'Ποια δεδομένα επεξεργάζονται και ποια δικαιώματα έχουν τα υποκείμενά τους.', en: 'What data is processed and what rights data subjects have.' },
  },
  terms: {
    title: { el: 'Όροι χρήσης', en: 'Terms of use' },
    subtitle: { el: 'Οι όροι που διέπουν τη χρήση του PioFthina.', en: 'The terms governing the use of PioFthina.' },
  },
};

export const SHELL = {
  information: { el: 'Πληροφορίες', en: 'Information' },
  allCategories: { el: 'Όλες οι κατηγορίες', en: 'All categories' },
  categories: { el: 'Κατηγορίες', en: 'Categories' },
  // Category menu and /parts (Task 1.6).
  findCategory: { el: 'Βρες κατηγορία', en: 'Find a category' },
  noCategory: { el: 'Καμία κατηγορία με αυτές τις λέξεις', en: 'No category matches these words' },
  // Phone bottom bar and the «⋯» sheet (Task 1.4).
  tabHome: { el: 'Αρχική', en: 'Home' },
  tabBuild: { el: 'Φτιάξε PC', en: 'Build a PC' },
  tabDeals: { el: 'Προσφορές', en: 'Deals' },
  tabList: { el: 'Η λίστα μου', en: 'My list' },
  more: { el: 'Περισσότερα', en: 'More' },
  /** The header's «⋯» button (NavHdr/Main): names what the sheet holds. */
  moreButton: { el: 'Περισσότερα: θέμα, γλώσσα, σύγκριση, σελίδες', en: 'More: theme, language, comparison, pages' },
  sheetGuide: PAGE.guide.title,
  // V4 (NavMob «Φτιάξε PC» sheet). The board says «3 προτάσεις»: the guide gives up to three.
  sheetGuideText: { el: 'Λίγες ερωτήσεις, έως 3 προτάσεις μέσα στο budget σου.', en: 'A few questions, up to 3 suggestions within your budget.' },
  sheetBuilder: { el: 'PC Builder', en: 'PC Builder' },
  sheetBuilderText: { el: 'Διαλέγεις κομμάτια μόνος σου.', en: 'You pick the parts yourself.' },
  /** «Το τρέχον build σου: {n} από 8.» */
  sheetBuildProgress: { el: 'Το τρέχον build σου: {n} από {of}.', en: 'Your current build: {n} of {of}.' },
  /** The ⋯ sheet's compare row: «2 από 4». */
  compareCount: { el: '{n} από {of}', en: '{n} of {of}' },
  // V4 header (NavHdr, Main): the desktop theme button flips dark/light; ≤1100 px the gear holds the 3-way choice.
  themeToLight: { el: 'Θέμα: σκούρο. Άλλαξε σε φωτεινό', en: 'Theme: dark. Switch to light' },
  themeToDark: { el: 'Θέμα: φωτεινό. Άλλαξε σε σκούρο', en: 'Theme: light. Switch to dark' },
  themeDevice: { el: 'Συσκευή', en: 'Device' },
  settings: { el: 'Ρυθμίσεις: θέμα και γλώσσα', en: 'Settings: theme and language' },
  settingsTitle: { el: 'Ρυθμίσεις', en: 'Settings' },
  searchShort: { el: 'Ψάξε προϊόν', en: 'Search products' },
  terms: PAGE.terms.title,
  reportPhoto: { el: 'Αναφορά φωτογραφίας', en: 'Report a photo' },
  // Footer (Task 1.5).
  footerTagline: { el: `Σύγκρινε τιμές υπολογιστών και περιφερειακών από ${SOURCE_NAMES.length} ελληνικές πηγές τιμών.`, en: `Compare prices of PC parts and peripherals from ${SOURCE_NAMES.length} Greek price sources.` },
  footerTools: { el: 'Εργαλεία', en: 'Tools' },
  footerSite: { el: 'PioFthina', en: 'PioFthina' },
  pricesIncludeVat: { el: 'Οι τιμές περιλαμβάνουν ΦΠΑ', en: 'Prices include VAT' },
  reportError: { el: 'Ανάφερε λάθος', en: 'Report a mistake' },
};

/**
 * Category page titles and subtitles. They live here, in the shell, so a category page's heading paints
 * with the first script instead of waiting for the category's own (lazy) code; src/lib/categories.tsx
 * reads them from here.
 */
const sources = 'Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα';
const sourcesEn = 'Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops';
const subtitle = (el: string, en: string): Text => ({
  el: `Οι χαμηλότερες τιμές ${el} στην Ελλάδα, από ${sources}.`,
  en: `The lowest ${en} prices in Greece, from ${sourcesEn}.`,
});

/**
 * Under a category's title (V4): «91 μοντέλα · 1.703 τιμές από 5 πηγές»; its line is kept (no-break space) until the manifest's count
 * arrives. `sources` = this category's sources the manifest has read (not all five by default); no number, no «τιμές».
 */
export const catLine = (n: number | undefined, prices?: number, sources?: number): Text => {
  if (n == null) return { el: ' ', en: ' ' };
  const from = sources ? { el: `από ${sources} ${sources === 1 ? 'πηγή' : 'πηγές'}`, en: `from ${sources} ${sources === 1 ? 'source' : 'sources'}` } : null;
  return {
    el: [`${n.toLocaleString('el-GR')} μοντέλα`, prices ? `${prices.toLocaleString('el-GR')} τιμές${from ? ' ' + from.el : ''}` : from?.el].filter(Boolean).join(' · '),
    en: [`${n.toLocaleString('en-IE')} models`, prices ? `${prices.toLocaleString('en-IE')} prices${from ? ' ' + from.en : ''}` : from?.en].filter(Boolean).join(' · '),
  };
};

export const CAT_PAGE: Record<Category, { title: Text; subtitle: Text }> = {
  gpu: {
    title: { el: 'Τιμές Καρτών Γραφικών', en: 'Graphics Card Prices' },
    subtitle: subtitle('GPU', 'GPU'),
  },
  cpu: {
    title: { el: 'Τιμές Επεξεργαστών', en: 'Processor Prices' },
    subtitle: subtitle('CPU', 'CPU'),
  },
  mobo: {
    title: { el: 'Τιμές Μητρικών', en: 'Motherboard Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές για κάθε μητρική στην Ελλάδα, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest price for every motherboard in Greece, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  ram: {
    title: { el: 'Τιμές Μνημών RAM', en: 'Memory (RAM) Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές RAM στην Ελλάδα ανά χωρητικότητα και ταχύτητα, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest RAM prices in Greece by capacity and speed, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  storage: {
    title: { el: 'Τιμές SSD & Σκληρών Δίσκων', en: 'SSD & Hard Drive Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές για κάθε SSD και σκληρό δίσκο στην Ελλάδα, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest price for every SSD and hard drive in Greece, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  psu: {
    title: { el: 'Τιμές Τροφοδοτικών', en: 'Power Supply Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές τροφοδοτικών PC στην Ελλάδα ανά ισχύ και πιστοποίηση, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest PC power supply prices in Greece by wattage and efficiency rating, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  case: {
    title: { el: 'Τιμές Κουτιών PC', en: 'PC Case Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές για κάθε κουτί υπολογιστή στην Ελλάδα, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest price for every PC case in Greece, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  fan: {
    title: { el: 'Τιμές Ανεμιστήρων', en: 'Case Fan Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές ανεμιστήρων κουτιού στην Ελλάδα, ανά μοντέλο και συσκευασία, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest case fan prices in Greece, by model and pack size, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  cooler: {
    title: { el: 'Τιμές Ψυκτρών CPU', en: 'CPU Cooler Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές για ψύκτρες αέρα και υδροψύξεις AIO στην Ελλάδα, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest prices for air coolers and AIO liquid coolers in Greece, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  // Monitors are not published yet (registry: visible false); the sources are the ones that list them.
  monitor: {
    title: { el: 'Τιμές Οθονών', en: 'Monitor Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές οθονών υπολογιστή στην Ελλάδα, ανά μοντέλο, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest computer monitor prices in Greece, by model, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  mouse: {
    title: { el: 'Τιμές Ποντικιών', en: 'Mouse Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές ποντικιών στην Ελλάδα, ανά μοντέλο, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest mouse prices in Greece, by model, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  headphones: {
    title: { el: 'Τιμές Ακουστικών', en: 'Headphone Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές ακουστικών, ψείρων και headsets στην Ελλάδα, ανά μοντέλο, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest prices of headphones, earphones and headsets in Greece, by model, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  laptops: {
    title: { el: 'Τιμές Laptops', en: 'Laptop Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές φορητών υπολογιστών στην Ελλάδα, ανά ακριβή διαμόρφωση (επεξεργαστής, RAM, SSD), από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest prices of laptops in Greece, by exact configuration (processor, RAM, SSD), from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
  mousepad: {
    title: { el: 'Τιμές Mousepads', en: 'Mousepad Prices' },
    subtitle: {
      el: 'Οι χαμηλότερες τιμές mousepads και desk mats στην Ελλάδα, ανά μοντέλο και μέγεθος, από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
      en: 'The lowest prices of mousepads and desk mats in Greece, by model and size, from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
    },
  },
};
