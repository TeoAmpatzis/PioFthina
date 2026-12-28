// A product page's alternatives (R2; data: lib/alternatives.ts via derive.modelChunks): up to three groups —
// «Φθηνότερες», «Παρόμοιας τιμής», «Ισχυρότερες» (graphics cards and CPUs only: our tier) — of photo cards with the
// name, the first three stated specs (those this model does not share are marked), the price and its difference from
// this model's lowest product price, the tier step, «Σύγκρινε» (a compare share link of the two) and the link itself.
// A grid on wide screens, a snapping sideways row on phones. Every alternative the data holds is drawn.
import { ArrowRight, ArrowUpRight, GitCompareArrows, Scale, TrendingDown, type LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import { COMPARE_ENABLED } from '../../lib/compare/flag';
import { isComparable, shareSearch } from '../../lib/compare/refs';
import { formatPrice } from '../../lib/data';
import { tr, useLang } from '../../lib/i18n';
import { productImage } from '../../lib/images';
import type { Category, ModelEntry } from '../../types';
import { specsOf } from '../../ui/specs';
import { UI } from '../../ui/strings';
import ProductPhoto from '../ProductPhoto';
import { MORE } from './productMoreStrings';

type Alt = ModelEntry['alternatives'][number];
const GROUPS: { kind: Alt['kind']; icon: LucideIcon }[] = [
  { kind: 'cheaper', icon: TrendingDown },
  { kind: 'similar', icon: Scale },
  { kind: 'stronger', icon: ArrowUpRight },
];

export function Alternatives({ cat, icon, entry }: { cat: Category; icon: LucideIcon; entry: ModelEntry }) {
  const lang = useLang();
  // The same base that picked them (derive.modelChunks): the usual price when today's is marked unusually high.
  const usual = entry.listings.find((l) => l.highRef != null)?.highRef;
  const price = useMemo(() => usual ?? Math.min(...entry.listings.map((l) => l.price)), [entry, usual]);
  // This model's own spec values: an alternative's values it does not share are marked as the difference.
  const own = useMemo(() => new Set(specsOf(cat, entry.listings, lang).map((s) => s.value)), [cat, entry, lang]);
  const groups = GROUPS.map((g) => ({ ...g, items: entry.alternatives.filter((a) => a.kind === g.kind) })).filter((g) => g.items.length > 0);
  if (groups.length === 0) return null;
  const compare = COMPARE_ENABLED && isComparable(cat);
  return (
    <section aria-label={tr(lang, UI.alternativesTitle)} data-alternatives className="product-alts">
      <div className="product-sec-head">
        <h2 className="disp product-h2">{tr(lang, UI.alternativesTitle)}</h2>
        <p className="product-sub">{tr(lang, MORE.altSub)}</p>
        {usual != null && <p className="product-sub">{tr(lang, MORE.altFromUsual).replace('{price}', formatPrice(usual, lang))}</p>}
      </div>
      {groups.map((g) => (
        <div key={g.kind} data-alt-list={g.kind} className="product-alt-group">
          <h3 className="product-alt-h">
            <span className="product-alt-hi" data-kind={g.kind} aria-hidden="true">
              <g.icon className="size-4" />
            </span>
            {tr(lang, MORE[`alt_${g.kind}`])}
            <span className="num product-alt-n">{g.items.length}</span>
          </h3>
          <ul className="product-alt-row">
            {g.items.map((a) => {
              const d = a.price - price;
              const pct = Math.round((d / price) * 100);
              const dir = pct === 0 ? 'eq' : d < 0 ? 'down' : 'up';
              const spec = typeof a.spec === 'string' ? a.spec : a.spec?.[lang === 'el' ? 0 : 1];
              const step = a.tier != null && entry.tier != null ? a.tier - entry.tier : null;
              const share = compare ? shareSearch(cat, [{ cat, slug: entry.slug }, { cat, slug: a.slug }]) : '';
              return (
                <li key={a.key} className="product-alt">
                  <a href={`/${cat}/${a.slug}`} data-alt className="product-alt-link tap">
                    <span className="product-alt-photo">
                      <ProductPhoto image={productImage(cat, a.key, a.img)} size="lg" icon={icon} alt="" />
                    </span>
                    <span className="product-alt-name">{a.chip}</span>
                    {spec && (
                      <span className="product-alt-spec">
                        {spec.split(' · ').map((v) => (
                          <span key={v} data-diff={!own.has(v) || undefined}>
                            {v}
                          </span>
                        ))}
                      </span>
                    )}
                    {a.tier != null && (
                      <span className="product-alt-tier num">
                        {tr(lang, MORE.altTier).replace('{n}', String(a.tier))}
                        {step != null && step !== 0 && <b data-dir={step > 0 ? 'up' : 'down'}>{step > 0 ? `+${step}` : `−${-step}`}</b>}
                      </span>
                    )}
                    <span className="product-alt-foot">
                      <span className="disp num product-alt-price">{formatPrice(a.price, lang)}</span>
                      <span className="num product-alt-diff" data-dir={dir}>
                        {dir === 'eq' ? tr(lang, MORE.altSame) : `${d < 0 ? '−' : '+'}${formatPrice(Math.abs(d), lang)} · ${d < 0 ? '−' : '+'}${Math.abs(pct)}%`}
                      </span>
                    </span>
                    <span className="product-alt-open">
                      {tr(lang, MORE.altOpen)}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </a>
                  {share && (
                    <a href={`/compare${share}`} className="product-alt-cmp tap">
                      <GitCompareArrows className="size-4" aria-hidden="true" />
                      {tr(lang, MORE.altCompare)}
                      <span className="sr-only">{`: ${entry.chip} – ${a.chip}`}</span>
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
