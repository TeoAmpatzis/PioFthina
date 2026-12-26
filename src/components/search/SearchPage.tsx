// The search page (/search, V4 boards Search.dc.html landing|results|none and S_D_results.dc.html): model families that
// match the query, with their price and offer counts per the chosen sources; the filters live in the address
// (/search?q=rtx&cat=gpu&source=skroutz&min=100&sort=price-asc&page=2). The query is typed in the header's search box.
import { ArrowRight, ChevronDown, Search as SearchIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { categoryIntent, closestCategories } from '../../lib/categoryIntent';
import { formatPrice } from '../../lib/format';
import { fill, T, tr, useLang } from '../../lib/i18n';
import { loadManifest } from '../../lib/manifest';
import { navigate, useQuery } from '../../lib/router';
import { CATEGORY_LIST } from '../../lib/routes';
import type { PreparedIndex, SearchOffersFile } from '../../lib/search';
import { greekLayoutToLatin } from '../../lib/searchLayout';
import { loadSearchPhotos, photoAt } from '../../lib/searchPhotos';
import { Photo } from '../../ui/Photo';
import { makerOptions, parseSearch, searchResults, searchUrl, type Row, type SearchState } from '../../lib/searchResults';
import { SOURCES, SOURCE_NAMES } from '../../lib/sources';
import { plural } from '../../lib/text';
import { CATS, href } from '../../shell/nav';
import { loadSearchIndex } from '../../shell/site';
import type { Category, Manifest } from '../../types';
import { CheckList } from '../../ui/filters';
import { Breadcrumbs } from '../../ui/nav';
import { PriceBlock } from '../../ui/PriceBlock';
import { PillTabs } from '../../ui/Segmented';
import { ErrorState, SkeletonRows } from '../../ui/states';
import { UI } from '../../ui/strings';
import { MODELS, PRICES, SEARCH } from './searchStrings';
import './search.css';

// Lazy as in the catalogue: the tier line keeps its height (search.css) until the label's own chunk arrives (CLS 0).
const TierLabel = lazy(() => import('../../ui/TierLabel').then((m) => ({ default: m.TierLabel })));

/** Queries, not data: each finds models in today's index. */
const EXAMPLES = ['rtx 5060', 'ryzen 7 9800x3d', '32gb ddr5', 'rx 9070 xt', '1tb nvme', '750w gold', 'b650'];

/** The offers per model and source (/data/search-offers.json): only this page needs them, so the shell never loads them. */
let offersPromise: Promise<SearchOffersFile> | null = null;
function loadSearchOffers(): Promise<SearchOffersFile> {
  if (!offersPromise) {
    offersPromise = loadManifest()
      .then((m) => fetch(`/data/search-offers.json?v=${encodeURIComponent(m.builtAt)}`))
      .then((r) => {
        if (!r.ok) throw new Error(`/data/search-offers.json: HTTP ${r.status}`);
        return r.json() as Promise<SearchOffersFile>;
      });
    offersPromise.catch(() => (offersPromise = null));
  }
  return offersPromise;
}

/** The query's words marked in a name, whole tokens only («Zotac GeForce <mark>RTX</mark> <mark>5060</mark>…»): a mark never cuts a word like «CP-SSD-3.5» in two. */
function Marked({ name, q }: { name: string; q: string }) {
  const words = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
  if (!words.length) return <>{name}</>;
  return <>{name.split(/(\s+)/).map((p, i) => (i % 2 === 0 && words.some((w) => p.toLowerCase().includes(w)) ? <mark key={i} className="search-mark">{p}</mark> : p))}</>;
}

/** The model's photo when the category's id file has loaded and lists one; the category icon until then (the box is the same size, nothing moves). */
function Tile({ cat, rank, photos, big }: { cat: Category; rank: number; photos: Partial<Record<Category, string>>; big?: boolean }) {
  const Icon = CATS[cat].icon;
  const image = photoAt(cat, photos[cat], rank);
  if (image) return <span className={big ? 'search-tile search-tile--big' : 'search-tile'}><Photo image={image} size={big ? 'hero' : 'tile'} icon={Icon} alt="" /></span>;
  return <span className={big ? 'search-tile search-tile--big' : 'search-tile'} aria-hidden="true"><Icon strokeWidth={1.5} /></span>;
}

function Landing({ manifest }: { manifest: Manifest | null }) {
  const lang = useLang();
  return (
    <div className="search-landing">
      <h2 className="search-label">{tr(lang, SEARCH.examples)}</h2>
      <ul className="search-examples">
        {EXAMPLES.map((q) => <li key={q}><a className="search-chip tap" href={searchUrl({ q, sort: 'relevance', page: 1 })}><SearchIcon aria-hidden="true" />{q}</a></li>)}
      </ul>
      <ul className="search-cats">
        {CATEGORY_LIST.map((cat) => {
          const Icon = CATS[cat].icon;
          const n = manifest?.cats[cat]?.listings;
          return (
            <li key={cat}>
              <a className="search-cat ui-gt" href={href.category(cat)}>
                <Icon aria-hidden="true" className="search-cat-icon" />
                <span className="search-cat-name">{tr(lang, CATS[cat].name)}</span>
                <span className="search-cat-n num">{n != null ? plural(lang, n, PRICES) : ' '}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A strong match: every word of the query is in the name (a prefix, a part, or the whole model name). Only then is the first hit offered as «Αυτό ψάχνεις;». */
const isStrong = (name: string, q: string) => {
  const words = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const lower = name.toLowerCase();
  return words.length > 0 && words.every((w) => lower.includes(w));
};

/** «Αυτό ψάχνεις;» = the first result, «Μήπως εννοείς» = the next two (relevance order, first page). */
function Best({ rows, photos }: { rows: Row[]; photos: Partial<Record<Category, string>> }) {
  const lang = useLang();
  const [top, ...rest] = rows;
  return (
    <>
      <div className="search-best ui-tint">
        <Tile cat={top.cat} rank={top.rank} photos={photos} big />
        <div className="search-best-text">
          <span className="search-kicker">{tr(lang, SEARCH.best)}</span>
          <a className="search-best-name disp" href={href.model(top.cat, top.slug)}>{top.name}</a>
          <span className="search-meta">{tr(lang, CATS[top.cat].one ?? CATS[top.cat].name)} · {plural(lang, top.offers, PRICES)} {tr(lang, UI.from)} {plural(lang, top.sources, UI.sourceForms)}</span>
        </div>
        <div className="search-best-price">
          <span className="search-from">{tr(lang, SEARCH.from)}</span>
          <strong className="disp num ui-grad-text">{formatPrice(top.price, lang)}</strong>
          <a className="ui-btn ui-btn--primary ui-cta tap" href={href.model(top.cat, top.slug)}>{tr(lang, SEARCH.seeAll)}<ArrowRight aria-hidden="true" className="h-4 w-4" /></a>
        </div>
      </div>
      {rest.length > 0 && (
        <ul className="search-maybe">
          {rest.slice(0, 2).map((r) => (
            <li key={`${r.cat}-${r.slug}`}>
              <a className="ui-gt" href={href.model(r.cat, r.slug)}>
                <span className="search-maybe-text"><span className="search-from">{tr(lang, SEARCH.maybe)}</span><strong>{r.name}</strong><span className="search-meta num">{plural(lang, r.offers, PRICES)}</span></span>
                <span className="search-maybe-price"><span className="search-from">{tr(lang, SEARCH.from)}</span><strong className="num">{formatPrice(r.price, lang)}</strong></span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function None({ state, filtered, clearUrl, cats, nearest, photos }: { state: SearchState; filtered: boolean; clearUrl: string; cats: Category[]; nearest: { q: string; rows: Row[] } | null; photos: Partial<Record<Category, string>> }) {
  const lang = useLang();
  return (
    <div className="search-none">
      <div className="search-none-main">
        <h2 className="disp">{state.q ? fill(tr(lang, SEARCH.none), { q: state.q }) : tr(lang, SEARCH.landingText)}</h2>
        <p>{tr(lang, SEARCH.noneText)}</p>
        {filtered && <a className="ui-btn ui-btn--primary ui-cta tap self-start" href={clearUrl}>{tr(lang, UI.clearFilters)}</a>}
        {nearest && (
          <>
            <h3 className="search-label">{fill(tr(lang, SEARCH.fewer), { q: nearest.q })}</h3>
            <ul className="search-near">
              {nearest.rows.map((r) => (
                <li key={`${r.cat}-${r.slug}`}>
                  <a className="ui-gt" href={href.model(r.cat, r.slug)}>
                    <Tile cat={r.cat} rank={r.rank} photos={photos} />
                    <span className="search-maybe-text"><strong>{r.name}</strong><span className="search-meta num">{plural(lang, r.offers, PRICES)}</span></span>
                    <span className="search-maybe-price"><span className="search-from">{tr(lang, SEARCH.from)}</span><strong className="num">{formatPrice(r.price, lang)}</strong></span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="search-none-side">
        <section className="ui-gt search-box">
          <h3>{tr(lang, SEARCH.inCategory)}</h3>
          <div className="search-box-links">
            {cats.map((c) => {
              const Icon = CATS[c].icon;
              return <a key={c} className="search-box-link tap" href={href.category(c)}><Icon aria-hidden="true" />{tr(lang, CATS[c].name)}</a>;
            })}
            <a className="search-box-link tap" href={href.parts}><SearchIcon aria-hidden="true" />{tr(lang, SEARCH.allCats)}</a>
          </div>
        </section>
        <section className="ui-gt search-box">
          <h3>{tr(lang, SEARCH.help)}</h3>
          <ul className="search-tips"><li>{tr(lang, SEARCH.tipModel)}</li><li>{tr(lang, SEARCH.tipWords)}</li></ul>
        </section>
        <div className="search-box search-tell">
          <span>{tr(lang, SEARCH.missing)}</span>
          <a className="ui-btn ui-btn--secondary tap" href="/contact">{tr(lang, SEARCH.tell)}</a>
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  const lang = useLang();
  const heading = useRef<HTMLHeadingElement>(null);
  const query = useQuery();
  const state = useMemo(() => parseSearch(query), [query]);
  const [data, setData] = useState<{ index: PreparedIndex; offers: SearchOffersFile } | null>(null);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showFilters, setShowFilters] = useState(false); // phones only: the filters sit behind a button (search.css)
  const hasQ = !!state.q;
  const filtered = !!(state.cat || state.sources || state.makers || state.min != null || state.max != null);
  // A query that only names a category (and its specs) is that category's page, unless a filter or `exact=1` asks for results.
  // `replace`: Back returns to the page before the search, not to a redirect.
  const intent = categoryIntent(state.q) ?? categoryIntent(greekLayoutToLatin(state.q) ?? '');
  const to = filtered || state.exact ? null : (intent?.href ?? null);
  useEffect(() => { if (to) navigate(to, { replace: true }); }, [to]);
  useEffect(() => {
    if (to) return;
    let alive = true;
    if (!hasQ) {
      loadManifest().then((m) => alive && setManifest(m), () => {});
      return () => { alive = false; };
    }
    Promise.all([loadSearchIndex(), loadSearchOffers()]).then(([index, offers]) => { if (alive) { setData({ index, offers }); setError(false); } }, () => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [attempt, hasQ, to]);
  // A query that finds nothing but reads as Latin keys typed on the Greek layout («ρτχ 5060») shows the Latin reading's results (board «typo»); `exact=1` turns that off.
  const found = useMemo(() => {
    if (!data || !state.q) return null;
    const literal = searchResults(data.index, state, data.offers);
    const latin = !literal.total && !state.exact ? greekLayoutToLatin(state.q) : null;
    if (latin) {
      const fixed = searchResults(data.index, { ...state, q: latin }, data.offers);
      if (fixed.total) return { result: fixed, q: latin, typed: state.q };
    }
    return { result: literal, q: state.q, typed: null };
  }, [data, state]);
  const result = found?.result ?? null;
  const shownQ = found?.q ?? state.q; // the query the results are for (the Latin reading when the Greek text found nothing)
  useEffect(() => { document.title = `${shownQ ? `${shownQ} — ` : ''}${tr(lang, SEARCH.title)} — PioFthina`; }, [shownQ, lang]);
  // Results of a category's name (reached with a filter) stay results when the last filter is taken off.
  const keep = intent ? { exact: true as const } : {};
  const update = (patch: Partial<SearchState>) => navigate(searchUrl({ ...state, ...patch, ...keep, page: 1 }));
  const clearUrl = searchUrl({ q: state.q, sort: 'relevance', page: 1, ...keep });
  /** No result and no filter: the same query with its last words dropped, until something matches. */
  const nearest = useMemo(() => {
    if (!data || !result || result.total || filtered) return null;
    const words = shownQ.split(/\s+/);
    for (let n = words.length - 1; n > 0; n--) {
      const q = words.slice(0, n).join(' ');
      const r = searchResults(data.index, { q, sort: 'relevance', page: 1 }, data.offers);
      if (r.total) return { q, rows: r.hits.slice(0, 3) };
    }
    return null;
  }, [data, result, filtered, shownQ]);
  // The photo ids of the categories on screen, fetched once the rows are there (icons until then).
  const [photos, setPhotos] = useState<Partial<Record<Category, string>>>({});
  const shownCats = [...new Set([...(result?.hits ?? []), ...(nearest?.rows ?? [])].map((h) => h.cat))].join();
  const builtAt = data?.index.builtAt;
  useEffect(() => {
    let alive = true;
    for (const cat of shownCats ? (shownCats.split(',') as Category[]) : [])
      void loadSearchPhotos(cat, builtAt).then((ids) => alive && ids && setPhotos((p) => (p[cat] === ids ? p : { ...p, [cat]: ids })));
    return () => { alive = false; };
  }, [shownCats, builtAt]);
  // The best-match card, only for a strong first hit (page 1, relevance order); that hit is not listed again below it.
  const best = result && result.page === 1 && state.sort === 'relevance' && result.hits[0] && isStrong(result.hits[0].name, shownQ) ? result.hits.slice(0, 3) : null;
  const groups = result ? result.hits.filter((h) => h !== best?.[0]).reduce<Row[][]>((acc, hit) => { if (acc.at(-1)?.[0].cat === hit.cat) acc.at(-1)!.push(hit); else acc.push([hit]); return acc; }, []) : [];
  const counts = result?.counts ?? {};
  const scopeCats = CATEGORY_LIST.filter((c) => counts[c] || c === state.cat);
  const quoted = fill(tr(lang, SEARCH.quoted), { q: shownQ });
  const crumbs = <Breadcrumbs items={[{ label: tr(lang, UI.home), href: '/' }, { label: tr(lang, SEARCH.crumb) }]} />;

  if (to) return <section className="search-page"><SkeletonRows rows={6} /></section>;

  if (!state.q) {
    return (
      <section className="search-page">
        {crumbs}
        <h1 ref={heading} tabIndex={-1} className="disp search-h1">{tr(lang, SEARCH.landing)}</h1>
        <p className="search-sub">{tr(lang, SEARCH.landingText)}</p>
        <Landing manifest={manifest} />
      </section>
    );
  }

  const modelsTotal = Object.values(counts).reduce((n, c) => n + (c ?? 0), 0);
  return (
    <section className="search-page">
      {crumbs}
      <h1 ref={heading} tabIndex={-1} className="disp search-h1">{fill(tr(lang, SEARCH.results), { q: shownQ })}</h1>
      <p className="search-sub num">{result ? `${plural(lang, modelsTotal, MODELS)} · ${tr(lang, SEARCH.note)}` : ' '}</p>
      <PillTabs
        label={tr(lang, SEARCH.scope)}
        value={state.cat ?? 'all'}
        onChange={(v) => update({ cat: v === 'all' ? undefined : v })}
        className="search-scope"
        options={[{ v: 'all' as const, label: tr(lang, SEARCH.all), n: result ? modelsTotal.toLocaleString(lang) : undefined }, ...scopeCats.map((c) => ({ v: c, label: tr(lang, CATS[c].name), n: (counts[c] ?? 0).toLocaleString(lang) }))]}
      />
      <div className="search-layout" data-filters={showFilters ? '' : undefined}>
        <button type="button" className="ui-btn ui-btn--secondary tap search-filters-toggle" aria-expanded={showFilters} aria-controls="search-filters" onClick={() => setShowFilters(!showFilters)}>
          {tr(lang, T.filters)}{filtered && ' •'}<ChevronDown aria-hidden="true" className="h-4 w-4" />
        </button>
        <aside id="search-filters" className="search-filters ui-gt" aria-label={tr(lang, SEARCH.filters)}>
          <div className="search-filters-head"><h2>{tr(lang, SEARCH.filters)}</h2><a className="tap search-clear" href={clearUrl}>{tr(lang, SEARCH.clear)}</a></div>
          <div className="search-sources">{result && <CheckList
            title={tr(lang, SEARCH.source)}
            options={SOURCE_NAMES.map((s) => ({ value: s, label: SOURCES[s].label, count: result.sourceCounts[s] ?? 0 }))}
            selected={new Set(state.sources)}
            onToggle={(s) => { const on = new Set<string>(state.sources); if (!on.delete(s)) on.add(s); update({ sources: on.size ? SOURCE_NAMES.filter((n) => on.has(n)) : undefined }); }}
          />}</div>
          <form key={`prices-${query}`} className="search-price" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); const bounds = parseSearch(`?${new URLSearchParams({ min: String(d.get('min')), max: String(d.get('max')) })}`); update({ min: bounds.min, max: bounds.max }); heading.current?.focus(); }}>
            <h3>{tr(lang, SEARCH.price)}</h3>
            <div className="search-bounds">{(['min', 'max'] as const).map((key) => <label key={key}>{tr(lang, SEARCH[key])}<input className="ui-field" name={key} type="number" min="0" step="0.01" defaultValue={state[key] ?? ''} /></label>)}</div>
            <button className="ui-btn ui-btn--secondary tap" type="submit">{tr(lang, SEARCH.apply)}</button>
          </form>
          {result && (Object.keys(result.makerCounts).length > 0 || state.makers) && <CheckList
            title={tr(lang, SEARCH.maker)}
            options={makerOptions(result.makerCounts, state.makers)}
            selected={new Set(state.makers)}
            onToggle={(m) => { const on = new Set<string>(state.makers); if (!on.delete(m)) on.add(m); update({ makers: on.size ? [...on] : undefined }); }}
          />}
        </aside>
        <div className="search-main">
          {error ? <div className="ui-gt"><ErrorState onRetry={() => { setError(false); setAttempt(attempt + 1); }} /></div>
            : !result ? <div aria-busy="true" className="ui-gt"><SkeletonRows rows={6} /></div>
            : !result.total ? <None state={state} filtered={filtered} clearUrl={clearUrl} cats={[...new Set([...(state.cat ? [state.cat] : []), ...closestCategories(data!.index, shownQ), ...(nearest?.rows.map((r) => r.cat) ?? [])])]} nearest={nearest} photos={photos} />
            : <>
              {/* The first thing of the results column, which holds a skeleton until the results replace it: the banner moves nothing that was already on screen. */}
              {found?.typed && (
                <p className="search-typo ui-tint" role="status">
                  <span>{fill(tr(lang, SEARCH.typo), { typed: found.typed, q: found.q })}</span>
                  <a className="search-clear tap" href={searchUrl({ ...state, exact: true, page: 1 })}>{fill(tr(lang, SEARCH.typoExact), { typed: found.typed })}</a>
                </p>
              )}
              {best && <Best rows={best} photos={photos} />}
              <div className="search-toolbar">
                <p role="status" className="num">{fill(tr(lang, SEARCH.count), { offers: plural(lang, result.offers, PRICES), sources: plural(lang, result.sources, UI.sourceForms), q: quoted })}</p>
                <label>{tr(lang, SEARCH.sort)}<select className="ui-field" value={state.sort} onChange={(e) => update({ sort: e.target.value as SearchState['sort'] })}>
                  <option value="relevance">{tr(lang, SEARCH.relevance)}</option>
                  <option value="price-asc">{tr(lang, SEARCH.priceAsc)}</option>
                  <option value="price-desc">{tr(lang, SEARCH.priceDesc)}</option>
                </select></label>
              </div>
              {groups.map((rows) => {
                const cat = rows[0].cat;
                return (
                  <section key={cat} className="search-group" aria-label={tr(lang, CATS[cat].name)}>
                    <div className="search-group-head"><h2>{tr(lang, CATS[cat].name)} <span className="num">· {plural(lang, counts[cat] ?? rows.length, MODELS)}</span></h2><a className="tap search-clear" href={href.category(cat)}>{tr(lang, SEARCH.inCat)}</a></div>
                    <ul className="search-results">{rows.map((hit) => (
                      <li key={`${hit.cat}-${hit.slug}`} className="ui-gt">
                        <Tile cat={hit.cat} rank={hit.rank} photos={photos} />
                        <div className="min-w-0">
                          <a className="search-result-name" href={href.model(hit.cat, hit.slug)}><Marked name={hit.name} q={shownQ} /></a>
                          <p className="search-meta num">{plural(lang, hit.offers, PRICES)} {tr(lang, UI.from)} {plural(lang, hit.sources, UI.sourceForms)}</p>
                          {hit.cat === 'gpu' && <span className="search-tier"><Suspense fallback={null}><TierLabel kind="gpu" chip={hit.name.replace(/ \d+GB$/, '')} res="1440p" vram={Number(/-(\d+)gb$/.exec(hit.slug)?.[1]) || undefined} /></Suspense></span>}
                        </div>
                        <div className="search-result-price"><PriceBlock headline={{ amount: hit.price, plus: true }} size="md" /></div>
                        <a className="ui-btn ui-btn--primary ui-cta tap search-cta" href={href.model(hit.cat, hit.slug)} aria-label={fill(tr(lang, SEARCH.pricesOf), { name: hit.name })}>{tr(lang, SEARCH.prices)}</a>
                      </li>
                    ))}</ul>
                  </section>
                );
              })}
              {result.pages > 1 && (
                <nav aria-label={tr(lang, SEARCH.pages)} className="search-pagination">
                  <span className="num">{fill(tr(lang, SEARCH.page), { n: result.page, m: result.pages })}</span>
                  <div>{result.page > 1 && <a className="ui-btn ui-btn--secondary tap" href={searchUrl({ ...state, page: result.page - 1 })}>{tr(lang, SEARCH.prev)}</a>}{result.page < result.pages && <a className="ui-btn ui-btn--secondary tap" href={searchUrl({ ...state, page: result.page + 1 })}>{tr(lang, SEARCH.next)}</a>}</div>
                </nav>
              )}
            </>}
        </div>
      </div>
    </section>
  );
}
