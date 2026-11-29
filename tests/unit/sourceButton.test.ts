import { describe, expect, it } from 'vitest';
import { seeOn } from '../../src/ui/sourceStrings';
import { SOURCES } from '../../src/lib/sources';

describe('seeOn', () => {
  it('names the source in both languages', () => {
    expect(seeOn('el', 'skroutz')).toBe('Δες στο Skroutz');
    expect(seeOn('en', 'eshop')).toBe(`See on ${SOURCES.eshop.label}`);
  });
  it('never the old words', () => {
    for (const s of Object.keys(SOURCES) as (keyof typeof SOURCES)[]) expect(seeOn('el', s)).not.toMatch(/Αγόρασε|Πήγαινε|Στο κατάστημα/);
  });
});
