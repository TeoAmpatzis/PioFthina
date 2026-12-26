import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BaseListing } from '../types';
import type { CategoryConfig } from './categories';
import { type Filters } from './data';
import { defaultFilters, knownFilters } from './filtering';
import { FILTER_MARK, decodeFilters, leavePick, parseUrl, writeFiltersToUrl } from './filterUrl';
import { onUrlChange } from './router';

/**
 * A category's filters, kept in sync with the URL (see filterUrl.ts):
 * - on load, from a shared link or refresh, the URL wins;
 * - every change replaces the URL (no new history entries);
 * - back/forward or a typed URL with parameters restores them;
 * - a link without parameters ("/ram") keeps the category's current filters and writes them back.
 * With the category's `listings` loaded, values that mean nothing here are ignored (`knownFilters`).
 */
export function useFilterState<L extends BaseListing>(cfg: CategoryConfig<L>, listings?: L[]) {
  const [raw, setState] = useState<Filters>(() => {
    const { page, params } = parseUrl();
    return page === cfg.id && params ? decodeFilters(params, cfg) : defaultFilters(cfg.groups);
  });
  const filters = useMemo(() => (listings ? knownFilters(raw, cfg, listings) : raw), [raw, cfg, listings]);
  const ref = useRef(filters);
  useLayoutEffect(() => {
    ref.current = filters;
  });

  useEffect(() => {
    const onNavigate = () => {
      const { page, params } = parseUrl();
      if (page !== cfg.id || location.pathname !== `/${cfg.id}`) return;
      if (params) setState(decodeFilters(params, cfg));
      // Back/forward to an entry this page wrote (numbered pages): a plain address there is the defaults.
      else if ((history.state as Record<string, unknown> | null)?.[FILTER_MARK] === cfg.id) setState(decodeFilters(new URLSearchParams(), cfg));
      else {
        // A plain link never opens pick mode: it ends it, keeping the other filters.
        const plain = leavePick(ref.current);
        if (plain !== ref.current) setState(plain);
        writeFiltersToUrl(cfg, plain, cfg.id);
      }
    };
    // Back/forward and in-site navigation (router); filter changes themselves don't notify.
    return onUrlChange(onNavigate);
  }, [cfg]);

  const setFilters = useCallback(
    /** `push`: a new history entry (a page change), so Back returns to the page before. */
    (next: Filters, push = false) => {
      // Any change other than the page itself starts again at page 1 (the old page may not exist).
      const { page: _old, ...was } = ref.current;
      const { page: _new, ...now } = next;
      const f = JSON.stringify(was) === JSON.stringify(now) ? next : { ...next, page: 1 };
      setState(f);
      writeFiltersToUrl(cfg, f, cfg.id, push);
    },
    [cfg],
  );
  return [filters, setFilters] as const;
}
