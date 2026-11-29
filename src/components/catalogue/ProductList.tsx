import type { BaseListing } from '../../types';
import { lazy, Suspense, type ReactNode } from 'react';
import type { CategoryConfig } from '../../lib/categories';
import type { CatalogueRecord } from '../../lib/catalogueFilters';
import { saleOf, type Model } from '../../lib/data';
import { headlinePrice } from '../../lib/priceHeadline';
import { productHref } from '../../lib/productSelection';
import { CompareButton } from '../compare/CompareButton';
import { tr, useLang } from '../../lib/i18n';
import { productImage } from '../../lib/images';
import { DealBadge } from '../../ui/DealBadges';
import { badgeFor } from '../../ui/dealStrings';
import { Photo } from '../../ui/Photo';
import { PriceBlock } from '../../ui/PriceBlock';
import { productSpecs } from './specs';
import { CV } from './strings';
import './catalogue.css';
import './v4.css';

// The tier needs the benchmark table (src/engine/data/tiers): its own chunk, drawn after the rows into a line kept for it (CLS 0).
const CatalogueTier = lazy(() => import('./CatalogueTier'));
// The empty state is rare: its own chunk (shared with the product page's "not on sale"), keeping the category page's
// first script within its 110 KB (G9); its room is kept while it loads.
const DataState = lazy(() => import('../../ui/DataState').then((m) => ({ default: m.DataState })));
// "My list" (Task 3.4): the heart's code and the list's store are not in the category page's script; the heart's room is kept.
const HeartButton = lazy(() => import('../mylist/HeartButton').then((m) => ({ default: m.HeartButton })));

/** Pick mode (`?pick=1`, src/components/PickView.tsx): what a model's row adds. */
export interface RowExtra<L extends BaseListing> {
  /** Conservative exact-listing fit badge; absent outside pick mode. */
  badge?: ReactNode;
  /** Greyed: "Only compatible" is off and the model would be hidden (its reason is in `extra`). */
  dim: boolean;
  /** Findings and the "Add to build" button, under the name. */
  extra: ReactNode;
  /** Per offer in the open row (graphics cards: each card is added on its own): greyed or not, and what it adds. */
  listing?: (l: L) => { dim: boolean; extra: ReactNode };
}
export type RowPick<L extends BaseListing> = (m: Model<L>) => RowExtra<L>;

interface Props<L extends BaseListing> {
  cfg: CategoryConfig<L>;
  /** A model's records come one after the other (CategoryView groups them); in pick mode every record is its own row. */
  products: CatalogueRecord<L>[];
  cards: boolean;
  pick?: RowPick<L>;
  onReset: () => void;
  emptyExtra?: ReactNode;
  /** Keys of the models that have a photo (list.v2.json `photos`); without it every row shows the category icon. */
  photos?: Set<string>;
  /** V4 30-day change per model key (list file `trend.chg`; 0 = under 1%, missing = no price 30 days ago): the rows' «30 ημέρες» pill. */
  chg?: Record<string, number>;
  /** V4: the models with the most offers (badge «N τιμές» on their card). */
  top?: Set<string>;
}
export default function ProductList<L extends BaseListing>({ cfg, products, cards, pick, onReset, emptyExtra, photos, chg, top }: Props<L>) {
  const lang = useLang();
  if (!products.length)
    return (
      <div className="catalogue-empty">
        {emptyExtra}
        <Suspense fallback={<div className="min-h-52" />}>
          <DataState kind="empty" onAction={onReset} />
        </Suspense>
      </div>
    );
  const rows: CatalogueRecord<L>[][] = [];
  for (const p of products) {
    const last = rows[rows.length - 1];
    if (!pick && last?.[0].familyKey === p.familyKey) last.push(p);
    else rows.push([p]);
  }
  const tier = cfg.id === 'gpu' || cfg.id === 'cpu' ? cfg.id : null;
  return (
    <ul className={cards ? 'catalogue-cards' : 'catalogue-rows'}>
      {rows.map((group) => {
        // Decision 10 over the offers that passed the filters: the row's price is one of the offers it stands for.
        const head = headlinePrice(group.map((p) => p.listing))!;
        const p = group.find((r) => r.listing === head.listing)!;
        const l = p.listing;
        const family = p.family;
        const row = pick?.({ ...family, listings: [l], cheapest: l });
        const extra = row?.listing?.(l) ?? row;
        const sale = saleOf(group.map((r) => r.listing), l);
        const badges = badgeFor({ confirmed: sale != null, declared: (l.drop ?? 0) > 0, low: l.lowestSince != null && l.price <= family.cheapest.price + 0.005 });
        const name = pick ? l.title || l.chip : family.chip;
        const gpu = l as BaseListing & { vram?: number; memType?: string | null };
        const t = (x: Parameters<typeof tr>[1]) => tr(lang, x);
        const href = pick ? productHref(cfg.id, p.familySlug, l) : `/${cfg.id}/${p.familySlug}`;
        const sources = new Set(group.map((r) => r.listing.source)).size;
        const partners = cfg.id === 'gpu' ? new Set(group.map((r) => (r.listing as BaseListing & { partner?: string }).partner).filter(Boolean)).size : 0;
        const change = chg?.[family.key];
        const known = [cfg.id === 'gpu' && gpu.vram ? `${gpu.vram} GB ${gpu.memType ?? ''}`.trim() : '', ...productSpecs(cfg.id, l, lang).map((s) => s.value)]
          .filter(Boolean)
          .slice(0, 3)
          .join(' · ');
        return (
          <li className={`catalogue-item${cards ? (pick ? '' : ' cv-item') : ' cv-row'}${pick ? ' catalogue-item--pick' : ''}${extra?.dim ? ' opacity-50' : ''}`} key={pick ? p.key : p.familyKey} data-product-key={pick ? p.key : p.familyKey}>
            <span className="cv-art">
              <Photo image={productImage(cfg.id, family.key, photos?.has(family.key) ?? false)} size={cards ? 'lg' : 'md'} icon={cfg.icon} alt="" />
              {cards && !pick && top?.has(family.key) && <span className="cv-art__n">{t(CV.prices(group.length))}</span>}
            </span>
            <div className="catalogue-main">
              {cards && (
                <p className="cv-brand">
                  {l.brand}
                  {partners > 1 ? ` · ${t(CV.makers(partners))}` : ` · ${t(CV.prices(group.length))}`}
                </p>
              )}
              <a data-product-link href={href} title={name}>
                {name}
              </a>
              {/* Nothing stated: a quiet «—» (the page's one notice says what it means, CategoryLayout). */}
              <p className="catalogue-specs">{known || '—'}</p>
              {tier && (
                <span className="catalogue-tier">
                  <Suspense fallback={null}>
                    <CatalogueTier kind={tier} chip={l.chip} res="1440p" vram={gpu.vram} />
                  </Suspense>
                </span>
              )}
              {(badges.length > 0 || row?.badge) && (
                <span className="catalogue-badges">
                  {badges.map((b) =>
                    b === 'confirmed' ? <DealBadge key={b} kind={b} pct={sale!.pct} /> : b === 'declared' ? <DealBadge key={b} kind={b} pct={l.drop!} source={l.source} /> : <DealBadge key={b} kind={b} />,
                  )}
                  {row?.badge}
                </span>
              )}
            </div>
            <div className="catalogue-price">
              <PriceBlock headline={head} dealPct={sale?.pct} size="md" />
              {!pick && <p className="cv-count">{t(CV.pricesFrom(group.length, sources))}</p>}
            </div>
            {!cards && !pick && (
              <span className={`cv-chg${change == null || change === 0 ? ' cv-chg--none' : change > 0 ? ' cv-chg--up' : ' cv-chg--down'}`} title={t(CV.day30)}>
                <span className="sr-only">{t(CV.day30)}: </span>
                {change == null ? (
                  <>
                    —<span className="sr-only">{t(CV.noBase)}</span>
                  </>
                ) : change === 0 ? (
                  '0%'
                ) : (
                  `${change > 0 ? '+' : '−'}${Math.abs(change)}%`
                )}
              </span>
            )}
            <div className="catalogue-action">
              {/* The builder's picker (`pick`) has "Add to build" here instead. */}
              {extra?.extra ?? (
                <>
                  <span className="catalogue-heart">
                    <Suspense fallback={null}>
                      <HeartButton cat={cfg.id} slug={p.familySlug} price={family.cheapest.price} name={name} />
                    </Suspense>
                  </span>
                  <CompareButton iconOnly item={{ cat: cfg.id, slug: p.familySlug }} name={name} />
                </>
              )}
            </div>
            {cards && !pick && (
              <a className="cv-cta" href={href} tabIndex={-1} aria-hidden="true">
                {t(CV.see(group.length))}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
