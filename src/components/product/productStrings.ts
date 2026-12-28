import { tr, type Lang, type Text } from '../../lib/i18n';

export const PRODUCT = {
  photo: { el: 'Ενδεικτική φωτογραφία οικογένειας', en: 'Family example photo' },
  photoShort: { el: 'Ενδεικτική φωτό', en: 'Example photo' },
  photoNote: { el: 'Η φωτογραφία αφορά την οικογένεια, όχι επαληθευμένα τη συγκεκριμένη καταχώριση.', en: 'Family image; not a verified photo of this listing.' },
  history: { el: 'Ιστορικό τιμών έως ένα χρόνο', en: 'Up to one year of price history' },
  usualBelow: { el: '{n}% κάτω από τη συνηθισμένη τιμή των τελευταίων 30 ημερών', en: '{n}% below the usual price of the last 30 days' },
  usualAbove: { el: '{n}% πάνω από τη συνηθισμένη τιμή των τελευταίων 30 ημερών', en: '{n}% above the usual price of the last 30 days' },
  usualEqual: { el: 'Στη συνηθισμένη τιμή των τελευταίων 30 ημερών', en: 'At the usual price of the last 30 days' },
  usualNew: { el: 'Νέο στη λίστα μας', en: 'New to our list' },
  lowestFinal: { el: 'Χαμηλότερη τελική τιμή τώρα', en: 'Lowest final price now' },
  lowestNow: { el: 'Χαμηλότερη τιμή τώρα', en: 'Lowest price now' },
  makers: { el: '{n} κατασκευαστές', en: '{n} makers' },
  cheapestMaker: { el: 'φθηνότερη: {m}', en: 'cheapest: {m}' },
  fromSources: { el: '{p} από {n} πηγές', en: '{p} from {n} sources' },
  fromSource: { el: '{p} από 1 πηγή', en: '{p} from 1 source' },
  watch: { el: 'Στη λίστα μου', en: 'Save to my list' },
  watching: { el: 'Στη λίστα σου', en: 'In your list' },
  similar: { el: 'Δες παρόμοια', en: 'See similar' },
  toShop: { el: 'Στο κατάστημα', en: 'To the shop' },
  tabs: { el: 'Ενότητες', en: 'Sections' },
  tabFaq: { el: 'Ερωτήσεις', en: 'Questions' },
  tabPrices: { el: 'Τιμές', en: 'Prices' },
  tabHistory: { el: 'Ιστορικό τιμής', en: 'Price history' },
  tabFit: { el: 'Ταιριάζει με', en: 'Fits with' },
  tabSpecs: { el: 'Χαρακτηριστικά', en: 'Specs' },
  variants: { el: 'Σχετικές οικογένειες', en: 'Related families' },
} satisfies Record<string, Text>;

/** «1 τιμή» / «127 τιμές» (the board's price count). */
export const pricesText = (lang: Lang, n: number) => `${n.toLocaleString(lang === 'el' ? 'el-GR' : 'en-GB')} ${tr(lang, n === 1 ? { el: 'τιμή', en: 'price' } : { el: 'τιμές', en: 'prices' })}`;
