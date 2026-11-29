import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'dark' | 'light' | 'system';

const KEY = 'theme'; // also read by the inline script in index.html, which sets data-theme before first paint
const DARK = '(prefers-color-scheme: dark)';
// The browser-bar colours of index.html's two theme-color metas (a unit test keeps them equal).
const BAR = { dark: '#120B09', light: '#FFF6EE' };
const listeners = new Set<() => void>();
let current: ThemeChoice | undefined;
let stopFollowing: (() => void) | undefined;

/** The stored choice; a missing, invalid or unreadable value is the device (the default). */
export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'dark' || v === 'light' ? v : 'system';
  } catch {
    return 'system';
  }
}

/** data-theme on <html>; while the choice is the device it follows the device's setting live. */
function apply(choice: ThemeChoice) {
  current = choice;
  stopFollowing?.();
  stopFollowing = undefined;
  const set = (theme: string) => document.documentElement.setAttribute('data-theme', theme);
  // A chosen theme overrides the metas' media queries; the device keeps each meta's own colour.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    const own = m.getAttribute('media')?.includes('dark') ? BAR.dark : BAR.light;
    m.setAttribute('content', choice === 'system' ? own : BAR[choice]);
  });
  if (choice !== 'system') return set(choice);
  const mq = matchMedia(DARK);
  const follow = () => set(mq.matches ? 'dark' : 'light');
  follow();
  mq.addEventListener('change', follow);
  stopFollowing = () => mq.removeEventListener('change', follow);
}

/** Applies the stored choice at startup (the inline script has already set data-theme); writes nothing. */
export const initTheme = () => apply(readTheme());

export function setTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* private mode: the choice just won't persist */
  }
  apply(choice);
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useTheme = (): ThemeChoice => useSyncExternalStore(subscribe, () => (current ??= readTheme()));
