import type { Category } from '../types';

/** The most products one comparison holds (lib/compare/refs.ts MAX_ITEMS; not imported, so the list page does not pull the registry). */
export const LIST_COMPARE_MAX = 4;

export type ListCompare =
  | { kind: 'none' | 'one' | 'mixed' | 'many' }
  | { kind: 'ok'; cat: Category };

/** What a selection of saved products can do in the comparison: 2 to 4 of one category, nothing else. */
export function listCompare(cats: readonly Category[]): ListCompare {
  if (cats.length === 0) return { kind: 'none' };
  if (new Set(cats).size > 1) return { kind: 'mixed' };
  if (cats.length === 1) return { kind: 'one' };
  if (cats.length > LIST_COMPARE_MAX) return { kind: 'many' };
  return { kind: 'ok', cat: cats[0]! };
}
