// A model's page, /<cat>/<slug> (step 4): the address handling (task 5: title, breadcrumbs, the moved /
// no-longer-available / loading states), then the header and the shops table (task 6), price history (task 7), fit
// with the saved build and add / replace (task 8).
import { ExternalLink } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, type CategoryConfig } from '../../lib/categories';
import { formatPrice, groupModels, ownTotal } from '../../lib/data';
import { tr, useLang } from '../../lib/i18n';
import { applyMeta, pageMeta, productJsonLd } from '../../lib/pageMeta';
import type { Slot } from '../../lib/slots';
import { guardMoved, resolveModel, type ModelResolution } from '../../lib/modelData';
import { checkedAt, sortOffers } from '../../lib/offers';
import { headlinePrice, type Headline } from '../../lib/priceHeadline';
import { navigate, onUrlChange } from '../../lib/router';
import { scrollToHash } from '../../lib/scrollToHash';
import { hasProductSelection, readProductSelection, resolveProductSelection, type ProductSelection } from '../../lib/productSelection';
import { useFlowBar } from '../../shell/flowBar';
import { CATS, catCrumbs, href } from '../../shell/nav';
import type { BaseListing, Category, ModelChunk, ModelEntry, SourceName } from '../../types';
import { LinkButton } from '../../ui/Button';
import { Breadcrumbs, StaleNotice, type Crumb, type StaleIn } from '../../ui/nav';
import { isStale, sellerLine } from '../../ui/PriceCell';
import { PRICE } from '../../ui/priceStrings';
import { SHOP_REL } from '../../ui/SourceButton';
import { seeOn } from '../../ui/sourceStrings';
import { ErrorState, SkeletonProduct } from '../../ui/states';
import { UI } from '../../ui/strings';
import type { ProductFitView } from './fitUi';
import { useTrayVisible } from '../compare/CompareTray';
import { COMPARE_ENABLED } from '../../lib/compare/flag';
import { isComparable } from '../../lib/compare/refs';
import { visibleName } from '../../lib/titles';
import { ProductHeader } from './ProductHeader';
import { PRODUCT } from './productStrings';
import { Variants } from './Variants';
import './product.css';

type State = { for: string; res: ModelResolution } | { for: string; error: string } | null;

const ProductWithFit = lazy(() => import('./fitUi').then((m) => ({ default: m.ProductWithFit })));
// Everything below the header: one lazy chunk (./productMore, G9), requested together with the model's data (the
// effect below), each section drawn inside its anchor when it arrives.
const more = () => import('./productMore');
const OffersTable = lazy(() => more().then((m) => ({ default: m.OffersTable })));
const OfferGroups = lazy(() => more().then((m) => ({ default: m.OfferGroups })));
const Faq = lazy(() => more().then((m) => ({ default: m.Faq })));
const CompareButton = lazy(() =>
  import('../compare/CompareButton').then((m) => ({
    default: m.CompareButton,
  })),
);
const HeartButton = lazy(() => import('../mylist/HeartButton').then((m) => ({ default: m.HeartButton })));
// The two rare states (no longer sold, a selection that no longer exists): their code loads only then.
const rare = () => import('./RareStates');
const Gone = lazy(() => rare().then((m) => ({ default: m.Gone })));
const SelectionUnavailable = lazy(() => rare().then((m) => ({ default: m.SelectionUnavailable })));
const PriceHistory = lazy(() => more().then((m) => ({ default: m.PriceHistory })));
const SpecGroups = lazy(() => more().then((m) => ({ default: m.SpecGroups })));
const UnusualOffers = lazy(() => more().then((m) => ({ default: m.UnusualOffers })));
const Alternatives = lazy(() => more().then((m) => ({ default: m.Alternatives })));
const ReportError = lazy(() => more().then((m) => ({ default: m.ReportError })));

/** A chosen offer is named by its shop title, which may not say the type (C2). */
const selectedName = (cat: string, l: { title: string } | null | undefined) => (l ? visibleName(cat, l.title, l) : undefined);

export default function ModelPage({ cat, slug }: { cat: Category; slug: string }) {
  const lang = useLang();
  const id = `${cat}/${slug}`;
  const [state, setState] = useState<State>(null);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState(() => location.search);
  useEffect(() => onUrlChange(() => setSearch(location.search)), []);
  const selection = useMemo(() => readProductSelection(search), [search]);
  const requested = hasProductSelection(search);
  const left = useRef(new Set<string>()); // slugs of this address already left by a redirect (loop guard)

  useEffect(() => {
    let live = true;
    void more(); // the sections' code, in parallel with the data
    resolveModel(cat, slug).then(
      (found) => {
        if (!live) return;
        const res = guardMoved(found, slug, left.current);
        // An old address, or another spelling / letter case of the model's (task 13): the canonical one replaces it
        // (no history entry), query string and hash kept.
        if (res.kind === 'moved')
          navigate(`/${res.cat ?? cat}/${res.slug}${location.search}${location.hash}`, {
            replace: true,
          });
        else setState({ for: id, res });
      },
      (e: unknown) =>
        live &&
        setState({
          for: id,
          error: e instanceof Error ? e.message : String(e),
        }),
    );
    return () => {
      live = false;
    };
  }, [cat, slug, id, attempt]);

  const crumbs = (last: string) => catCrumbs(lang, cat, last);
  const mine = state && state.for === id ? state : null;

  // The tab title names the model once it is known (App leaves model pages' titles to this page); until then, and on
  // the gone / error states, the category's.
  const name =
    mine && 'res' in mine && mine.res.kind === 'ok'
      ? selectedName(cat, selection && resolveProductSelection(mine.res.entry.listings, selection)) || mine.res.entry.chip
      : null;
  const listings = mine && 'res' in mine && mine.res.kind === 'ok' ? mine.res.entry.listings : null;
  const gone = !!mine && 'res' in mine && mine.res.kind === 'gone';
  useEffect(() => {
    if (!name || !listings?.length) {
      applyMeta(pageMeta(`/${cat}/${slug}`, lang), undefined, gone); // no model yet, gone or error: the category's texts, this page's canonical
      return;
    }
    const prices = listings.map((l) => l.price);
    const data = {
      name,
      low: Math.min(...prices),
      high: Math.max(...prices),
      shops: new Set(listings.map((l) => l.source)).size,
    };
    const meta = pageMeta(`/${cat}/${slug}`, lang, data);
    applyMeta(meta, productJsonLd(meta, data));
    return () => document.head.querySelector('script[data-jsonld]')?.remove();
  }, [name, listings, cat, slug, lang, gone]);
  // «Είδες πρόσφατα» (pfRecent:v1): loaded, not imported, so the product page's first download does not grow.
  const seen = mine && 'res' in mine && mine.res.kind === 'ok' ? mine.res.entry : null;
  useEffect(() => {
    if (seen)
      void import('../../lib/recent').then(
        (r) => r.recordVisit({ cat, slug: seen.slug, name: seen.chip }),
        () => undefined,
      );
  }, [seen, cat]);

  if (!mine) return <SkeletonProduct />;
  if ('error' in mine) {
    return (
      <ErrorState
        detail={mine.error}
        onRetry={() => {
          setState(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  const res = mine.res;
  switch (res.kind) {
    case 'moved': // the redirect is under way (the address is replaced)
      return <SkeletonProduct />;
    case 'gone':
      return (
        <Suspense fallback={<SkeletonProduct />}>
          <Gone cat={cat} crumbs={crumbs(tr(lang, UI.goneCrumb))} />
        </Suspense>
      );
    case 'ok':
      if (requested && (!selection || !resolveProductSelection(res.entry.listings, selection)))
        return (
          <Suspense fallback={<SkeletonProduct />}>
            <SelectionUnavailable cat={cat} slug={res.entry.slug} crumbs={crumbs(res.entry.chip)} />
          </Suspense>
        );
      return res.entry.parts ? (
        <Suspense fallback={<SkeletonProduct />}>
          <ProductWithFit slot={cat as Slot} entry={res.entry} builtAt={res.builtAt} selection={selection ?? undefined}>
            {(fit) => (
              <Product
                key={res.entry.key}
                cat={cat}
                entry={res.entry}
                sources={res.sources}
                crumbs={crumbs(res.entry.chip)}
                fit={fit}
                selection={selection ?? undefined}
              />
            )}
          </ProductWithFit>
        </Suspense>
      ) : (
        <Product
          key={res.entry.key}
          cat={cat}
          entry={res.entry}
          sources={res.sources}
          crumbs={crumbs(res.entry.chip)}
          fit={null}
          selection={selection ?? undefined}
        />
      );
    default: {
      const never: never = res;
      return never;
    }
  }
}

type ProductProps = {
  cat: Category;
  entry: ModelEntry;
  sources: ModelChunk['sources'];
  crumbs: Crumb[];
  selection?: ProductSelection;
};

/** A section link glides to its section (the bar's scroll margin still applies); reduced motion keeps the browser's jump. */
function glideTo(e: React.MouseEvent, id: string) {
  const el = document.getElementById(id);
  if (!el || e.metaKey || e.ctrlKey || e.shiftKey || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.preventDefault();
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  history.replaceState(history.state, '', `#${id}`);
}

/** The model's page proper (V4 board Product): hero, the «Ενότητες» bar, offers, history, fit with the build, specs, FAQ. */
function Product({ cat, entry, sources, crumbs, fit, selection }: ProductProps & { fit: ProductFitView | null }) {
  const lang = useLang();
  const cfg = CATEGORIES[cat] as unknown as CategoryConfig<BaseListing>;
  // The model as the category page groups it (same ownTotal, same column values); every listing of the entry is this
  // one model, so the key is the entry's.
  const selected = selection ? resolveProductSelection(entry.listings, selection) : null;
  const listings = useMemo(() => (selected ? [selected] : entry.listings), [entry, selected]);
  const model = useMemo(
    () =>
      groupModels(listings.map(ownTotal), {
        ...cfg,
        modelKey: () => entry.key,
      })[0],
    [cfg, entry, listings],
  );
  const offers = useMemo(() => sortOffers(entry.listings), [entry]);
  // The big price (decision 10): the offers' first row, or the selected offer.
  const head = useMemo(() => headlinePrice(selected ? [selected] : offers)!, [selected, offers]);
  const siblings = selected ? offers.filter((l) => l.source !== selected.source || l.id !== selected.id) : [];
  // The sources of this model's offers last read more than 24 h ago (the category page's notice, for this model).
  const staleIn: StaleIn = Object.entries(sources).flatMap(([s, v]) =>
    v.updatedAt && isStale(v.updatedAt) && entry.listings.some((l) => l.source === s)
      ? [
          {
            source: s as SourceName,
            cat,
            category: CATS[cat].name,
            updatedAt: v.updatedAt,
          },
        ]
      : [],
  );
  const name = selectedName(cat, selected) ?? entry.chip;
  // Offer titles drop the model's words: without the type, or "ATX 3.1" would lose its "ATX". A card's entry name has its VRAM.
  const offerName = cfg.variant ? entry.chip : model.chip;
  // A link with #prices etc. opened directly (G9). shortcut: one jump, when this mounts; a lower section (#specs, #faq)
  // can still shift as the lazy sections above it arrive.
  useEffect(scrollToHash, []);
  const tabs = [
    ['prices', PRODUCT.tabPrices],
    ['history', PRODUCT.tabHistory],
    ...(fit?.show ? [['fit', PRODUCT.tabFit] as const] : []),
    ['specs', PRODUCT.tabSpecs],
    ['faq', PRODUCT.tabFaq],
  ] as const;
  return (
    <div className="product-page">
      <ProductHeader
        cfg={cfg}
        model={{ ...model, chip: name }}
        entry={entry}
        photo={entry.photo}
        head={head}
        crumbs={
          <Breadcrumbs items={selected ? [...crumbs.slice(0, -1), { label: entry.chip, href: `/${cat}/${entry.slug}` }, { label: selected.title }] : crumbs} />
        }
        action={
          fit ? (
            fit.header
          ) : (
            <a href={href.category(cat)} className="ui-btn ui-btn--secondary tap">
              {tr(lang, PRODUCT.similar)}
            </a>
          )
        }
        compare={
          COMPARE_ENABLED && isComparable(cat) ? (
            <Suspense fallback={<div className="product-cmp-room" />}>
              <CompareButton
                item={{
                  cat,
                  slug: entry.slug,
                  ...(selected
                    ? {
                        selection: { source: selected.source, id: selected.id },
                      }
                    : {}),
                }}
                name={name}
              />
            </Suspense>
          ) : undefined
        }
        report={
          <Suspense fallback={<div className="product-report" />}>
            <ReportError name={name} />
          </Suspense>
        }
        checked={checkedAt(sources, head.listing.source)}
        variants={<Variants cat={cat} entry={entry} />}
      />
      {/* In-page links, not ARIA tabs: every section is on the page, and the address stays the model's. */}
      <nav aria-label={tr(lang, PRODUCT.tabs)} data-product-tabs className="product-nav">
        <div className="product-nav-bar">
          {tabs.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="tap" onClick={(e) => glideTo(e, id)}>
              {tr(lang, label)}
            </a>
          ))}
          <span className="product-nav-end">
            <span className="product-nav-name">{name}</span>
            <span className="disp num product-nav-price">{formatPrice(head.amount, lang)}</span>
            <a href={head.listing.url} target="_blank" rel="nofollow noopener noreferrer" className="ui-btn ui-btn--primary ui-cta">
              {tr(lang, PRODUCT.toShop)}
              <span className="sr-only">{` (${sellerLine(lang, head.listing.source, head.listing.merchant)}, ${tr(lang, UI.newTab)})`}</span>
            </a>
          </span>
        </div>
      </nav>
      <div className="product-wrap product-body">
        <div id="prices" className="product-section">
          <Suspense fallback={<div className="product-offers-room" />}>
            {selected && <OffersTable cat={cat} chip={offerName} offers={[selected]} sources={sources} selectedSource />}
            {selected ? (
              siblings.length > 0 && <OffersTable cat={cat} chip={offerName} offers={siblings} sources={sources} alternatives familySlug={entry.slug} />
            ) : (
              <OfferGroups
                key={entry.key}
                cat={cat}
                icon={cfg.icon}
                chip={offerName}
                offers={offers}
                sources={sources}
                // Graphics cards: the builder picks a card (an offer), so each offer has its verdict and button.
                fitLine={fit?.offerLine}
                fitAction={fit?.offerAction}
                openAll={!!fit?.show}
              />
            )}
            {entry.suspects && <UnusualOffers offers={entry.suspects} />}
          </Suspense>
          <StaleNotice staleIn={staleIn} cat={cat} />
        </div>
        <div id="history" className="product-section">
          <Suspense fallback={<div className="product-history-room" />}>
            <PriceHistory cat={cat} entry={entry} />
          </Suspense>
        </div>
        {/* The check and the section (only with a saved build): a chunk loaded after the first paint. */}
        <div id={fit?.show ? 'fit' : undefined} className="product-section empty:hidden">
          {fit?.runner}
        </div>
        <div id="specs" className="product-section">
          <Suspense fallback={null}>
            <SpecGroups cat={cat} listings={listings} estimate={selected ? undefined : entry.lengthEstimate} />
          </Suspense>
        </div>
        <div id="faq" className="product-section">
          <Suspense fallback={null}>
            <Faq cat={cat} entry={entry} />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <Alternatives cat={cat} icon={cfg.icon} entry={entry} />
        </Suspense>
      </div>
      <PriceBar head={head} heart={<HeartButton cat={cat} slug={entry.slug} price={Math.min(...entry.listings.map((x) => x.price))} name={name} />} />
    </div>
  );
}

/**
 * Phones and tablets (NavMob «price» flow bar): the big price, the list heart and «Δες στο <πηγή>», floating where the
 * bottom bar sits (src/shell/flowBar.ts: one bar at a time); the compare tray wins while it shows.
 */
function PriceBar({ head, heart }: { head: Headline; heart: ReactNode }) {
  const tray = useTrayVisible(false);
  // Shown only once the hero's own buy button has scrolled up out of view (it would cover the hero price card at scroll 0).
  const [past, setPast] = useState(false);
  useEffect(() => {
    // Looked up on each scroll: the header may mount after this effect runs.
    const onScroll = () => {
      const cta = document.querySelector('.product-cta');
      setPast(!!cta && cta.getBoundingClientRect().bottom < 64);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <>
      <div aria-hidden="true" className="no-print product-bar-room lg:hidden" />
      {past && !tray && <PriceBarShown head={head} heart={heart} />}
    </>
  );
}

/** Mounted only while the bar shows: the flow bar (bottom bar and compare tray step aside) follows its mount. */
function PriceBarShown({ head, heart }: { head: Headline; heart: ReactNode }) {
  const lang = useLang();
  useFlowBar('price');
  const l = head.listing;
  return (
    <div data-price-bar className="no-print product-bar lg:hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        <span data-bar-price className="disp num product-bar-price">
          {formatPrice(head.amount, lang)}
        </span>
        <span className="truncate text-xs text-muted">{tr(lang, head.kind === 'plus' ? PRICE.plusShipping : PRICE.finalPrice)}</span>
      </div>
      <span className="product-bar-heart">
        <Suspense fallback={null}>{heart}</Suspense>
      </span>
      <LinkButton variant="primary" icon={ExternalLink} href={l.url} target="_blank" rel={SHOP_REL} className="ui-cta min-h-12 shrink-0">
        {seeOn(lang, l.source)}
        <span className="sr-only">{` (${sellerLine(lang, l.source, l.merchant)}, ${tr(lang, UI.newTab)})`}</span>
      </LinkButton>
    </div>
  );
}
