// The site's toast in the entry chunk, as little as possible: the live region (always there, so a message that arrives later
// is announced) and the lazy visual toast, requested only when a message exists.
import { lazy, Suspense } from 'react';
import { tr, useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';

const ToastHost = lazy(() => import('./ToastHost'));

export function ToastSlot() {
  const toast = useToast();
  const lang = useLang();
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {toast ? tr(lang, toast.text) : ''}
      </div>
      {toast && (
        <Suspense fallback={null}>
          <ToastHost />
        </Suspense>
      )}
    </>
  );
}
