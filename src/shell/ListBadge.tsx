// The "↓N" of the list's link, in the header and the bottom bar. Nothing of "My list" is in the first download: a
// visitor whose browser holds no list never loads it; one who does gets it after the first paint (the badge is
// positioned over the link's corner, so it never moves anything).
import { lazy, Suspense, useEffect, useState } from 'react';
import { afterFirstPaint } from '../lib/paint';

const Badge = lazy(() => import('../components/mylist/HeartButton').then((m) => ({ default: m.ListBadge })));

/** A raw check, not myList.ts: the key's name is the only thing the shell needs to know. */
export const stored = (): boolean => {
  try {
    return !!localStorage.getItem('pfList:v1');
  } catch {
    return false;
  }
};

/** `id` names the badge's spoken text, for a link that carries an `aria-label` (which hides its content). */
export function ListBadgeSlot({ id }: { id?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (stored()) return afterFirstPaint(() => setOn(true));
    // The first heart pressed in this visit: the badge loads then, not at the next page load.
    const show = () => setOn(true);
    window.addEventListener('pfList:change', show, { once: true });
    return () => window.removeEventListener('pfList:change', show);
  }, []);
  return on ? (
    <Suspense fallback={null}>
      <Badge id={id} />
    </Suspense>
  ) : null;
}
