import { formatPrice } from '../lib/format';
import { tr, useLang } from '../lib/i18n';
import type { Headline } from '../lib/priceHeadline';
import { PRICE } from './priceStrings';

/** Builds and search have no per-offer list: just an amount, with or without "+ shipping". */
type Simple = { amount: number; plus: boolean };

/**
 * The big price (decision 10): the final price with "product price · shipping" below it, or the product price with
 * "+ shipping". The −N% sits on the product-price line, never on the big price. Free shipping: the product price is the
 * big number itself, so it is not written again (A11) and the −N% sits on the "free shipping" line.
 */
export function PriceBlock({ headline, dealPct, size = 'lg' }: { headline: Headline | Simple; dealPct?: number | null; size?: 'lg' | 'md' }) {
  const lang = useLang();
  const p = (n: number) => formatPrice(n, lang);
  const fill = (t: (typeof PRICE)[keyof typeof PRICE], n: number) => tr(lang, t).replace('{price}', p(n));
  const full = 'kind' in headline ? headline : null;
  const total = full?.kind === 'total' ? full : null;
  const plus = 'kind' in headline ? headline.kind === 'plus' : headline.plus;

  const productLine = total && total.shipping !== 0 ? fill(PRICE.productPrice, total.price) : null;
  const shipLine = total ? (total.shipping === 0 ? tr(lang, PRICE.freeShipping) : fill(PRICE.shipping, total.shipping)) : null;
  const deal = total && dealPct != null ? tr(lang, PRICE.discount).replace('{n}', String(Math.round(dealPct))) : null;
  const label = [
    `${p(headline.amount)}, ${total ? tr(lang, PRICE.finalPrice) : plus ? tr(lang, PRICE.plusShipping) : ''}`.replace(/, $/, ''),
    [productLine, deal, shipLine].filter(Boolean).join(', '),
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
              <span className="ui-num">{productLine ?? shipLine}</span>
              {dealPct != null && <span className="ui-badge ui-badge--success ui-num">−{Math.round(dealPct)}%</span>}
            </span>
            {productLine && <span className="ui-num">{shipLine}</span>}
          </>
        )}
        {plus && <span>{tr(lang, PRICE.plusShipping)}</span>}
      </span>
    </div>
  );
}
