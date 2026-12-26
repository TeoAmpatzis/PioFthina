import { afterEach, describe, expect, it, vi } from 'vitest';
import { stepDirection } from '../../src/components/guide/stepMotion';
import { trayHolds } from '../../src/components/compare/CompareTray';
import { addRef, emptyState } from '../../src/lib/compare/store';
import { guideHref } from '../../src/lib/guideAddress';
import { navigate } from '../../src/lib/router';
import { SKELETON_WAIT, skeletonDelay } from '../../src/lib/skeleton';

describe('guide step direction', () => {
  it('moves forward from the right and back from the left, whatever way the step was reached', () => {
    expect(stepDirection('what', 'use')).toBe(1);
    expect(stepDirection('use', 'what')).toBe(-1);
    expect(stepDirection('what', 'part')).toBe(1);
    expect(stepDirection('part', 'budget')).toBe(1);
    expect(stepDirection('results', 'budget')).toBe(-1);
    expect(stepDirection('intro', 'what')).toBe(1);
  });
});

describe('compare tray', () => {
  it('shows from the first item, on a phone from the second', () => {
    const one = addRef(emptyState(), { cat: 'gpu', slug: 'a' }).state;
    const two = addRef(one, { cat: 'gpu', slug: 'b' }).state;
    expect([emptyState(), one, two].map((s) => trayHolds(s, false))).toEqual([false, true, true]);
    expect([emptyState(), one, two].map((s) => trayHolds(s, true))).toEqual([false, false, true]);
  });
});

describe('skeleton wait', () => {
  it('does not wait on the first load (no in-site navigation yet)', () => {
    expect(skeletonDelay(400, 0)).toBeNull();
  });
  it('is measured from the navigation, so a second skeleton carries on instead of hiding again', () => {
    expect(skeletonDelay(1000, 1000)).toBe(SKELETON_WAIT);
    expect(skeletonDelay(1100, 1000)).toBe(SKELETON_WAIT - 100);
    expect(skeletonDelay(1400, 1000)).toBe(SKELETON_WAIT - 400); // negative: already faded in
  });
});

/** A browser just big enough for navigate(). */
function fakeBrowser(path: string, { transitions = true, reduced = false } = {}) {
  const log: string[] = [];
  const location = { pathname: path, search: '', hash: '' };
  const go = (_s: unknown, _t: string, to: string) => {
    const u = new URL(to, 'https://x');
    Object.assign(location, { pathname: u.pathname, search: u.search, hash: u.hash });
    log.push(`history ${to}`);
  };
  vi.stubGlobal('location', location);
  vi.stubGlobal('history', { pushState: go, replaceState: go });
  vi.stubGlobal('window', { scrollTo: () => log.push('scroll'), matchMedia: () => ({ matches: reduced }) });
  let update: (() => void) | undefined;
  const settled = Promise.resolve();
  vi.stubGlobal(
    'document',
    transitions
      ? {
          startViewTransition: (cb: () => void) => {
            log.push('transition');
            update = cb;
            return { ready: settled, finished: settled, updateCallbackDone: settled };
          },
        }
      : {},
  );
  return { log, run: () => update?.() };
}

describe('navigate: page changes cross-fade', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('changes the address at once, and scrolls to the top inside the transition', () => {
    const b = fakeBrowser('/gpu');
    navigate('/cpu');
    expect(b.log).toEqual(['history /cpu', 'transition']);
    b.run();
    expect(b.log).toEqual(['history /cpu', 'transition', 'scroll']);
  });
  it('treats the guide\'s results as a page of their own, both ways', () => {
    const b = fakeBrowser('/guide');
    navigate(guideHref({ what: 'pc', budget: 1300 }, 'results'));
    b.run();
    navigate(guideHref({ what: 'pc', budget: 1300 }, 'budget'));
    expect(b.log.filter((x) => x === 'transition')).toHaveLength(2);
  });
  it('stays immediate on the same page, for replace, with reduced motion and without the API', () => {
    let b = fakeBrowser('/guide');
    navigate('/guide?gbudget=1');
    expect(b.log).toEqual(['history /guide?gbudget=1', 'scroll']);
    b = fakeBrowser('/a');
    navigate('/b', { replace: true });
    expect(b.log).toEqual(['history /b']);
    b = fakeBrowser('/a', { reduced: true });
    navigate('/b');
    expect(b.log).toEqual(['history /b', 'scroll']);
    b = fakeBrowser('/a', { transitions: false });
    navigate('/b');
    expect(b.log).toEqual(['history /b', 'scroll']);
  });
});
