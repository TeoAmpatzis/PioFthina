import { UI } from '../ui/strings';
import type { HistoryLow } from './data';
import { formatPrice } from './format';
import { tr, type Lang } from './i18n';
import { SOURCE_NAMES } from './sources';

// The all-time low's sentence under the price chart. Its own module: only the lazy history card needs it, so the product page's
// first load (which reads priceSummary for the 30-day pill) does not carry it.

const fullDate = (d: string) => d.split('-').reverse().join('/');

/** The all-time low's sentence (exported for the unit tests). */
export function lowSentence(lang: Lang, low: HistoryLow, outside: boolean): string {
  const price = formatPrice(low.price, lang);
  if (low.source === 'skroutz' && low.date) {
    // an imported Skroutz day ("i": 1): Skroutz's, with its day
    const text = tr(lang, UI.historyLowSkroutzDay).replace('{p}', price).replace('{d}', fullDate(low.date));
    return text + (outside ? tr(lang, UI.historyLowOutside) : '');
  }
  if (low.source === 'skroutz') return tr(lang, UI.historyLowSkroutz).replace('{p}', price);
  return (
    tr(lang, UI.historyLowOwn)
      .replace('{p}', price)
      .replace('{d}', fullDate(low.date!))
      .replace('{n}', String(SOURCE_NAMES.length))
      .replace('{s}', fullDate(low.ownSince ?? low.since)) + (outside ? tr(lang, UI.historyLowOutside) : '')
  );
}
