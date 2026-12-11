import type { ModelEntry } from '../types';
import type { Line } from './buildStore';
import { candidateKey, SLOTS, type Slot } from './slots';

export type ListPart = { cat: string; key: string; name: string };
export type ToBuilder =
  | { kind: 'none' }
  | { kind: 'bad'; why: 'cat' | 'dup' }
  | { kind: 'ok'; parts: Partial<Record<Line, { key: string; name: string }>> };

/** Where ticked saved products go in a build: one per slot, a second drive in `storage2`; monitors, mice, headphones, mousepads and laptops have no slot. `key` is the builder's key (slots.candidateKey). */
export function listToBuilder(picked: readonly ListPart[]): ToBuilder {
  if (picked.length === 0) return { kind: 'none' };
  if (picked.some((p) => !(SLOTS as string[]).includes(p.cat))) return { kind: 'bad', why: 'cat' };
  const parts: Partial<Record<Line, { key: string; name: string }>> = {};
  for (const { cat, key, name } of picked) {
    const line = (cat === 'storage' && parts.storage ? 'storage2' : cat) as Line;
    if (parts[line]) return { kind: 'bad', why: 'dup' };
    parts[line] = { key, name };
  }
  return { kind: 'ok', parts };
}

/** The builder's key of a saved product: its cheapest listing the builder knows (a card is its own listing, a CPU its chip and box), else null (not a builder part, or the builder has none of its listings). */
export function builderKey(cat: string, e: Pick<ModelEntry, 'key' | 'listings' | 'parts'>): string | null {
  if (!(SLOTS as string[]).includes(cat) || !e.parts) return null;
  for (const l of e.listings) {
    const k = candidateKey(cat as Slot, l as Parameters<typeof candidateKey>[1], e.key);
    if (k in e.parts) return k;
  }
  return null;
}
