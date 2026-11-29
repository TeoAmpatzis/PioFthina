import './mailArt.css';

/** Decorative envelope on a gradient tile (contact page, mail sections). The accessible name always lives on the link or heading next to it. */
export function MailArt({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span className={`mail-art mail-art--${size} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 48 48" focusable="false">
        <rect className="mail-paper" x="11" y="8" width="26" height="22" rx="3" />
        <path className="mail-paper-line" d="M16 15h16M16 20h10" />
        <rect className="mail-body" x="6" y="16" width="36" height="25" rx="5" />
        <path className="mail-flap" d="M9 20.5 24 32l15-11.5" />
        <path className="mail-spark" d="M40 4l1.6 4 4 1.6-4 1.6L40 15l-1.6-3.8-4-1.6 4-1.6z" />
      </svg>
    </span>
  );
}
