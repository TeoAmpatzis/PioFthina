// A product page's hero (V4 boards Product / ProductAny / Prod_psu, Phase 3B): the crumbs, then two columns — the photo
// stage (the model's photo, or the category's art from src/ui/art.tsx when it has none, decision 10) and the main
// column: maker / price-count badges, the name (Play, gradient on the model part), the tier lines (graphics cards:
// three resolutions, processors: one; never fps), the key specs as chips, the size variants, then the price card:
// deal badges, the big price (decision 10: lib/priceHeadline + ui/PriceBlock; the −N% only on the product-price line),
// the 30-day pill (lib/priceSummary, the Confirmed deal's window), «Δες στο <πηγή>», the list heart with its words,
// "Add to build" (`action`) and the compare switch (`compare`); the "found a mistake?" line under the card.
import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import type { CategoryConfig } from '../../lib/categories';
import { MAX_DROP } from '../../lib/deals';
import { aloneOf, saleOf, type Model } from '../../lib/data';
import { isExamplePhoto } from '../../lib/examplePhoto';
import { T, tr, useLang } from '../../lib/i18n';
import { formatPrice } from '../../lib/format';
import { productImage } from '../../lib/images';
import type { Headline } from '../../lib/priceHeadline';
import { contradictsMark, MEDIAN_DAYS, medianSummary } from '../../lib/priceSummary';
import { psuPowerText } from '../../lib/psuPower';
import { psuProductKey } from '../../lib/psuProduct';
import { visibleName } from '../../lib/titles';
import type { BaseListing, GpuListing, ModelEntry, PsuListing } from '../../types';
import { Badge } from '../../ui/Badge';
import { DealBadge } from '../../ui/DealBadges';
import { badgeFor, DEAL } from '../../ui/dealStrings';
import { PriceBlock } from '../../ui/PriceBlock';
import { sellerLine } from '../../ui/PriceCell';
import { SourceButton } from '../../ui/SourceButton';
import { UI } from '../../ui/strings';
import ProductPhoto from '../ProductPhoto';
import { keySpecs } from './keySpecs';
import { PRODUCT, pricesText } from './productStrings';

// Lazy as on the category page (its own chunk, with the tier tables): each line keeps its room until it arrives (CLS 0).
const TierLabel = lazy(() => import('../../ui/TierLabel').then((m) => ({ default: m.TierLabel })));
const TierBlock = lazy(() => import('../../ui/TierLabel').then((m) => ({ default: m.TierBlock })));
const HeartButton = lazy(() => import('../mylist/HeartButton').then((m) => ({ default: m.HeartButton })));
// The art is the fallback picture (no photo): its own chunk, inside a stage whose size is fixed.
const CategoryArt = lazy(() => import('../../ui/art').then((m) => ({ default: m.CategoryArt })));
/** Categories whose name is a spec (chip, kit, wattage): the whole name carries the gradient; others keep the maker plain. */
const SPEC_NAMES = new Set(['gpu', 'cpu', 'ram', 'psu']);

export function ProductHeader({
  cfg,
  model,
  entry,
  photo,
  head,
  crumbs,
  action,
  compare,
  report,
  variants,
  checked,
}: {
  cfg: CategoryConfig<BaseListing>;
  model: Model<BaseListing>;
  /** The model's history (the 30-day pill). */
  entry: ModelEntry;
  /** The model has a stored photo (ModelEntry.photo): without one no photo is requested, the category art shows. */
  photo: boolean;
  /** The big price and its offer (lib/priceHeadline: the offers' first row). */
  head: Headline;
  crumbs: ReactNode;
  /** "Add to build" (BuildFit.HeaderFit), or the peripherals' "see similar". */
  action?: ReactNode;
  compare?: ReactNode;
  report?: ReactNode;
  variants?: ReactNode;
  checked?: string | null;
}) {
  const lang = useLang();
  const cat = cfg.id;
  const specs = keySpecs(cfg, model, lang);
  const example = isExamplePhoto(cfg, model);
  const l = head.listing;
  const sale = saleOf(model.listings, model.cheapest);
  // One rule on every page (A5): the build's (deals.ts lowestOf), carried on the listings.
  const low = l.lowestSince != null && l.price <= model.cheapest.price + 0.005;
  const alone = aloneOf(model.cheapest);
  const badges = badgeFor({ confirmed: sale != null, alone: alone != null, declared: (l.drop ?? 0) > 0 && l.drop! <= MAX_DROP, low });
  // The tier lines only when the chip has a tier (R2: no «δεν έχουμε επίπεδο» lines in the hero).
  const kind = cat === 'gpu' || cat === 'cpu' ? cat : null;
  const tier = entry.tier != null ? kind : null;
  // The 30-day pill: the Confirmed deal's own reference when the build marked one (the badge and the pill say the same
  // number), else the history's (same window, lib/priceSummary).
  const usual = useMemo(() => {
    const s = medianSummary(entry.history, model.cheapest);
    return s.kind === 'ok' && !contradictsMark(s, model.cheapest) ? s : null;
  }, [entry, model]);
  // «New in our list» only when the history really is young (under 30 days); an older model that just lacks 10 daily prices
  // in the window gets no pill rather than a false "new".
  const young = useMemo(() => {
    const d = entry.history.map((p) => p.d).sort();
    return d.length === 0 || Date.parse(d[d.length - 1]) - Date.parse(d[0]) < MEDIAN_DAYS * 864e5;
  }, [entry]);
  const pill = usual == null ? 'new' : usual.dir === 'equal' ? 'eq' : usual.dir === 'below' ? 'down' : 'up';
  const pillText = usual == null ? PRODUCT.usualNew : pill === 'eq' ? PRODUCT.usualEqual : usual.dir === 'below' ? PRODUCT.usualBelow : PRODUCT.usualAbove;
  // Makers: card makers for graphics cards, else the listings' brand (a spec model such as a PSU has many).
  const makers = new Set(entry.listings.map((x) => (cat === 'gpu' ? (x as GpuListing).partner : x.brand)).filter(Boolean)).size;
  const sources = new Set(entry.listings.map((x) => x.source)).size;
  const brand = kind ? model.cheapest.brand : null;
  // C1: a mixed model says whose product the big price is, not only how many makers it has.
  const cheapestMaker = cat === 'gpu' ? (l as GpuListing).partner : l.brand;
  const mixed = makers > 1 ? [tr(lang, PRODUCT.makers).replace('{n}', String(makers)), cheapestMaker && tr(lang, PRODUCT.cheapestMaker).replace('{m}', cheapestMaker)] : [brand ? null : model.cheapest.brand];
  const makerBadge = [brand, ...mixed].filter(Boolean).join(' · ');
  const name = visibleName(cat, model.chip, model.cheapest);
  const cut = SPEC_NAMES.has(cat) ? 0 : name.indexOf(' ') + 1;

  return (
    <section data-product-header className="product-hero">
      <div className="product-hero-bg" aria-hidden="true">
        <div className="ui-blob ui-blob--p" />
        <div className="ui-blob ui-blob--s" />
        <div className="ui-dots" />
      </div>
      <div className="product-wrap product-hero-in">
        {crumbs}
        <div className="product-herogrid">
          <div className="product-stage" data-photo={photo || undefined} data-cat={cat}>
            {/* The art: the picture without a photo or when it fails (product.css hides it while a photo shows). */}
            <span aria-hidden="true" className="product-stage-art">
              <Suspense fallback={null}>
                <CategoryArt cat={cat} size={300} className="float" />
              </Suspense>
            </span>
            {photo && (
              // The page's largest element (its LCP): loaded at once, not lazily as in the lists.
              <ProductPhoto image={productImage(cat, model.key, photo)} size="lg" icon={cfg.icon} alt={tr(lang, PRODUCT.photo)} hint={tr(lang, PRODUCT.photoNote)} eager />
            )}
            {photo && example && <span className="product-stage-pill">{tr(lang, PRODUCT.photo)}</span>}
            {example && !photo && <span className="sr-only">{tr(lang, T.examplePhoto)}</span>}
          </div>

          <div className="product-hero-main">
            <div className="product-titles">
              <span className="product-badges">
                {makerBadge && <span className="product-badge">{makerBadge}</span>}
                <span className="product-badge product-badge--n num">{pricesText(lang, entry.listings.length)}</span>
              </span>
              <h1 className="disp product-h1">
                {name.slice(0, cut)}
                <span className="ui-grad-text">{name.slice(cut)}</span>
              </h1>
              {tier && (
                <ul data-tiers className="product-tiers">
                  <li>
                    <Suspense fallback={null}>
                      {tier === 'gpu' ? (
                        <TierBlock chip={model.cheapest.chip} vram={(model.cheapest as GpuListing).vram} />
                      ) : (
                        <TierLabel kind={tier} chip={model.cheapest.chip} res="1440p" />
                      )}
                    </Suspense>
                  </li>
                </ul>
              )}
            </div>
            {specs.length > 0 && (
              <dl aria-label={tr(lang, UI.keySpecs)} className="product-keys">
                {specs.map((s) => (
                  <div key={s.key} data-spec>
                    <dt>{s.label}</dt>
                    <dd className="num">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {variants}

            <div className="product-price-card">
              {badges.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {badges.map((b) =>
                    b === 'confirmed' || b === 'alone' ? <DealBadge key={b} kind={b} pct={(sale ?? alone)!.pct} /> : b === 'declared' ? <DealBadge key={b} kind={b} pct={l.drop!} source={l.source} /> : <DealBadge key={b} kind={b} />,
                  )}
                </div>
              )}
              <div className="product-price-top">
                <div className="product-price-main">
                  <span className="product-price-label">{tr(lang, head.kind === 'total' ? PRODUCT.lowestFinal : PRODUCT.lowestNow)}</span>
                  <div data-lowest>
                    <PriceBlock headline={head} dealPct={sale?.pct ?? null} size="lg" />
                  </div>
                  {cat === 'psu' && ((l as PsuListing).ratedW != null || (l as PsuListing).lowestW != null) && (
                    <p className="text-sm text-muted" data-psu-power>{tr(lang, psuPowerText(psuProductKey(l as PsuListing), l as PsuListing))}</p>
                  )}
                  {model.cheapest.highRef != null && (
                    <p data-high className="text-sm text-muted">
                      <Badge tone="warning">{tr(lang, DEAL.high)}</Badge> {tr(lang, DEAL.highNote).replace('{price}', formatPrice(model.cheapest.highRef, lang))}
                    </p>
                  )}
                  {l.lowRef != null && (
                    <p data-low className="text-sm text-muted">
                      <Badge tone="warning">{tr(lang, DEAL.unusual)}</Badge> {tr(lang, DEAL.lowNote).replace('{price}', formatPrice(l.lowRef, lang))}
                    </p>
                  )}
                  <span className="product-seller">
                    <span className="pdot" data-src={l.source} aria-hidden="true" />
                    {sellerLine(lang, l.source, l.merchant)}
                  </span>
                </div>
                <div className="product-price-side">
                  {(usual != null || young) && (
                    <span data-usual className={`product-pill product-pill--${pill} num`}>
                      {tr(lang, pillText).replace('{n}', String(usual?.pct ?? ''))}
                    </span>
                  )}
                  <span className="num product-count">{tr(lang, sources === 1 ? PRODUCT.fromSource : PRODUCT.fromSources).replace('{p}', pricesText(lang, entry.listings.length)).replace('{n}', String(sources))}</span>
                </div>
              </div>
              <div className="product-cta">
                <SourceButton listing={l} url={l.url} checked={checked ?? null} primary />
              </div>
              <div className="product-actions">
                {/* "My list": lazy (its own small chunk), its room kept from the first paint so nothing moves. */}
                <span data-heart-slot className="product-heart">
                  <Suspense fallback={null}>
                    <HeartButton cat={cat} slug={entry.slug} price={Math.min(...entry.listings.map((x) => x.price))} name={name} labels={[PRODUCT.watch, PRODUCT.watching]} />
                  </Suspense>
                </span>
                {action}
              </div>
              {compare && <div className="product-cmp">{compare}</div>}
            </div>
            {report}
          </div>
        </div>
      </div>
    </section>
  );
}
