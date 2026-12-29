// The step-by-step guide at /guide (V3 §8.8, A4, Task 4.2; V4 board Guide.dc.html): an intro, then one question at a
// time, the answers in the address's own g… parameters (lib/guide.ts readGuide: reload and Back work, nothing is
// stored in the browser), up to three builds within the budget from the builder's auto.json (threeBuilds), "the
// budget is not enough", and the hand-over to the builder (/builder?from=guide&<share link>). One part ends at its
// category list with the budget as the price cap. A question is here only when its answer changes the result: the
// board's games, details and monitor steps wait for G10 (no parameter and no data for them yet).
import {
  ArrowLeft,
  ArrowRight,
  ChartLine,
  Check,
  ChevronDown,
  CircuitBoard,
  Cpu,
  Box,
  Fan,
  Gamepad2,
  HardDrive,
  Headphones,
  House,
  Layers,
  Link2,
  MemoryStick,
  Monitor,
  MonitorUp,
  PcCase,
  Pencil,
  Mouse,
  Puzzle,
  RectangleHorizontal,
  Snowflake,
  Tv,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { Res } from '../../engine/data/tiers';
import { isStrongest, loadAuto, type AutoChoice } from '../../lib/autoPick';
import { loadIndex } from '../../lib/builderIndex';
import { formatPrice, formatWhole } from '../../lib/format';
import {
  presetsFor,
  TIER_NAMES,
  cappedBudget,
  cpuChange,
  shownTotal,
  guideHref,
  listHref,
  parseBudget,
  readGuide,
  stepsOf,
  threeBuilds,
  useKeyOf,
  type GuideAnswers,
  type GuideResult,
  type GuideStep,
} from '../../lib/guide';
import { fill, tr, useLang, type Lang, type Text } from '../../lib/i18n';
import { storedImage } from '../../lib/images';
import { afterFirstPaint } from '../../lib/paint';
import { navigate, useQuery } from '../../lib/router';
import { encodeShare } from '../../lib/share';
import { SLOTS, type Slot } from '../../lib/slots';
import { resLabel, TIER_SOURCE } from '../../lib/tierWords';
import { USE_ICON, USE_LABEL } from '../../lib/uses';
import { USE_MINIMUMS, type UseKey } from '../../lib/useMinimums';
import { useMedia } from '../../lib/useMedia';
import { LangSwitch } from '../../shell/controls';
import { useStepMotion } from './stepMotion';
import { useFlowBar } from '../../shell/flowBar';
import type { AutoFile } from '../../types';
import ProductPhoto from '../ProductPhoto';
import { Button, LinkButton } from '../../ui/Button';
import { DataState } from '../../ui/DataState';
import { Wordmark } from '../../ui/logos';
import { PriceBlock } from '../../ui/PriceBlock';
import { UI } from '../../ui/strings';
import { FIT_OPTS, GUIDE as G, PART_NAME, PART_OPTS } from './guideStrings';
import { FIT, FIT_ANY, GUIDE_PARTS, isFitPart, type GuidePart } from '../../lib/guideAddress';
import './guide.css';

type Question = Exclude<GuideStep, 'budget'>;
const PART_ICON: Record<GuidePart, LucideIcon> = {
  gpu: CircuitBoard, cpu: Cpu, mobo: Layers, ram: MemoryStick, storage: HardDrive, psu: Zap, case: Box, cooler: Snowflake, fan: Fan,
  monitor: Monitor, mouse: Mouse, headphones: Headphones, mousepad: RectangleHorizontal,
};
type Option = { value: string; label: Text; desc?: Text; icon: LucideIcon };
const OPTIONS: Record<Exclude<Question, 'fit'>, Option[]> = {
  what: [
    { value: 'pc', label: G.pc, desc: G.pcDesc, icon: PcCase },
    { value: 'part', label: G.part, desc: G.partDesc, icon: Puzzle },
  ],
  part: GUIDE_PARTS.map((p) => ({ value: p, label: PART_OPTS[p].label, desc: PART_OPTS[p].desc, icon: PART_ICON[p] })),
  use: [
    { value: 'gaming', label: USE_LABEL.gaming, desc: G.gamingDesc, icon: USE_ICON.gaming },
    {
      value: 'creating',
      label: USE_LABEL.creating,
      desc: G.creatingDesc,
      icon: USE_ICON.creating,
    },
    { value: 'everyday', label: USE_LABEL.everyday, desc: G.everydayDesc, icon: USE_ICON.everyday },
  ],
  res: [
    { value: '1080p', label: G['1080p'], desc: G['1080pDesc'], icon: Monitor },
    {
      value: '1440p',
      label: G['1440p'],
      desc: G['1440pDesc'],
      icon: MonitorUp,
    },
    { value: '4k', label: G['4k'], desc: G['4kDesc'], icon: Tv },
  ],
};
/** A question's tiles; what a part must match depends on the part (D19). */
const optionsOf = (s: Question, a: GuideAnswers): Option[] => {
  if (s !== 'fit') return OPTIONS[s];
  if (!isFitPart(a.part)) return [];
  const icon = a.part === 'ram' ? MemoryStick : Cpu;
  return (FIT[a.part].values as readonly string[]).map((v) => ({ value: v, ...FIT_OPTS[v], icon }));
};
/** The skip button answers with these and moves on (a whole PC, gaming, Full HD; one part = the graphics card, A4 #10). */
const DONT_KNOW: Record<Question, string> = {
  what: 'pc',
  part: 'gpu',
  fit: FIT_ANY,
  use: 'gaming',
  res: '1080p',
};
const COPY: Record<Question, { q: Text; sub: Text; skip: Text; key: Text }> = {
  what: { q: G.whatQ, sub: G.whatSub, skip: G.whatSkip, key: G.whatKey },
  part: { q: G.partQ, sub: G.partSub, skip: G.partSkip, key: G.partKey },
  fit: { q: G.fitCpuQ, sub: G.fitCpuSub, skip: G.fitSkip, key: G.fitKey },
  use: { q: G.useQ, sub: G.useSub, skip: G.useSkip, key: G.useKey },
  res: { q: G.resQ, sub: G.resSub, skip: G.resSkip, key: G.resKey },
};
/** The «what it must match» question in the part's own words. */
const copyOf = (s: Question, a: GuideAnswers) =>
  s !== 'fit' ? COPY[s] : a.part === 'mobo' ? { ...COPY.fit, q: G.fitMoboQ, sub: G.fitMoboSub } : a.part === 'ram' ? { ...COPY.fit, q: G.fitRamQ, sub: G.fitRamSub } : a.part === 'cooler' ? { ...COPY.fit, q: G.fitCoolerQ, sub: G.fitCoolerSub } : COPY.fit;
const GRID = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
} as const;
// The tier table and its explainer load after the first paint (the table is large). The lines that use them wait for both,
// so nothing is drawn twice (CLS 0).
type Tiers = { tierOf: typeof import('../../engine/data/tiers').tierOf; TierLabel: typeof import('../../ui/TierLabel').TierLabel };
function useTiers(): Tiers | null {
  const [tiers, setTiers] = useState<Tiers | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all([import('../../engine/data/tiers'), import('../../ui/TierLabel')]).then(([t, l]) => live && setTiers({ tierOf: t.tierOf, TierLabel: l.TierLabel }));
    return () => {
      live = false;
    };
  }, []);
  return tiers;
}

/** A tapped tile shows its tick, then the next question slides in (260 ms): about 400 ms in all (QA 4.5 rule 2). */
const ADVANCE_MS = 140;

/** A part's name as the builder's part list shows it (a card by its offer's title, the rest by model), what its tier needs, its photo. */
type Part = { name: string; chip: string; slug: string; vram?: number; img?: string | null };
const partKey = (slot: string, key: string) => `${slot}\n${key}`;

/** The names of some parts of one step: their small product chunks where the builder has them, else the step's file. */
async function loadParts(slot: Slot, keys: string[], builtAt: string): Promise<Record<string, Part>> {
  const files = await import('../../lib/builderFiles');
  const { offerSlug } = await import('../../lib/builderOffers');
  type Row = {
    key: string;
    chip: string;
    cheapest: {
      title?: string;
      chip: string;
      vram?: number | null;
      img?: string | null;
    };
  };
  const models = ((await files.loadSavedSlot(slot, keys, builtAt).catch(() => null)) ?? (await files.loadSlot(slot, builtAt))) as unknown as Row[];
  const out: Record<string, Part> = {};
  for (const key of keys) {
    const m = models.find((x) => x.key === key);
    if (!m) throw new Error(`guide: ${slot} ${key} is not offered`);
    out[partKey(slot, key)] = {
      name: (slot === 'gpu' && m.cheapest.title) || m.chip,
      chip: m.cheapest.chip,
      slug: offerSlug(slot, m as unknown as Parameters<typeof offerSlug>[1]),
      vram: m.cheapest.vram ?? undefined,
      img: m.cheapest.img,
    };
  }
  return out;
}

const forText = (a: GuideAnswers, lang: Lang) =>
  tr(lang, a.use === 'everyday' ? G.forEveryday : a.use === 'creating' ? G.forCreating : G.forGaming).replace('{res}', resLabel(a.res ?? '1080p'));

function answerText(s: GuideStep, a: GuideAnswers, lang: Lang): string {
  if (s === 'budget') return a.budget ? formatWhole(a.budget, lang) : '';
  if (s === 'fit' && a.fit === FIT_ANY) return tr(lang, G.fitAny);
  const o = optionsOf(s, a).find((x) => x.value === a[s]);
  return o ? tr(lang, o.label) : '';
}

/** What every build of a use has at least (lib/useMinimums: the automatic build keeps to them), as the preview's ticks. */
function minimumLines(key: UseKey, lang: Lang): string[] {
  const m = USE_MINIMUMS[key];
  const t = (x: Text) => tr(lang, x);
  const disk = m.storageGb >= 1000 ? `${m.storageGb / 1000} TB` : `${m.storageGb} GB`;
  const lines = [m.igpu ? t(G.minIgpu) : fill(t(G.minCores), { n: m.cores }), fill(t(G.minRam), { n: m.ramGb }), fill(t(G.minStorage), { x: disk })];
  if (m.card === 'no') lines.push(t(G.minNoCard));
  else if (m.vramGb && m.card === 'yes') lines.push(fill(t(G.minVram), { n: m.vramGb }));
  return lines;
}

/** The board's backdrop: one orange blob and the dot grid, fading out downwards. */
const Backdrop = () => (
  <div aria-hidden="true" className="guide-bg">
    <div className="ui-blob ui-blob--p ui-drift-1 guide-blob" />
    <div className="ui-dots guide-dots" />
  </div>
);

/** The guide's own header (board L203–218): logo, «Αρχική», title, progress «n / m» on the questions, language, «Κλείσε». */
function Top({ lang, at, total, shown }: { lang: Lang; at?: number; total?: number; shown?: number | null }) {
  const t = (x: Text) => tr(lang, x);
  return (
    <div data-guide-header className="guide-top">
      <div className="shell-bar guide-top__bar">
        <a href="/" aria-label={t(UI.homeLink)} className="guide-logo">
          <Wordmark className="text-[21px]" />
        </a>
        <a href="/" aria-label={t(UI.home)} className="guide-close guide-home tap-square">
          <House size={16} strokeWidth={2.6} aria-hidden="true" />
          <span className="guide-close__t" aria-hidden="true">
            {t(UI.home)}
          </span>
        </a>
        <span className="guide-top__title">{t(G.title)}</span>
        {at != null && total ? (
          <div role="progressbar" aria-label={t(G.progress)} aria-valuemin={1} aria-valuemax={total} aria-valuenow={at + 1} className="guide-prog">
            <span className="guide-prog__track">
              <span style={{ width: `${((at + 1) / total) * 100}%` }} />
            </span>
            <span className="num guide-prog__n">
              {at + 1}
              {shown ? ` / ${shown}` : ''}
            </span>
          </div>
        ) : (
          <span className="flex-1" />
        )}
        <LangSwitch />
        <a href="/" aria-label={t(G.close)} className="guide-close">
          <X size={16} strokeWidth={2.6} aria-hidden="true" />
          <span className="guide-close__t" aria-hidden="true">
            {t(G.close)}
          </span>
        </a>
      </div>
    </div>
  );
}

/** Hides the tab bar under 1024 px on the intro too (the board has no bottom navigation anywhere in the guide). */
function HideTabs() {
  useFlowBar('guide');
  return null;
}

export default function GuidePage() {
  const lang = useLang();
  const tiers = useTiers();
  const t = (x: Text) => tr(lang, x);
  const query = useQuery();
  const params = new URLSearchParams(query);
  const asked = params.get('gstep');
  // /guide with nothing in it is the intro (board step 0); any answer or step goes to the questions.
  const intro = !asked && ![...params.keys()].some((k) => /^g(what|part|fit|use|res|budget)$/.test(k));
  const { answers: a, steps, step } = useMemo(() => readGuide(new URLSearchParams(query)), [query]);
  // A step that can't be shown yet (an earlier answer is missing) is put right in the address, so App's header matches.
  useEffect(() => {
    if (asked && asked !== step) navigate(guideHref(readGuide(new URLSearchParams(location.search)).answers, step), { replace: true });
  }, [asked, step]);

  // auto.json once the guide has painted (src/lib/paint.ts); a failure offers a retry.
  const [builtAt, setBuiltAt] = useState<string | null>(null);
  const [today, setToday] = useState<Record<string, number[]> | null>(null); // one part's amounts from the day's prices (D19)
  const [auto, setAuto] = useState<AutoFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    const cancel = afterFirstPaint(() => {
      loadIndex()
        .then((i) => {
          if (live) {
            setBuiltAt(i.builtAt);
            setToday(i.partBudgets ?? null);
          }
          return loadAuto(i.builtAt);
        })
        .then(
          (f) => {
            if (live) setAuto(f);
          },
          () => {
            if (live) setFailed(true);
          },
        );
    });
    return () => {
      live = false;
      cancel();
    };
  }, [attempt]);

  const pc = a.what !== 'part';
  const key = useKeyOf(a);
  const res: Res = USE_MINIMUMS[key].res;
  // Until an amount is chosen, the budget step previews the middle amount instead of an empty box.
  const previewDefault = useMemo(() => {
    if (!auto || a.budget || step !== 'budget' || !pc) return undefined;
    const r = threeBuilds(auto, key, 1300);
    return r.kind === 'under' && r.minimum ? Math.ceil(r.minimum / 50) * 50 : 1300;
  }, [auto, a.budget, step, pc, key]);
  const budgetNow = a.budget ?? previewDefault;
  const result = useMemo(() => (auto && budgetNow && pc ? threeBuilds(auto, key, budgetNow) : null), [auto, budgetNow, pc, key]);
  const builds = result?.kind === 'builds' ? result.builds : null;
  // What the results are for: a budget above auto.json's top row is answered with that row, and the text says so.
  const budgetShown = auto && budgetNow ? cappedBudget(auto, budgetNow) : budgetNow;

  // The parts' names, from the budget step on (the preview names the strongest build's card; the cards need all).
  const [parts, setParts] = useState<Record<string, Part>>({});
  const [partsFailed, setPartsFailed] = useState(false);
  const wantParts = step === 'budget' || step === 'results';
  useEffect(() => {
    if (!builtAt || !builds || !wantParts) return;
    const missing = new Map<Slot, string[]>();
    for (const b of builds) {
      for (const [s, k] of Object.entries(b.parts) as [Slot, string][]) {
        const list = missing.get(s) ?? [];
        if (!parts[partKey(s, k)] && !list.includes(k)) missing.set(s, [...list, k]);
      }
    }
    if (!missing.size) return;
    let live = true;
    Promise.all([...missing].map(([s, ks]) => loadParts(s, ks, builtAt))).then(
      (found) => {
        if (live) setParts((p) => Object.assign({}, p, ...found));
      },
      () => {
        if (live) setPartsFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [builtAt, builds, wantParts, parts, attempt]);
  const partOf = (b: AutoChoice, s: Slot): Part | undefined => (b.parts[s] ? parts[partKey(s, b.parts[s])] : undefined);
  const retry = () => {
    setFailed(false);
    setPartsFailed(false);
    setAttempt((n) => n + 1);
  };

  // Focus goes to each step's title when the step changes (not on the first render).
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  const view = intro ? 'intro' : step;
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    titleRef.current?.focus();
  }, [view]);
  const questionRef = useStepMotion(view);

  // A tile tapped with a pointer moves on by itself (board `advance`); keys only select, so arrows never skip a question.
  const pointer = useRef(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), [view]);

  const go = (next: GuideAnswers, to: GuideStep | 'results', replace = false) => navigate(guideHref(next, to), { replace });
  const forward = (next: GuideAnswers) => {
    if (step === 'budget') return navigate(pc ? guideHref(next, 'results') : listHref(next));
    const s = stepsOf(next);
    go(next, s[s.indexOf(step as GuideStep) + 1]);
  };

  const chips = (shown: GuideStep[]) =>
    shown.length > 0 && (
      <ul data-guide-chips aria-label={t(G.answers)} className="guide-chips">
        {shown.map((s) => {
          const x = answerText(s, a, lang);
          return (
            <li key={s}>
              <a href={guideHref(a, s)} aria-label={fill(t(G.edit), { x })} className="guide-chip tap">
                <span className="guide-chip__k">{t(s === 'budget' ? G.budgetKey : COPY[s].key)}:</span>
                <strong>{x}</strong>
                <Pencil size={12} strokeWidth={2.6} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
    );

  if (step === 'results' && !intro) {
    return (
      <Results
        a={{ ...a, budget: budgetShown }}
        tiers={tiers}
        res={res}
        lang={lang}
        titleRef={titleRef}
        chips={chips(steps)}
        result={result}
        strongest={!!auto && !!builds && isStrongest(auto, key, builds[builds.length - 1])}
        failed={failed || partsFailed}
        retry={retry}
        partOf={partOf}
      />
    );
  }

  if (intro) {
    const feats: [LucideIcon, Text, Text][] = [
      [Gamepad2, G.featUse, G.featUseText],
      [ChartLine, G.featTier, G.featTierText],
      [Check, G.featFit, G.featFitText],
    ];
    return (
      <div className="guide-page">
        <Backdrop />
        <HideTabs />
        <Top lang={lang} />
        <div className="guide-wrap">
          <div className="guide-q">
            <section ref={questionRef} aria-labelledby="guide-title" className="guide-intro">
              <span className="guide-free">
                <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                {t(G.free)}
              </span>
              <h1 ref={titleRef} id="guide-title" tabIndex={-1} data-guide-title className="disp guide-intro__h outline-none">
                {t(G.introTitle)} <span className="ui-grad-text">{t(G.introGrad)}</span>
              </h1>
              <p className="guide-intro__lead">{t(G.introLead)}</p>
              <div className="guide-intro__cta">
                <a href={guideHref({}, 'what')} className="ui-grad ui-cta guide-start">
                  {t(G.start)}
                  <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" />
                </a>
                <a href="/builder" className="guide-ghost">
                  {t(G.toBuilder)}
                </a>
              </div>
              <ul className="guide-feats">
                {feats.map(([Icon, title, text], i) => (
                  <li key={i} className="guide-feat">
                    <span className="guide-feat__icon" aria-hidden="true">
                      <Icon size={20} strokeWidth={2.2} />
                    </span>
                    <span className="flex flex-col gap-0.5">
                      <strong>{t(title)}</strong>
                      <span className="guide-feat__d">{t(text)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    );
  }

  const at = steps.indexOf(step as GuideStep);
  const last = at === steps.length - 1;
  const known = shownTotal(a, steps);
  const question = step as Question;
  const budgetStep = step === 'budget';
  const copy = budgetStep
    ? {
        q: pc ? G.budgetQ : G.budgetPartQ,
        sub: pc ? G.budgetSub : G.budgetPart,
        skip: null,
      }
    : copyOf(question, a);
  const opts = budgetStep ? [] : optionsOf(question, a);
  const presets = presetsFor(a, today);
  const choose = (value: string) => go({ ...a, [question]: value }, step as GuideStep, true);
  const advanceWith = (value: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => forward({ ...a, [question]: value }), ADVANCE_MS);
  };
  return (
    <div className="guide-page">
      <Backdrop />
      <Top lang={lang} at={at} total={steps.length} shown={known} />
      <div className="guide-wrap">
        <section aria-labelledby="guide-title" className="guide-q">
          {/* Only the question slides (stepMotion.ts): a transform on an ancestor would pin the phone's fixed bar to it. */}
          <div key={step} ref={questionRef} className="guide-q">
            <div className="guide-qhead">
              <span className="guide-kicker">{fill(t(known ? G.kicker : G.kickerFirst), { n: at + 1, m: known ?? '' })}</span>
              <h1 ref={titleRef} id="guide-title" tabIndex={-1} data-guide-title className="disp guide-h1 outline-none">
                {t(copy.q)}
              </h1>
              <p className="guide-sub">{t(copy.sub)}</p>
            </div>
            {budgetStep ? (
              <Budget
                key={presets.join()} // other amounts start afresh: an amount that is no longer a tile goes to the field
                a={a}
                presets={presets}
                pc={pc}
                lang={lang}
                onChange={(budget) => go({ ...a, budget }, 'budget', true)}
                preview={pc ? preview() : null}
                panel={pc ? previewPanel() : null}
              />
            ) : (
              <div
                role="radiogroup"
                aria-labelledby="guide-title"
                className="guide-tiles"
                style={{ '--n': Math.min(opts.length, 4) } as CSSProperties}
                onKeyDown={() => (pointer.current = false)}
              >
                {opts.map((o) => (
                  <label
                    key={o.value}
                    data-guide-option
                    className="ui-gt guide-tile"
                    onPointerDown={() => (pointer.current = true)}
                    // The second click of a double click may land on the next question: it must not answer it.
                    onClick={(e) => e.detail > 1 && e.preventDefault()}
                  >
                    <input
                      type="radio"
                      name={`g${step}`}
                      checked={a[question] === o.value}
                      onChange={() => choose(o.value)}
                      onClick={() => {
                        if (pointer.current) advanceWith(o.value);
                        pointer.current = false;
                      }}
                      className="guide-tile__input"
                    />
                    <span className="guide-tile__icon" aria-hidden="true">
                      <o.icon size={28} strokeWidth={2} />
                    </span>
                    <strong className="guide-tile__t">{t(o.label)}</strong>
                    {o.desc && <span className="guide-tile__d">{t(o.desc)}</span>}
                    <span className="guide-tick" aria-hidden="true">
                      <Check size={14} strokeWidth={3.4} />
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <Bar
            lang={lang}
            onBack={() => (at > 0 ? go(a, steps[at - 1]) : navigate('/guide'))}
            skip={copy.skip ? t(copy.skip) : null}
            onSkip={() => forward({ ...a, [question]: DONT_KNOW[question] })}
            next={t(last ? (pc ? G.seePcs : G.seeList) : G.next)}
            onNext={a[step as GuideStep] != null ? () => forward(a) : undefined}
          />
          {chips(steps.slice(0, at))}
          {/* Room for the phone's fixed bar, after everything else (CSS shows it only there). */}
          <div aria-hidden="true" className={`guide-spacer${copy.skip ? ' guide-spacer--skip' : ''}`} />
        </section>
      </div>
    </div>
  );

  /** «Με 1.300 € παίρνεις κάρτα επιπέδου 6 σε 1440p.»: the strongest build of the results, with the same parts (read aloud). */
  function preview(): string {
    if (!budgetNow || !result) return '';
    const budget = formatWhole(budgetShown ?? budgetNow, lang);
    if (result.kind === 'under')
      return underText(result, budget, forText(a, lang), lang);
    const top = result.builds[result.builds.length - 1];
    const gpu = partOf(top, 'gpu');
    if (top.parts.gpu) {
      if (!gpu) return '';
      if (!tiers) return '';
      const hit = tiers.tierOf('gpu', gpu.chip, res, gpu.vram);
      return hit ? fill(t(G.preview), { budget, n: hit.tier, res: resLabel(res) }) : fill(t(G.previewCard), { budget, gpu: gpu.name });
    }
    const cpu = partOf(top, 'cpu');
    return cpu ? fill(t(G.previewPc), { budget, cpu: cpu.chip }) : '';
  }

  /** The board's preview card: the strongest build's card (or processor) and total, its tier and what it has at least. */
  function previewPanel(): ReactNode {
    const top = builds?.[builds.length - 1];
    const gpu = top && partOf(top, 'gpu');
    const cpu = top && partOf(top, 'cpu');
    const shown = top && (top.parts.gpu ? gpu : cpu);
    const gaming = a.use !== 'everyday' && a.use !== 'creating';
    if (!budgetNow || result?.kind === 'under' || failed || partsFailed)
      return (
        <div className={`guide-prev guide-prev--msg${gaming ? '' : ' guide-prev--use'}`}>
          {failed || partsFailed ? <DataState kind="error" onAction={retry} /> : <p>{result?.kind === 'under' ? preview() : t(G.prevPick)}</p>}
        </div>
      );
    return (
      <div className={`guide-prev${gaming ? '' : ' guide-prev--use'}`} aria-busy={!shown || undefined}>
        <div className="guide-prev__l">
          <span className="guide-eyebrow">{t(G.prevKick)}</span>
          <div className="guide-prev__part">
            {shown && top ? (
              <ProductPhoto image={storedImage(shown.img)} size="md" icon={top.parts.gpu ? CircuitBoard : Cpu} alt="" />
            ) : (
              <span className="ui-skeleton guide-prev__ph" />
            )}
            <span className="flex min-w-0 flex-col">
              <span className="guide-prev__lab">{t(top?.parts.gpu || (!top && gaming) ? G.prevCard : G.prevCpu)}</span>
              {shown ? (
                <strong className="guide-prev__name">{gpu ? `${gpu.chip}${gpu.vram ? ` ${gpu.vram}GB` : ''}` : shown.chip}</strong>
              ) : (
                <span className="ui-skeleton guide-prev__name guide-prev__sk">&nbsp;</span>
              )}
            </span>
          </div>
          <div className="guide-prev__total">
            <span>{t(G.prevTotal)}</span>
            {shown && top ? (
              <span className="disp num guide-prev__sum">{formatWhole(Math.round(top.total), lang)}</span>
            ) : (
              // The sum's own text box, so the row has the same baseline and height before and after (CLS 0).
              <span className="ui-skeleton disp num guide-prev__sum guide-prev__sk guide-prev__sk--sum">&nbsp;</span>
            )}
          </div>
          <span className="guide-prev__note">
            {t(G.prevNoScreen)}
            {(top ? top.parts.gpu : gaming) && ` ${t(G.connector)} ${t(UI.unconfirmedTotal)}`}
          </span>
        </div>
        <div className="guide-prev__r">
          {gaming && (
            <>
              <span className="guide-eyebrow">{t(G.prevTierKick)}</span>
              <span className="guide-prev__tier">
                {gpu && tiers ? (
                  <>
                    {t(G.prevTier)} <tiers.TierLabel kind="gpu" chip={gpu.chip} res={res} vram={gpu.vram} />
                  </>
                ) : (
                  <span className="ui-skeleton guide-prev__sk" />
                )}
              </span>
            </>
          )}
          <span className="guide-eyebrow">{t(G.prevHasKick)}</span>
          <ul className="guide-ticks">
            {minimumLines(key, lang).map((line) => (
              <li key={line}>
                <Check size={18} strokeWidth={2.6} aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
          {gaming && <span className="guide-prev__src">{t(TIER_SOURCE)}</span>}
        </div>
      </div>
    );
  }
}

/** «Με 300 € δεν βγαίνει …»: the closest PC's price and by how much it is over the budget. */
function underText(r: Extract<GuideResult, { kind: 'under' }>, budget: string, use: string, lang: Lang): string {
  return fill(tr(lang, r.minimum != null ? G.under : G.underNone), {
    budget,
    use,
    min: formatPrice(r.minimum ?? 0, lang),
    over: formatPrice(r.over ?? 0, lang),
  });
}

/** Πίσω / skip / Επόμενο (board .gnav); on phones a bar fixed to the bottom (board .mact), the skip above the buttons. */
function Bar({
  lang,
  onBack,
  skip,
  onSkip,
  next,
  onNext,
}: {
  lang: Lang;
  onBack: () => void;
  skip: string | null;
  onSkip: () => void;
  next: string;
  onNext?: () => void;
}) {
  useFlowBar('guide');
  const t = (x: Text) => tr(lang, x);
  return (
    <div data-guide-bar className="guide-nav no-print">
      <button type="button" onClick={onBack} className="guide-back tap">
        <ArrowLeft size={18} strokeWidth={2.6} aria-hidden="true" />
        <span className="guide-back__t">{t(G.back)}</span>
      </button>
      {skip && (
        <button type="button" onClick={onSkip} className="guide-skip tap">
          {skip}
        </button>
      )}
      {/* Always there, so it fades and the bar keeps its shape; unseen it is also unread (visibility). */}
      <span id="guide-why" className="guide-why" data-off={onNext ? '' : undefined}>
        {t(G.nextWhy)}
      </span>
      <button type="button" onClick={onNext} disabled={!onNext} aria-describedby={onNext ? undefined : 'guide-why'} className="ui-grad ui-cta guide-next tap">
        {next}
        <ArrowRight size={18} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </div>
  );
}

/** The budget: the owner's four amounts, «2.500 € +» (moves to the field), the always-visible free amount, the preview. */
function Budget({
  a,
  presets,
  pc,
  lang,
  onChange,
  preview,
  panel,
}: {
  a: GuideAnswers;
  presets: readonly number[];
  pc: boolean;
  lang: Lang;
  onChange: (b: number | undefined) => void;
  preview: string | null;
  panel: ReactNode;
}) {
  const t = (x: Text) => tr(lang, x);
  const [text, setText] = useState(a.budget ? String(a.budget) : '') // the field shows what applies, tile or typed;
  const field = useRef<HTMLInputElement>(null);
  return (
    <div className="guide-budget">
      <div className="guide-bud">
        <div role="radiogroup" aria-labelledby="guide-title" className="guide-bud__group">
          {presets.map((b) => (
            <label key={b} data-guide-option className="ui-gt guide-btile">
              <input
                type="radio"
                name="gbudget"
                checked={a.budget === b}
                onChange={() => {
                  setText(String(b));
                  onChange(b);
                }}
                className="guide-tile__input"
              />
              <strong className="disp num">{fill(t(G.upTo), { x: formatWhole(b, lang) })}</strong>
            </label>
          ))}
        </div>
        {/* Not a radio: it only moves to the free amount, so it stays outside the group. */}
        <button type="button" data-guide-option onClick={() => { setText(''); onChange(undefined); field.current?.focus(); }} className="ui-gt guide-btile">
          <strong className="disp num">{formatWhole(presets[presets.length - 1], lang)} +</strong>
        </button>
      </div>
      <div className="guide-other">
        <label htmlFor="guide-budget">{t(G.budgetOther)}</label>
        <div className="relative w-40">
          <input
            id="guide-budget"
            ref={field}
            inputMode="numeric"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onChange(parseBudget(e.target.value) ?? undefined);
            }}
            placeholder={`${lang === 'el' ? 'π.χ.' : 'e.g.'} ${formatWhole(Math.round((presets[1] + presets[2]) / 20) * 10, lang).replace(/\s*€\s*/, '')}`}
            className={`ui-field tabular-nums ${lang === 'en' ? 'pl-8' : 'pr-8'}`}
          />
          <span className={`pointer-events-none absolute ${lang === 'en' ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-sm text-muted`}>€</span>
        </div>
      </div>
      {panel}
      {/* The sentence a screen reader hears; the card above shows the same build. */}
      {pc && preview != null && (
        <p data-guide-preview aria-live="polite" className="sr-only">
          {preview}
        </p>
      )}
    </div>
  );
}

function Results({
  a,
  res,
  lang,
  titleRef,
  chips,
  result,
  strongest,
  failed,
  retry,
  partOf,
  tiers,
}: {
  a: GuideAnswers;
  res: Res;
  lang: Lang;
  titleRef: RefObject<HTMLHeadingElement>;
  chips: ReactNode;
  result: ReturnType<typeof threeBuilds> | null;
  /** The last card is the use's strongest build: more money would not change it (D16). */
  strongest: boolean;
  failed: boolean;
  retry: () => void;
  partOf: (b: AutoChoice, s: Slot) => Part | undefined;
  tiers: Tiers | null;
}) {
  const t = (x: Text) => tr(lang, x);
  const desktop = useMedia('(min-width: 1024px)');
  const budget = a.budget!;
  const use = forText(a, lang);
  const builds = result?.kind === 'builds' ? result.builds : null;
  const ready = !!tiers && builds?.every((b) => (Object.keys(b.parts) as Slot[]).every((s) => partOf(b, s)));
  // Phones: one card open, the balanced one of three (else the strongest); the others open on a tap.
  const [opened, setOpened] = useState<Record<number, boolean>>({});
  const n = builds?.length ?? 0;
  const isOpen = (i: number) => desktop || (opened[i] ?? i === (n === 3 ? 1 : n - 1));
  return (
    <div className="guide guide-results mx-auto flex max-w-[1180px] flex-col gap-5">
      <h1 ref={titleRef} tabIndex={-1} data-guide-title className="disp guide-rtitle outline-none">
        {fill(t(G.resultsFor), { use, budget: formatWhole(budget, lang) })}
      </h1>
      {chips}
      {failed ? (
        <div className="guide-card">
          <DataState kind="error" onAction={retry} />
        </div>
      ) : result?.kind === 'under' ? (
        <section data-guide-under className="guide-card flex flex-col gap-4">
          <p className="font-medium">
            {underText(result, formatWhole(budget, lang), use, lang)}
          </p>
          {result.minimum != null && (
            <Button
              variant="primary"
              className="ui-cta min-h-11 self-start"
              onClick={() => navigate(guideHref({ ...a, budget: Math.ceil(result.minimum!) }, 'results'))}
            >
              {fill(t(G.seeWith), {
                x: formatWhole(Math.ceil(result.minimum), lang),
              })}
            </Button>
          )}
          <div>
            <h2 className="mb-2 font-semibold">{t(G.tipsTitle)}</h2>
            <ul data-guide-tips className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted">
              <li>{t(G.tipKeep)}</li>
              <li>{t(G.tipFans)}</li>
              <li>
                <a href={guideHref({ what: 'part' }, 'part')} className="font-medium text-accent hover:underline">
                  {t(G.tipPart)}
                </a>
              </li>
            </ul>
          </div>
        </section>
      ) : !builds || !ready ? (
        // The cards' place while auto.json and the names load, always three: a count that changed when auto.json arrives would move them
        // (CLS). The footer is below the fold (min-h-screen).
        <div role="status" aria-label={t(UI.loading)} className="grid gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="guide-card guide-card-skeleton">
              <div className="ui-skeleton h-6 w-1/2" />
              <div className="ui-skeleton mt-3 h-8 w-2/3" />
              <div className="ui-skeleton mt-3 h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : (
        <div className={`grid items-start gap-4 ${GRID[builds.length as 1 | 2 | 3]}`}>
          {builds.map((b, i) => (
            <Card
              key={i}
              b={b}
              i={i}
              builds={builds}
              a={a}
              res={res}
              lang={lang}
              partOf={partOf}
              tiers={tiers!}
              strongest={strongest && i === builds.length - 1}
              open={isOpen(i)}
              desktop={desktop}
              onToggle={() => setOpened((o) => ({ ...o, [i]: !isOpen(i) }))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Card({
  b,
  i,
  builds,
  a,
  res,
  lang,
  partOf,
  tiers,
  strongest,
  open,
  desktop,
  onToggle,
}: {
  b: AutoChoice;
  i: number;
  builds: AutoChoice[];
  a: GuideAnswers;
  res: Res;
  lang: Lang;
  partOf: (b: AutoChoice, s: Slot) => Part | undefined;
  tiers: Tiers;
  strongest: boolean;
  open: boolean;
  desktop: boolean;
  onToggle: () => void;
}) {
  const t = (x: Text) => tr(lang, x);
  const { tierOf, TierLabel } = tiers;
  const names = TIER_NAMES[builds.length as 1 | 2 | 3];
  const name = t(names[i]);
  const gpu = partOf(b, 'gpu');
  const cpu = partOf(b, 'cpu')!;
  const slots = SLOTS.filter((s) => b.parts[s]);
  const bodyId = `guide-card-${i}`;
  const [copy, setCopy] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!copy) return;
    const id = setTimeout(() => setCopy(null), 3000);
    return () => clearTimeout(id);
  }, [copy]);
  // The builder gets the same parts as a share link, with the use and screen that chose them and the budget.
  const gaming = a.use !== 'everyday' && a.use !== 'creating';
  const shared = new URL(
    encodeShare(
      {
        parts: Object.fromEntries(slots.map((s) => [s, { key: b.parts[s]! }])),
        ...(b.fanQty > 0 && { fanQty: b.fanQty }),
        use: gaming ? 'gaming' : a.use,
        ...(gaming && { res: a.res ?? '1080p' }),
        budget: a.budget,
      },
      Object.fromEntries(slots.map((s) => [s, partOf(b, s)!.name])),
    ),
    location.origin,
  );
  // from=guide goes first as its own parameter (the builder's «Πίσω στον οδηγό»), the share link's own ones after it.
  const share = `${shared.pathname}?${new URLSearchParams([['from', 'guide'], ...shared.searchParams])}`;
  const top = i === builds.length - 1 && builds.length > 1;
  return (
    <article
      data-guide-card
      data-total={b.total}
      data-open={open ? '' : undefined}
      className={`guide-card flex flex-col gap-3${top ? ' guide-card--top' : ''}`}
    >
      <h2 className="guide-card__name">
        {desktop ? (
          name
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
            className="tap flex w-full items-center justify-between gap-2 text-left"
          >
            {name}
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-muted transition-transform duration-[var(--motion-fast)] ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}
      </h2>
      <PriceBlock headline={{ amount: b.total, plus: true }} size="md" />
      {b.parts.gpu && (
        <p data-connector className="text-sm text-muted">
          {t(G.connector)} {t(UI.unconfirmedTotal)}
        </p>
      )}
      <p className="text-sm text-muted">{fill(t(G.left), { x: formatPrice((a.budget ?? 0) - b.total, lang) })}</p>
      {strongest && (
        <p data-strongest className="text-sm text-muted">
          {t(UI.strongestBuild)}
        </p>
      )}
      <p data-tier className="text-sm">
        {gpu ? <TierLabel kind="gpu" chip={gpu.chip} res={res} vram={gpu.vram} /> : <TierLabel kind="cpu" chip={cpu.chip} res={res} />}
      </p>
      <div id={bodyId} className={open ? 'flex flex-col gap-3' : 'hidden'}>
        <p className="text-sm font-medium">{fill(t(G.parts), { n: slots.filter((s) => s !== 'fan').length })}</p>
        <ul className="flex flex-col divide-y divide-line text-sm">
          {slots.map((s) => (
            <li key={s} data-part={s} className="relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-2">
              <span className="text-xs text-muted">{s === 'fan' ? fill(t(G.fans), { n: b.fanQty }) : t(PART_NAME[s])}</span>
              <span className="row-span-2 self-center tabular-nums">{formatPrice(b.prices[s] ?? 0, lang)}</span>
              <a data-part-name href={`/${s}/${partOf(b, s)!.slug}`} className="min-w-0 [overflow-wrap:anywhere] after:absolute after:inset-0 hover:text-accent hover:underline">
                {partOf(b, s)!.name}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{t(G.shops)}</p>
        <div>
          <h3 className="text-sm font-semibold">{t(G.why)}</h3>
          {why(i > 0 ? builds[i - 1] : null).map((line) => (
            <p key={line} className="text-sm text-muted">
              {line}
            </p>
          ))}
        </div>
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() =>
            (navigator.clipboard?.writeText(shared.href) ?? Promise.reject(new Error('no clipboard'))).then(
              () => setCopy('copied'),
              () => setCopy('failed'),
            )
          }
        >
          <Link2 className="h-4 w-4" aria-hidden="true" />
          {t(G.copyLink)}
        </Button>
        <p role="status" className="min-h-5 text-sm text-muted">
          {copy && t(copy === 'copied' ? G.copied : G.copyFailed)}
        </p>
        <LinkButton
          variant="primary"
          href={share}
          className="ui-cta guide-card__cta"
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            navigate(share, {
              state: { guide: location.pathname + location.search },
            }); // the builder's «Πίσω στον οδηγό» steps back here
          }}
        >
          {t(G.openInBuilder)}
        </LinkButton>
      </div>
    </article>
  );

  /** 1–2 lines from the rules: what changed in the card and the processor against the previous build, and for how much. */
  function why(prev: AutoChoice | null): string[] {
    if (!prev) return [t(builds.length === 1 ? G.whyOnly : builds.length === 2 ? G.whyCheapestOfTwo : G.whyCheapest)];
    const pair = (p: Part, q: Part) => (p.chip !== q.chip ? { new: p.chip, old: q.chip } : { new: p.name, old: q.name });
    const changes: string[] = [];
    let betterCard = false;
    const pg = partOf(prev, 'gpu');
    if (gpu && pg && b.parts.gpu !== prev.parts.gpu) {
      const ta = tierOf('gpu', pg.chip, res, pg.vram)?.tier;
      const tb = tierOf('gpu', gpu.chip, res, gpu.vram)?.tier;
      const tiers = ta != null && tb != null && ta !== tb;
      betterCard = ta != null && tb != null && tb > ta;
      changes.push(
        fill(t(tiers ? G.whyCardTier : G.whyCard), {
          ...pair(gpu, pg),
          a: ta ?? '',
          b: tb ?? '',
          res: resLabel(res),
        }),
      );
    } else if (gpu && !pg) {
      betterCard = true;
      changes.push(fill(t(G.whyCardAdd), { new: gpu.chip }));
    }
    const pc = partOf(prev, 'cpu')!;
    if (b.parts.cpu !== prev.parts.cpu)
      changes.push(fill(t(G[cpuChange(tierOf('cpu', pc.chip, res)?.tier, tierOf('cpu', cpu.chip, res)?.tier, betterCard)]), pair(cpu, pc)));
    const price = fill(t(G.whyPrice), {
      x: formatPrice(b.total - prev.total, lang),
      prev: t(names[i - 1]),
    });
    return changes.length ? [changes.join(' '), price] : [price];
  }
}
