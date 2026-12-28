// The site (v2 shell, Phase 1): header, the page for the current address, footer. Real URLs (src/lib/routes.ts)
// instead of v1's "#…" routes; old links are redirected before this renders (main.tsx). The category pages,
// the builder and the text pages are separate chunks, loaded when opened or when their link is hovered,
// focused or touched.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { tr, useLang, type Text } from './lib/i18n';
import { listUrl } from './lib/columns';
import { loadManifest } from './lib/manifest';
import { afterFirstPaint } from './lib/paint';
import { readGuide } from './lib/guideAddress';
import { navigate, notifyUrl, useLinkNavigation, usePath, useQuery } from './lib/router';
import { CATEGORY_LIST, keepRecent, matchRoute, redirectLegacyLink } from './lib/routes';
import type { Category } from './types';
import { CompareTray, useTrayVisible } from './components/compare/CompareTray';
import { COMPARE_ENABLED } from './lib/compare/flag';
import { BottomBar, type Tab } from './shell/BottomBar';
import { ErrorBoundary } from './shell/ErrorBoundary';
import { useFlowBarShown } from './shell/flowBar';
import { Header } from './shell/Header';
import { Home } from './shell/Home';
import { BUILDER, CATS, catCrumbs, href } from './shell/nav';
import { Footer, NotFoundPage, PartsPage } from './shell/pages';
import { PageTitle } from './shell/PageTitle';
import { loadSearchIndex, useSite } from './shell/site';
import { applyMeta, pageMeta } from './lib/pageMeta';
import { PAGE, catLine } from './shell/texts';
import type { SearchSetup } from './ui/SearchBox';
import { useMedia } from './lib/useMedia';
import { SkeletonCards, SkeletonCategory, SkeletonDeals, SkeletonProduct, SkeletonRows } from './ui/states';
import { UI } from './ui/strings';
import { ToastSlot } from './shell/ToastSlot';

/**
 * Pages whose first screen never grows after paint: home paints with the first script and the 404 fits one screen.
 * Every other page keeps min-h-screen, so content and the footer's status card that arrive late (the contact
 * page's lazy text, the manifest's source ages, /parts with its phone families closed) never move a footer that is in view.
 */
const SHORT_PAGE = (r: ReturnType<typeof matchRoute>) => r.kind === 'home' || r.kind === 'notFound';

/**
 * Loading placeholder while a page's code arrives: the same one the page itself draws while its data loads, so a
 * page shows one placeholder. Else rows on wide screens, card shapes on phones (UX-21).
 */
function PageSkeleton({ kind }: { kind: ReturnType<typeof matchRoute>['kind'] }) {
  const wide = useMedia('(min-width: 1024px)');
  if (kind === 'category') return <SkeletonCategory />;
  if (kind === 'model') return <SkeletonProduct />;
  if (kind === 'deals') return <SkeletonDeals />;
  if (kind === 'search' || kind === 'compare') return <SkeletonRows rows={6} />; // SearchPage, compare/CompareView
  if (kind === 'builder') return <SkeletonCards cards={4} />; // components/Builder
  return wide ? <SkeletonRows /> : <SkeletonCards cards={4} />;
}

const loadCategoryPage = () => import('./shell/CategoryPage');
const loadBuilderView = () => import('./components/Builder');
const loadInfoView = () => import('./components/InfoPage');
const CategoryPage = lazy(loadCategoryPage);
const loadModelPage = () => import('./components/product/ModelPage');
const ModelPage = lazy(loadModelPage);
const Builder = lazy(loadBuilderView);
const InfoPage = lazy(loadInfoView);
const loadSearchPage = () => import('./components/search/SearchPage');
const SearchPage = lazy(loadSearchPage);
const ComparePage = lazy(() => import('./components/compare/ComparePage'));
const loadDealsPage = () => import('./components/deals/DealsPage');
const DealsPage = lazy(loadDealsPage);
const loadMyListPage = () => import('./components/mylist/MyListPage');
const MyListPage = lazy(loadMyListPage);
const loadGuidePage = () => import('./components/guide/GuidePage');
const GuidePage = lazy(loadGuidePage);

/** Start loading a page's code and data before it opens (link hover, focus or touch; and the first page). */
function prefetchPath(path: string) {
  const r = matchRoute(new URL(path, location.origin).pathname);
  if (r.kind === 'model') void loadModelPage();
  else if (r.kind === 'category') void loadCategoryPage().then((m) => m.prefetch(r.cat));
  else if (r.kind === 'builder') {
    void loadBuilderView();
    // Its first screen's small index (/data/builder/index.json); each step's parts load when the step opens.
    void import('./lib/builderIndex').then((m) => m.loadIndex()).catch(() => {});
  } else if (r.kind === 'info') void loadInfoView();
  else if (r.kind === 'search') { void loadSearchPage(); void loadSearchIndex().catch(() => {}); }
  else if (r.kind === 'deals') void loadDealsPage();
  else if (r.kind === 'list') void loadMyListPage();
  else if (r.kind === 'guide') void loadGuidePage();
}

/**
 * The first page's code and data. App starts them right after the first paint (see `painted`), as v1 fetched
 * its data after painting: anything requested before the first paint counts toward it in Lighthouse's phone
 * simulation (measured on /gpu: mobile 97 → 92, LCP 2.5 → 3.2 s when they started before React rendered).
 */
function startFirstPage() {
  const first = matchRoute(location.pathname);
  if (first.kind === 'builder') {
    // Code only: the builder requests its index file itself once it has rendered, as in v1. Its step text is
    // the page's largest paint, and the 270 KB builder.json finishing before it counted toward it (mobile 91 → 88).
    void loadBuilderView();
    // An address that opens the steps or the part list (a step, the list, a shared build) or a saved build skips the
    // start screen: its workbench code starts with the page's, not after it (one hop less; the same test as
    // builderView.firstView, kept here so the shell doesn't carry the build store).
    let saved = '';
    try {
      saved = localStorage.getItem('pcBuild') ?? '';
    } catch {
      /* no storage: the start screen */
    }
    const part = /"(cpu|mobo|ram|gpu|cooler|storage|case|psu|fan)":/;
    if (/[?&](step=(?!use\b)|mode=quick|(cpu|mobo|ram|gpu|cooler|storage|case|psu|fan)=)/.test(location.search) || part.test(saved)) {
      void import('./components/builder/Workbench');
    }
    return;
  }
  // A category page needs its list. A product page never loads it: ModelPage requests only the manifest and its
  // model chunk (the photo comes from the chunk), and the list would share a phone's slow link with them and with
  // the photo, the page's LCP element (step 4 gate: /case/<model> phone 87, 254 KB of data).
  // /monitor: index.html already preloads the plain list, and data.ts uses that one; a second preload would download it twice.
  if (first.kind === 'category' && !document.querySelector(`link[rel="preload"][href="${listUrl(first.cat)}"]`)) {
    // The same URL data.ts asks for (`?v=` of the shared manifest request), or the preload is a second download.
    const preload = (builtAt?: string) => {
      const l = document.createElement('link');
      l.rel = 'preload';
      l.as = 'fetch';
      l.href = listUrl(first.cat, builtAt);
      l.crossOrigin = 'anonymous';
      document.head.append(l);
    };
    void loadManifest().then((m) => preload(m.builtAt), () => preload());
  }
  prefetchPath(location.pathname);
}

const SECTIONS: SearchSetup['sections'] = [...CATEGORY_LIST.map((c) => ({ id: c, ...CATS[c] })), { id: 'builder', ...BUILDER }];
const SEARCH: SearchSetup = {
  load: () => loadSearchIndex(),
  sections: SECTIONS,
  href: {
    section: (id) => (id === 'builder' ? href.builder : href.category(id)),
    model: href.model,
    all: href.search,
    maker: href.maker,
  },
  go: (to) => navigate(to),
};

export default function App() {
  const lang = useLang();
  const path = usePath();
  const query = useQuery();
  const route = useMemo(() => matchRoute(path), [path]);
  const site = useSite();
  useLinkNavigation(prefetchPath);
  // The first frame paints the header, the page title and a skeleton; the page's own (lazy) code and data
  // start right after that paint.
  const [painted, setPainted] = useState(false);
  useEffect(
    () =>
      afterFirstPaint(() => {
        startFirstPage();
        setPainted(true);
      }),
    [],
  );
  /** A lazy page part: a skeleton until the first paint is done and while its code arrives. */
  const later = (node: ReactNode, kind = route.kind) => (painted ? <Suspense fallback={<PageSkeleton kind={kind} />}>{node}</Suspense> : <PageSkeleton kind={kind} />);
  // An old "#…" link opened where the site is already showing (only the hash changes): same redirect.
  useEffect(() => {
    const onHash = () => redirectLegacyLink() && notifyUrl();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // The last two category pages (and the builder) stay mounted, hidden, so going back to one is immediate. An older one is
  // dropped (QA H7: every page kept its whole list in the DOM); useFilterState remembers its filters.
  const activeCat: Category | null = route.kind === 'category' ? route.cat : null;
  // (Updated while rendering, React's pattern for remembering earlier renders.)
  const [visited, setVisited] = useState<Category[]>([]);
  if (activeCat && visited[0] !== activeCat) setVisited(keepRecent(visited, activeCat));
  const [builderSeen, setBuilderSeen] = useState(false);
  // The info hero's slot for InfoPage's extras: a ref callback, so a client-side visit (chunk already loaded, slot and
  // page committed together) re-renders with it before paint.
  const [heroSlot, setHeroSlot] = useState<HTMLDivElement | null>(null);
  if (route.kind === 'builder' && !builderSeen) setBuilderSeen(true);

  const home = tr(lang, UI.home);
  const crumbs = (label: Text) => [{ label: home, href: '/' }, { label: tr(lang, label) }];
  useEffect(() => {
    if (route.kind === 'model') return; // the model page names the model (components/product/ModelPage)
    applyMeta(pageMeta(path + query, lang));
  }, [route, path, query, lang]);

  // After an in-site navigation, focus moves to the new page's content (screen readers announce it).
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [path]);

  const current = route.kind === 'category' || route.kind === 'model' ? route.cat : route.kind === 'builder' || route.kind === 'deals' || route.kind === 'list' || route.kind === 'guide' ? route.kind : null;
  // One bar at the bottom of a phone at a time: the builder's summary (only while it is shown: the builder's start
  // screen has none, and the builder stays mounted, hidden, on other pages) or the compare tray beats the tab bar.
  const summaryShown = useFlowBarShown('summary');
  const trayHidden = route.kind === 'builder' || route.kind === 'compare' || route.kind === 'guide';
  const trayVisible = useTrayVisible(trayHidden);
  const summaryBar = route.kind === 'builder' && summaryShown;
  const priceShown = useFlowBarShown('price'); // the product page's sticky price bar (components/product/PriceBar)
  const priceBar = route.kind === 'model' && priceShown;
  const guideShown = useFlowBarShown('guide'); // the guide's Πίσω / Δεν ξέρω / Συνέχεια bar (components/guide/GuidePage)
  const guideBar = route.kind === 'guide' && guideShown;
  // The guide's questions have their own simple header (logo, progress, «Κλείσε»); its results have the site's.
  const guideQuestion = route.kind === 'guide' && readGuide(new URLSearchParams(query)).step !== 'results'; // a results address missing an answer shows the question it lacks
  const tab: Tab | null = route.kind === 'home' ? 'home' : route.kind === 'category' || route.kind === 'model' || route.kind === 'parts' ? 'parts' : current === 'guide' || current === 'builder' || current === 'deals' || current === 'list' ? current : null;
  const notFound = <NotFoundPage counts={site?.counts} search={SEARCH} />;

  return (
    // Room at the bottom for the builder's fixed summary bar on phones and tablets (the other bars bring their own).
    <div className={`site-shell${summaryBar ? ' pb-32 lg:pb-0' : ''}`}>
      {route.kind !== 'home' && (
        <div className="site-ambient" aria-hidden="true">
          <div className="ui-blob ui-blob--p ui-drift-1" />
          <div className="ui-blob ui-blob--s ui-drift-2" />
          <div className="ui-blob ui-blob--h ui-drift-3" />
          <div className="ui-dots" />
        </div>
      )}
      {!guideQuestion && <Header current={current} search={SEARCH} prices={site?.listings} float={route.kind === 'home'} />}
      {/* Reserve the first screen while a page's code or data loads, so the footer never moves inside it (CLS 0); the pages that are always short use the flex frame's remaining space. */}
      <main id="main" tabIndex={-1} className={`site-container site-main py-4 outline-none sm:py-5${SHORT_PAGE(route) ? '' : ' min-h-screen'}`}>
        <ErrorBoundary resetKey={path}>
          <Suspense fallback={<PageSkeleton kind={route.kind} />}>
            {route.kind === 'home' && <Home />}
            {CATEGORY_LIST.filter((c) => visited.includes(c)).map((c) => (
              <div key={c} hidden={activeCat !== c}>
                {/* V4 hero: title and count line, and the room of the insight card the page's own chunk draws (CategoryLayout). */}
                <section className="cat-hero">
                  <PageTitle compact grad crumbs={catCrumbs(lang, c)} title={CATS[c].name} meta={catLine(site?.counts[c], site?.listings[c], site ? Object.values(site.sourcesOf(c)).filter((m) => m?.updatedAt).length : undefined)} />
                  <div className="cat-hero__ins" id={`cat-ins-${c}`} />
                </section>
                {later(<CategoryPage cat={c} />, 'category')}
              </div>
            ))}
            {route.kind === 'model' && later(<ModelPage cat={route.cat} slug={route.slug} />)}
            {builderSeen && (
              <div hidden={route.kind !== 'builder'}>
                {later(<Builder />, 'builder')}
              </div>
            )}
            {route.kind === 'parts' && <PartsPage counts={site?.counts} />}
            {route.kind === 'search' && later(<SearchPage />)}
            {/* V4: the compare page draws its own top (the category's title, count, actions: Compare board). */}
            {route.kind === 'compare' && COMPARE_ENABLED && later(<ComparePage />)}
            {/* V4: the deals hero (two-tone title, method, stats) is the page chunk's own (Deals board). */}
            {route.kind === 'deals' && later(<DealsPage />)}
            {/* V4: the list page draws its own top (heart title, where it is kept, actions: MyList board). */}
            {route.kind === 'list' && later(<MyListPage />)}
            {route.kind === 'guide' && later(<GuidePage />)}
            {/* V4 (Pages board doc layout): a full-width hero band painted with the first script; InfoPage fills its slot. */}
            {route.kind === 'info' && (
              <div className="info-wrap">
                <section className="info-hero">
                  <div className="info-hero__bg" aria-hidden="true"><div className="ui-blob ui-blob--p" /><div className="ui-dots" /></div>
                  <div className="info-hero__in">
                    <PageTitle grad crumbs={crumbs(PAGE[route.page].title)} title={PAGE[route.page].heading ?? PAGE[route.page].title} subtitle={PAGE[route.page].subtitle} />
                    <div id="info-hero-x" ref={setHeroSlot} />
                  </div>
                </section>
                {later(<InfoPage key={route.page} page={route.page} slot={heroSlot} />)}
              </div>
            )}
            {(route.kind === 'notFound' || (route.kind === 'compare' && !COMPARE_ENABLED)) && notFound}
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer sources={site?.sources ?? {}} staleIn={site?.staleIn} />
      <BottomBar current={tab} hidden={summaryBar || priceBar || guideBar || trayVisible} />
      <CompareTray hidden={trayHidden} />
      <ToastSlot lifted={summaryBar || priceBar || guideBar ? 'bar' : trayVisible ? 'tray' : false} />
    </div>
  );
}
