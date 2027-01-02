// afterLargestPaint (src/lib/paint.ts): the browser reports no largest paint after the first input, so an input during
// the wait must end it. Before, a quick click on the builder's start screen held its index file back for the whole cap.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules(); // `interacted` lives in the module
  const win = new EventTarget();
  vi.stubGlobal('window', Object.assign(win, { setTimeout: (f: () => void, ms?: number) => setTimeout(f, ms) }));
  vi.stubGlobal('PerformanceObserver', class {
    static supportedEntryTypes = ['largest-contentful-paint'];
    observe() {}
    disconnect() {}
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('an input during the wait ends it, once; without one the cap does', async () => {
  const { afterLargestPaint } = await import('../../src/lib/paint');
  const run = vi.fn();
  afterLargestPaint(run);
  vi.advanceTimersByTime(499);
  expect(run).not.toHaveBeenCalled();
  vi.advanceTimersByTime(10);
  expect(run).toHaveBeenCalledTimes(1);

  const early = vi.fn();
  const cancelled = vi.fn();
  afterLargestPaint(early);
  afterLargestPaint(cancelled)();
  window.dispatchEvent(new Event('pointerdown'));
  vi.advanceTimersByTime(10);
  expect(early).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1000);
  expect(early).toHaveBeenCalledTimes(1);
  expect(cancelled).not.toHaveBeenCalled();
});
