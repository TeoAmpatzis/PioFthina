// The step-by-step guide (V3 A4): up to three builds for a use and a budget, read from the builder's auto.json.
import type { AutoFile } from '../types';
import { autoFor, closestOver, type AutoChoice } from './autoPick';
import type { Text } from './i18n';
import type { GuideAnswers, GuidePart } from './guideAddress';
import type { UseKey } from './useMinimums';

/** Owner decision 2026-11-17: one budget row; "2.500 € +" opens the free amount field. */
export const BUDGET_PRESETS = [900, 1300, 1800, 2500] as const;

/** One part: four amounts that fit that part's prices in the Greek market (the fifth tile, «last +», opens the free field). */
export const PART_PRESETS: Record<GuidePart, readonly number[]> = {
  gpu: [250, 450, 800, 1300],
  cpu: [120, 220, 350, 550],
  mobo: [90, 140, 220, 350],
  ram: [50, 90, 150, 250],
  storage: [50, 90, 150, 250],
  psu: [50, 90, 140, 200],
  case: [50, 80, 120, 180],
  cooler: [25, 50, 90, 150],
  fan: [15, 30, 50, 80],
  monitor: [150, 250, 400, 700],
  mouse: [25, 50, 90, 150],
  headphones: [40, 80, 150, 300],
  mousepad: [10, 20, 35, 60],
};
/** The budget tiles of the answers: a whole PC's four amounts, or the part's own. */
export const presetsFor = (a: GuideAnswers): readonly number[] => (a.what === 'part' ? PART_PRESETS[a.part ?? 'gpu'] : BUDGET_PRESETS);

/** Which reason the results give for another processor (tiers of the cheaper build's and of this one's): a lower tier is said, not sold (D15); the money is said to go to the card only when the card is better. */
export const cpuChange = (before: number | undefined, now: number | undefined, betterCard: boolean) =>
  before != null && now != null && now < before ? (betterCard ? 'whyCpuWeakerCard' : 'whyCpuWeaker') : 'whyCpu';

/** The counter's total: none until «whole PC or one part» is answered, as the two have different lengths (D13). */
export const shownTotal = (a: GuideAnswers, steps: readonly unknown[]) => (a.what ? steps.length : null);

/** Each cheaper build costs at most this share of the next one (proposal; tune with the owner). */
const STEP_DOWN = 0.85;

export type GuideResult = { kind: 'builds'; builds: AutoChoice[] } | { kind: 'under'; minimum: number | null; over: number | null };

const differs = (a: AutoChoice, b: AutoChoice) => a.parts.gpu !== b.parts.gpu || a.parts.cpu !== b.parts.cpu;

/** The budget the builds are picked for: auto.json has no row above its grid, so a bigger budget is answered with the grid's top. */
export const cappedBudget = (file: AutoFile, budget: number) => Math.min(budget, file.grid.to);

export function threeBuilds(file: AutoFile, use: UseKey, budget: number): GuideResult {
  budget = cappedBudget(file, budget);
  const top = autoFor(file, use, budget);
  if (top.kind !== 'build') {
    const closest = closestOver(file, use, budget);
    return { kind: 'under', minimum: closest?.build.total ?? null, over: closest?.over ?? null };
  }
  const picks = [top.build];
  for (let b = budget - file.grid.step; b >= file.grid.from && picks.length < 3; b -= file.grid.step) {
    const c = autoFor(file, use, b);
    if (c.kind !== 'build') break;
    const last = picks[picks.length - 1];
    if (c.build.total <= last.total * STEP_DOWN && differs(c.build, last)) picks.push(c.build);
  }
  return { kind: 'builds', builds: picks.reverse() };
}

/** "1.300", "1300 €", "1,300", "1.300,00" → 1300; anything else → null. */
export function parseBudget(text: string): number | null {
  const digits = text.trim().replace(/[.,]\d{1,2}$/, '').replace(/[\s€.,]/g, '');
  if (!/^\d{1,6}$/.test(digits)) return null;
  const n = Number(digits);
  return n > 0 ? n : null;
}

export { guideHref, readGuide, stepsOf, type GuideAnswers, type GuideStep } from './guideAddress';

/** The auto.json use of the answers: gaming at its screen (1080p when none), the other uses as they are. */
export const useKeyOf = (a: GuideAnswers): UseKey => (a.use === 'everyday' || a.use === 'creating' ? a.use : `gaming-${a.res ?? '1080p'}`);

/** One part ends at its category list, recommended order, with the budget as the list's own price cap (`max`). */
export const listHref = (a: GuideAnswers) => `/${a.part ?? 'gpu'}?max=${a.budget}`;

export const TIER_NAMES: Record<1 | 2 | 3, Text[]> = {
  1: [{ el: 'Η πρότασή μας', en: 'Our suggestion' }],
  2: [{ el: 'Οικονομικό', en: 'Budget' }, { el: 'Δυνατό', en: 'Strong' }],
  3: [{ el: 'Οικονομικό', en: 'Budget' }, { el: 'Ισορροπημένο', en: 'Balanced' }, { el: 'Δυνατό', en: 'Strong' }],
};
