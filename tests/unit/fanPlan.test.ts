// tests/unit/fanPlan.test.ts — which processors make a build "high power" for the case fans (B13)
import { describe, expect, it } from 'vitest';
import type { Build } from '../../src/lib/builderData';
import { highPower } from '../../src/lib/fanPlan';

const withCpu = (chip: string, tdp: number | null) => ({ cpu: { chip, cheapest: { chip, tdp } } }) as unknown as Build;

describe('highPower: the processor', () => {
  it("the maker's base power decides, not the shop's figure (some shops write the turbo power)", () => {
    expect(highPower(withCpu('Core Ultra 5 225', 121))).toBe(false); // Intel: base 65 W, turbo 121 W
    expect(highPower(withCpu('Core Ultra 5 225', 154))).toBe(false);
  });
  it("the shop's figure counts when the maker states none", () => {
    expect(highPower(withCpu('Unknown CPU 1', 125))).toBe(true);
    expect(highPower(withCpu('Unknown CPU 1', null))).toBe(false);
  });
});
