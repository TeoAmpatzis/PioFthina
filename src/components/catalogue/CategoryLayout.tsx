// The category page's body (filters, results, sheets): its own lazy chunk, requested with the page's list file
// (CategoryView, CategoryPage.prefetch), so the category page's first script stays small (decision 22).
// V4 (Category.dc.html, CategoryAny, MobList boards): help card, insight card and art in the hero, quick chips (motherboards:
// platform and socket pills), sort chips, cards/table, numbered pages (V4 R2), and below 1024 px a sticky bar with the
// filter and sort sheets.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownUp, Check, ChevronLeft, ChevronRight, LayoutGrid, List, ListFilter, Table } from 'lucide-react';
import type { BaseListing, MoboListing, Trend } from '../../types';
import { type CategoryData, type Filters, type SortKey } from '../../lib/data';
import { DEFAULT_PER, activeFilterCount, clearedFilters, extraValues, pageSize } from '../../lib/filtering';
import { matchesGroup, moboPlatform, sidebarOptions } from '../../lib/categoryRules';
import { encodeFilters } from '../../lib/filterUrl';
import { pageList } from '../../ui/Pagination';
import { priceSpan } from './priceBins';
import type { CategoryConfig } from '../../lib/categories';
import type { FacetCounts } from '../../lib/facets';
import { facetsClient } from '../../lib/facetsClient';
import { slug } from '../../lib/slug';
import { T, tr, useLang, type Text } from '../../lib/i18n';
import ActiveFilters from '../ActiveFilters';
import FilterBar from '../FilterBar';
import ProductList from './ProductList';
import { ListMotion } from './listMotion';
import SortMenu from './SortMenu';
import { anyDealIn, discountSort, filterCatalogue, filterWithout, sortCatalogue, numericValue, type CatalogueRecord } from '../../lib/catalogueFilters';
import type { ArtCategory } from '../../ui/art';
import { encodeOfferChoice } from '../../lib/productSelection';
import { shownAmount, sortOffers } from '../../lib/offers';
import { UI } from '../../ui/strings';
import type { RowPick } from './ProductList';
import { useMedia } from '../../lib/useMedia';
import { afterFirstPaint } from '../../lib/paint';
import { StatusLine, type SourceTimes } from '../../ui/nav';
import { countText, CV, trendSentence, VALUE_HELP } from './strings';

// The phone filter and sort sheets are their own chunk, requested on the first tap.
const BottomSheet = lazy(() => import('../BottomSheet'));
// The hero's category drawing (the home page's art): its own chunk, drawn after the list into a box out of the flow (CLS 0).
const CategoryArt = lazy(() => import('../../ui/art').then((m) => ({ default: m.CategoryArt })));

/** What pick mode (`?pick=1`, src/components/PickView.tsx) adds to the page; absent on a normal page. */
export interface PickSlots<L extends BaseListing> {
  /** "Επιλέγεις: Κουτί · ← Πίσω στο build", above the results. */
  bar: ReactNode;
  /** "Μόνο συμβατά (N κρυμμένα)", at the top of the filters. */
  toggle: ReactNode;
  draftToggle?: (filters: Filters, onChange: (filters: Filters) => void) => ReactNode;
  hiddenKeys?: Set<string>;
  /** Per model: greyed or not, its findings and "Add" button, and per card for graphics cards. */
  row: RowPick<L>;
  /** In the empty state, when "Only compatible" hid everything: how many, and a button to turn it off. */
  empty?: ReactNode;
  /**
   * While the check against a saved build runs (task 6b): placeholders shown instead of the filter sidebar and the
   * rows. The page skips its filtering and counts until then and paints the final rows once, so nothing shifts.
   */
  pending?: { filters: ReactNode; results: ReactNode };
}

export interface LayoutProps<L extends BaseListing> {
  cfg: CategoryConfig<L>;
  data: CategoryData<L>;
  filters: Filters;
  /** `push`: a page change, its own history entry (Back returns to the page before). */
  setFilters: (f: Filters, push?: boolean) => void;
  /** The listings to filter and count (pick mode: without the hidden ones); default all of them. */
  listings?: L[];
  pick?: PickSlots<L>;
}

/**
 * One row per model (V3): the model's offers that passed the filters, the models ordered by the offer its price shows
 * (headlinePrice: the cheapest product price, offers.ts sortOffers), "Most listings" by how many of its offers passed.
 * Pick mode keeps one row per offer: the builder adds an exact offer.
 */
function modelRows<L extends BaseListing>(records: CatalogueRecord<L>[], f: Filters, cfg: CategoryConfig<L>, picking: boolean): CatalogueRecord<L>[][] {
  if (picking) return sortCatalogue(records, f, cfg).map((p) => [p]);
  const by = new Map<string, CatalogueRecord<L>[]>();
  for (const p of records) {
    const g = by.get(p.familyKey);
    if (g) g.push(p);
    else by.set(p.familyKey, [p]);
  }
  const shown = new Map<CatalogueRecord<L>, CatalogueRecord<L>[]>();
  for (const g of by.values()) {
    const first = sortOffers(g.map((p) => p.listing))[0];
    shown.set(g.find((p) => p.listing === first)!, g);
  }
  const order = sortCatalogue([...shown.keys()], f, cfg);
  if (f.sort === 'offers') order.sort((a, b) => shown.get(b)!.length - shown.get(a)!.length);
  return order.map((p) => shown.get(p)!);
}
const modelCount = <L extends BaseListing>(records: CatalogueRecord<L>[], picking: boolean) => (picking ? records.length : new Set(records.map((p) => p.familyKey)).size);

/** The sorts, with the sort sheet's line under each (MobList board); `chip`: one of the toolbar's chips (Category board). */
const SORTS: { key: SortKey; label: Text; help?: Text; chip?: boolean }[] = [
  { key: 'model', label: T.sortModel, chip: true, help: { el: 'Με πολλές τιμές και καλή τιμή, πρώτα τα πιο πρόσφατα μοντέλα', en: 'Many prices and a good price, newest models first' } },
  { key: 'price-asc', label: { el: 'Φθηνότερα', en: 'Cheapest' }, chip: true, help: { el: 'Φθηνότερα πρώτα· με τα μεταφορικά όπου τα ξέρουμε, αλλιώς χωρίς', en: 'Cheapest first; with shipping where we know it, else without' } },
  { key: 'discount', label: { el: 'Μεγαλύτερη πτώση', en: 'Biggest drop' }, chip: true, help: { el: 'Σε σχέση με τις τελευταίες 30 ημέρες', en: 'Against the last 30 days' } },
  { key: 'value', label: { el: 'Αξία για τα λεφτά', en: 'Value for money' }, chip: true },
  { key: 'price-desc', label: { el: 'Ακριβότερα πρώτα', en: 'Most expensive first' }, help: { el: 'Από την υψηλότερη τιμή προς τα κάτω', en: 'Highest price first' } },
  { key: 'offers', label: { el: 'Περισσότερες τιμές', en: 'Most prices' }, help: { el: 'Τα μοντέλα με τις περισσότερες τιμές πρώτα', en: 'The models with the most prices first' } },
  { key: 'per-tb', label: T.sortPerTb },
];

/**
 * A radio group's arrow keys (the buttons carry roving tabindex): the arrows move the focus to the next radio and, with
 * `choose`, pick it too. A list that closes on a pick (the sort sheet) moves the focus only; Enter or Space picks.
 */
function radioKeys(e: KeyboardEvent<HTMLElement>, choose = true) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')];
  const i = radios.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  e.preventDefault();
  const next = radios[(i + step + radios.length) % radios.length];
  next.focus();
  if (choose) next.click();
}

/** The insight card (Category board), drawn into the hero's slot (App.tsx `cat-ins-<cat>`) once the list file is in. */
function Insight({ cat, trend }: { cat: string; trend: Trend }) {
  const lang = useLang();
  // The hero (App.tsx) is in the page before this lazy chunk renders; found after the render, not during it.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setSlot(document.getElementById(`cat-ins-${cat}`)));
    return () => cancelAnimationFrame(frame);
  }, [cat]);
  if (!slot) return null;
  const pts = trend.pts;
  const lo = Math.min(0, ...pts);
  const hi = Math.max(0, ...pts);
  const y = (v: number) => (hi === lo ? 26 : 46 - ((v - lo) / (hi - lo)) * 40);
  const line = pts.map((v, i) => `${((i / Math.max(1, pts.length - 1)) * 80 + 2).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const big = trend.pct == null ? tr(lang, CV.isNew) : `${trend.pct > 0 ? '+' : trend.pct < 0 ? '−' : ''}${Math.abs(trend.pct)}%`;
  return createPortal(
    <div className="cv-ins">
      <div className="cv-ins__box">
        <strong className="disp">{big}</strong>
        <span>{tr(lang, CV.day30)}</span>
      </div>
      <p className="cv-ins__text">
        <span className="cv-ins__gold">{tr(lang, CV.last30)}</span> {tr(lang, trendSentence(trend))}
      </p>
      {pts.length > 1 ? (
        <svg className="cv-ins__spark" viewBox="0 0 84 52" width="84" height="52" aria-hidden="true">
          <polygon points={`2,50 ${line} 82,50`} className="cv-ins__area" />
          <polyline points={line} className="cv-ins__line" />
          <circle cx="82" cy={y(pts[pts.length - 1])} r="3" className="cv-ins__dot" />
        </svg>
      ) : (
        <span />
      )}
    </div>,
    slot,
  );
}

/** The hero's decoration (V4 R2, as alive as the home page): the category's drawing, out of the flow, in the hero box. */
function HeroArt({ cat }: { cat: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setSlot(document.getElementById(`cat-ins-${cat}`)?.parentElement ?? null));
    return () => cancelAnimationFrame(frame);
  }, [cat]);
  if (!slot) return null;
  return createPortal(
    <div className="cv-hero-art" aria-hidden="true">
      <Suspense fallback={null}>
        <CategoryArt cat={cat as ArtCategory} size={170} className="cv-hero-art__svg" />
      </Suspense>
    </div>,
    slot,
  );
}

const PLATFORMS = ['AMD', 'Intel'] as const;

/** The page itself: help card and filter sidebar (sheet below 1024 px), chips, toolbar, cards or table, «Δες άλλα». */
export function CategoryLayout<L extends BaseListing>({ cfg, data, filters, setFilters, listings = data.latest.listings, pick }: LayoutProps<L>) {
  const lang = useLang();
  const t = (text: Text) => tr(lang, text);
  const num = (n: number) => countText(n, lang);
  const [sheet, setSheet] = useState<'filters' | 'sort' | null>(null);
  const sheetOpen = sheet === 'filters';
  const [draft, setDraft] = useState(filters);
  const wide = useMedia('(min-width: 1024px)');
  // Board: cards on a desktop, the list on a phone; decided once, on the first render, then the visitor's choice.
  // The choice is in the address (`view=`), so a shared link opens the same view.
  const cards = filters.view ? filters.view === 'cards' : wide;
  const setCards = (on: boolean) => setFilters({ ...filters, view: on ? 'cards' : 'table' });
  const medium = useMedia('(min-width: 768px)');
  const closeSheet = useCallback(() => setSheet(null), []);
  const top = useRef<HTMLDivElement>(null);
  const waiting = pick?.pending !== undefined;
  const picking = pick !== undefined;
  const rows = useMemo(
    () => (waiting ? [] : modelRows(filterCatalogue(listings, filters, cfg, data.history, data.imported), filters, cfg, picking)),
    [waiting, listings, filters, cfg, data, picking],
  );
  // "15 of 91": of all the category's models (pick mode: offers), the number under the title.
  const total = useMemo(() => (picking ? listings.length : new Set(listings.map(cfg.modelKey)).size), [listings, cfg, picking]);
  const draftListings = useMemo(
    () => (pick?.hiddenKeys ? data.latest.listings.filter((l) => !draft.compat || !pick.hiddenKeys?.has(encodeOfferChoice(l))) : listings),
    [pick, data, draft.compat, listings],
  );
  const draftRecords = useMemo(
    () => (!sheetOpen || waiting ? [] : filterCatalogue(draftListings, draft, cfg, data.history, data.imported)),
    [sheetOpen, waiting, draftListings, draft, cfg, data],
  );
  const draftCount = modelCount(draftRecords, picking);
  const options = useMemo(() => sidebarOptions(cfg, data.latest.listings), [data, cfg]);
  const present = useMemo(
    () => ({
      sources: new Set<string>(data.latest.listings.map((l) => l.source)),
      groups: new Set(cfg.groups.filter((g) => data.latest.listings.some((l) => matchesGroup(cfg, l, g)))),
    }),
    [data, cfg],
  );
  // «Οι περισσότερες τιμές:» the eight models (GPU: chips) with the most offers, toggling the hidden quick filter.
  const quickKey = cfg.id === 'gpu' ? 'chip' : 'model';
  const quick = useMemo(() => {
    if (picking || cfg.id === 'mobo' || !cfg.extraFilters.some((x) => x.key === quickKey)) return [];
    const n = new Map<string, { label: string; full: string; n: number }>();
    for (const { listing: l } of filterWithout(data.latest.listings, filters, cfg, { extra: [quickKey] }, data.history, data.imported)) {
      const k = slug(quickKey === 'chip' ? l.chip : cfg.modelKey(l));
      const e = n.get(k) ?? n.set(k, { label: l.chip, full: cfg.modelKey(l), n: 0 }).get(k)!;
      e.n += 1; // prices, as the heading says and as each card's «N prices» counts them
    }
    const top = [...n.entries()].sort((a, b) => b[1].n - a[1].n || a[1].label.localeCompare(b[1].label)).slice(0, 8);
    // RAM: Desktop and Laptop kits share a chip label; the model key carries the form factor, so use it when labels collide.
    const seen = new Map<string, number>();
    for (const [, q] of top) seen.set(q.label, (seen.get(q.label) ?? 0) + 1);
    return top.map(([k, q]): [string, { label: string; n: number }] => [k, seen.get(q.label)! > 1 ? { label: q.full, n: q.n } : q]);
  }, [picking, cfg, data, quickKey, filters]);
  // Motherboards (V4 R2, like the GPU tree): platform pills, then the platform's main sockets (the `sock` pills); models per pill.
  const moboPills = useMemo(() => {
    if (picking || cfg.id !== 'mobo') return null;
    const sets = new Map<string, Set<string>>();
    const add = (k: string, m: string) => (sets.get(k) ?? sets.set(k, new Set()).get(k)!).add(m);
    for (const { listing: l } of filterWithout(data.latest.listings, filters, cfg, { extra: ['platform'], groups: true }, data.history, data.imported)) {
      const socket = (l as unknown as MoboListing).socket;
      const m = cfg.modelKey(l);
      const platform = moboPlatform(socket);
      if (platform) add(platform, m);
      if (socket && cfg.groups.includes(socket)) add(socket, m);
    }
    return new Map([...sets].map(([k, v]) => [k, v.size]));
  }, [picking, cfg, data, filters]);
  const topModels = useMemo(() => {
    const n = new Map<string, number>();
    for (const l of data.latest.listings) n.set(cfg.modelKey(l), (n.get(cfg.modelKey(l)) ?? 0) + 1);
    return new Set([...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k));
  }, [data, cfg]);
  const countKey = JSON.stringify({
    ...(sheetOpen ? draft : filters),
    page: 1,
    per: DEFAULT_PER,
    sort: 'model',
  });
  const countFilters = useMemo(() => JSON.parse(countKey) as Filters, [countKey]);
  const hidden = useMemo(() => {
    const counted = sheetOpen ? draftListings : listings;
    if (counted === data.latest.listings) return null;
    const shown = new Set(counted.map(encodeOfferChoice));
    return data.latest.listings.filter((l) => !shown.has(encodeOfferChoice(l))).map(encodeOfferChoice);
  }, [listings, data, sheetOpen, draftListings]);
  const [facets, setFacets] = useState<{
    filters: Filters;
    hidden: string[] | null;
    data: CategoryData<L>;
    counts: FacetCounts;
  } | null>(null);
  useEffect(() => {
    if (waiting) return;
    let live = true;
    const cancel = afterFirstPaint(() => {
      void facetsClient.request(cfg.id, countFilters, data.builtAt, hidden).then((counts) => {
        if (live && counts) setFacets({ filters: countFilters, hidden, data, counts });
      });
    });
    return () => {
      live = false;
      cancel();
    };
  }, [waiting, cfg.id, countFilters, data, hidden]);
  const counts = facets && facets.filters === countFilters && facets.hidden === hidden && facets.data === data ? facets.counts : undefined;
  const active = activeFilterCount(filters, cfg.groups);
  // Numbered pages (V4 R2): `?page=N`, 24 cards or 30 rows a page (an address's own `per` wins); a page past the end shows
  // the last one, and the address follows once the list is known.
  const per = pageSize(filters.per, cards);
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const page = Math.min(Math.max(1, filters.page), pages);
  const first = (page - 1) * per;
  const shownRows = Math.min(first + per, rows.length);
  useEffect(() => {
    if (!waiting && page !== filters.page) setFilters({ ...filters, page });
  }, [waiting, page, filters, setFilters]);
  const goPage = (n: number) => {
    if (n === page || n < 1 || n > pages) return;
    setFilters({ ...filters, page: n }, true);
    // The list's top under the sticky header (scroll-margin-top in v4.css); the focus goes to the first product.
    // At once: a smooth scroll over a whole page of cards outlasts the fade that shows the new ones (ListMotion).
    top.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    requestAnimationFrame(() => top.current?.querySelector<HTMLElement>('a[data-product-link]')?.focus({ preventScroll: true }));
  };
  // The pager is real links, so a crawler can follow the pages (Google does not click buttons); a plain click stays here.
  const pageLink = (n: number) => {
    const qs = encodeFilters({ ...filters, page: n }, cfg);
    return {
      href: `/${cfg.id}${qs ? `?${qs}` : ''}`,
      onClick: (e: MouseEvent) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // a new tab or window: the browser's own
        e.preventDefault();
        goPage(n);
      },
    };
  };
  // An arrow with nowhere to go stays a disabled button: a link can't be disabled.
  const pageStep = (n: number, label: Text, children: ReactNode) =>
    n < 1 || n > pages ? (
      <button type="button" className="cv-pager__step" disabled aria-label={t(label)}>
        {children}
      </button>
    ) : (
      <a className="cv-pager__step" aria-label={t(label)} {...pageLink(n)}>
        {children}
      </a>
    );
  const reset = () => setFilters(clearedFilters(filters, cfg.groups, true));
  const skipToResults = () => {
    const first = top.current?.querySelector<HTMLElement>('a[data-product-link]');
    if (first) first.focus();
    else if (top.current) {
      top.current.tabIndex = -1;
      top.current.focus();
    }
  };
  const { bounds, prices } = useMemo(() => {
    if (!data.latest.listings.length) return { bounds: undefined, prices: [] };
    let minN = Infinity;
    let maxN = -Infinity;
    const prices: number[] = [];
    const main: number[] = [];
    // The list counts models, so a bar counts models too (each at its cheapest price); pick mode lists offers.
    // A6: each at the amount its card shows. A1: a price marked unusually high or low stays listed but sets no end of the scale.
    const cheapest = new Map<string, { price: number; amount: number; pro: boolean; odd: boolean }>();
    for (const l of data.latest.listings) {
      // The bars count the parts the list shows: with the Desktop view on, the server / HEDT ones are not in them (they
      // used to fill the last bar), and the Server view gets its own scale. 'all' counts everything.
      const inView = !cfg.segments || filters.segment === 'all' || (cfg.segmentOf?.(l) ?? (cfg.isPro(l) ? 'pro' : 'main')) === filters.segment;
      if (inView && typeof l.price === 'number' && Number.isFinite(l.price) && l.price > 0) {
        const amount = shownAmount(l);
        const odd = l.highRef != null || l.lowRef != null;
        if (picking) {
          if (!odd) {
            prices.push(amount);
            if (!cfg.isPro(l)) main.push(amount);
          }
        } else {
          const k = cfg.modelKey(l);
          const c = cheapest.get(k);
          // Equal product prices: the card shows the offer with known shipping (sortOffers).
          if (!c || l.price < c.price || (l.price === c.price && amount > c.amount)) cheapest.set(k, { price: l.price, amount, pro: cfg.isPro(l), odd });
        }
      }
      const n = numericValue(l, cfg.id);
      if (n != null && n > 0) {
        if (n < minN) minN = n;
        if (n > maxN) maxN = n;
      }
    }
    for (const c of cheapest.values()) {
      if (c.odd) continue;
      prices.push(c.amount);
      if (!c.pro) main.push(c.amount);
    }
    prices.sort((a, b) => a - b);
    main.sort((a, b) => a - b);
    return {
      prices,
      bounds: {
        // About the 1st to the 97th percentile of the non-workstation/server offers (priceBins): the dear few sit in the
        // last bar, «X € +», instead of stretching the scale (a few dear outliers no longer stretch the scale).
        price: priceSpan(main.length ? main : prices),
        numeric: minN <= maxN ? ([Math.floor(minN), Math.ceil(maxN)] as [number, number]) : undefined,
      },
    };
  }, [data.latest.listings, cfg, picking, filters.segment]);
  const openSheet = () => {
    setDraft({
      ...filters,
      extra: { ...filters.extra },
      groups: [...filters.groups],
      sources: [...filters.sources],
    });
    setSheet('filters');
  };
  // "Biggest drop" orders by the Confirmed deal; with none in the category (peripherals: history under 30 days) it would
  // only be the cheapest-first order without a badge, so it is hidden (kept, with a note, when an address already chose it).
  const anyDeal = anyDealIn(data.latest.listings, filters.segment, cfg);
  const sorts = SORTS.filter((s) => (s.key !== 'per-tb' || cfg.capacityTb) && (s.key !== 'value' || cfg.value) && (s.key !== 'discount' || discountSort(anyDeal, filters.sort) !== 'hidden')).map((s) =>
    s.key === 'discount' && discountSort(anyDeal, filters.sort) === 'note' ? { ...s, help: CV.noDrops } : s.key === 'value' ? { ...s, help: VALUE_HELP[cfg.id] } : s,
  );
  const sortLabel = t(sorts.find((s) => s.key === filters.sort)?.label ?? T.sortModel);
  const setSort = (sort: SortKey) => setFilters({ ...filters, sort, page: 1 });
  const quickValues = extraValues(filters.extra[quickKey]);
  const toggleQuick = (k: string) =>
    setFilters({
      ...filters,
      page: 1,
      extra: { ...filters.extra, [quickKey]: (quickValues.includes(k) ? quickValues.filter((v) => v !== k) : [...quickValues, k]).join(',') },
    });
  const platformValues = extraValues(filters.extra.platform);
  const platformOn = (p: string) => platformValues.includes(slug(p)) || filters.groups.some((g) => moboPlatform(g) === p);
  // One platform at a time (its sockets under it); a socket implies its platform, so the platform value is dropped while one
  // is ticked (two filters would AND), and comes back when its last socket is unticked so the row stays open.
  const togglePlatform = (p: string) =>
    setFilters({
      ...filters,
      page: 1,
      groups: platformOn(p) ? filters.groups.filter((g) => moboPlatform(g) !== p) : filters.groups.filter((g) => moboPlatform(g) === p),
      extra: { ...filters.extra, platform: platformOn(p) ? '' : slug(p) },
    });
  const toggleSocket = (g: string) => {
    const groups = filters.groups.includes(g) ? filters.groups.filter((x) => x !== g) : [...filters.groups, g];
    const p = moboPlatform(g);
    setFilters({ ...filters, page: 1, groups, extra: { ...filters.extra, platform: p && !groups.some((x) => moboPlatform(x) === p) ? slug(p) : '' } });
  };
  const offers = sheetOpen ? draftRecords.length : 0;
  // Board: «91 μοντέλα» when nothing narrows; always «x από N μοντέλα» here, so the number shown and the whole stay side by side.
  const count = waiting ? '…' : t(CV.modelsOf(num(rows.length), num(total)));
  const viewToggle = (
    <div className="cv-view" role="radiogroup" aria-label={t(CV.view)} onKeyDown={radioKeys}>
      {(wide ? ([[true, CV.cards, LayoutGrid], [false, CV.table, Table]] as const) : ([[false, CV.list, List], [true, CV.cards, LayoutGrid]] as const)).map(([on, label, Icon]) => (
        <button key={String(on)} type="button" role="radio" aria-checked={cards === on} tabIndex={cards === on ? 0 : -1} aria-label={t(label)} title={t(label)} onClick={() => setCards(on)}>
          <Icon size={18} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
  return (
    <div className="catalogue-layout cv-lay">
      {data.trend && !picking && <Insight cat={cfg.id} trend={data.trend} />}
      {!picking && <HeroArt cat={cfg.id} />}
      <aside className="catalogue-sidebar cv-aside">
        <div className="cv-aside__scroll">
          {pick?.pending ? (
            pick.pending.filters
          ) : (
            <FilterBar
              cfg={cfg}
              filters={filters}
              onChange={(f) => setFilters({ ...f, page: 1 })}
              options={options}
              present={present}
              counts={sheetOpen ? undefined : counts}
              top={pick?.toggle}
              onSkip={skipToResults}
              bounds={bounds}
              prices={prices}
              priceUnit={picking ? 'offers' : 'models'}
            />
          )}
        </div>
      </aside>
      {sheet && !(sheet === 'sort' && wide) && (
        <Suspense fallback={null}>
          {sheet === 'filters' ? (
            <BottomSheet
              open
              onClose={closeSheet}
              title={t(CV.filters)}
              headerAction={
                <button type="button" className="cv-clear" onClick={() => setDraft(clearedFilters(draft, cfg.groups, true))}>
                  {t(CV.clearAll)}
                </button>
              }
              footer={
                <div className="flex flex-col gap-1">
                  <button
                    className="ui-btn ui-btn--primary cv-show"
                    type="button"
                    onClick={() => {
                      setFilters({ ...draft, page: 1 });
                      closeSheet();
                    }}
                  >
                    {waiting ? '…' : picking ? `${t(T.showResults)} ${draftCount} ${t(UI.catalogueProducts)}` : t(CV.show(num(draftCount)))}
                  </button>
                  {!picking && <p className="cv-show__sub">{t(CV.offersLine(num(offers)))}</p>}
                </div>
              }
            >
              <FilterBar
                bare
                cfg={cfg}
                filters={draft}
                onChange={setDraft}
                options={options}
                present={present}
                counts={counts}
                top={pick?.draftToggle?.(draft, setDraft)}
                bounds={bounds}
                prices={prices}
                priceUnit={picking ? 'offers' : 'models'}
              />
            </BottomSheet>
          ) : (
            <BottomSheet open fit onClose={closeSheet} title={t(CV.sortBy)}>
              <div role="radiogroup" aria-label={t(CV.sortBy)} className="cv-sorts" onKeyDown={(e) => radioKeys(e, false)}>
                {sorts.map((s, i) => (
                  <button
                    key={s.key}
                    type="button"
                    role="radio"
                    aria-checked={filters.sort === s.key}
                    tabIndex={filters.sort === s.key || (i === 0 && !sorts.some((x) => x.key === filters.sort)) ? 0 : -1}
                    className="cv-sorts__row"
                    onClick={() => {
                      setSort(s.key);
                      closeSheet();
                    }}
                  >
                    <span>
                      <strong>{t(s.label)}</strong>
                      {s.help && <small>{t(s.help)}</small>}
                    </span>
                    {filters.sort === s.key && <Check size={18} aria-hidden="true" />}
                  </button>
                ))}
              </div>
              <a className="cv-sorts__how" href="/how-prices#ranking" onClick={closeSheet}>
                {t(CV.sortHow)}
              </a>
            </BottomSheet>
          )}
        </Suspense>
      )}
      <div ref={top} className="catalogue-results" id={`results-${cfg.id}`}>
        <ListMotion root={top} rows={rows} view={cards ? 'cards' : medium ? 'table' : 'list'} page={page} picked={filters.view} />
        {pick?.bar}
        {!wide && (
          <div className="cv-xbar">
            <button
              type="button"
              className={`catalogue-filter-button cv-xbar__btn${active > 0 ? ' ui-grad' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              onClick={openSheet}
            >
              <ListFilter size={18} aria-hidden="true" />
              {t(CV.filters)}
              {active > 0 ? <span className="cv-xbar__n">({active})</span> : ''}
            </button>
            <button type="button" className="cv-xbar__btn cv-xbar__sort" aria-haspopup="dialog" aria-label={`${t(CV.sortBy)}: ${sortLabel}`} aria-expanded={sheet === 'sort'} onClick={() => setSheet('sort')}>
              <ArrowDownUp size={16} aria-hidden="true" />
              <span>{sortLabel}</span>
            </button>
            {viewToggle}
          </div>
        )}
        <ActiveFilters cfg={cfg} filters={filters} onChange={setFilters} options={options} />
        {moboPills && (
          <>
            <div className="cv-quick" role="group" aria-label={t(CV.platform)}>
              <span className="cv-quick__label">{t(CV.platform)}</span>
              {PLATFORMS.map((p) => (
                <button key={p} type="button" className="cv-quick__chip" aria-pressed={platformOn(p)} onClick={() => togglePlatform(p)}>
                  {p} <span>{num(moboPills.get(p) ?? 0)}</span>
                </button>
              ))}
            </div>
            {PLATFORMS.filter(platformOn).map((p) => (
              <div key={p} className="cv-quick cv-quick--sub" role="group" aria-label={`${p} ${t(CV.sockets)}`}>
                <span className="cv-quick__label">{`${p} ${t(CV.sockets)}`}</span>
                {cfg.groups
                  .filter((g) => moboPlatform(g) === p)
                  .map((g) => (
                    <button key={g} type="button" className="cv-quick__chip" aria-pressed={filters.groups.includes(g)} onClick={() => toggleSocket(g)}>
                      {g} <span>{num(moboPills.get(g) ?? 0)}</span>
                    </button>
                  ))}
              </div>
            ))}
          </>
        )}
        {quick.length > 0 && (
          <div className="cv-quick">
            <span className="cv-quick__label">{t(CV.quick)}</span>
            {quick.map(([k, q]) => (
              <button key={k} type="button" className="cv-quick__chip" aria-pressed={quickValues.includes(k)} onClick={() => toggleQuick(k)}>
                {q.label} <span>{q.n}</span>
              </button>
            ))}
          </div>
        )}
        <div className="catalogue-toolbar cv-bar">
          {wide && (
            <div className="cv-bar__sorts" role="radiogroup" aria-label={t(CV.sortBy)} onKeyDown={radioKeys}>
              <span className="cv-bar__label">{t(CV.sortBy)}</span>
              {sorts
                .filter((s) => s.chip || s.key === filters.sort)
                .map((s) => (
                  <button key={s.key} type="button" role="radio" aria-checked={filters.sort === s.key} tabIndex={filters.sort === s.key ? 0 : -1} className={`cv-sort${filters.sort === s.key ? ' ui-grad' : ''}`} onClick={() => setSort(s.key)}>
                    {t(s.label)}
                  </button>
                ))}
              <SortMenu
                open={sheet === 'sort'}
                onOpen={() => setSheet('sort')}
                onClose={closeSheet}
                title={t(CV.sortBy)}
                howLabel={t(CV.sortHow)}
                current={filters.sort}
                currentLabel={sortLabel}
                sorts={sorts}
                onPick={(key) => setSort(key as SortKey)}
                onKeys={(e) => radioKeys(e, false)}
              />
            </div>
          )}
          <strong className="catalogue-count" aria-live="polite">
            {count}
          </strong>
          {wide && viewToggle}
        </div>
        {pick?.pending ? (
          pick.pending.results
        ) : (
          <ProductList
            cfg={cfg}
            products={rows.slice(first, shownRows).flat()}
            cards={cards}
            table={!cards && !pick && medium}
            pick={pick?.row}
            onReset={reset}
            emptyExtra={pick?.empty}
            photos={data.photos}
            chg={data.trend?.chg}
            top={topModels}
          />
        )}
        {rows.length > 0 && !pick?.pending && (
          <div className="catalogue-pagination cv-foot">
            {pages > 1 && (
              <nav className="cv-pager" aria-label={t(CV.pages)}>
                {pageStep(
                  page - 1,
                  CV.prev,
                  <>
                    <ChevronLeft size={18} aria-hidden="true" />
                    <span className="cv-pager__word">{t(CV.prev)}</span>
                  </>,
                )}
                <ol className="cv-pager__list">
                  {pageList(page, pages).map((n, i) =>
                    n == null ? (
                      <li key={`gap${i}`} className="cv-pager__gap" aria-hidden="true">
                        …
                      </li>
                    ) : (
                      <li key={n}>
                        <a
                          className={`cv-pager__n${n === page ? ' ui-grad' : ''}`}
                          aria-current={n === page ? 'page' : undefined}
                          aria-label={t(CV.page(num(n)))}
                          {...pageLink(n)}
                        >
                          {num(n)}
                        </a>
                      </li>
                    ),
                  )}
                </ol>
                <span className="cv-pager__of">{t(CV.pageOf(num(page), num(pages)))}</span>
                {pageStep(
                  page + 1,
                  CV.next,
                  <>
                    <span className="cv-pager__word">{t(CV.next)}</span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </>,
                )}
              </nav>
            )}
            <span className="cv-foot__seen">{t(CV.shown(num(first + 1), num(shownRows), num(rows.length)))}</span>
            {/* The page's one note on missing values (V4 R2): every row shows a quiet «—» instead of a sentence. */}
            <span className="cv-foot__dash">{t(CV.dash)}</span>
          </div>
        )}
        <StatusLine sources={data.latest.sources as SourceTimes} />
      </div>
    </div>
  );
}
