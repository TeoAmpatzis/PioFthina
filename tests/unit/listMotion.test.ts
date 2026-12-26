// QA M5: what each row does after a filter or sort change (src/components/catalogue/listMotion.ts).
import { describe, expect, it } from 'vitest';
import { motionOf } from '../../src/components/catalogue/listMotion';

const at = (x: number, y: number, top = y) => ({ x, y, top, bottom: top + 100 });

describe('motionOf: a row that is on the page after a change', () => {
  it('fades in when new, or when it comes from off screen', () => {
    expect(motionOf(undefined, at(0, 0), 800)).toBe('fade');
    expect(motionOf(at(0, 2000), at(0, 0), 800)).toBe('fade');
  });
  it('glides from its old place when both places are on screen', () => {
    expect(motionOf(at(250, 400), at(0, 100), 800)).toEqual([250, 300]);
  });
  it('does nothing when it did not move (no flicker) or is off screen now', () => {
    expect(motionOf(at(0, 100), at(0, 100), 800)).toBe('none');
    expect(motionOf(at(0, 100), at(0, 900), 800)).toBe('none');
    expect(motionOf(undefined, at(0, -200), 800)).toBe('none');
  });
});
