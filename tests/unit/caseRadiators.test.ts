// A shop's "-" in the radiator positions field means nothing is stated, not that the case has positions.
import { describe, expect, it } from 'vitest';
import { caseRadiators } from '../../src/lib/builderData';

const model = (...mounts: string[]) => ({ listings: mounts.map((radiatorMounts) => ({ radiatorMounts })) }) as unknown as Parameters<typeof caseRadiators>[0];

describe('caseRadiators', () => {
  it('a case that only states "-" has no stated radiator position', () => {
    expect(caseRadiators(model('-', '-'))).toBeFalsy();
  });
  it('"-" does not outvote the listing that states the positions', () => {
    expect(caseRadiators(model('-', '-', 'Άνω, Μπροστά'))).toBe('Άνω, Μπροστά');
  });
});
