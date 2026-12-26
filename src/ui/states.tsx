import { CloudOff, RotateCw, SearchX, type LucideIcon } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { reloadIfNewBuild } from '../lib/reloadIfNewBuild';
import { tr, useLang } from '../lib/i18n';
import { useSkeletonWait } from '../lib/skeleton';
import { useMedia } from '../lib/useMedia';
import { Button } from './Button';
import { UI } from './strings';

/** Empty result: what happened, and one way out (one wording for every reset: UX-17). */
export function EmptyState({ icon: Icon = SearchX, title, text, action, compact }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode; compact?: boolean }) {
  if (compact) {
    // Inside a list row: one line of text and its action, no heading.
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-48">{title}</p>
        {action}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-sunken text-muted">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-1 text-base font-semibold text-fg">{title}</h2>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/**
 * Load error (UX-19): a translated message and "Try again"; the technical text (e.g. "HTTP 500") only
 * inside a folded "Technical details".
 */
export function ErrorState({ detail, onRetry, retrying }: { detail?: string; onRetry: () => void; retrying?: boolean }) {
  const lang = useLang();
  useEffect(() => void reloadIfNewBuild(), []);
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-danger-bg text-danger-fg">
        <CloudOff className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-1 text-base font-semibold text-fg">{tr(lang, UI.loadErrorTitle)}</h2>
      <p className="max-w-sm text-sm text-muted">{tr(lang, UI.loadErrorText)}</p>
      <Button variant="primary" icon={RotateCw} loading={retrying} onClick={onRetry} className="mt-2">
        {tr(lang, UI.retry)}
      </Button>
      {detail && (
        <details className="mt-1 text-xs text-faint">
          <summary className="tap cursor-pointer">{tr(lang, UI.details)}</summary>
          <code className="ui-mono mt-1 block">{detail}</code>
        </details>
      )}
    </div>
  );
}

/** Loading placeholders shaped like what comes (a phone gets card shapes, not the desktop table: UX-21). */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  const lang = useLang();
  const { className = '', ...wait } = useSkeletonWait();
  return (
    <div role="status" aria-label={tr(lang, UI.loading)} {...wait} className={`flex flex-col${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-t border-line px-3 py-3 first:border-t-0">
          <span className="ui-skeleton h-10 w-10" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="ui-skeleton h-4 w-2/5" />
            <span className="ui-skeleton h-3 w-3/5" />
          </span>
          <span className="flex flex-col items-end gap-2">
            <span className="ui-skeleton h-5 w-20" />
            <span className="ui-skeleton h-3 w-28" />
          </span>
        </div>
      ))}
    </div>
  );
}
/** The results of a category page: cards on a wide screen, rows below it, or what the address asks for (CategoryLayout). */
function ResultShapes() {
  const wide = useMedia('(min-width: 1024px)');
  const asked = new URLSearchParams(location.search);
  const view = asked.get('view');
  const cards = view ? view === 'cards' : wide;
  const tall = cards && asked.get('pick') !== '1'; // the picker's cards are rows in the card grid
  return (
    <div className={`grid gap-2.5 ${cards ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-2 lg:gap-4 min-[1181px]:grid-cols-3' : 'grid-cols-[minmax(0,1fr)]'}`}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className={`flex gap-3 border border-line bg-panel p-3 ${tall ? 'flex-col rounded-[22px]' : 'rounded-xl'}`}>
          <span className={`ui-skeleton shrink-0 ${tall ? 'h-[120px] md:h-[150px]' : 'h-14 w-14'}`} />
          <span className="flex min-w-0 flex-1 flex-col gap-3">
            <span className="ui-skeleton h-4 w-3/4" />
            <span className="ui-skeleton h-3 w-1/2" />
            <span className={`ui-skeleton w-2/5 ${tall ? 'h-8' : 'h-4'}`} />
            {tall && <span className="ui-skeleton h-10 w-full" />}
          </span>
        </div>
      ))}
    </div>
  );
}
/** The list alone, when the filters and the toolbar are there already (PickView). */
export function SkeletonResults() {
  const lang = useLang();
  const { className = '', ...wait } = useSkeletonWait();
  return (
    <div role="status" aria-label={tr(lang, UI.loading)} aria-busy="true" {...wait} className={className.trim()}>
      <ResultShapes />
    </div>
  );
}
/** A category page's shape: the filters on the left (from 1024 px), the chips and the toolbar, the results (catalogue v4.css). */
export function SkeletonCategory() {
  const lang = useLang();
  const { className = '', ...wait } = useSkeletonWait();
  return (
    <div role="status" aria-label={tr(lang, UI.loading)} {...wait} className={`grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[264px_minmax(0,1fr)] xl:grid-cols-[296px_minmax(0,1fr)] xl:gap-7${className}`}>
      <span className="ui-skeleton hidden h-[32rem] rounded-[20px] lg:block" />
      <div className="flex min-w-0 flex-col gap-3">
        <span className="ui-skeleton h-11 rounded-[18px]" />
        <span className="ui-skeleton h-11 rounded-[18px] lg:h-[58px]" />
        <ResultShapes />
      </div>
    </div>
  );
}
/** A product page's hero (product.css): the crumbs, the photo stage, then the name, key specs and price card beside or under it. */
export function SkeletonProduct() {
  const lang = useLang();
  const { className = '', ...wait } = useSkeletonWait();
  return (
    <div role="status" aria-label={tr(lang, UI.loading)} {...wait} className={`flex flex-col gap-[18px] pt-4 md:pt-6${className}`}>
      <span className="ui-skeleton h-5 w-56" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-7 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] min-[1181px]:gap-10">
        <span className="ui-skeleton h-44 rounded-[28px] md:h-80 lg:h-auto lg:min-h-[420px]" />
        <div className="flex flex-col gap-3 md:gap-[18px]">
          <span className="ui-skeleton h-7 w-48 rounded-full" />
          <span className="ui-skeleton h-10 w-4/5 md:h-14" />
          <span className="ui-skeleton h-9 w-full" />
          <span className="ui-skeleton h-72 rounded-[24px]" />
        </div>
      </div>
    </div>
  );
}
/** The deals page's shape (deals.css): the hero, the tabs, the filter bar, the cards. */
export function SkeletonDeals() {
  const lang = useLang();
  const { className = '', ...wait } = useSkeletonWait();
  return (
    <div role="status" aria-label={tr(lang, UI.loading)} {...wait} className={`flex flex-col gap-[18px]${className}`}>
      <span className="ui-skeleton h-64 rounded-[28px] xl:h-48" />
      <span className="ui-skeleton h-11 rounded-full lg:h-24 lg:rounded-[28px]" />
      <span className="ui-skeleton h-[7.5rem] rounded-2xl md:h-16" />
      <span className="ui-skeleton h-[21px] w-72 max-w-full" />
      <div className="grid gap-2.5 md:grid-cols-2 md:gap-3.5 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="ui-skeleton h-72 rounded-[22px] md:h-[26rem]" />
        ))}
      </div>
    </div>
  );
}
export function SkeletonCards({ cards = 2 }: { cards?: number }) {
  const lang = useLang();
  const { className = '', ...wait } = useSkeletonWait();
  return (
    <div role="status" aria-label={tr(lang, UI.loading)} {...wait} className={`flex flex-col gap-3${className}`}>
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="ui-card flex flex-col gap-3 p-3">
          <div className="flex gap-3">
            <span className="ui-skeleton h-14 w-14" />
            <span className="flex flex-1 flex-col gap-2 pt-1">
              <span className="ui-skeleton h-4 w-3/4" />
              <span className="ui-skeleton h-3 w-1/2" />
            </span>
          </div>
          <span className="ui-skeleton h-5 w-24" />
          <span className="ui-skeleton h-3 w-40" />
        </div>
      ))}
    </div>
  );
}
