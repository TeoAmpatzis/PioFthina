import type { BaseListing } from '../../types';
import { lazy, Suspense, type ReactNode } from 'react';
import type { CategoryConfig } from '../../lib/categories';
import type { CatalogueRecord } from '../../lib/catalogueFilters';
import { MAX_DROP } from '../../lib/deals';
import { aloneOf, saleOf, type Model } from '../../lib/data';
import { headlinePrice } from '../../lib/priceHeadline';
import { productHref } from '../../lib/productSelection';
import { CompareButton } from '../compare/CompareButton';
import { T, tr, useLang } from '../../lib/i18n';
import { isExamplePhoto, makerCount } from '../../lib/examplePhoto';
import { productImage } from '../../lib/images';
import { Badge } from '../../ui/Badge';
import { DealBadge } from '../../ui/DealBadges';
import { DEAL } from '../../ui/dealStrings';
import { badgeFor } from '../../ui/dealStrings';
import { Photo } from '../../ui/Photo';
import { PriceBlock } from '../../ui/PriceBlock';
import { PRODUCT } from '../product/productStrings';
import { visibleName } from '../../lib/titles';
import { lineValues, productSpecs } from './specs';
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

/** The first rows' photos load at once (they are on screen); the rest when scrolled near. */
const EAGER = 6;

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
  /** Table view (not cards, not pick, from 768 px): a real <table> with column headers instead of the compact list. */
  table?: boolean;
}
export default function ProductList<L extends BaseListing>({ cfg, products, cards, pick, onReset, emptyExtra, photos, chg, top, table }: Props<L>) {
  const lang = useLang();
  const th = (x: Parameters<typeof tr>[1]) => tr(lang, x);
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
  const body = (
    <>
      {rows.map((group, i) => {
        // Decision 10 over the offers that passed the filters: the row's price is one of the offers it stands for.
        const head = headlinePrice(group.map((p) => p.listing))!;
        const p = group.find((r) => r.listing === head.listing)!;
        const l = p.listing;
        const family = p.family;
        const row = pick?.({ ...family, listings: [l], cheapest: l });
        const extra = row?.listing?.(l) ?? row;
        const sale = saleOf(group.map((r) => r.listing), l);
        const alone = aloneOf(l);
        const badges = badgeFor({ confirmed: sale != null, alone: alone != null, declared: (l.drop ?? 0) > 0 && l.drop! <= MAX_DROP, low: l.lowestSince != null && l.price <= family.cheapest.price + 0.005 });
        const name = pick ? l.title || l.chip : visibleName(cfg.id, family.chip, l);
        const gpu = l as BaseListing & { vram?: number; memType?: string | null };
        const t = (x: Parameters<typeof tr>[1]) => tr(lang, x);
        const href = pick ? productHref(cfg.id, p.familySlug, l) : `/${cfg.id}/${p.familySlug}`;
        const sources = new Set(group.map((r) => r.listing.source)).size;
        // A spec model (PSU, RAM) mixes makers: the count replaces the cheapest one's brand, as on the product page.
        const makers = makerCount(cfg, group.map((r) => r.listing));
        const mixed = makers > 1 ? t(CV.makers(makers)) : null;
        // The photo is the whole family's, so the filtered offers don't change whether it is only an example.
        const example = !pick && (photos?.has(family.key) ?? false) && isExamplePhoto(cfg, family);
        const change = chg?.[family.key];
        // A card's length is every offer's of the model, as on the product page (ui/specs.ts), not the cheapest listing's.
        const specOf = cfg.id === 'gpu' && !pick ? { ...l, lengthMm: family.listings.map((x) => (x as BaseListing & { lengthMm?: number | null }).lengthMm) } : l;
        const vram = cfg.id === 'gpu' && gpu.vram ? `${gpu.vram} GB ${gpu.memType ?? ''}`.trim() : '';
        const line = lineValues(cfg.id, productSpecs(cfg.id, specOf, lang), lang);
        const known = (vram ? [vram, ...line].slice(0, 3) : line)
          .join(' · ')
          .replace(/(\d) (?=(?:W|GB|TB|MB|MHz|GHz|mm|Hz|RPM)\b)/g, '$1 '); // no orphan unit on a narrow line
        // Rows and table print no brand line: the count joins the specs line.
        const specLine = [known, cards || pick ? null : mixed].filter(Boolean).join(' · ');
        const key = pick ? p.key : p.familyKey;
        const cls = `catalogue-item${cards ? (pick ? '' : ' cv-item') : ' cv-row'}${pick ? ' catalogue-item--pick' : ''}${extra?.dim ? ' opacity-50' : ''}`;
        const art = (
          <span className="cv-art" title={example && !cards ? t(T.examplePhoto) : undefined}>
            <Photo image={productImage(cfg.id, family.key, photos?.has(family.key) ?? false)} size={cards ? 'lg' : 'md'} icon={cfg.icon} alt="" eager={i < EAGER} />
            {cards && !pick && top?.has(family.key) && <span className="cv-art__n">{t(CV.prices(group.length))}</span>}
            {example &&
              (cards ? (
                <span className="cv-art__ex" title={t(T.examplePhoto)}>{t(PRODUCT.photoShort)}</span>
              ) : (
                <span className="sr-only">{t(T.examplePhoto)}</span>
              ))}
          </span>
        );
        const main = (
          <div className="catalogue-main">
            {cards && (
              <p className="cv-brand">
                {/* Graphics cards and processors: the brand is the chip's maker, true of every offer. */}
                {/* A name that starts with its brand says it already (G16). */}
                {[(mixed && !tier) || name.toLowerCase().startsWith(l.brand.toLowerCase()) ? null : l.brand, mixed ?? (pick ? t(CV.prices(group.length)) : null)].filter(Boolean).join(' · ')}
              </p>
            )}
            <a data-product-link href={href} title={name}>
              {name}
            </a>
            {/* Nothing stated: a quiet «—» (the page's one notice says what it means, CategoryLayout). */}
            <p className="catalogue-specs">{specLine || '—'}</p>
            {tier && (
              <span className="catalogue-tier">
                <Suspense fallback={null}>
                  <CatalogueTier kind={tier} chip={l.chip} res="1440p" vram={gpu.vram} />
                </Suspense>
              </span>
            )}
            {(badges.length > 0 || l.highRef != null || l.lowRef != null || row?.badge) && (
              <span className="catalogue-badges">
                {badges.map((b) =>
                  b === 'confirmed' || b === 'alone' ? <DealBadge key={b} kind={b} pct={(sale ?? alone)!.pct} /> : b === 'declared' ? <DealBadge key={b} kind={b} pct={l.drop!} source={l.source} /> : <DealBadge key={b} kind={b} />,
                )}
                {l.highRef != null && <Badge tone="warning">{t(DEAL.high)}</Badge>}
                {l.lowRef != null && <Badge tone="warning">{t(DEAL.unusual)}</Badge>}
                {row?.badge}
              </span>
            )}
          </div>
        );
        const price = (
          <div className="catalogue-price">
            <PriceBlock headline={head} dealPct={sale?.pct} size="md" />
            {!pick && <p className="cv-count">{t(CV.pricesFrom(group.length, sources))}</p>}
          </div>
        );
        // In the table the column header says «30-day change»; the pill keeps its own label only in the list.
        // A4: a deal badge's percent has another base (the usual price, or the shop's own), so next to one the pill names its own.
        const vs = !table && badges.some((b) => b !== 'low');
        const chgPill = (
          <span className={`cv-chg${vs ? ' cv-chg--vs' : ''}${change == null || change === 0 ? ' cv-chg--none' : change > 0 ? ' cv-chg--up' : ' cv-chg--down'}`} title={t(CV.day30Since)}>
            <span className="sr-only">{t(CV.day30Since)}: </span>
            {!table && (
              <span className="cv-chg__l" aria-hidden="true">
                {t(vs ? CV.day30Vs : CV.day30Short)}
              </span>
            )}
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
        );
        const action = (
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
        );
        if (table)
          return (
            <tr className={cls} key={key} data-product-key={key}>
              <td className="cv-td-prod">
                <div className="cv-prod">
                  {art}
                  {main}
                </div>
              </td>
              <td className="cv-td-chg">{chgPill}</td>
              <td className="cv-td-price">{price}</td>
              <td className="cv-td-act">{action}</td>
            </tr>
          );
        return (
          <li className={cls} key={key} data-product-key={key}>
            {art}
            {main}
            {price}
            {!cards && !pick && chgPill}
            {action}
            {cards && !pick && (
              <a className="cv-cta" href={href} tabIndex={-1} aria-hidden="true">
                {t(CV.see(group.length))}
              </a>
            )}
          </li>
        );
      })}
    </>
  );
  if (table)
    return (
      <table className="catalogue-rows catalogue-table">
        <thead>
          <tr>
            <th scope="col">{th(CV.product)}</th>
            <th scope="col">{th(CV.day30Change)}</th>
            <th scope="col">{th(CV.lowestPrice)}</th>
            <th scope="col">
              <span className="sr-only">{th(CV.actions)}</span>
            </th>
          </tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
    );
  return <ul className={cards ? 'catalogue-cards' : 'catalogue-rows'}>{body}</ul>;
}
