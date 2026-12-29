// The heart (catalogue rows, product page) and the "↓N" badge (header, bottom bar) of "My list" (Task 3.4). Both are
// lazy where they are used (shell/ListBadge.tsx, ProductList, ProductHeader): the first download carries none of it.
import { Heart } from 'lucide-react';
import { useEffect } from 'react';
import { fill, tr, useLang, type Text } from '../../lib/i18n';
import { useMyList } from '../../lib/myList';
import { motionMs } from '../../ui/useLeave';
import { showToast } from '../../lib/toast';
import { preloadToast } from '../../shell/ToastSlot';
import type { Category } from '../../types';
import { LIST } from './myListStrings';
import { useDrops } from './useDrops';

/**
 * `price` is the model's cheapest product price now (no shipping): what the list compares later prices with.
 * `labels` (product page, V4 board): visible words for off / on («Στη λίστα μου» / «Στη λίστα σου») beside the heart.
 */
export function HeartButton({ cat, slug, price, name, labels }: { cat: Category; slug: string; price: number; name: string; labels?: [Text, Text] }) {
  const lang = useLang();
  const { items, has, toggle, remove } = useMyList();
  const on = has(cat, slug);
  const label = `${tr(lang, on ? LIST.remove : LIST.add)}: ${name}`;
  return (
    <button
      type="button"
      aria-pressed={on}
      title={label}
      data-heart={`${cat}/${slug}`}
      // The message's code is on its way before the click (M28).
      onPointerEnter={() => void preloadToast().catch(() => {})}
      onPointerDown={() => void preloadToast().catch(() => {})}
      onFocus={() => void preloadToast().catch(() => {})}
      className={labels ? 'ui-btn ui-btn--secondary tap' : `ui-btn ui-btn--ghost ui-btn--icon tap-square h-11 min-h-11 w-11 min-w-11 shrink-0 ${on ? 'text-heart' : ''}`}
      onClick={(e) => {
        // The heart pops both ways, on and off (QA M31).
        const ms = motionMs('--motion-slow');
        if (ms) e.currentTarget.querySelector('svg')?.animate?.([{ transform: 'scale(0.6)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' });
        const saved = items.find((i) => i.cat === cat && i.slug === slug);
        // Removing says so (replacing «Saved to your list»); Undo keeps the item's own date and price.
        if (saved) return showToast({ el: fill(LIST.removed.el, { name }), en: fill(LIST.removed.en, { name }) }, remove(saved));
        const item = { cat, slug, savedPrice: price, name };
        const res = toggle(item);
        if (res === 'full') showToast(LIST.heartFull);
        else if (res === 'added') showToast(LIST.saved, () => toggle(item));
      }}
    >
      <Heart className={`h-5 w-5 ${labels ? 'text-heart' : ''}`} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
      {labels && <span>{tr(lang, labels[on ? 1 : 0])}</span>}
      <span className="sr-only">{label}</span>
    </button>
  );
}

/**
 * The list's link in the header and the bottom bar: how many products are on the list (nothing when 0), and a separate accent
 * dot when some of them now cost less than when saved. The spoken text carries both.
 */
export function ListBadge({ id }: { id?: string }) {
  const lang = useLang();
  const { items } = useMyList();
  const n = useDrops(items);
  const count = items.length;
  // The link points at its spoken text only while that text exists.
  useEffect(() => {
    const a = id && count ? document.getElementById(id)?.closest('a') : null;
    a?.setAttribute('aria-describedby', id!);
    return () => a?.removeAttribute('aria-describedby');
  }, [id, count]);
  if (!count) return null;
  const said = [tr(lang, LIST.countSr).replace('{n}', String(count)), n ? tr(lang, LIST.dropped).replace('{n}', String(n)) : ''].filter(Boolean).join('. ');
  return (
    <>
      <span aria-hidden="true" data-list-count className="ui-num shell-badge shell-badge--count">
        {count}
      </span>
      {!!n && <span aria-hidden="true" data-list-drops className="shell-dot" />}
      <span id={id} className="sr-only">{said}</span>
    </>
  );
}
