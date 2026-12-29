// The home page below the hero's left column (Main board 267–536), one lazy chunk loaded after the first paint:
// the stage, stats, «Τρία εργαλεία», «Πέφτουν τώρα», the category mosaic, the ready builds, my list + recently viewed
// and the guide banner. Home.tsx keeps the hero form and passes home.json once it has loaded.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { AlertCircle, ArrowRight, Boxes, Check, Gamepad2, History, House, PenLine, RefreshCw, Store, Tags, type LucideIcon } from 'lucide-react';
import { useEntries, type Loaded } from '../components/mylist/useDrops';
import { HeartButton } from '../components/mylist/HeartButton';
import { formatPrice, formatWhole, timeAgo } from '../lib/format';
import { dealIsFresh, type HomeBuild, type HomeDeal, type HomeDemo, type HomeFile } from '../lib/homeData';
import { tr, useLang, type Lang } from '../lib/i18n';
import { storedImage } from '../lib/images';
import { loadManifest } from '../lib/manifest';
import { useMyList, type ListItem } from '../lib/myList';
import { clearRecent, readRecent, type RecentItem } from '../lib/recent';
import { CATEGORY_LIST } from '../lib/routes';
import { SOURCE_NAMES, SOURCES } from '../lib/sources';
import { TIER_SOURCE } from '../lib/tierText';
import type { Category, Manifest } from '../types';
import { CategoryArt, CircuitTraces, type ArtCategory } from '../ui/art';
import { PillTabs } from '../ui/Segmented';
import { Sparkline } from '../ui/Sparkline';
import { TierLabel } from '../ui/TierLabel';
import { CATS } from './nav';
import { NAV } from './navLinks';
import { CHECKS, FINDER, S, TAB_NAME, USE_NAME } from './home/texts';
import { preview } from './home/Stage';

export { HomeStage } from './home/Stage';
export const HomeTraces = () => <CircuitTraces />;

type T = (k: keyof typeof S) => string;
const GUIDE = NAV.find((n) => n.id === 'guide')!.href;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w)\}/g, (_, k: string) => String(v[k] ?? ''));
const count = (n: number, lang: Lang) => n.toLocaleString(lang === 'el' ? 'el-GR' : 'en-IE');
const Arrow = ({ size = 18 }: { size?: number }) => <ArrowRight size={size} strokeWidth={2.6} aria-hidden="true" />;

export function HomeSections({ data, error, retry }: { data: HomeFile | null; error: boolean; retry: () => void }) {
  const lang = useLang();
  const t: T = (k) => tr(lang, S[k]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(timer); }, []);
  const prices = data?.categories.reduce((n, c) => n + c.count, 0);
  return (
    <>
      {error && <div className="home-wrap"><div className="home-error" role="alert"><p>{t('loadFailed')}</p><button type="button" className="ui-btn ui-btn--secondary" onClick={retry}>{t('retry')}</button></div></div>}
      <Stats data={data} prices={prices} t={t} />
      <Tools demo={data?.demo ?? null} now={now} t={t} />
      {CATEGORY_LIST.includes('laptops') && <LaptopFinder t={t} />}
      <Deals deals={data?.deals} now={now} t={t} />
      <Mosaic data={data} prices={prices} now={now} t={t} />
      <Builds builds={data?.builds} t={t} />
      <Lists t={t} />
      <section className="home-wrap home-banner-wrap" aria-labelledby="home-banner">
        <div className="home-banner ui-grad">
          <div><h2 id="home-banner" className="disp">{t('bannerH')}</h2><p>{t('bannerP')}</p></div>
          <a href={GUIDE} className="ui-cta home-banner-cta">{t('bannerCta')}<Arrow size={22} /></a>
        </div>
      </section>
    </>
  );
}

/** Sum of the manifest's daily lows (history.json points) over the categories: the stats band's third number. */
const historyOf = (m: Manifest) => Object.values(m.cats).reduce((n, c) => n + (c?.historyPoints ?? 0), 0);

/**
 * The stats band under the hero: four numbers from the data (home.json, manifest.json), each with a second line.
 * Every line keeps its room before the data arrives (CLS 0): the number one line, the second line two (clamped).
 */
function Stats({ data, prices, t }: { data: HomeFile | null; prices: number | undefined; t: T }) {
  const lang = useLang();
  const [history, setHistory] = useState<number | null>(null);
  useEffect(() => { loadManifest().then((m) => setHistory(historyOf(m) || null), () => undefined); }, []);
  const models = data?.categories.reduce((n, c) => n + c.models, 0);
  const fresh = data?.categories.filter((c) => c.isNew).map((c) => tr(lang, CATS[c.id].name)) ?? [];
  const compact = new Intl.NumberFormat(lang === 'el' ? 'el-GR' : 'en-IE', { notation: 'compact', maximumFractionDigits: 1 });
  const tiles: [LucideIcon, string, string, ReactNode][] = [
    [Tags, prices != null ? count(prices, lang) : ' ', t('statPrices'), data ? <><RefreshCw size={13} strokeWidth={2.6} aria-hidden="true" />{fill(t('statUpdated'), { t: timeAgo(data.updatedAt, lang) })}</> : ' '],
    [Boxes, models != null ? count(models, lang) : ' ', fill(t('statModels'), { n: CATEGORY_LIST.length }), data ? (fresh.length ? fill(t('statNew'), { l: fresh.join(', ') }) : t('statRange')) : ' '],
    [History, history != null ? compact.format(history) : ' ', t('statHistory'), t('statHistoryP')],
    [Store, count(SOURCE_NAMES.length, lang), t('statSources'), SOURCE_NAMES.map((s) => SOURCES[s].label).join(' · ')],
  ];
  return (
    <section className="home-stats" aria-label={t('statsLabel')}>
      <div className="home-stats-grid">
        {tiles.map(([Icon, n, label, sub], i) => (
          <div key={i}>
            <span className="home-stat-top"><span className="ui-grad home-stat-ico"><Icon size={20} strokeWidth={2.2} aria-hidden="true" /></span><span className="disp num ui-grad-text">{n}</span></span>
            <span className="home-stat-label">{label}</span>
            <span className="home-stat-sub">{sub}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The 30-day line of «Ιστορικό τιμής» and the deal cards: a stretched SVG of fixed height. */
const Spark = ({ pts, h, label, tone }: { pts: number[]; h: number; label: string; tone: 'p' | 's' }) => (
  <Sparkline pts={pts} box={[200, 48]} width="100%" height={h} tone={tone} area draw label={label} />
);

/** A product photo on the light tile, or the category drawing (decision 10). */
function Photo({ img, cat, size }: { img: string | null; cat: Category; size: number }) {
  const [failed, setFailed] = useState(false);
  const src = storedImage(img)?.src;
  return src && !failed
    ? <img src={`${src}-320.webp`} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} />
    : <CategoryArt cat={cat as ArtCategory} size={size} className="art" />;
}

function Tools({ demo, now, t }: { demo: HomeDemo | null; now: number; t: T }) {
  const lang = useLang();
  // The lowest final cost first among the offers whose shipping is known; unknown-shipping offers come last, by product price, and never count as the best.
  const known = (o: HomeDemo['offers'][number]) => o.shipping != null;
  const offers = demo ? [...demo.offers].sort((a, b) => Number(known(b)) - Number(known(a)) || (known(a) ? a.price + a.shipping! - (b.price + b.shipping!) : a.price - b.price)) : [];
  const detail = (o: HomeDemo['offers'][number]) => `${formatPrice(o.price, lang)} ${o.shipping == null ? `· ${t('unknownShip')}` : o.shipping === 0 ? `· ${t('freeShip')}` : fill(t('plusShip'), { n: formatPrice(o.shipping, lang) })}`;
  return (
    <section className="home-wrap" aria-labelledby="home-tools">
      <h2 id="home-tools" className="disp home-h2">{t('toolsA')}<span className="ui-grad-text">{t('toolsB')}</span></h2>
      <p className="home-lead">{t('toolsP')}</p>
      <div className="home-tools">
        <div className="home-tool">
          <h3>{t('history')}</h3><p>{t('historyP')}</p>
          {demo && (
            <div className="home-panel">
              <div className="home-panel-head"><a href={demo.href}>{demo.name}</a><span>{t('days30')}</span></div>
              <Spark pts={demo.pts} h={110} tone="s" label={`${demo.name}: ${formatPrice(demo.price, lang)}`} />
              <div className="home-panel-foot"><span className="disp num">{formatPrice(demo.price, lang)}</span>{demo.low && dealIsFresh(demo, now) && <span className="home-low">{t('allTimeLow')}</span>}</div>
            </div>
          )}
        </div>
        <div className="home-tool">
          <h3>{t('final')}</h3><p>{t('finalP')}</p>
          {demo && (
            <ul className="home-panel home-offers">
              {offers.map((o, i) => (
                <li key={o.source} className={i === 0 && known(o) ? 'is-best' : undefined}>
                  <span><strong>{SOURCES[o.source].label}</strong><small className="num">{detail(o)}</small></span>
                  <span className="num">{known(o) ? formatPrice(o.price + o.shipping!, lang) : '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="home-tool">
          <h3>{t('compat')}</h3><p>{t('compatP')}</p>
          <div className="home-panel">
            <div className="home-panel-head"><span>{t('example')}</span></div>
            <ul className="home-checks">
              {CHECKS.map(([what, verdict, ok], i) => (
                <li key={i}><span className={ok ? 'is-ok' : 'is-warn'} aria-hidden="true">{ok ? <Check size={14} strokeWidth={3.2} /> : <AlertCircle size={14} strokeWidth={3} />}</span><span>{tr(lang, what)}</span><small>{tr(lang, verdict)}</small></li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A separate block under the tools (owner, 2026-12-06): presets that open /laptops with filters already set. */
function LaptopFinder({ t }: { t: T }) {
  const lang = useLang();
  return (
    <section className="home-wrap" aria-labelledby="home-finder">
      <h2 id="home-finder" className="disp home-h2">{t('finderA')}<span className="ui-grad-text">{t('finderB')}</span></h2>
      <p className="home-lead">{t('finderP')}</p>
      <div className="home-tools">
        {FINDER.map((f) => (
          <a key={f.query} href={`/laptops?${f.query}`} className="home-tool home-finder-card" data-finder={f.query}>
            <h3>{tr(lang, f.title)}</h3><p>{tr(lang, f.line)}</p>
            <span className="home-finder-go">{t('finderGo')}<Arrow size={16} /></span>
          </a>
        ))}
      </div>
    </section>
  );
}

type Tab = 'all' | keyof typeof TAB_NAME;
function Deals({ deals, now, t }: { deals: HomeDeal[] | undefined; now: number; t: T }) {
  const lang = useLang();
  const [tab, setTab] = useState<Tab>('all');
  const [switched, setSwitched] = useState(false); // a picked tab fades in; only the first cards draw their lines
  const fresh = (deals ?? []).filter((d) => dealIsFresh(d, now));
  const tabs = (Object.keys(TAB_NAME) as (keyof typeof TAB_NAME)[]).filter((c) => fresh.some((d) => d.cat === c));
  const shown = fresh.filter((d) => tab === 'all' || d.cat === tab).slice(0, 6);
  if (deals && !fresh.length) return null; // no trusted drop today: no empty box, no heading
  return (
    <section className="home-wrap" aria-labelledby="home-drops" aria-busy={!deals}>
      <div className="home-head">
        <div><h2 id="home-drops" className="disp home-h2">{t('dropsA')}<span className="ui-grad-text">{t('dropsB')}</span></h2><p className="home-lead">{t('dropsP')}</p></div>
        {tabs.length > 1 && <PillTabs label={t('dealFilter')} value={tab} onChange={(v) => { setTab(v); setSwitched(true); }} options={[{ v: 'all', label: t('all') }, ...tabs.map((c) => ({ v: c, label: tr(lang, TAB_NAME[c]) }))]} />}
      </div>
      {!deals ? <div className="home-deals home-deals--room" /> : shown.length ? (
        <ul key={tab} className={`home-deals ui-swap${switched ? ' home-deals--still' : ''}`}>
          {shown.map((d) => (
            <li key={d.href} className="home-deal" data-home-deal>
              <div className="home-deal-top">
                <span className="home-deal-img"><Photo img={d.img} cat={d.cat} size={92} /></span>
                <div className="home-deal-info"><span>{tr(lang, CATS[d.cat].name)}</span><h3><a href={d.href}>{d.name}</a></h3></div>
                <span className="disp num ui-grad home-deal-drop">−{d.percent}%</span>
              </div>
              <span className="home-deal-ok"><Check size={12} strokeWidth={3.4} aria-hidden="true" />{t('confirmed')}</span>
              <Spark pts={d.pts} h={64} tone="p" label={fill(t('chart'), { a: d.name, n: d.percent })} />
              <div className="home-deal-bot">
                <span><span className="disp num">{formatPrice(d.price, lang)}</span><small className="num">{fill(t('usual'), { m: formatPrice(d.median, lang), n: d.n })}</small></span>
                <span className="home-deal-acts"><span className="home-heart"><HeartButton cat={d.cat} slug={d.href.split('/')[2]} price={d.price} name={d.name} /></span><a href={d.href} className="ui-cta home-see">{t('seePrices')}</a></span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Board order and spans (Main 717–724): the cards' tile is big and gradient, monitors wide, the builder tile fills the last row. */
const MOSAIC: Category[] = ['gpu', 'cpu', 'ram', 'storage', 'mobo', 'monitor', 'psu', 'case', 'cooler', 'fan', 'mouse', 'headphones', 'mousepad', 'laptops'];
function Mosaic({ data, prices, now, t }: { data: HomeFile | null; prices: number | undefined; now: number; t: T }) {
  const lang = useLang();
  const fresh = (data?.deals ?? []).filter((d) => dealIsFresh(d, now));
  const cats = MOSAIC.filter((id) => CATEGORY_LIST.includes(id));
  // 4 columns: gpu takes 4 cells and a wide monitor 2, so any number of categories closes the grid. Monitors give up the
  // wide tile when the build tile would be left with a single column.
  const wide = cats.includes('monitor') && cats.length % 4 !== 3;
  const buildSpan = 4 - ((cats.length + 3 + Number(wide)) % 4);
  return (
    <section className="home-wrap" aria-labelledby="home-cats">
      <div className="home-head">
        <h2 id="home-cats" className="disp home-h2">{fill(t('catsA'), { n: cats.length })}<span className="ui-grad-text">{prices != null ? fill(t('catsB'), { n: count(prices, lang) }) : ' '}</span></h2>
        <a href="/parts" className="home-chip">{t('allCats')}<Arrow /></a>
      </div>
      <ul className="home-mosaic">
        {cats.map((id) => {
          const c = data?.categories.find((x) => x.id === id);
          const drop = Math.max(0, ...fresh.filter((d) => d.cat === id).map((d) => d.percent));
          return (
            <li key={id} className={`home-tile home-tile--${id}${id === 'monitor' && wide ? ' home-tile--wide' : ''}`}>
              <a href={`/${id}`} data-home-category={id} className={id === 'gpu' ? 'ui-grad' : undefined}>
                <CategoryArt cat={id as ArtCategory} className="art" />
                <span className="home-tile-pills">
                  {drop > 0 && <span className="num home-pill-drop">{fill(t('upTo'), { n: Math.round(drop) })}</span>}
                  {c?.isNew && <span className="home-pill-new">{t('isNew')}</span>}
                </span>
                <span className="home-tile-text"><strong className="disp">{tr(lang, CATS[id].name)}</strong><span className="num">{c ? fill(t('models'), { n: count(c.models, lang) }) : ' '}</span></span>
              </a>
            </li>
          );
        })}
        <li className="home-tile home-tile--build" style={{ '--build-span': buildSpan } as CSSProperties}>
          <a href="/builder">
            <span><strong className="disp">{t('buildOwn')}</strong><span>{t('buildOwnP')}</span></span>
            <span className="ui-cta ui-grad">{t('openBuilder')}<Arrow /></span>
          </a>
        </li>
      </ul>
    </section>
  );
}

const BUILD_ICON = { everyday: House, 'gaming-1080p': Gamepad2, 'gaming-1440p': Gamepad2, creating: PenLine } as const;
function Builds({ builds, t }: { builds: HomeBuild[] | undefined; t: T }) {
  const lang = useLang();
  const tag = (b: HomeBuild) =>
    b.tier ? <>{t('card')} <TierLabel kind="gpu" chip={b.tier.chip} res={b.tier.res} vram={b.tier.vram} /></> : b.use === 'creating' ? t('video') : !b.parts.gpu && b.available ? t('noGpu') : null;
  return (
    <section className="home-wrap" aria-labelledby="home-ready" aria-busy={!builds}>
      <h2 id="home-ready" className="disp home-h2">{t('readyA')}<span className="ui-grad-text">{t('readyB')}</span></h2>
      <ul className="home-builds">
        {(builds ?? (['everyday', 'gaming-1080p', 'gaming-1440p', 'creating'] as const).map((use) => ({ use }) as HomeBuild)).map((b) => {
          const Icon = BUILD_ICON[b.use as keyof typeof BUILD_ICON] ?? Gamepad2;
          return (
            <li key={b.use} className="home-build" data-home-build={builds ? b.use : undefined}>
              <span className="home-build-top"><span className="ui-grad home-build-icon"><Icon size={24} strokeWidth={2} aria-hidden="true" /></span><span className="home-build-tag">{builds && tag(b)}</span></span>
              <div className="home-build-name"><h3>{tr(lang, USE_NAME[b.use as keyof typeof USE_NAME])}</h3><span className="disp num home-build-total">{b.total != null ? `~${formatWhole(Math.ceil(b.total / 5) * 5, lang)}` : ' '}</span></div>
              <p>{b.available ? b.short.join(' · ') : builds ? t('unavailable') : ' '}</p>
              {builds && <a href={b.available ? b.href : '/builder'} onClick={preview} className="home-build-link">{t('openIt')}<Arrow size={16} /></a>}
            </li>
          );
        })}
      </ul>
      <p className="home-foot">{t('buildsNote')} {tr(lang, TIER_SOURCE)}</p>
    </section>
  );
}

const pctChange = (saved: number, now: number) => Math.round(((now - saved) / saved) * 100);
function Lists({ t }: { t: T }) {
  const lang = useLang();
  const { items } = useMyList();
  const [recent, setRecent] = useState<RecentItem[]>(readRecent);
  const top = items.slice(0, 3);
  const seen = recent.slice(0, 4);
  const get = useEntries([...top, ...seen]);
  if (!top.length && !seen.length) return null;
  const date = new Intl.DateTimeFormat(lang === 'el' ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'long' });
  const price = (l: Loaded | undefined) => (l?.status === 'ok' ? formatPrice(l.price, lang) : ' ');
  return (
    <div className="home-wrap home-lists">
      {top.length > 0 && (
        <section className="home-card" aria-labelledby="home-list">
          <div className="home-card-head"><h2 id="home-list" className="disp">{t('myList')}</h2><a href="/list">{t('wholeList')}</a></div>
          <ul className="home-watch">
            {top.map((i: ListItem) => {
              const l = get(i);
              const change = l?.status === 'ok' && i.savedPrice > 0 ? pctChange(i.savedPrice, l.price) : null;
              return (
                <li key={`${i.cat}/${i.slug}`} data-list-item={`${i.cat}/${i.slug}`}>
                  <span className="home-art"><CategoryArt cat={i.cat as ArtCategory} size={50} /></span>
                  <span><a href={`/${i.cat}/${i.slug}`}>{l?.status === 'ok' ? l.entry.chip : i.name ?? tr(lang, CATS[i.cat].name)}</a><small>{fill(t('saved'), { d: date.format(new Date(i.savedAt)), p: formatPrice(i.savedPrice, lang) })}</small></span>
                  <span><strong className="num">{price(l)}</strong>{change != null && change !== 0 && <small className={`num ${change < 0 ? 'is-down' : 'is-up'}`}>{change < 0 ? `−${-change}` : `+${change}`}%</small>}</span>
                </li>
              );
            })}
          </ul>
          <small className="home-card-foot">{t('local')}</small>
        </section>
      )}
      {seen.length > 0 && (
        <section className="home-card" aria-labelledby="home-recent">
          <div className="home-card-head"><h2 id="home-recent" className="disp">{t('recent')}</h2><button type="button" onClick={() => { clearRecent(); setRecent([]); }}>{t('clear')}</button></div>
          <ul className="home-recent">
            {seen.map((i) => (
              <li key={`${i.cat}/${i.slug}`}>
                <a href={`/${i.cat}/${i.slug}`}><span className="home-art"><CategoryArt cat={i.cat as ArtCategory} size={50} /></span><span><span className="home-clamp">{i.name}</span><strong className="num">{price(get(i))}</strong></span></a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
