import { describe, expect, it } from 'vitest';
import { cpuClockGhz, titleClockGhz } from '../../src/lib/cpuClock';

describe('cpuClock', () => {
  it('reads the GHz a title states', () => {
    expect(titleClockGhz('AMD Athlon 3000G Tray 3.50GHz')).toBe(3.5);
    expect(titleClockGhz('Intel Celeron G3930 Tray 2.9GHz')).toBe(2.9);
    expect(titleClockGhz('Core i5 2,5 GHz Box')).toBe(2.5);
    expect(titleClockGhz('Ryzen 5 5600 Box')).toBeNull();
    expect(titleClockGhz('Something 12.3456 GHz')).toBeNull();
    expect(titleClockGhz('x 123.5GHz')).toBeNull();
  });
  it('takes the value most titles state, the lower on a tie', () => {
    expect(cpuClockGhz(['a 3.5GHz', 'b 3.5GHz', 'c 5.0GHz'])).toBe(3.5);
    expect(cpuClockGhz(['a 5.0GHz', 'b 3.7GHz'])).toBe(3.7);
    expect(cpuClockGhz(['a', 'b'])).toBeNull();
  });
});
