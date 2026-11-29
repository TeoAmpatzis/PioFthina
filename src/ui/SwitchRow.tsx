import type { ReactNode } from 'react';

/** The board's switch with its label (`ui-switch-row`): one role="switch" button; the caller's class sets spacing and size. */
export function SwitchRow({ label, on, onChange, className = '' }: { label: ReactNode; on: boolean; onChange: (v: boolean) => void; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`ui-switch-row ${className}`} onClick={() => onChange(!on)}>
      <span className="ui-switch" data-on={on} aria-hidden="true" />
      {label}
    </button>
  );
}
