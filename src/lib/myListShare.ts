// The share link of "My list": /list?items=gpu:rtx-5070-12gb,cpu:ryzen-7-9800x3d. It holds only the products' addresses
// (no prices, no dates) and opens the list read-only; nothing is saved until the visitor presses the button.
import { decodeRef } from './compare/refs';
import { LIST_MAX, type ListItem } from './myList';

type Ref = Pick<ListItem, 'cat' | 'slug'>;

/** `?items=<cat>:<slug>,…` (the separators stay readable; a slug's own `+` and `×` are escaped), empty for an empty list. */
export const shareSearch = (items: Ref[]): string => (items.length ? `?items=${items.map((i) => `${i.cat}:${encodeURIComponent(i.slug)}`).join(',')}` : '');

/** undefined: the address has no `items`. null: it has one that is not valid (viewing never guesses or repairs). Else the products, in the link's order. */
export function parseShare(search: string): Ref[] | null | undefined {
  const all = new URLSearchParams(search).getAll('items');
  if (all.length === 0) return undefined;
  if (all.length > 1) return null;
  const refs: Ref[] = [];
  for (const part of all[0].split(',')) {
    const ref = decodeRef(part);
    if (!ref || ref.selection || refs.length >= LIST_MAX || refs.some((r) => r.cat === ref.cat && r.slug === ref.slug)) return null;
    refs.push({ cat: ref.cat, slug: ref.slug });
  }
  return refs;
}
