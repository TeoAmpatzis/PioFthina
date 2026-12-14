import { ArrowDownUp, Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { tr, useLang, type Text } from '../../lib/i18n';
import { useLeave } from '../../ui/useLeave';

export interface SortOption {
  key: string;
  label: Text;
  help?: Text;
}

/**
 * The «all sort orders» menu on wide screens: a small popover under its button (like the sort menus of the big shops)
 * instead of the full-width sheet, which stays for phones. Esc, a click outside or a pick closes it with a short exit.
 */
export default function SortMenu({
  open,
  onOpen,
  onClose,
  title,
  howLabel,
  current,
  currentLabel,
  sorts,
  onPick,
  onKeys,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  title: string;
  howLabel: string;
  current: string;
  currentLabel: string;
  sorts: SortOption[];
  onPick: (key: string) => void;
  onKeys: (e: KeyboardEvent<HTMLElement>) => void;
}) {
  const lang = useLang();
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { leaving, close, cancel } = useLeave(onClose);
  useEffect(() => {
    if (!open) return;
    const rows = wrap.current?.querySelectorAll<HTMLElement>('[role=radio]');
    (wrap.current?.querySelector<HTMLElement>('[role=radio][aria-checked=true]') ?? rows?.[0])?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      button.current?.focus();
    };
    const away = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && close();
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', away);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', away);
    };
  }, [open, close]);
  return (
    <span ref={wrap} className="cv-sortmenu">
      <button
        ref={button}
        type="button"
        className="cv-sort cv-sort--more"
        aria-haspopup="dialog"
        aria-expanded={open && !leaving}
        aria-label={`${title}: ${currentLabel}`}
        onClick={() => (!open ? onOpen() : leaving ? cancel() : close())}
      >
        <ArrowDownUp size={16} aria-hidden="true" />
        <ChevronDown size={14} aria-hidden="true" className="cv-sortmenu__chev" />
      </button>
      {open && (
        <div role="dialog" aria-label={title} className={`cv-sortmenu__pop ui-pop ${leaving ? 'ui-leave-pop pointer-events-none' : 'ui-enter-pop'}`}>
          <div className="cv-sortmenu__title">{title}</div>
          <div
            role="radiogroup"
            aria-label={title}
            onKeyDown={(e) => {
              onKeys(e);
              e.stopPropagation(); // the toolbar's own sort chips are a radio group around this menu: its arrows must not pick
            }}
          >
            {sorts.map((s, i) => (
              <button
                key={s.key}
                type="button"
                role="radio"
                aria-checked={current === s.key}
                tabIndex={current === s.key || (i === 0 && !sorts.some((x) => x.key === current)) ? 0 : -1}
                className="cv-sortmenu__row"
                onClick={() => {
                  onPick(s.key);
                  close();
                  button.current?.focus();
                }}
              >
                <span>
                  <strong>{tr(lang, s.label)}</strong>
                  {s.help && <small>{tr(lang, s.help)}</small>}
                </span>
                {current === s.key && <Check size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
          <a className="cv-sortmenu__how" href="/how-prices#ranking" onClick={close}>
            {howLabel}
          </a>
        </div>
      )}
    </span>
  );
}
