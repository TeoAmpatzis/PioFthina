import { describe, expect, it } from 'vitest';
import { isNewBuild } from '../../src/lib/updates';

describe('isNewBuild', () => {
  it('is true only for a different, non-empty id', () => {
    expect(isNewBuild('a', 'b')).toBe(true);
    expect(isNewBuild('a', 'a')).toBe(false);
    expect(isNewBuild('a', '')).toBe(false);
    expect(isNewBuild('a', undefined)).toBe(false);
    expect(isNewBuild('a', 42)).toBe(false);
  });
});
