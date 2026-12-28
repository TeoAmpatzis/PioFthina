// /compare (V4, Compare.dc.html): the page's top (where, the category's title, how many, Κοινοποίηση / Πρόσθεσε / Καθαρισμός)
// paints with this chunk; the table, the quick answers and the one-product view need the model files and the category rules,
// so they are CompareView, a lazy chunk of their own (JS budget: this file is what the compare page's first load carries).
// The active group of the saved comparison, or a group from a share link (?v=1&cat=…&items=…), which never changes the saved one.
import { Check, Plus, Share2 } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { tr, useLang, type Text } from '../../lib/i18n';
import { MAX_ITEMS, parseShare, shareSearch, type CompareRef } from '../../lib/compare/refs';
import { compareClearUndoable, useCompare } from '../../lib/compare/session';
import { CMP } from '../../lib/compare/strings';
import { useQuery } from '../../lib/router';
import { CATS } from '../../shell/nav';
import type { Category } from '../../types';
import { Breadcrumbs } from '../../ui/nav';
import { SkeletonRows } from '../../ui/states';
import { UI } from '../../ui/strings';
import './compare.css';

const CompareView = lazy(() => import('./CompareView'));

const TOP = {
  title: { el: 'Σύγκριση', en: 'Compare' },
  none: { el: 'Συγκρίνεις έως 4 προϊόντα της ίδιας κατηγορίας.', en: 'Compare up to 4 products of the same category.' },
  one: { el: '{c} · 1 προϊόν', en: '{c} · 1 product' },
  many: { el: '{n} προϊόντα · έως 4 · οι τιμές ενημερώνονται κάθε λίγες ώρες', en: '{n} products · up to 4 · prices update every few hours' },
  share: { el: 'Κοινοποίηση', en: 'Share' },
  copied: { el: 'Ο σύνδεσμος αντιγράφηκε', en: 'Link copied' },
  manual: { el: 'Η αντιγραφή δεν επιτράπηκε. Αντέγραψε τον σύνδεσμο από εδώ', en: 'Copy was not allowed. Copy the link from here' },
  shown: { el: 'Ο σύνδεσμος αντιγράφηκε. Να ο σύνδεσμος', en: 'Link copied. Here it is' },
  add: { el: 'Πρόσθεσε προϊόν', en: 'Add a product' },
  full: { el: 'Έως 4 προϊόντα.', en: 'Up to 4 products.' },
} satisfies Record<string, Text>;

/** The board's per-category title («Σύγκριση καρτών γραφικών»). */
const TITLE: Record<Category, Text> = {
  gpu: { el: 'Σύγκριση καρτών γραφικών', en: 'Compare graphics cards' },
  cpu: { el: 'Σύγκριση επεξεργαστών', en: 'Compare processors' },
  mobo: { el: 'Σύγκριση μητρικών', en: 'Compare motherboards' },
  ram: { el: 'Σύγκριση μνημών RAM', en: 'Compare memory' },
  storage: { el: 'Σύγκριση δίσκων', en: 'Compare storage drives' },
  psu: { el: 'Σύγκριση τροφοδοτικών', en: 'Compare power supplies' },
  case: { el: 'Σύγκριση κουτιών', en: 'Compare cases' },
  fan: { el: 'Σύγκριση ανεμιστήρων', en: 'Compare case fans' },
  cooler: { el: 'Σύγκριση ψυκτρών CPU', en: 'Compare CPU coolers' },
  monitor: { el: 'Σύγκριση οθονών', en: 'Compare monitors' },
  mouse: { el: 'Σύγκριση ποντικιών', en: 'Compare mice' },
  headphones: { el: 'Σύγκριση ακουστικών', en: 'Compare headphones' },
  mousepad: { el: 'Σύγκριση mousepad', en: 'Compare mousepads' },
  laptops: { el: 'Σύγκριση laptops', en: 'Compare laptops' },
};

export default function ComparePage() {
  const lang = useLang();
  const search = useQuery();
  const saved = useCompare();
  const isShare = /[?&](v|items)=/.test(search);
  const shared = useMemo(() => (isShare ? parseShare(search) : null), [isShare, search]);
  // A bare ?cat=gpu (the list page's link) opens that category's saved group; without one it is the open group.
  const wanted = new URLSearchParams(search).get('cat') as Category | null;
  const cat: Category | null = isShare ? (shared?.cat ?? null) : wanted && saved.groups[wanted] ? wanted : saved.active;
  const refs: CompareRef[] = useMemo(() => (isShare ? (shared?.refs ?? []) : cat ? (saved.groups[cat] ?? []) : []), [isShare, shared, saved, cat]);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const n = refs.length;
  // The shown link is for one comparison: once the comparison changes (a product removed) the old link is not shown.
  const link = cat ? `${location.origin}/compare${shareSearch(cat, refs)}` : '';
  const shownLink = manual === link ? manual : null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setManual(link); // the link stays visible so it can be checked
      setFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setFailed(true);
      setManual(link); // clipboard blocked: show the link to copy by hand
    }
  };
  const crumbs = [{ label: tr(lang, UI.home), href: '/' }, ...(cat && n ? [{ label: tr(lang, CATS[cat].name), href: `/${cat}` }] : []), { label: tr(lang, TOP.title) }];
  const sub = !cat || n === 0 ? tr(lang, TOP.none) : n === 1 ? tr(lang, TOP.one).replace('{c}', tr(lang, CATS[cat].name)) : tr(lang, TOP.many).replace('{n}', String(n));

  return (
    <div className="cmp" data-compare-page>
      <div className="cmp-top">
        <div className="cmp-top__t">
          <Breadcrumbs items={crumbs} />
          <h1 className="disp cmp-h1" tabIndex={-1}>{tr(lang, cat && n > 1 ? TITLE[cat] : TOP.title)}</h1>
          <p className="cmp-sub">{sub}</p>
          {shownLink && (
            <label className="cmp-manual">
              <span className="cmp-sub">{tr(lang, failed ? TOP.manual : TOP.shown)}</span>
              <input className="field w-full px-3 font-mono text-xs" readOnly value={shownLink} autoFocus={failed} onFocus={(e) => e.currentTarget.select()} />
            </label>
          )}
        </div>
        {cat && n > 1 && (
          <div className="cmp-acts">
            <button type="button" className="ui-btn ui-btn--primary ui-cta cmp-act tap" onClick={copyLink}>
              {copied ? <Check className="h-[18px] w-[18px]" aria-hidden="true" /> : <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />}
              <span className="ui-keep-width" data-other={tr(lang, copied ? TOP.share : TOP.copied)}>{tr(lang, copied ? TOP.copied : TOP.share)}</span>
            </button>
            {n < MAX_ITEMS ? (
              <a href={`/${cat}`} className="cmp-act cmp-act--soft tap">
                <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
                {tr(lang, TOP.add)}
              </a>
            ) : (
              <span className="cmp-act cmp-act--full">{tr(lang, TOP.full)}</span>
            )}
            {!isShare && (
              <button type="button" className="cmp-act cmp-act--soft tap" onClick={() => compareClearUndoable(cat, CATS[cat].name)}>
                {tr(lang, CMP.clear)}
              </button>
            )}
          </div>
        )}
      </div>
      {/* Until the body's code arrives its room is kept (CLS 0): the quick answers, the switches and a table's height. */}
      <Suspense fallback={<div className={n > 1 ? 'cmp-wait cmp-wait--table' : 'cmp-wait'}>{n > 0 && <SkeletonRows rows={6} />}</div>}>
        <CompareView cat={cat} refs={refs} shared={isShare} invalid={isShare && !shared} />
      </Suspense>
    </div>
  );
}
