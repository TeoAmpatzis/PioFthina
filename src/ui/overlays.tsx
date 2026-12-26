import { CircleCheck, Info, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { onBackdrop } from '../lib/backdrop';
import { tr, useLang, type Text } from '../lib/i18n';
import { Button } from './Button';
import { lockScroll } from '../lib/scrollLock';
import { UI } from './strings';
import { closeDialogAfterExit, useLeave } from './useLeave';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Bottom sheet (phones): slides up (transform only), backdrop fades; Esc, backdrop tap and × close it;
 * focus moves in and returns to the opener. `side="right"` makes it the board's right drawer (min(640px, 100%),
 * full height: builder picker, filters). `inline` renders it in place, open, for the catalogue.
 */
export function BottomSheet({
  open,
  title,
  onClose,
  footer,
  side = 'bottom',
  inline = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  side?: 'bottom' | 'right';
  inline?: boolean;
  /** A function gets the animated close, for content that closes the sheet itself (a pick). */
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const drawer = side === 'right';
  const lang = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const { leaving, close } = useLeave(onClose);
  useEffect(() => {
    if (!open || inline) return;
    const opener = document.activeElement as HTMLElement | null;
    const unlock = lockScroll(); // the page behind must not scroll while the sheet is open
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab' || !ref.current) return;
      const els = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!els.length) return;
      const [first, last] = [els[0], els[els.length - 1]];
      const wrapTo = e.shiftKey && document.activeElement === first ? last : !e.shiftKey && document.activeElement === last ? first : null;
      if (wrapTo) {
        e.preventDefault();
        wrapTo.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      unlock();
      opener?.focus();
    };
  }, [open, inline, close]);
  if (!open) return null;
  const panel = (
    <div
      ref={ref}
      role="dialog"
      aria-modal={inline ? undefined : true}
      aria-labelledby={titleId}
      className={`flex flex-col ${drawer ? 'ui-drawer w-[min(640px,100%)]' : 'ui-sheet max-h-[85vh]'} ${
        inline
          ? drawer ? 'h-[28rem]' : ''
          : drawer
            ? `${leaving ? 'ui-leave-drawer pointer-events-none' : 'ui-enter-drawer'} fixed inset-y-0 right-0 z-50`
            : `${leaving ? 'ui-leave-sheet pointer-events-none' : 'ui-enter-sheet'} fixed inset-x-0 bottom-0 z-50`
      }`}
    >
      {!drawer && (
        <div className="flex justify-center pt-2" aria-hidden="true">
          <span className="ui-sheet__handle" />
        </div>
      )}
      <div className={`flex items-center justify-between gap-3 px-4 ${drawer ? 'pt-4 pb-2' : 'py-2'}`}>
        <h2 id={titleId} className="disp text-2xl">
          {title}
        </h2>
        <Button variant="ghost" icon={X} iconOnly onClick={close}>
          {tr(lang, UI.close)}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{typeof children === 'function' ? children(close) : children}</div>
      {footer && <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3 [&>*]:grow">{footer}</div>}
    </div>
  );
  if (inline) return panel;
  return (
    <>
      <div className={`ui-scrim ${leaving ? 'ui-leave-fade pointer-events-none' : 'ui-enter-fade'} fixed inset-0 z-40`} onClick={close} aria-hidden="true" />
      {panel}
    </>
  );
}

/**
 * Dialog on the native <dialog> (showModal: focus trap, Esc, inert page — 0 KB of library). `inline`
 * renders the same box in place, for the catalogue.
 */
export function Dialog({
  open,
  title,
  onClose,
  actions,
  inline = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  actions: ReactNode;
  inline?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d || inline) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus(); // the useful field first, not the Close button
    }
    if (!open && d.open) return closeDialogAfterExit(d, 'ui-enter-pop', 'ui-leave-pop pointer-events-none');
  }, [open, inline]);
  const box = (
    <>
      <h2 id={titleId} className="disp text-2xl">
        {title}
      </h2>
      <div className="mt-2 text-sm text-muted">{children}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">{actions}</div>
    </>
  );
  if (inline) {
    return (
      <div role="dialog" aria-labelledby={titleId} className="ui-dialog w-full max-w-md p-[22px]">
        {box}
      </div>
    );
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // `close` arrives a moment after close(): by then the dialog may be open again, and that one stays.
      onClose={(e) => {
        if (!e.currentTarget.open) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault(); // Esc: the parent sets open=false, then the exit plays and close() follows
        onClose();
      }}
      onClick={(e) => onBackdrop(e, onClose)}
      className="ui-dialog ui-enter-pop w-[min(28rem,calc(100vw-2rem))] p-[22px]"
    >
      {box}
    </dialog>
  );
}

/** A short message after an action (e.g. "Η λίστα αντιγράφηκε"), optionally with Undo. */
export function Toast({ tone = 'info', text, action }: { tone?: 'info' | 'success'; text: string; action?: ReactNode }) {
  const Icon = tone === 'success' ? CircleCheck : Info;
  return (
    <div className="ui-pop ui-enter-toast flex w-full max-w-sm flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <Icon className={`h-5 w-5 shrink-0 ${tone === 'success' ? 'text-success-solid' : 'text-info-solid'}`} aria-hidden="true" />
      <p className="min-w-0 flex-1 basis-40 text-sm text-fg">{text}</p>
      {action}
    </div>
  );
}

/** A toast with a dismiss button, for a region that is already on the page (the compare tray keeps its own, so the message is announced). */
export function DismissibleToast({ text, onClose }: { text: Text; onClose: () => void }) {
  const lang = useLang();
  return (
    <Toast
      text={tr(lang, text)}
      action={
        <button type="button" className="tap shrink-0" onClick={onClose} aria-label={tr(lang, UI.close)}>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      }
    />
  );
}

/** Where toasts appear; screen readers announce them politely. */
export function ToastRegion({ children, className = '', silent = false }: { children: ReactNode; className?: string; silent?: boolean }) {
  return (
    <div {...(silent ? {} : { role: 'status', 'aria-live': 'polite' as const })} className={`pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 [&>*]:pointer-events-auto ${className}`}>
      {children}
    </div>
  );
}

/**
 * Tooltip for extra detail only — never the only place for something the user needs (UX-23). Shows on
 * hover, keyboard focus and tap; Esc hides it.
 */
export function Tooltip({ content, children, open: forced }: { content: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const shown = forced ?? open;
  const wrap = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  // Keep the box inside the screen (8 px margin): it is centred on its trigger, which sits near an edge on phones.
  useLayoutEffect(() => {
    const w = wrap.current;
    const t = tip.current;
    if (!shown || !w || !t) return;
    const r = w.getBoundingClientRect();
    const half = t.offsetWidth / 2;
    const vw = document.documentElement.clientWidth;
    const left = r.left + r.width / 2 - half;
    const right = r.left + r.width / 2 + half;
    setShift(left < 8 ? 8 - left : right > vw - 8 ? vw - 8 - right : 0);
  }, [shown, content]);
  return (
    <span
      ref={wrap}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen((o) => !o)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      <span aria-describedby={id} className="inline-flex">
        {children}
      </span>
      <span
        ref={tip}
        id={id}
        role="tooltip"
        style={{ marginLeft: shift, maxWidth: 'min(16rem, calc(100vw - 1rem))' }}
        className={`ui-tooltip absolute bottom-full left-1/2 z-50 mb-2 w-max -translate-x-1/2 ${shown ? 'ui-enter-pop' : 'sr-only'}`}
      >
        {content}
      </span>
    </span>
  );
}
