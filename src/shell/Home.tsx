import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, PcCase, RefreshCw } from 'lucide-react';
import { tr, useLang } from '../lib/i18n';
import { formatWhole, timeAgo } from '../lib/format';
import { afterFirstPaint } from '../lib/paint';
import { BUDGET_PRESETS, guideHref } from '../lib/guideAddress';
import { USE_ICON, USE_LABEL } from '../lib/uses';
import { loadHome, type HomeFile } from '../lib/homeData';
import { Segmented } from '../ui/Segmented';
import { motionMs } from '../ui/useLeave';
import { SOURCES } from '../lib/sources';
import type { BuilderUseKey, SourceName } from '../types';
import { NAV } from './navLinks';
import { HOME_TEXT as H } from './homeTexts';
import './home.css';

// Everything but the hero's left column is one lazy chunk, loaded after the first paint (src/lib/paint.ts).
const sections = () => import('./HomeSections');
const Stage = lazy(() => sections().then((m) => ({ default: m.HomeStage })));
const Traces = lazy(() => sections().then((m) => ({ default: m.HomeTraces })));
const Sections = lazy(() => sections().then((m) => ({ default: m.HomeSections })));

const GUIDE = NAV.find((n) => n.id === 'guide')!.href;
const USES = ['gaming', 'everyday', 'creating', 'unsure'] as const;
type Use = (typeof USES)[number];
/** The board's slider (500–3000, step 50); its quick amounts are the guide's and the builder's (D3). */
const MIN = 500;
const MAX = 3000;
/** The hero's store dots (decision 12: one colour per source), in the board's order. */
const DOTS: [SourceName, string][] = [['skroutz', 'S'], ['bestprice', 'B'], ['shopflix', 'Sh'], ['eshop', 'e'], ['powerpc', 'P'], ['plaisio', 'Pl'], ['kotsovolos', 'Ko']];

/** The build the stage shows (Main 648–655): gaming at 1440p from 1.800 €, «Δεν ξέρω» = home under 1.000 €, else gaming 1080p. */
const stageUse = (use: Use, budget: number): BuilderUseKey =>
  use === 'everyday' || use === 'creating' ? use : use === 'unsure' ? (budget < 1000 ? 'everyday' : 'gaming-1080p') : budget >= 1800 ? 'gaming-1440p' : 'gaming-1080p';

/** «Βρες μου 3 προτάσεις»: the guide with these answers. «Δεν ξέρω» asks the use; the rest open its results. */
function findHref(use: Use, budget: number): string {
  if (use === 'unsure') return guideHref({ what: 'pc', budget }, 'use');
  return guideHref({ what: 'pc', use, res: use === 'gaming' ? (budget >= 1800 ? '1440p' : '1080p') : undefined, budget }, 'results');
}

/**
 * The home page (Main / HomeB boards). The hero's left column paints with the first script and no data; the stage and
 * the sections below come with one lazy chunk after the first paint, in rooms of fixed size (CLS 0).
 */
export function Home() {
  const lang = useLang();
  const t = (key: keyof typeof H) => tr(lang, H[key]);
  const [use, setUse] = useState<Use>('gaming');
  const [budget, setBudget] = useState(1300);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<HomeFile | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => afterFirstPaint(() => setReady(true)), []);
  useEffect(() => {
    let live = true;
    const cancel = afterFirstPaint(() => loadHome().then((file) => { if (live) { setData(file); setError(false); } }, () => { if (live) setError(true); }));
    return () => { live = false; cancel(); };
  }, [attempt]);
  const stage = useRef<HTMLDivElement>(null);
  // A picked use or amount: the stage's tags and price card fade to the new build (QA M21). The slider does not, or
  // it would blink while dragged.
  const [picks, setPicks] = useState(0);
  const swap = () => setPicks((n) => n + 1);
  // After the commit: a tag for another part is a new element.
  useLayoutEffect(() => {
    const ms = picks ? motionMs('--motion-base') : 0;
    if (ms) stage.current?.querySelectorAll<HTMLElement>('.pcstage-card, .pcstage-tag').forEach((el) => el.animate?.([{ opacity: 0.3 }, { opacity: 1 }], ms));
  }, [picks]);
  const prices = data?.categories.reduce((n, c) => n + c.count, 0);
  const fill = `${(((budget - MIN) / (MAX - MIN)) * 100).toFixed(1)}%`;
  return (
    <div className="home-page">
      <section className="home-hero" aria-labelledby="home-intro">
        <div className="home-hero-bg" aria-hidden="true">
          <div className="ui-blob ui-blob--p ui-drift-1" />
          <div className="ui-blob ui-blob--s ui-drift-2" />
          <div className="ui-blob ui-blob--h ui-drift-3" />
          <div className="ui-dots" />
          {ready && <Suspense fallback={null}><Traces /></Suspense>}
        </div>
        <div className="home-herogrid">
          <div className="home-hero-left">
            <p className="home-live ui-glass">
              <span className="home-dots" aria-hidden="true">{DOTS.map(([s, d]) => <span key={s} title={SOURCES[s].label}>{d}</span>)}</span>
              <span className="home-live-text">
                <span className="num"><span className="disp home-live-n">{prices != null ? prices.toLocaleString(lang === 'el' ? 'el-GR' : 'en-IE') : ''}</span> {t('prices')}</span>
                <span className="home-live-age"><RefreshCw size={13} strokeWidth={2.6} className="spin slow" aria-hidden="true" />{data ? `${t('updated')} ${timeAgo(data.updatedAt, lang)}` : ' '}</span>
              </span>
            </p>
            <h1 id="home-intro" className="disp">{t('titleA')}<br /><span className="ui-grad-text">{t('titleB')}</span></h1>
            <p className="home-intro">{t('intro')}</p>
            <div className="home-form ui-glass">
              <div className="home-form-head">
                <span className="home-form-ico" aria-hidden="true"><PcCase size={22} strokeWidth={2} /></span>
                <span className="disp">{t('formTitle')}</span>
              </div>
              <div className="home-field">
                <span className="home-q" aria-hidden="true">{t('useQ')}</span>
                <Segmented bare className="home-uses" label={t('useQ')} value={use} onChange={(v) => { setUse(v); swap(); }} options={USES.map((u) => { const Icon = USE_ICON[u]; return { v: u, label: <><Icon size={24} strokeWidth={1.9} aria-hidden="true" />{tr(lang, USE_LABEL[u])}</> }; })} />
              </div>
              <div className="home-field home-budget">
                <div className="home-budget-head">
                  <label htmlFor="home-budget" className="home-q">{t('budgetQ')}</label>
                  <output htmlFor="home-budget" className="disp num">{formatWhole(budget, lang)}</output>
                </div>
                <input id="home-budget" type="range" min={MIN} max={MAX} step={50} value={budget} aria-valuetext={formatWhole(budget, lang)} onChange={(e) => setBudget(Number(e.target.value))} style={{ '--fill': fill } as CSSProperties} />
                <div role="group" aria-label={t('presets')} className="home-presets">
                  {BUDGET_PRESETS.map((v) => <button key={v} type="button" className="num" aria-pressed={budget === v} onClick={() => { setBudget(v); swap(); }}>{formatWhole(v, lang)}</button>)}
                </div>
              </div>
              <div className="home-actions">
                <a href={findHref(use, budget)} className="ui-cta ui-grad home-find">{t('find')}<ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" /></a>
                <a href={GUIDE} className="home-guide">{t('guide')}</a>
              </div>
            </div>
          </div>
          <div ref={stage} className="home-stage">{ready && <Suspense fallback={null}><Stage use={stageUse(use, budget)} budget={budget} data={data} label={t('stage')} onRaise={(n) => setBudget(Math.min(MAX, Math.max(MIN, Math.ceil(n / 50) * 50)))} /></Suspense>}</div>
        </div>
      </section>
      {ready ? (
        <Suspense fallback={<div className="home-room" />}>
          <Sections data={data} error={error} retry={() => { setError(false); setAttempt((n) => n + 1); }} />
        </Suspense>
      ) : <div className="home-room" />}
    </div>
  );
}
