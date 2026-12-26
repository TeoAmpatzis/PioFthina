import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HeroPc } from './art';

export type HeroPart = {
  label: string;
  name: string;
  price?: string;
  /** A short line under the price (a space keeps its room while loading). */
  note?: string;
  /** Absolute position inside the stage, e.g. `{ left: 0, top: 30 }`; `animationDelay` staggers the float. */
  pos: CSSProperties;
  icon?: ReactNode;
};

export type HeroCard = { label: string; price: string; cta: ReactNode; href?: string; note?: ReactNode };

type Link = { d: string; side: 'from' | 'to' };

/**
 * The drawing's dashed traces end at fixed points of the PC, but the tags sit at the column's edges, so the traces
 * stopped short of them. This measures each trace's end and its tag (the nth path of `.flow` belongs to the nth tag)
 * and returns the last leg, ending 14 px inside the tag (under it), so the tag's 12 px float never opens a gap.
 */
function useLinks(stage: React.RefObject<HTMLDivElement | null>, key: string): Link[] {
  const [links, setLinks] = useState<Link[]>([]);
  useLayoutEffect(() => {
    const root = stage.current;
    if (!root) return;
    const measure = () => {
      const box = root.getBoundingClientRect();
      const k = root.offsetWidth ? box.width / root.offsetWidth : 1; // CSS zoom on the stage (narrow pages)
      const svg = root.querySelector<SVGSVGElement>('.pcstage-art svg');
      const paths = root.querySelectorAll<SVGPathElement>('.pcstage-art .flow path');
      const tags = root.querySelectorAll<HTMLElement>('.pcstage-tag');
      if (!svg || !box.width) return;
      const s = svg.getBoundingClientRect();
      const next: Link[] = [];
      paths.forEach((path, i) => {
        const tag = tags[i];
        if (!tag) return;
        const end = path.getPointAtLength(path.getTotalLength());
        const ex = (s.left - box.left + (end.x * s.width) / 520) / k;
        const ey = (s.top - box.top + (end.y * s.height) / 600) / k;
        const above = ey > tag.offsetTop + tag.offsetHeight / 2;
        const x = Math.min(Math.max(ex, tag.offsetLeft + 24), tag.offsetLeft + tag.offsetWidth - 24);
        const y = above ? tag.offsetTop + tag.offsetHeight - 14 : tag.offsetTop + 14;
        next.push({ d: `M${ex} ${ey}L${x} ${y}`, side: end.x < 260 ? 'from' : 'to' });
      });
      setLinks(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [stage, key]);
  return links;
}

/** The home hero's right-hand stage: the PC, four floating part tags and the price card. Presentational, text via props. */
export function HeroStage({ parts, card, ariaLabel }: { parts: HeroPart[]; card: HeroCard; ariaLabel?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const links = useLinks(stage, parts.map((t) => t.label).join());
  return (
    <div ref={stage} className="pcstage" role="group" aria-label={ariaLabel} style={{ position: 'relative', height: 800, minWidth: 0 }}>
      {/* The drawing and its glow: the one part a narrow page zooms (home.css), so the tags keep their text size. */}
      <div className="pcstage-art">
        <div
          aria-hidden="true"
          className="pulse"
          style={{
            position: 'absolute', left: '50%', top: '50%', width: 560, height: 560, margin: '-290px 0 0 -280px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgb(var(--blob-p) / var(--blob-p-a)) 0%, transparent 65%)',
          }}
        />
        <HeroPc />
      </div>
      <svg aria-hidden="true" className="pcstage-links" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }}>
        {links.map((l, i) => (
          <path key={i} d={l.d} fill="none" strokeWidth="2" className="flow" stroke={`rgb(var(--brand-grad-${l.side}))`} />
        ))}
      </svg>
      {parts.map((t) => (
        <div
          key={t.label}
          className="pcstage-tag float ui-glass-strong"
          style={{
            position: 'absolute', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px 10px 10px', borderRadius: 16, width: 250,
            backdropFilter: 'blur(14px)', boxShadow: '0 16px 40px -18px rgba(0,0,0,.55)', ...t.pos,
          }}
        >
          <span
            aria-hidden="true"
            className="pcstage-ico"
            style={{
              flex: 'none', width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center',
              background: 'linear-gradient(110deg, rgb(var(--brand-grad-from)), rgb(var(--brand-grad-to)))', color: 'rgb(var(--on-brand))',
            }}
          >
            {t.icon}
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, lineHeight: 1.25 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'rgb(var(--muted))' }}>{t.label}</span>
            <span title={t.name.trim() || undefined} style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</span>
            {t.price && <span className="num" style={{ fontSize: 15, fontWeight: 800, color: 'rgb(var(--p-text))' }}>{t.price}</span>}
            {t.note && <span style={{ fontSize: 12, color: 'rgb(var(--muted))', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.note}</span>}
          </span>
        </div>
      ))}
      <div
        className="pcstage-card"
        style={{
          position: 'absolute', left: '50%', bottom: 0, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 16,
          padding: '14px 16px 14px 22px', borderRadius: 22, background: 'rgb(var(--fg))', color: 'rgb(var(--page))', boxShadow: '0 24px 60px -24px rgb(var(--p-glow) / var(--p-glow-a))', whiteSpace: 'nowrap',
        }}
      >
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
          <span style={{ fontSize: 13, fontWeight: 700, opacity: 0.75 }}>{card.label}</span>
          <span className="disp num" style={{ fontSize: 34, fontWeight: 850 }}>{card.price}</span>
        </span>
        {card.note}
        <a
          href={card.href}
          className="ui-cta ui-grad"
          style={{ height: 48, padding: '0 18px', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}
        >
          {card.cta}
        </a>
      </div>
    </div>
  );
}
