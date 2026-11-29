import type { Text } from '../lib/i18n';

/** confirmed = our own rule (deals.ts, read through saleOf); declared = the cheapest offer's `drop` (the shop's word). */
export function badgeFor(x: { confirmed: boolean; declared: boolean; low: boolean }): ('confirmed' | 'declared' | 'low')[] {
  const out: ('confirmed' | 'declared' | 'low')[] = [];
  if (x.confirmed) out.push('confirmed');
  else if (x.declared) out.push('declared');
  if (x.low) out.push('low');
  return out;
}

/** The badges' names, without the percentage (the «Πώς βγαίνουν οι τιμές» page names them the same way). */
export const DEAL_NAME = {
  confirmed: { el: 'Επιβεβαιωμένη', en: 'Confirmed' },
  declared: { el: 'Δηλωμένη από το κατάστημα', en: 'Declared by the shop' },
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
  low: { el: 'Ιστορικά χαμηλή', en: 'All-time low' },
} satisfies Record<string, Text>;
