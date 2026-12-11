// The site's toast in the entry chunk, as little as possible: the live region (always there, so a message that arrives later
// is announced) and the lazy visual toast, requested only when a message exists.
import { lazy, Suspense } from 'react';
import { tr, useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';

const ToastHost = lazy(() => import('./ToastHost'));

/** `lifted`: a full-width bar is on screen and the toast goes above it: 'bar' = builder summary, price bar or guide bar;
 *  'tray' = only the compare tray: the toast sits just above it (its height is --tray-h, set by CompareTray). */
export function ToastSlot({ lifted = false }: { lifted?: 'bar' | 'tray' | false }) {
  const toast = useToast();
  const lang = useLang();
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {toast && !toast.leaving ? tr(lang, toast.text) : ''}
      </div>
      {toast && (
        <Suspense fallback={null}>
          <ToastHost lifted={lifted} />
        </Suspense>
      )}
    </>
  );
}
