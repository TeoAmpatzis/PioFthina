// C1: a model that mixes makers or card sizes says so, never one of them alone.
import { describe, expect, it } from 'vitest';
import { productSpecs } from '../../src/components/catalogue/specs';
import { makersText, mmRange } from '../../src/ui/specs';
import type { BaseListing } from '../../src/types';

describe('mixed models', () => {
  it('a length range when the cards differ, one length when they agree', () => {
    expect(mmRange('en', [281, null, 221, 281])).toBe('221–281 mm');
    expect(mmRange('en', [281, 281])).toBe('281 mm');
    expect(mmRange('en', [null])).toBeNull();
    expect(productSpecs('gpu', { lengthMm: [221, 281] } as unknown as BaseListing, 'en')[0].value).toBe('221–281 mm');
  });
  it('names up to four makers, cheapest first, else counts them', () => {
    expect(makersText('en', ['Zotac', 'MSI', 'msi', null])).toBe('Zotac, MSI');
    expect(makersText('en', ['a', 'b', 'c', 'd', 'e'])).toBe('5 makers');
  });
});
