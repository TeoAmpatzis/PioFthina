// The compare page's «Βάλ’ το στο PC» check (src/lib/fitNow.ts): the same verdict as the product page, run right now.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPart } from '../../src/lib/buildStore';
import type { FitCandidate } from '../../src/lib/buildFit';
import { checkNow } from '../../src/lib/fitNow';

const NOW = '2026-11-29T10:00:00.000Z';

beforeEach(() => {
  const data: Record<string, string> = {};
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => void (data[k] = v),
    removeItem: (k: string) => void delete data[k],
  });
});
afterEach(() => vi.unstubAllGlobals());

const card = (fields: Record<string, unknown>): FitCandidate => ({
  key: 'skroutz:1',
  part: { category: 'gpu', key: 'skroutz:1', name: 'RTX 5080', quantity: 1, fields },
  offered: true,
  listings: ['skroutz:1'],
});

describe('checkNow', () => {
  it('an empty build has nothing to check against: it can be added', async () => {
    expect(await checkNow('gpu', card({ chip: 'RTX 5080', minPsu: 850 }), NOW)).toMatchObject({ state: 'alone', canAdd: true });
  });
  it('a card whose maker states 850 W against the saved 350 W PSU is ruled out, with the reason', async () => {
    setPart('psu', { key: '350W Bronze ATX', fields: { watts: 350, formFactor: 'ATX' }, builtAt: NOW });
    const view = await checkNow('gpu', card({ chip: 'RTX 5080', lengthMm: 300, minPsu: 850 }), NOW);
    expect(view?.state).toBe('blocked');
    expect(view?.canAdd).toBe(false);
    expect(view?.findings[0]).toMatchObject({ rule: 14, status: 'error' });
    expect(view?.findings[0].message.en.length).toBeGreaterThan(0);
  });
  it('a card the same PSU carries is not ruled out', async () => {
    setPart('psu', { key: '350W Bronze ATX', fields: { watts: 350, formFactor: 'ATX' }, builtAt: NOW });
    const view = await checkNow('gpu', card({ chip: 'GT 1030', lengthMm: 150, minPsu: 300 }), NOW);
    expect(view?.canAdd).toBe(true);
  });
});
