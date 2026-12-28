// The /guide address (Task 4.2, G1): which answers and step it holds. Apart from guide.ts so App.tsx can read it in the
// entry chunk (which header the guide's page shows) without the builds' code.
import type { Res } from '../engine/data/tiers';

/** Owner decision 2026-11-17: one budget row for a whole PC on the home page, the guide and the builder (D3). */
export const BUDGET_PRESETS = [900, 1300, 1800, 2500] as const;

/** The parts the guide can find, in the order it lists them (every one has its own category page and price cap). */
export const GUIDE_PARTS = ['gpu', 'cpu', 'mobo', 'ram', 'storage', 'psu', 'case', 'cooler', 'fan', 'monitor', 'mouse', 'headphones', 'mousepad'] as const;
export type GuidePart = (typeof GUIDE_PARTS)[number];
/**
 * The parts that must match the PC the visitor has (D19): the list's own filter and the values the guide asks about.
 * `param` is the list's address parameter and, unless `field` says otherwise, the listing's field (a cooler lists several sockets).
 */
const SOCKETS = ['am5', 'am4', 'lga1851', 'lga1700'] as const;
export const FIT = {
  cpu: { param: 'socket', values: SOCKETS },
  mobo: { param: 'socket', values: SOCKETS },
  cooler: { param: 'socket', field: 'sockets', values: SOCKETS },
  ram: { param: 'type', values: ['ddr5', 'ddr4', 'ddr3'] },
} as const;
export type FitPart = keyof typeof FIT;
export const isFitPart = (p: GuidePart | undefined): p is FitPart => !!p && p in FIT;
/** The answer «not sure»: the list opens without that filter. */
export const FIT_ANY = 'any';
export type GuideStep = 'what' | 'part' | 'fit' | 'use' | 'res' | 'budget';
export interface GuideAnswers {
  what?: 'pc' | 'part';
  part?: GuidePart;
  /** One of the part's FIT values, or FIT_ANY. */
  fit?: string;
  use?: 'gaming' | 'everyday' | 'creating';
  res?: Res;
  budget?: number;
}
const VALUES = { what: ['pc', 'part'], part: GUIDE_PARTS, use: ['gaming', 'everyday', 'creating'], res: ['1080p', '1440p', '4k'] } as const;
const ORDER = ['what', 'part', 'fit', 'use', 'res', 'budget'] as const;

/**
 * The answers in the address, the steps they lead to (the part question only for one part, what it must match only for the parts of FIT, the screen only for a gaming
 * PC; an unanswered use counts as gaming) and the step to show: the one in `gstep` when every step before it is
 * answered, else the first open one. `results` needs every answer and a whole PC (one part ends at its category list).
 */
export function readGuide(q: URLSearchParams): { answers: GuideAnswers; steps: GuideStep[]; step: GuideStep | 'results' } {
  const answers: GuideAnswers = {};
  for (const k of ['what', 'part', 'use', 'res'] as const) {
    const v = q.get(`g${k}`);
    if (v && (VALUES[k] as readonly string[]).includes(v)) (answers as Record<string, string>)[k] = v;
  }
  const fit = q.get('gfit');
  if (fit && isFitPart(answers.part) && (fit === FIT_ANY || (FIT[answers.part].values as readonly string[]).includes(fit))) answers.fit = fit;
  const budget = Math.round(Number(q.get('gbudget')));
  if (budget > 0 && budget <= 1_000_000) answers.budget = budget;
  const steps = stepsOf(answers);
  const open = steps.findIndex((s) => answers[s] == null);
  const want = q.get('gstep');
  const at = steps.indexOf(want as GuideStep);
  const step = want === 'results' && open < 0 && answers.what !== 'part' ? 'results' : at >= 0 && (open < 0 || at <= open) ? steps[at] : steps[open < 0 ? steps.length - 1 : open];
  return { answers, steps, step };
}

/** The questions these answers lead to, in order. One part asks no use: its list (`listHref`) does not depend on it. */
export function stepsOf(a: GuideAnswers): GuideStep[] {
  const part = a.what === 'part';
  return ORDER.filter((s) => (s === 'part' ? part : s === 'fit' ? part && isFitPart(a.part) : s === 'use' ? !part : s === 'res' ? !part && (a.use ?? 'gaming') === 'gaming' : true));
}

/** The guide's address for these answers at `step` (only g… parameters, always in the same order). */
export function guideHref(a: GuideAnswers, step: GuideStep | 'results'): string {
  const q = new URLSearchParams();
  for (const k of ORDER) if (a[k] != null) q.set(`g${k}`, String(a[k]));
  q.set('gstep', step);
  return `/guide?${q}`;
}
