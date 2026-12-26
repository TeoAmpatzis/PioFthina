import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import type { BaseListing } from '../types';
import { loadData, type CategoryData } from '../lib/data';
import type { CategoryConfig } from '../lib/categories';
import { slotOf } from '../lib/registry';
import { useFilterState } from '../lib/useFilterState';
import { useMedia } from '../lib/useMedia';
import { ErrorState, SkeletonCards, SkeletonRows } from '../ui/states';

import type { LayoutProps } from './catalogue/CategoryLayout';

// The pick code (engine, builder rules, compat chunks) is its own chunk, requested only when `pick=1`: from the
// moment the page mounts (after the first paint), alongside its list.v2.json.
const loadPick = () => import('./PickView');
const PickView = lazy(loadPick) as unknown as ComponentType<LayoutProps<BaseListing>>;
/** The page's body (filters, results): requested when the page mounts, alongside its list file (and by CategoryPage.prefetch). */
export const loadLayout = () => import('./catalogue/CategoryLayout');
const CategoryLayout = lazy(() => loadLayout().then((m) => ({ default: m.CategoryLayout as unknown as ComponentType<LayoutProps<BaseListing>> })));

/** One category page (one tab): source status, filters and the model table. */
export default function CategoryView<L extends BaseListing>({ cfg }: { cfg: CategoryConfig<L> }) {
  const [data, setData] = useState<CategoryData<L> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useFilterState(cfg, data?.latest.listings);

  // "Δοκιμή ξανά" after a failed load: a new attempt re-runs the load (data.ts forgets failed requests).
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    loadData<L>(cfg.id)
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [cfg.id, attempt]);
  // `pick=1` only means something for a builder part; on other categories the page stays normal and the
  // picker chunk is never requested.
  const picking = filters.pick && slotOf(cfg.id) !== null;
  useEffect(() => {
    if (picking) void loadPick().catch(() => {}); // a failure shows when PickView renders (error boundary)
    else void loadLayout().catch(() => {});
  }, [picking]);
  const wide = useMedia('(min-width: 1024px)');

  // A failed load: the translated message and a retry, the technical detail folded (UX-19).
  if (error) {
    return (
      <div className="card">
        <ErrorState
          detail={error}
          onRetry={() => {
            setError(null);
            setAttempt((a) => a + 1);
          }}
        />
      </div>
    );
  }
  // Loading: placeholder rows (UX-21); the sidebar's room is the layout's own.
  const loading = wide ? <SkeletonRows rows={8} /> : <SkeletonCards cards={4} />;
  if (!data) return loading;
  // The body's code was requested with the data, so the placeholder rarely shows (pick mode: its own chunk, which
  // brings the body too, and the page's filtering doesn't run twice).
  const props = {
    cfg,
    data,
    filters,
    setFilters,
  } as unknown as LayoutProps<BaseListing>;
  return (
    <Suspense fallback={loading}>{picking ? <PickView {...props} /> : <CategoryLayout {...props} />}</Suspense>
  );
}

