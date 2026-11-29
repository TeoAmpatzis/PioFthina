// The site's toast in the entry chunk, as little as possible: the live region (always there, so a message that arrives later
// is announced) and the lazy visual toast, requested only when a message exists.
import { lazy, Suspense } from 'react';
import { tr, useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';

const ToastHost = lazy(() => import('./ToastHost'));

/** `lifted`: a full-width bar (compare tray, builder summary, price bar, guide bar) is on screen: the toast goes above it. */
export function ToastSlot({ lifted = false }: { lifted?: boolean }) {
  const toast = useToast();
  const lang = useLang();
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {toast ? tr(lang, toast.text) : ''}
      </div>
      {toast && (
        <Suspense fallback={null}>
          <ToastHost lifted={lifted} />
        </Suspense>
      )}
    </>
  );
}
