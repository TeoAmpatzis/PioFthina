// The site's one toast (src/lib/toast.ts), shown by ToastSlot (App.tsx) while a message exists. Announced by the slot's own
// live region, so this one is silent. It never takes the focus; the time stops while the keyboard focus is in it (not the pointer);
// Ctrl/Cmd+Z undoes it from anywhere outside a text field (the toast sits last in the page, a long way from a Tab).
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { tr, useLang } from '../lib/i18n';
import { dismissToast, holdToast, isTyping, releaseToast, undoToast, useToast } from '../lib/toast';
import { Toast, ToastRegion } from '../ui/overlays';
import { UI } from '../ui/strings';

export default function ToastHost({ lifted = false }: { lifted?: 'bar' | 'tray' | false }) {
  const toast = useToast();
  const lang = useLang();
  const hasUndo = !!toast?.undo;
  useEffect(() => {
    if (!hasUndo) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !isTyping(e.target)) {
        e.preventDefault();
        undoToast();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasUndo]);
  return (
    <ToastRegion className={lifted === 'bar' ? 'bottom-40' : lifted === 'tray' ? 'bottom-[calc(var(--tray-h,57px)+8px)]' : 'max-[1023px]:bottom-24'} silent>
      {toast && (
        <div key={toast.id} onFocus={holdToast} onBlur={releaseToast} className={`w-full max-w-sm ${toast.leaving ? 'ui-leave-toast' : ''}`}>
          <Toast
            text={tr(lang, toast.text)}
            action={
              <span className="ml-auto flex items-center gap-3">
                {toast.undo && (
                  <button type="button" className="ui-btn ui-btn--secondary tap shrink-0" data-toast-undo onClick={undoToast}>
                    {tr(lang, UI.undo)}
                  </button>
                )}
                <button type="button" className="tap shrink-0" onClick={dismissToast} aria-label={tr(lang, UI.close)}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            }
          />
        </div>
      )}
    </ToastRegion>
  );
}
