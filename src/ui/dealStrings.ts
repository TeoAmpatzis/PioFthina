import type { Text } from '../lib/i18n';

/** confirmed = our own rule (deals.ts, read through saleOf); declared = the cheapest offer's `drop` (the shop's word). */
export function badgeFor(x: { confirmed: boolean; alone?: boolean; declared: boolean; low: boolean }): ('confirmed' | 'alone' | 'declared' | 'low')[] {
  const out: ('confirmed' | 'alone' | 'declared' | 'low')[] = [];
  if (x.confirmed) out.push('confirmed');
  else if (x.alone) out.push('alone'); // our own measurement, so it goes before the shop's word
  else if (x.declared) out.push('declared');
  if (x.low) out.push('low');
  return out;
}

/** The badges' names, without the percentage (the «Πώς βγαίνουν οι τιμές» page names them the same way). */
export const DEAL_NAME = {
  confirmed: { el: 'Επιβεβαιωμένη', en: 'Confirmed' },
  declared: { el: 'Δηλωμένη από το κατάστημα', en: 'Declared by the shop' },
  alone: { el: 'Μόνο μία τόσο χαμηλή τιμή', en: 'Only one price this low' },
} satisfies Record<string, Text>;

/** {pct} and {source} are filled by DealBadge. */
export const DEAL = {
  confirmed: { el: `${DEAL_NAME.confirmed.el} −{pct}%`, en: `${DEAL_NAME.confirmed.en} −{pct}%` },
  confirmedHelp: {
    el: 'Κάτω από τη συνηθισμένη τιμή των τελευταίων 30 ημερών, με βάση τις τιμές που καταγράφουμε.',
    en: 'Below the usual price of the last 30 days, based on the prices we record.',
  },
  declared: { el: `${DEAL_NAME.declared.el} −{pct}%`, en: `${DEAL_NAME.declared.en} −{pct}%` },
  declaredHelp: {
    el: 'Το λέει το {source}· δεν το έχουμε επιβεβαιώσει με το ιστορικό.',
    en: '{source} says so; we have not confirmed it with the history.',
  },
  low: { el: 'Χαμηλότερη που έχουμε καταγράψει', en: 'Lowest we have recorded' },
  lowShort: { el: 'Νέο χαμηλό', en: 'New low' }, // the deals card: one line next to the other badge
  alone: { el: `${DEAL_NAME.alone.el} −{pct}%`, en: `${DEAL_NAME.alone.en} −{pct}%` },
  aloneHelp: {
    el: 'Κάτω από τη συνηθισμένη τιμή, αλλά οι άλλες τιμές είναι αρκετά υψηλότερες, οπότε δεν τη λέμε επιβεβαιωμένη.',
    en: 'Below the usual price, but the other prices are much higher, so we do not call it confirmed.',
  },
  unusual: { el: 'Ασυνήθιστη τιμή, έλεγξε το κατάστημα', en: 'Unusual price, check the shop' },
  high: { el: 'Ασυνήθιστα ψηλή τιμή', en: 'Unusually high price' },
  highNote: {
    el: 'Πολύ πάνω από τη συνηθισμένη τιμή (περίπου {price}). Έλεγξε την προσφορά πριν αγοράσεις.',
    en: 'Far above the usual price (about {price}). Check the offer before buying.',
  },
  lowNote: {
    el: 'Πολύ κάτω από τη συνηθισμένη τιμή (περίπου {price}). Έλεγξε την προσφορά πριν αγοράσεις.',
    en: 'Far below the usual price (about {price}). Check the offer before buying.',
  },
} satisfies Record<string, Text>;
