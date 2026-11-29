import { formatPrice } from '../lib/format';
import { tr, useLang } from '../lib/i18n';
import type { Headline } from '../lib/priceHeadline';
import { PRICE } from './priceStrings';

/** Builds and search have no per-offer list: just an amount, with or without "+ shipping". */
type Simple = { amount: number; plus: boolean };

/**
 * The big price (decision 10): the final price with "product price · shipping" below it, or the product price with
 * "+ shipping" and the lowest known final price below it. The −N% sits on the product-price line, never on the big price.
 */
export function PriceBlock({ headline, dealPct, size = 'lg' }: { headline: Headline | Simple; dealPct?: number | null; size?: 'lg' | 'md' }) {
  const lang = useLang();
  const p = (n: number) => formatPrice(n, lang);
  const fill = (t: (typeof PRICE)[keyof typeof PRICE], n: number) => tr(lang, t).replace('{price}', p(n));
  const full = 'kind' in headline ? headline : null;
  const total = full?.kind === 'total' ? full : null;
  const known = full?.kind === 'plus' ? full.knownFrom : null;
  const plus = 'kind' in headline ? headline.kind === 'plus' : headline.plus;

  const productLine = total ? fill(PRICE.productPrice, total.price) : null;
  const shipLine = total ? (total.shipping === 0 ? tr(lang, PRICE.freeShipping) : fill(PRICE.shipping, total.shipping)) : null;
  const deal = productLine && dealPct != null ? tr(lang, PRICE.discount).replace('{n}', String(Math.round(dealPct))) : null;
  const label = [
    `${p(headline.amount)}, ${total ? tr(lang, PRICE.finalPrice) : plus ? tr(lang, PRICE.plusShipping) : ''}`.replace(/, $/, ''),
    productLine && `${productLine}${deal ? `, ${deal}` : ''}, ${shipLine}`,
    known != null && fill(PRICE.knownFrom, known),
  ].filter(Boolean).join('; ');

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-0.5">
      <span className={`ui-num font-bold text-fg ${size === 'lg' ? 'text-3xl' : 'text-xl'}`} aria-hidden="true">
        {p(headline.amount)}
      </span>
      <span className="flex flex-col gap-0.5 text-sm text-muted" aria-hidden="true">
        {total && (
          <>
            <span className="flex flex-wrap items-center gap-x-2">
              <span className="ui-num">{productLine}</span>
              {dealPct != null && <span className="ui-badge ui-badge--success ui-num">−{Math.round(dealPct)}%</span>}
            </span>
            <span className="ui-num">{shipLine}</span>
          </>
        )}
        {plus && <span>{tr(lang, PRICE.plusShipping)}</span>}
        {known != null && <span className="ui-num">{fill(PRICE.knownFrom, known)}</span>}
      </span>
    </div>
  );
}
