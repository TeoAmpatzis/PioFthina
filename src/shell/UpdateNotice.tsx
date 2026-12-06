// "New version available" (src/lib/updates.ts): a small card under the header with Update now and ×. Its own chunk and its own
// React root, so it costs the first load nothing and never touches the page's layout, toasts or bars. It changes nothing until
// the button is pressed (then the page reloads to the live build).
import { RefreshCw, X } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import { tr, useLang, type Text } from '../lib/i18n';
import { dismissUpdate, startUpdateChecks, useUpdateAvailable } from '../lib/updates';
import { UI } from '../ui/strings';

const TEXT = {
  title: { el: 'Νέα έκδοση διαθέσιμη', en: 'New version available' },
  sub: { el: 'Ανανέωσε για να δεις τις τελευταίες τιμές και βελτιώσεις.', en: 'Refresh to get the latest prices and improvements.' },
  now: { el: 'Ενημέρωση τώρα', en: 'Update now' },
} satisfies Record<string, Text>;

function UpdateNotice() {
  const lang = useLang();
  const available = useUpdateAvailable();
  if (!available) return null;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[72px] z-50 flex justify-center px-4 min-[1024px]:justify-end" data-update-notice>
      <div className="ui-pop ui-enter-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 px-4 py-3">
        <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-info-solid" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">{tr(lang, TEXT.title)}</p>
          <p className="mt-0.5 text-xs text-muted">{tr(lang, TEXT.sub)}</p>
          <button type="button" className="ui-btn ui-btn--primary tap mt-2" data-update-now onClick={() => location.reload()}>
            {tr(lang, TEXT.now)}
          </button>
        </div>
        <button type="button" className="tap shrink-0" onClick={dismissUpdate} aria-label={tr(lang, UI.close)} data-update-dismiss>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

let started = false;
export function initUpdates() {
  if (started) return;
  started = true;
  const host = document.createElement('div');
  document.body.appendChild(host);
  createRoot(host).render(<UpdateNotice />);
  startUpdateChecks();
}
