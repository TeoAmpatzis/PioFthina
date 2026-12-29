// The deals page (/deals, gates G1 + G4; V4 board Deals.dc.html all|how|empty): every confirmed and declared deal of the
// build from /data/deals.json, filtered by category, drop, all-time low, sources and server parts; the filters live in the
// address (/deals?cat=gpu&min=15). Confirmed deals (our own rule) always come before the ones a shop declares.
import { ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ListMotion } from '../catalogue/listMotion';
import { formatPrice, shortAgo } from '../../lib/format';
import { fill, T, tr, useLang, type Text } from '../../lib/i18n';
import { storedImage } from '../../lib/images';
import { loadDeals, dealsPage, dealsQuery, filterDeals, KINDS, MINS, parseDealsQuery, SORTS, type DealsQuery, type Kind, type Sort } from '../../lib/dealsView';
import { loadManifest, oldestUpdatedAt } from '../../lib/manifest';
import { navigate, useQuery } from '../../lib/router';
import { useSkeletonWait } from '../../lib/skeleton';
import { CATEGORY_LIST } from '../../lib/routes';
import { SOURCES } from '../../lib/sources';
import { CATS, href } from '../../shell/nav';
import type { Category, DealRow } from '../../types';
import { DealBadge } from '../../ui/DealBadges';
import { DEAL_NAME } from '../../ui/dealStrings';
import { Breadcrumbs } from '../../ui/nav';
import { PillTabs, Segmented } from '../../ui/Segmented';
import { PageNav } from '../../ui/PageNav';
import { SwitchRow } from '../../ui/SwitchRow';
import { Sparkline } from '../../ui/Sparkline';
import { ErrorState } from '../../ui/states';
import { UI } from '../../ui/strings';
import { HeartButton } from '../mylist/HeartButton';
import { DEALS } from './dealsStrings';
import { DealsArt } from './DealsArt';
import { TabsScroller } from './TabsScroller';
import './deals.css';

const PAGE_SIZE = 24;

/** Confirmed first (our rule), then our drops that one offer gives, then declared, each in the chosen order. */
const rank = (r: DealRow) => (r.kind === 'declared' ? 2 : r.alone ? 1 : 0);
const confirmedFirst = (rows: DealRow[]) => [...rows].sort((a, b) => rank(a) - rank(b));

/** The shop photo on the light tile, or the category's icon (decision 10). Fixed box: nothing moves when it loads. */
function Photo({ row }: { row: DealRow }) {
  const [failed, setFailed] = useState(false);
  const src = storedImage(row.img)?.src;
  const Icon = CATS[row.cat].icon;
  return src && !failed
    ? <img src={`${src}-320.webp`} alt="" width={112} height={112} loading="lazy" decoding="async" onError={() => setFailed(true)} />
    : <Icon aria-hidden="true" className="deals-icon" strokeWidth={1.4} />;
}

function Card({ row }: { row: DealRow }) {
  const lang = useLang();
  const source = SOURCES[row.source].label;
  const where = row.shops == null ? source : fill(tr(lang, row.shops === 1 ? DEALS.shop : DEALS.shops), { source, n: row.shops });
  const pct = Math.round(row.pct);
  const top = row.spark.length ? Math.max(...row.spark) : row.price;
  return (
    <li className="ui-gt deals-card" data-kind={row.kind}>
      <span className="deals-photo">
        <Photo row={row} />
        {row.kind === 'confirmed' ? <span className="disp num ui-grad deals-drop">−{pct}%</span> : <span className="num deals-drop deals-drop--declared">{fill(tr(lang, DEALS.declaredTag), { n: pct })}</span>}
        <span className="deals-heart"><HeartButton cat={row.cat} slug={row.slug} price={row.price} name={row.name} /></span>
      </span>
      <span className="deals-head">
        <span className="deals-cat">{tr(lang, CATS[row.cat].one ?? CATS[row.cat].name)}</span>
        <a className="deals-name" href={href.model(row.cat, row.slug)}>{row.name}</a>
      </span>
      <span className="deals-price">
        <strong className="disp num">{formatPrice(row.price, lang)}</strong>
        <span className="deals-usual">{row.kind === 'confirmed' && row.ref != null && <>{tr(lang, DEALS.usual)} <span className="num">{formatPrice(row.ref, lang)}</span></>}</span>
      </span>
      <Sparkline pts={row.spark} box={[200, 40]} width="100%" height={40} tone="p" area className="deals-spark" label={row.spark.length > 1 ? fill(tr(lang, DEALS.spark), { a: formatPrice(top, lang), b: formatPrice(row.price, lang) }) : undefined} />
      <span className="deals-tags">
        {row.kind === 'confirmed' ? <DealBadge kind={row.alone ? 'alone' : 'confirmed'} pct={row.pct} short /> : <DealBadge kind="declared" pct={row.pct} source={row.source} short />}
        {row.low && <DealBadge kind="low" short />}
      </span>
      <span className="deals-line">{fill(tr(lang, row.kind === 'confirmed' ? DEALS.confirmedLine : DEALS.declaredLine), { n: pct })}</span>
      <span className="deals-foot">
        <span className="deals-source" data-source={row.source}>{where}</span>
        <a className="ui-btn ui-btn--primary ui-cta tap deals-cta" href={href.model(row.cat, row.slug)} aria-label={fill(tr(lang, DEALS.seePricesOf), { name: row.name })}>{tr(lang, DEALS.seePrices)}</a>
      </span>
    </li>
  );
}

/** The loaded page's count line and cards keep this room (same classes, same slots): nothing moves when the data arrives. */
function Skeleton() {
  const { ref, className = '', style } = useSkeletonWait<HTMLParagraphElement>();
  return (
    <>
      <p ref={ref} className={`deals-count${className}`} style={style} aria-hidden="true"><span className="ui-skeleton deals-count-sk" /></p>
      <section aria-hidden="true" className={className.trim() || undefined} style={style}>
        <ul className="deals-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="ui-gt deals-card">
              <span className="deals-photo" />
              <span className="deals-head"><span className="deals-cat"><span className="ui-skeleton h-3 w-20" /></span><span className="deals-name"><span className="ui-skeleton h-4 w-3/4" /></span></span>
              <span className="deals-price"><strong className="disp"><span className="ui-skeleton h-6 w-24" /></strong><span className="deals-usual" /></span>
              <span className="ui-skeleton deals-spark h-10" />
              <span className="deals-tags"><span className="ui-skeleton h-6 w-28" /></span>
              <span className="deals-line"><span className="ui-skeleton h-3 w-full" /></span>
              <span className="deals-foot"><span className="ui-skeleton h-3 w-24" /><span className="deals-cta" /></span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** The cards' section. After a change by the visitor a new one (from the empty state) fades in; never on the first load. */
function Listing({ fade, box, label, children }: { fade: boolean; box: RefObject<HTMLElement>; label: string; children: ReactNode }) {
  const [className] = useState(fade ? 'ui-swap' : undefined);
  return <section ref={box} className={className} aria-label={label}>{children}</section>;
}

export default function DealsPage() {
  const lang = useLang();
  const query = useQuery();
  const f = useMemo(() => parseDealsQuery(query), [query]);
  // The cards move after a change the visitor made (a tab, a chip, a switch, a page), never on the first load.
  const [changed, setChanged] = useState(false);
  // Every filter change starts again at page 1; only the pager passes a page.
  const set = (next: Partial<DealsQuery>) => {
    setChanged(true);
    navigate(dealsQuery({ ...f, ...next }), { replace: true });
  };
  const page = dealsPage(query);
  const goPage = (p: number) => {
    setChanged(true);
    navigate(dealsQuery(f, p), { replace: true });
    document.querySelector('.deals-count')?.scrollIntoView({ block: 'start' });
  };
  const [rows, setRows] = useState<DealRow[] | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const list = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false); // phones: the switches and the sort sit behind the «Filters» button (deals.css)
  useEffect(() => {
    let live = true;
    loadManifest()
      .then((m) => {
        // The oldest source's last read (src/lib/manifest.ts): a stale source keeps its old prices, so the page must not look fresher.
        if (live) setChecked(oldestUpdatedAt(m) ?? m.builtAt);
        return loadDeals(m.builtAt);
      })
      .then((d) => live && setRows(d.rows))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [attempt]);
  const filtered = useMemo(() => (rows ? filterDeals(rows, f) : []), [rows, f]);
  const counts = useMemo(() => {
    const c = new Map<Category, number>();
    for (const r of filtered) c.set(r.cat, (c.get(r.cat) ?? 0) + 1);
    return c;
  }, [filtered]);
  // Every category stays a tab, in the site's order (a count of 0 leads to the empty state's ways out); the order never
  // changes when the data arrives, so the row does not move.
  const cats = CATEGORY_LIST;
  const inCat = (list: DealRow[]) => (f.cat ? list.filter((r) => r.cat === f.cat) : list);
  // Memoised: a new array is how ListMotion knows the list changed.
  const ordered = useMemo(() => confirmedFirst(f.cat ? filtered.filter((r) => r.cat === f.cat) : filtered), [filtered, f.cat]);
  const pages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const first = (current - 1) * PAGE_SIZE;
  const visible = ordered.slice(first, first + PAGE_SIZE);
  const num = (n: number) => n.toLocaleString(lang);
  const ofRank = (n: number) => filtered.filter((r) => rank(r) === n).length;
  const kindName: Record<Kind, Text> = { all: DEALS.all, ...DEAL_NAME };
  // How many each kind would show with the other filters as they are.
  const kindCount = (kind: Kind) => (rows ? ` (${num(inCat(filterDeals(rows, { ...f, kind })).length)})` : '');
  const sortName: Record<Sort, Text> = { pct: DEALS.sortPct, eur: DEALS.sortEur, new: DEALS.sortNew, cheap: DEALS.sortCheap };
  const countLine = [
    fill(tr(lang, DEALS.showingRange), { from: num(first + 1), to: num(first + visible.length), total: num(ordered.length) }),
    tr(lang, DEALS[`by_${f.sort}`]),
    tr(lang, DEALS.confirmedFirst),
    ...(f.noPro ? [tr(lang, DEALS.withoutPro)] : []),
  ].join(' · ');

  // The empty state's ways out, each with the number it would show (never a dead button).
  const atMin = rows && f.min > MINS[0] ? inCat(filterDeals(rows, { ...f, min: MINS[0] })) : [];
  const defaults = useMemo(() => (rows ? filterDeals(rows, parseDealsQuery('')) : []), [rows]);
  const plain = inCat(defaults).length;
  const nearest = atMin.filter((r) => r.pct < f.min).slice(0, 3);

  return (
    <div className="deals-page">
      <div className="deals-top">
        <div className="ui-blob ui-blob--p deals-blob" aria-hidden="true" />
        <DealsArt />
        <div className="deals-intro">
          <Breadcrumbs items={[{ label: tr(lang, UI.home), href: '/' }, { label: tr(lang, DEALS.crumb) }]} />
          <h1 className="disp deals-h1">{tr(lang, DEALS.h1)} <span className="ui-grad-text">{tr(lang, DEALS.h1b)}</span></h1>
          <p className="deals-lead">{tr(lang, DEALS.lead)}</p>
        </div>
        <div className="deals-stats">
          {/* A3: the confirmed count is not mixed with the single-offer and shop-declared ones. */}
          <div className="ui-glass deals-stat">
            <strong className="disp num">{rows ? num(ofRank(0)) : '—'}</strong>
            <span>{tr(lang, DEALS.statDeals)}</span>
            <span className="num">{fill(tr(lang, DEALS.statOthers), { a: rows ? num(ofRank(1)) : '—', d: rows ? num(ofRank(2)) : '—' })}</span>
          </div>
          <div className="ui-glass deals-stat"><strong className="disp num">{checked ? shortAgo(checked, lang) : '—'}</strong><span>{tr(lang, DEALS.statAge)}</span></div>
        </div>
      </div>
      <TabsScroller focusKey={`${f.cat}|${rows ? 1 : 0}`} prev={tr(lang, DEALS.tabsPrev)} next={tr(lang, DEALS.tabsNext)}>
        <PillTabs
          label={tr(lang, DEALS.categories)}
          value={f.cat ?? 'all'}
          onChange={(v) => set({ cat: v === 'all' ? null : v })}
          className="deals-tabs"
          options={[{ v: 'all' as const, label: tr(lang, DEALS.all), n: rows ? num(filtered.length) : '–' }, ...cats.map((c) => ({ v: c, label: tr(lang, CATS[c].name), n: rows ? num(counts.get(c) ?? 0) : '–' }))]}
        />
      </TabsScroller>
      <div className="deals-bar" data-more={more ? '' : undefined}>
        <span className="deals-min">
          <span aria-hidden="true">{tr(lang, DEALS.dropFrom)}</span>
          <Segmented label={tr(lang, DEALS.minLabel)} value={String(f.min)} onChange={(v) => set({ min: Number(v) as DealsQuery['min'] })} options={MINS.map((m) => ({ v: String(m), label: `${m}%` }))} className="deals-seg" />
        </span>
        <button type="button" className="ui-btn ui-btn--secondary tap deals-more" aria-expanded={more} aria-controls="deals-extra" onClick={() => setMore(!more)}>
          {tr(lang, T.filters)}<ChevronDown aria-hidden="true" className="h-4 w-4" />
        </button>
        <SwitchRow className="deals-switch deals-extra" label={tr(lang, DEALS.lowOnly)} on={f.lowOnly} onChange={(v) => set({ lowOnly: v })} />
        <SwitchRow className="deals-switch deals-extra" label={tr(lang, DEALS.twoSources)} on={f.twoSources} onChange={(v) => set({ twoSources: v })} />
        <SwitchRow className="deals-switch deals-extra" label={tr(lang, DEALS.noPro)} on={f.noPro} onChange={(v) => set({ noPro: v })} />
        <label className="deals-sort deals-kind deals-extra">
          {tr(lang, DEALS.kind)}
          <select className="ui-field" value={f.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>
            {KINDS.map((k) => <option key={k} value={k}>{tr(lang, kindName[k])}{kindCount(k)}</option>)}
          </select>
        </label>
        <label className="deals-sort deals-extra" id="deals-extra">
          {tr(lang, DEALS.sort)}
          <select className="ui-field" value={f.sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
            {SORTS.map((s) => <option key={s} value={s}>{tr(lang, sortName[s])}</option>)}
          </select>
        </label>
      </div>
      {failed ? (
        <ErrorState onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} />
      ) : !rows ? (
        <Skeleton />
      ) : !ordered.length ? (
        <section className="deals-empty ui-swap" aria-labelledby="deals-empty-t">
          <div className="deals-empty-main">
            <h2 id="deals-empty-t" className="disp">{tr(lang, DEALS.empty)}</h2>
            <p>{tr(lang, DEALS.emptyText)}</p>
            <div className="deals-empty-acts">
              {atMin.length > 0 ? (
                <button type="button" className="ui-btn ui-btn--primary ui-cta tap" onClick={() => set({ min: MINS[0] })}>{fill(tr(lang, DEALS.relax), { n: num(atMin.length) })}</button>
              ) : plain > 0 ? (
                <a className="ui-btn ui-btn--primary ui-cta tap" href={dealsQuery({ ...parseDealsQuery(''), cat: f.cat })}>{fill(tr(lang, DEALS.reset), { n: num(plain) })}</a>
              ) : null}
              {f.cat && <a className="ui-btn ui-btn--secondary tap" href={dealsQuery({ ...f, cat: null })}>{fill(tr(lang, DEALS.allCats), { n: num(filtered.length) })}</a>}
            </div>
          </div>
          {nearest.length > 0 && (
            <div className="deals-near">
              <span className="deals-near-t">{tr(lang, DEALS.nearest)}</span>
              {nearest.map((r) => (
                <a key={`${r.cat}/${r.slug}`} className="ui-gt deals-near-row" href={href.model(r.cat, r.slug)}>
                  <span><strong>{r.name}</strong><span>{SOURCES[r.source].label}</span></span>
                  <span><span className="num deals-near-pct">−{Math.round(r.pct)}%</span><strong className="disp num">{formatPrice(r.price, lang)}</strong></span>
                </a>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <p className="deals-count" aria-live="polite">{countLine}</p>
          <Listing fade={changed} box={list} label={tr(lang, DEALS.crumb)}>
            <ul className="deals-grid">{visible.map((r) => <Card key={`${r.cat}/${r.slug}`} row={r} />)}</ul>
          </Listing>
          <ListMotion root={list} rows={ordered} page={current} items=":scope > ul > li:not(.cv-ghost)" />
          <PageNav page={current} pages={pages} onPage={goPage} />
        </>
      )}
    </div>
  );
}
