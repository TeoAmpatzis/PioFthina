import type { Lang, Text } from '../lib/i18n';
import { plural, type Forms } from '../lib/text';
import { SOURCE_NAMES } from '../lib/sources';

/** One place for the data-state wording (empty, error, gone); `DataState` renders it. */
export const STATE = {
  empty: { el: 'Δεν βρήκαμε προϊόντα με αυτά τα φίλτρα.', en: "We didn't find any products with these filters." },
  emptyAction: { el: 'Καθάρισε τα φίλτρα', en: 'Clear the filters' },
  error: { el: 'Δεν φόρτωσαν οι τιμές. Δοκίμασε ξανά.', en: "The prices didn't load. Try again." },
  errorAction: { el: 'Δοκίμασε ξανά', en: 'Try again' },
  gone: {
    el: `Δεν βρήκαμε αυτό το προϊόν: δεν πωλείται αυτή τη στιγμή σε καμία από τις ${SOURCE_NAMES.length} πηγές ή η διεύθυνση δεν είναι σωστή.`,
    en: `We couldn't find this product: it is not on sale right now at any of the ${SOURCE_NAMES.length} sources, or the address is wrong.`,
  },
  goneAction: { el: 'Διάλεξε άλλο', en: 'Choose another' },
} satisfies Record<string, Text>;

const HOURS = { el: ['ώρας', 'ωρών'], en: ['hour', 'hours'] } as Forms;

/** «Οι τιμές του Skroutz είναι 26 ωρών.» / «Skroutz prices are 26 hours old.» (whole hours, never below 1). */
export const staleLine = (lang: Lang, source: string, since: string): string => {
  const h = plural(lang, Math.max(1, Math.floor((Date.now() - Date.parse(since)) / 3_600_000)), HOURS);
  return lang === 'el' ? `Οι τιμές του ${source} είναι ${h}.` : `${source} prices are ${h} old.`;
};
