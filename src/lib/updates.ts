// "A new version is available": the page knows its build (<meta name="build">); /version.json (no-store, vercel.json) says which build is live.
// No service worker: the site is static and every file but index.html has a hashed name, so a reload is the whole update.
import { useSyncExternalStore } from 'react';

/** This page's build, from its HTML: inside a script it would rename every chunk on each data deploy. */
const BUILD_ID = typeof document === 'undefined' ? '' : (document.querySelector<HTMLMetaElement>('meta[name=build]')?.content ?? '');
const EVERY_MS = 5 * 60_000;
const SEEN = 'pfUpdateDismissed';

let live: string | null = null; // the live build's id once it differs from this page's
let dismissed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Pure so it can be tested: a live id that is present and different from the page's means an update. A page without an id has none. */
export const isNewBuild = (pageId: string, liveId: unknown): liveId is string =>
  pageId !== '' && typeof liveId === 'string' && liveId !== '' && liveId !== pageId;

function found(id: string) {
  if (live === id) return;
  live = id;
  try {
    dismissed = sessionStorage.getItem(SEEN) === id;
  } catch {
    dismissed = false;
  }
  emit();
}

export async function checkForUpdate(pageId = BUILD_ID) {
  try {
    const res = await fetch('/version.json', { cache: 'no-store' });
    if (!res.ok) return;
    const { id } = (await res.json()) as { id?: unknown };
    if (isNewBuild(pageId, id)) found(id);
  } catch {
    /* offline or a bad answer: the next check tries again */
  }
}

/** The notice's "×": stays hidden for this build; a newer one shows it again. */
export function dismissUpdate() {
  dismissed = true;
  try {
    if (live) sessionStorage.setItem(SEEN, live);
  } catch {
    /* private mode: it just comes back on the next check */
  }
  emit();
}

/** Starts the checks (once): now, every 5 minutes, when the tab comes back or is restored from the back/forward cache, and when a lazy chunk of the old build is gone. */
export function startUpdateChecks() {
  void checkForUpdate();
  setInterval(() => document.visibilityState === 'visible' && void checkForUpdate(), EVERY_MS);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void checkForUpdate());
  window.addEventListener('pageshow', (e) => e.persisted && void checkForUpdate());
  window.addEventListener('online', () => void checkForUpdate());
  // A chunk of the old build is no longer on the host: only a newer build can be the reason.
  window.addEventListener('vite:preloadError', () => void checkForUpdate());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useUpdateAvailable = () => useSyncExternalStore(subscribe, () => live !== null && !dismissed);
