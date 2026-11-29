// The heart (catalogue rows, product page) and the "↓N" badge (header, bottom bar) of "My list" (Task 3.4). Both are
// lazy where they are used (shell/ListBadge.tsx, ProductList, ProductHeader): the first download carries none of it.
import { Heart } from 'lucide-react';
import { useEffect } from 'react';
import { tr, useLang, type Text } from '../../lib/i18n';
import { useMyList } from '../../lib/myList';
import { showToast } from '../../lib/toast';
import type { Category } from '../../types';
import { LIST } from './myListStrings';
import { useDrops } from './useDrops';

/**
 * `price` is the model's cheapest product price now (no shipping): what the list compares later prices with.
 * `labels` (product page, V4 board): visible words for off / on («Στη λίστα μου» / «Στη λίστα σου») beside the heart.
 */
export function HeartButton({ cat, slug, price, name, labels }: { cat: Category; slug: string; price: number; name: string; labels?: [Text, Text] }) {
  const lang = useLang();
  const { has, toggle } = useMyList();
  const on = has(cat, slug);
  const label = `${tr(lang, on ? LIST.remove : LIST.add)}: ${name}`;
  return (
    <button
      type="button"
      aria-pressed={on}
      title={label}
      data-heart={`${cat}/${slug}`}
      className={labels ? 'ui-btn ui-btn--secondary tap' : `ui-btn ui-btn--ghost ui-btn--icon tap-square h-11 w-11 ${on ? 'text-heart' : ''}`}
      onClick={() => {
        if (toggle({ cat, slug, savedPrice: price }) === 'full') showToast(LIST.heartFull);
      }}
    >
      <Heart className={`h-5 w-5 ${labels ? 'text-heart' : ''}`} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
      {labels && <span>{tr(lang, labels[on ? 1 : 0])}</span>}
      <span className="sr-only">{label}</span>
    </button>
  );
}

/** "↓N" on the list's link: how many of the newest items now cost less than when saved. Nothing until known, and for 0. */
export function ListBadge({ id }: { id?: string }) {
  const lang = useLang();
  const { items } = useMyList();
  const n = useDrops(items);
  // The link points at its spoken text only while that text exists.
  useEffect(() => {
    const a = id && n ? document.getElementById(id)?.closest('a') : null;
    a?.setAttribute('aria-describedby', id!);
    return () => a?.removeAttribute('aria-describedby');
  }, [id, n]);
  if (!n) return null;
  return (
    <>
      <span aria-hidden="true" data-list-drops className="ui-num shell-badge">
        ↓{n}
      </span>
      <span id={id} className="sr-only">{tr(lang, LIST.dropped).replace('{n}', String(n))}</span>
    </>
  );
}
