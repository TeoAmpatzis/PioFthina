// The search page's photos: per category one file of photo ids in the order of the search index (derive.ts searchPhotosFile),
// 12 characters per model, loaded only for the categories whose rows are on screen. A model without a photo has `NO_PHOTO`.
import { storedImage, type ProductImage } from './images';
import type { Category } from '../types';

const ID = 12;
export const NO_PHOTO = '-'.repeat(ID);

/** The photo of the model at `rank` (its place in the index) from a category's id text; null = category icon. */
export function photoAt(cat: Category, ids: string | undefined, rank: number): ProductImage | null {
  const id = ids?.slice(rank * ID, rank * ID + ID);
  return id && id.length === ID && id !== NO_PHOTO ? storedImage(`${cat}/${id}`) : null;
}

const loading = new Map<string, Promise<string>>();
/** A category's id text, '' when the file is missing or belongs to another build than the index (icons then, never a wrong photo). */
export function loadSearchPhotos(cat: Category, builtAt: string | undefined): Promise<string> {
  if (!builtAt) return Promise.resolve('');
  const key = `${cat}@${builtAt}`;
  let p = loading.get(key);
  if (!p) {
    p = fetch(`/data/search-photos/${cat}.json?v=${encodeURIComponent(builtAt)}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ builtAt?: string; p?: string }>) : Promise.reject(new Error(String(r.status)))))
      .then((f) => (f.builtAt === builtAt && typeof f.p === 'string' ? f.p : ''))
      .catch(() => { loading.delete(key); return ''; });
    loading.set(key, p);
  }
  return p;
}
