import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BaseListing } from '../types';
import type { CategoryConfig } from './categories';
import { type Filters } from './data';
import { defaultFilters, knownFilters } from './filtering';
import { FILTER_MARK, decodeFilters, leavePick, parseUrl, writeFiltersToUrl } from './filterUrl';
import { onUrlChange } from './router';

/** Each category's filters when its page was last on screen, for this visit (in memory only: nothing new is stored). */
const last = new Map<string, Filters>();
const marked = (id: string) => (history.state as Record<string, unknown> | null)?.[FILTER_MARK] === id;

/** What a category page opens with: the address's filters, else (a plain link) the ones it had, out of pick mode; an entry the page wrote itself means the defaults. */
export function openingFilters<L extends BaseListing>(cfg: CategoryConfig<L>, params: URLSearchParams | null, own: boolean, was: Filters | undefined): Filters {
  if (params) return decodeFilters(params, cfg);
  return was && !own ? leavePick(was) : defaultFilters(cfg.groups);
}

/**
 * A category's filters, kept in sync with the URL (see filterUrl.ts):
 * - on load, from a shared link or refresh, the URL wins;
 * - every change replaces the URL (no new history entries);
 * - back/forward or a typed URL with parameters restores them;
 * - a link without parameters ("/ram") keeps the category's current filters and writes them back.
 * The filters outlive the page itself (`last`): App drops a category after two others were opened.
 * With the category's `listings` loaded, values that mean nothing here are ignored (`knownFilters`).
 */
export function useFilterState<L extends BaseListing>(cfg: CategoryConfig<L>, listings?: L[]) {
  const [raw, setState] = useState<Filters>(() => {
    const { page, params } = parseUrl();
    return page === cfg.id ? openingFilters(cfg, params, marked(cfg.id), last.get(cfg.id)) : defaultFilters(cfg.groups);
  });
  const filters = useMemo(() => (listings ? knownFilters(raw, cfg, listings) : raw), [raw, cfg, listings]);
  const ref = useRef(filters);
  useLayoutEffect(() => {
    ref.current = filters;
    last.set(cfg.id, filters);
  });
  // Remembered filters on a plain link: the address says them too.
  useEffect(() => {
    if (!parseUrl().params && !marked(cfg.id)) writeFiltersToUrl(cfg, ref.current, cfg.id);
  }, [cfg]);

  useEffect(() => {
    const onNavigate = () => {
      const { page, params } = parseUrl();
      if (page !== cfg.id || location.pathname !== `/${cfg.id}`) return;
      if (params) setState(decodeFilters(params, cfg));
      // Back/forward to an entry this page wrote (numbered pages): a plain address there is the defaults.
      else if (marked(cfg.id)) setState(decodeFilters(new URLSearchParams(), cfg));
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
