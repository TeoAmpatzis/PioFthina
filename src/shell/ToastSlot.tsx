// The site's toast in the entry chunk, as little as possible: the live region (always there, so a message that arrives later
// is announced) and the visual toast's own chunk, requested when a message exists or is about to (`preloadToast`).
// Not React.lazy: its Suspense fallback holds the first toast back by some 300 ms even when the chunk is already there.
import { useEffect, useState } from 'react';
import { tr, useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';

let load: Promise<typeof import('./ToastHost')> | undefined;
/** A failed request is forgotten, so the next message asks again. */
export const preloadToast = () =>
  (load ??= import('./ToastHost').catch((e) => {
    load = undefined;
    throw e;
  }));

/** `lifted`: a full-width bar is on screen and the toast goes above it: 'bar' = builder summary, price bar or guide bar;
 *  'tray' = only the compare tray: the toast sits just above it (its height is --tray-h, set by CompareTray). */
export function ToastSlot({ lifted = false }: { lifted?: 'bar' | 'tray' | false }) {
  const toast = useToast();
  const lang = useLang();
  const [Host, setHost] = useState<Awaited<ReturnType<typeof preloadToast>>['default'] | null>(null);
  useEffect(() => {
    if (toast && !Host) void preloadToast().then((m) => setHost(() => m.default), () => {});
  }, [toast, Host]);
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {toast && !toast.leaving ? tr(lang, toast.text) : ''}
      </div>
      {toast && Host && <Host lifted={lifted} />}
    </>
  );
}
