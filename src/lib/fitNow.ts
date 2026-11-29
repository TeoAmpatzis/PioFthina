// One candidate checked against the saved build right now (the compare page's «Βάλ’ το στο PC»): the same steps as the
// product page (useBuildCheck: stale saved parts refreshed from the compat chunks, then the pick worker, idle slices when
// no worker can run), without React, and the same verdict rules (buildFit.fitView). A check that does not finish within
// PENDING_DEADLINE answers null: the caller says it was not verified, it never claims "fits".
import type { ChipLengths } from '../engine';
import { readBuild } from './buildStore';
import type { Slot } from './builderData';
import { loadIndex } from './builderFiles';
import { fitView, type FitCandidate, type FitView } from './buildFit';
import { loadCompat } from './compatChunks';
import { fetchOutcomes, planBuild, resolvePlan } from './pickBuild';
import { createChecker, makeWorker } from './pickChecker';
import { PENDING_DEADLINE } from './useBuildCheck';

export async function checkNow(slot: Slot, cand: FitCandidate, builtAt: string): Promise<FitView | null> {
  const stored = readBuild();
  const plan = planBuild(stored, slot, builtAt);
  const first = resolvePlan(plan, {}, builtAt);
  const result = first.result ?? resolvePlan(plan, await fetchOutcomes(first.toFetch, builtAt, loadCompat), builtAt).result;
  if (!result) return null;
  const build = result.parts;
  if (!build.length) return { state: 'alone', findings: [], notes: [], canAdd: true }; // nothing in the build to check against
  const lengths: Record<string, ChipLengths> | undefined =
    slot === 'gpu' || slot === 'case' ? await loadIndex().then((i) => i.chipLengths, () => undefined) : undefined;
  const checker = createChecker(makeWorker);
  try {
    const verdicts = await new Promise<Map<string, import('./pickProtocol').Verdict> | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), PENDING_DEADLINE);
      checker.run(slot, build, [cand.part], (map) => (clearTimeout(timer), resolve(map)), { full: true, ctx: lengths ? { chipLengths: lengths } : undefined });
    });
    return verdicts ? fitView('ready', verdicts.get(cand.key), build, result.missing.length + result.unchecked.length > 0) : null;
  } finally {
    checker.dispose();
  }
}
