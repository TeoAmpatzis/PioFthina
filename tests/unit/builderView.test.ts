// tests/unit/builderView.test.ts — the guide's entry marker `from=guide` (V3 Task 3.8): the one new builder URL key.
import { describe, expect, it } from 'vitest';
import { isFromGuide, viewParams } from '../../src/lib/builderView';
import { isShareParam } from '../../src/lib/share';

describe('from=guide', () => {
  it('is read from the address, and only the value "guide" counts', () => {
    expect(isFromGuide(new URLSearchParams('from=guide&cpu=x'))).toBe(true);
    expect(isFromGuide(new URLSearchParams('cpu=x'))).toBe(false);
    expect(isFromGuide(new URLSearchParams('from=elsewhere'))).toBe(false);
  });
  it('is not a share parameter, so clearing the share parameters keeps it', () => {
    expect(isShareParam('from')).toBe(false);
    const p = new URLSearchParams('from=guide&v=2&cpu=x&n.cpu=Name&budget=1300&mode=quick');
    [...p.keys()].filter(isShareParam).forEach((k) => p.delete(k));
    expect(p.toString()).toBe('from=guide&mode=quick');
  });
  it('survives the view switch (viewParams removes only mode and step)', () => {
    for (const view of ['start', 'guided', 'quick'] as const) {
      const p = new URLSearchParams('from=guide&mode=quick&step=cpu');
      viewParams(p, view, 'case');
      expect(p.get('from')).toBe('guide');
    }
  });
});
