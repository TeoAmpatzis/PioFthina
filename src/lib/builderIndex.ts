// The builder's first-screen file, /data/builder/index.json, and the fetch helpers of its data files (builderFiles.ts).
// Kept free of the builder's row code, so the start screen (use, budget, "costs at least X € today") loads it without
// the parts' code (rule 11: /builder first-paint JS).

import type { BuilderIndex } from '../types';
import { reloadIfNewBuild } from './reloadIfNewBuild';

export const INDEX_URL = '/data/builder/index.json';

const getJson = <T>(url: string, init?: RequestInit): Promise<T> =>
  (init ? fetch(url, init) : fetch(url)).then((r) => {
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json() as Promise<T>;
  });

/** One retry at once: a phone's connection drops a request now and then. */
export const getJsonRetry = <T>(url: string, init?: RequestInit): Promise<T> => getJson<T>(url, init).catch(() => getJson<T>(url, init));

let buildChanged = false;

/** A query parameter cannot make an old static file immutable. Never label another deployment's data as this one. */
export function requireBuild<T extends { builtAt: string }>(file: T, builtAt: string): T {
  if (file.builtAt !== builtAt) {
    buildChanged = true;
    void reloadIfNewBuild();
    throw new Error('Product data changed; reload to use the current build.');
  }
  return file;
}

/** A retry button. After a deploy the page's `builtAt` matches no file any more, so only a reload helps; the index is
 *  re-read past the browser cache first (max-age 300 + stale-while-revalidate), or the reload could get the old one. */
export function retryOrReload(retry: () => void): void {
  if (!buildChanged) retry();
  else void fetch(INDEX_URL, { cache: 'reload' }).finally(() => location.reload());
}

/** A promise per key that is forgotten if it fails, so the next call retries. */
export function memo<V>(load: (k: string) => Promise<V>): (k: string) => Promise<V> {
  const cache = new Map<string, Promise<V>>();
  return (k) => {
    let p = cache.get(k);
    if (!p) {
      p = load(k);
      p.catch(() => cache.delete(k));
      cache.set(k, p);
    }
    return p;
  };
}

const index = memo(() => getJsonRetry<BuilderIndex>(INDEX_URL, { cache: 'no-cache' }));
/** The first screen's file (a few KiB). */
export const loadIndex = (): Promise<BuilderIndex> => index('');
