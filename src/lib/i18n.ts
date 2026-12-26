import { useSyncExternalStore } from 'react';
import { fill, plural, tr, type Forms, type Lang, type Text } from './text';

export { fill, plural, tr };
export type { Forms, Lang, Text };

const KEY = 'lang'; // also read by the inline script in index.html
const listeners = new Set<() => void>();

/** The inline script in index.html sets <html lang> before first paint (Greek, unless English was chosen). */
export const getLang = (): Lang => (document.documentElement.lang === 'en' ? 'en' : 'el');

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* private mode: the choice just won't persist */
  }
  document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// The third argument is for a render outside the browser (tests): Greek, the site's default.
export const useLang = () => useSyncExternalStore(subscribe, getLang, (): Lang => 'el');

/** Shared strings used by more than one component. */
export const T = {
  all: { el: 'Όλα', en: 'All' },
  loading: { el: 'Φόρτωση…', en: 'Loading…' },
  skipToResults: { el: 'Μετάβαση στα αποτελέσματα', en: 'Skip to results' },
  showResults: { el: 'Εμφάνιση', en: 'Show' },
  activeFilters: { el: 'Ενεργά φίλτρα', en: 'Active filters' },
  removeFilter: { el: 'Αφαίρεση φίλτρου', en: 'Remove filter' },
  clearAll: { el: 'Καθαρισμός φίλτρων', en: 'Clear filters' },
  search: { el: 'Αναζήτηση', en: 'Search' },
  close: { el: 'Κλείσιμο', en: 'Close' },
  examplePhoto: { el: 'Ενδεικτική φωτογραφία: το μοντέλο έχει προϊόντα από διάφορους κατασκευαστές', en: 'Example photo: this model comes from several makers' },
  withShipping: { el: 'με μεταφορικά', en: 'incl. shipping' },
  dailyLow: { el: 'Χαμηλότερη τιμή ανά ημέρα', en: 'Lowest price per day' },
  lowest: { el: 'Χαμηλότερη', en: 'Lowest' },
  dipHint: { el: 'Ασυνήθιστα χαμηλή τιμή, έλεγξε το κατάστημα', en: 'Unusually low price, check the shop' },
  noHistory: {
    el: 'Το ιστορικό τιμών θα εμφανιστεί μετά από λίγες μέρες συλλογής δεδομένων.',
    en: 'Price history will appear after a few days of data collection.',
  },
  segment: { el: 'Κατηγορία', en: 'Category' },
  filters: { el: 'Φίλτρα', en: 'Filters' },
  maxPriceLabel: { el: 'Μέγιστη τιμή', en: 'Maximum price' },
  sortModel: { el: 'Προτεινόμενα', en: 'Recommended' },
  sortPerTb: { el: '€/TB: χαμηλότερο πρώτα', en: '€/TB: lowest first' },
  saleOnly: { el: 'Μόνο προσφορές', en: 'Deals only' },
  allTimeLowValue: { el: 'Ιστορικό χαμηλό', en: 'All-time low' }, // before a price (neuter); the badge/chip label is allTimeLow
} satisfies Record<string, Text>;
