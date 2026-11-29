// The site's one toast (src/lib/toast.ts), shown by ToastSlot (App.tsx) while a message exists. Announced by the slot's own
// live region, so this one is silent; above the phone bottom bar below 1024 px.
import { X } from 'lucide-react';
import { tr, useLang } from '../lib/i18n';
import { dismissToast, undoToast, useToast } from '../lib/toast';
import { Toast, ToastRegion } from '../ui/overlays';
import { UI } from '../ui/strings';

export default function ToastHost() {
  const toast = useToast();
  const lang = useLang();
  return (
    <ToastRegion className="max-[1023px]:bottom-24" silent>
      {toast && (
        <Toast
          key={toast.id}
          text={tr(lang, toast.text)}
          action={
            <>
              {toast.undo && (
                <button type="button" className="ui-btn ui-btn--secondary tap shrink-0" data-toast-undo onClick={undoToast}>
                  {tr(lang, UI.undo)}
                </button>
              )}
              <button type="button" className="tap shrink-0" onClick={dismissToast} aria-label={tr(lang, UI.close)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          }
        />
      )}
    </ToastRegion>
  );
}
