import { useId } from 'react';

export type SparkTone = 'p' | 's' | 'ok' | 'up' | 'muted';

// Stroke colour per tone (tokens only): p/s = board line colours, ok = price down, up = price up.
const TONE: Record<SparkTone, string> = {
  p: 'rgb(var(--p))',
  s: 'rgb(var(--s))',
  ok: 'rgb(var(--success-fg))',
  up: 'rgb(var(--danger-fg))',
  muted: 'rgb(var(--muted))',
};

/** Prices → "x,y x,y" in a w×h box (higher price = higher on screen, 4 units of air top and bottom). */
export function sparkPoints(values: number[], w: number, h: number): string {
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo || 1;
  const last = Math.max(values.length - 1, 1);
  return values.map((v, i) => `${+((i / last) * w).toFixed(1)},${+(h - 4 - ((v - lo) / span) * (h - 8)).toFixed(1)}`).join(' ');
}

/**
 * The board sparkline: a line (optionally over a fading area) in a fixed-size box, so nothing shifts when data
 * arrives. `pts` is a board point string ("0,4 28.6,4 …", in a `box` of 200×48 unless given) or raw prices.
 * `width` may be a CSS length ("100%"): the drawing stretches and the stroke keeps its width. `draw` draws the
 * line in once (only when motion is allowed). With `label` it is an image with that text, else decoration.
 */
export function Sparkline({
  pts,
  box = [200, 48],
  width = 200,
  height = 48,
  tone = 's',
  area = false,
  draw = false,
  label,
  className,
}: {
  pts: string | number[];
  box?: [number, number];
  width?: number | string;
  height?: number | string;
  tone?: SparkTone;
  area?: boolean;
  draw?: boolean;
  label?: string;
  className?: string;
}) {
  const id = useId().replace(/:/g, ''); // React's ":r1:" is not valid inside url(#…)
  const [w, h] = box;
  const points = typeof pts === 'string' ? pts : pts.length > 1 ? sparkPoints(pts, w, h) : '';
  const color = TONE[tone];
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={width}
      height={height}
      preserveAspectRatio="none"
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {points && area && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity=".35" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,${h} ${points} ${w},${h}`} fill={`url(#${id})`} />
        </>
      )}
      {points && draw && (
        <clipPath id={`${id}-c`}>
          <rect className="ui-draw" width={w} height={h} />
        </clipPath>
      )}
      {points && (
        <polyline
          points={points}
          clipPath={draw ? `url(#${id}-c)` : undefined}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
