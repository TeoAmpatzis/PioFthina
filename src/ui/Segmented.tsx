import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface ChoiceOption<T extends string> {
  v: T;
  label: ReactNode;
  /** Pill tabs only: a count after the label («Όλες 1.101»). */
  n?: ReactNode;
}

interface ChoiceProps<T extends string> {
  /** Accessible name of the group («Φίλτρο κατηγορίας», «Θέμα»). */
  label: string;
  value: T;
  options: ChoiceOption<T>[];
  onChange: (v: T) => void;
  className?: string;
  /** `Segmented` only: no `ui-seg` classes, the caller styles the group and its buttons (the home form's tiles). */
  bare?: boolean;
}

/**
 * Pick one of a few values. `PillTabs` = the board's 42px pills that filter a list below them (deal categories);
 * `Segmented` = equal options in a well (mode toggle, language, theme, minimum drop). Both are a group of
 * aria-pressed buttons (as on the boards): they filter what is shown, they are not tab panels.
 * `Segmented` is a radio group instead (one value of a setting): roving tabindex, arrows move and select.
 */
function Choice<T extends string>({ label, value, options, onChange, className = '', bare, kind }: ChoiceProps<T> & { kind: 'tabs' | 'seg' }) {
  const tabs = kind === 'tabs';
  const box = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.v === value);
    const next = options[(i + step + options.length) % options.length];
    onChange(next.v);
    box.current?.querySelectorAll<HTMLElement>('[role=radio]')[options.indexOf(next)]?.focus();
  };
  return (
    <div
      ref={box}
      role={tabs ? 'group' : 'radiogroup'}
      aria-label={label}
      onKeyDown={tabs ? undefined : onKey}
      className={bare ? className : `${tabs ? 'ui-tabs' : 'ui-seg'} ${className}`}
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          {...(tabs ? { 'aria-pressed': o.v === value } : { role: 'radio', 'aria-checked': o.v === value, tabIndex: o.v === value ? 0 : -1 })}
          onClick={() => onChange(o.v)}
          className={tabs ? 'ui-tab' : bare ? undefined : 'ui-seg__opt'}
        >
          {o.label}
          {tabs && o.n != null && <span className="ui-tab__n">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

export const PillTabs = <T extends string>(p: ChoiceProps<T>) => <Choice {...p} kind="tabs" />;
export const Segmented = <T extends string>(p: ChoiceProps<T>) => <Choice {...p} kind="seg" />;
