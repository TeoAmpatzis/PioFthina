import { describe, expect, it } from 'vitest';
import { sparkPoints } from '../../src/ui/Sparkline';

describe('sparkPoints', () => {
  it('spans the box: first x 0, last x w; highest price at the top (y 4), lowest at the bottom (h - 4)', () => {
    expect(sparkPoints([100, 50, 75], 200, 48)).toBe('0,4 100,44 200,24');
  });
  it('a flat series sits on the bottom line instead of dividing by zero', () => {
    expect(sparkPoints([9, 9], 84, 52)).toBe('0,48 84,48');
  });
});
