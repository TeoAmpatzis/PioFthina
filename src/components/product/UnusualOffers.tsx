// Offers at a suspect price (ModelEntry.suspects, src/lib/sanity.ts), under the product page's prices: each with its mark,
// apart from the offers, so none is taken for the lowest price.
import { ArrowUpRight } from 'lucide-react';
import { formatPrice } from '../../lib/data';
import { titleLang } from '../../lib/format';
import { tr, useLang } from '../../lib/i18n';
import { offerTotal } from '../../lib/offers';
import { SOURCES } from '../../lib/sources';
import type { BaseListing } from '../../types';
import { Badge } from '../../ui/Badge';
import { DEAL } from '../../ui/dealStrings';
import { seeOn } from '../../ui/sourceStrings';
import { UI } from '../../ui/strings';
import { MORE } from './productMoreStrings';

export function UnusualOffers({ offers }: { offers: BaseListing[] }) {
  const lang = useLang();
  return (
    <section aria-labelledby="unusual-title" className="product-unusual" data-unusual>
      <h3 id="unusual-title">{tr(lang, MORE.unusualTitle)}</h3>
      <p className="product-note">{tr(lang, MORE.unusualNote)}</p>
      <ul className="product-olist">
        {offers.map((l) => {
          const t = offerTotal(l);
          return (
            <li key={`${l.source}:${l.id}`} className="product-orow">
              <span className="product-osrc">
                <strong><span className="pdot" data-src={l.source} aria-hidden="true" />{SOURCES[l.source].label}</strong>
              </span>
              <span className="product-otitle">
                <span title={l.title} lang={titleLang(l.title)}>{l.title}</span>
                <span><Badge tone="warning">{tr(lang, DEAL.unusual)}</Badge></span>
              </span>
              <span className="num product-oprice">{formatPrice(l.price, lang)}</span>
              <span className={`num product-oship ${t == null ? 'text-faint' : 'text-ok'}`}>
                {t == null ? tr(lang, MORE.shipUnknown) : l.shipping === 0 ? tr(lang, MORE.shipFree) : tr(lang, MORE.shipPlus).replace('{p}', formatPrice(l.shipping!, lang))}
              </span>
              <span className="product-ogo">
                <a href={l.url} target="_blank" rel="nofollow noopener noreferrer" className="ui-btn ui-btn--secondary tap">
                  {seeOn(lang, l.source)}<ArrowUpRight className="size-4" aria-hidden="true" />
                  <span className="sr-only">{` (${tr(lang, UI.newTab)})`}</span>
                </a>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
