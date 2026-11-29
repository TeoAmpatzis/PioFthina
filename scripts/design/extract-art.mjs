// One-off, local: reads the design boards (local/design/canvas-src, gitignored) and writes src/ui/art.tsx.
// Run: node scripts/design/extract-art.mjs   (rerun only when the boards change; the output is committed)
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const DIR = 'local/design/canvas-src/project/';
const lines = (file) => readFileSync(DIR + file, 'utf8').split(/\r?\n/);
const slice = (L, a, b, must) => {
  const s = L.slice(a - 1, b).join('\n');
  if (!s.includes(must)) throw new Error(`lines ${a}-${b} do not contain ${must}`);
  return s;
};
const main = lines('Main.dc.html');
const pages = lines('Pages.dc.html');

// ---- (a) category art: run the board's own helper code, keep only the result
const prelude = slice(main, 575, 576, 'const PAL').replace(/^\s*const PAL/m, 'var PAL').replace(/^\s*const rgba/m, 'var rgba');
const artCode = slice(main, 603, 622, 'const ART');
const evalArt = (code) => vm.runInNewContext(`${prelude}\n${code.replace(/\bconst ART\b/, 'var ART')};ART`);
const ART = evalArt(artCode);
const WHITE_CODE = artCode.replace("body = '#2A1C18', body2 = '#3B2A24'", "body = '#E9E1DA', body2 = '#CFC3BA'");
if (WHITE_CODE === artCode) throw new Error('body colours not found');
const GPU_WHITE = evalArt(WHITE_CODE).gpu; // Product.dc.html:385 gpuArt(true): same shapes, light body
const KEYS = ['gpu', 'cpu', 'mobo', 'ram', 'storage', 'psu', 'case', 'fan', 'cooler', 'monitor', 'mouse', 'headphones', 'mousepad'];
if (Object.keys(ART).sort().join() !== [...KEYS].sort().join()) throw new Error('category keys changed');
const tuples = (arr) => arr.map((s) => `[${[s.d, s.f, s.s, s.w].map((v) => JSON.stringify(v)).join(', ')}]`).join(',\n    ');
const total = KEYS.reduce((n, k) => n + ART[k].length, 0);
if (total !== 86) throw new Error(`expected 86 shapes, got ${total}`);
if (GPU_WHITE.length !== ART.gpu.length) throw new Error('white gpu shape count differs');

// ---- (b)(c)(d) static markup -> JSX
const VARS = {
  caseTop: 'var(--pc-case-top)', caseSide: 'var(--pc-case-side)', caseIn: 'var(--pc-case-in)', caseIn2: 'var(--pc-case-in2)',
  caseLine: 'var(--pc-case-line)', board: 'var(--pc-board)', boardLine: 'var(--pc-board-line)', gpu: 'var(--pc-gpu)',
  blade: 'var(--pc-blade)', shadow: 'var(--pc-shadow)', glassLine: 'rgb(var(--glass-line) / var(--glass-line-a))', trace: 'var(--pc-trace)', h: 'rgb(var(--h))',
  p: 'rgb(var(--brand-grad-from))', s: 'rgb(var(--brand-grad-to))', onP: 'rgb(var(--on-brand))',
};
// Error-art colours are hard-coded hex on the (dark) board; map each to a role so they follow the theme.
// Anything else throws: add a role here (or to FIXED if it is the same in both themes) when the board adds one.
const HEX_ROLE = {
  '#1C1311': 'rgb(var(--panel))', '#33251F': 'rgb(var(--line))', '#120B09': 'rgb(var(--page))', '#2A1E1A': 'rgb(var(--line) / .6)',
  '#4A372F': 'rgb(var(--edge-hover))', '#B8A69C': 'rgb(var(--muted))', '#3B2A24': 'var(--pc-case-top)', '#CFC3BA': 'var(--pc-blade)',
  '#FF6A2B': 'rgb(var(--brand-grad-from))', '#FF3D7F': 'rgb(var(--brand-grad-to))', '#FFC24B': 'rgb(var(--h))',
  '#FF8A55': 'rgb(var(--accent))', '#1A0F0B': 'rgb(var(--on-brand))',
  'rgba(18,11,9,.6)': 'rgb(var(--page) / .6)',
};
const FIXED = new Set(['#FFFFFF']); // same in both themes (the hero's glass sheen)
const mapColour = (v) => {
  if (v.includes('url(#')) return v;
  return v.replace(/rgba\([^)]*\)|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}/g, (m) => {
    const k = m.startsWith('#') ? m.toUpperCase() : m;
    if (HEX_ROLE[k]) return HEX_ROLE[k];
    if (FIXED.has(k)) return m;
    throw new Error(`unmapped colour ${m}: add it to HEX_ROLE in extract-art.mjs`);
  });
};
const usedVars = new Set();
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
function attr(name, value) {
  if (name === 'class') name = 'className';
  else if (!name.startsWith('aria-') && !name.startsWith('data-')) name = camel(name);
  if (name === 'style') {
    const o = value.split(';').map((x) => x.trim()).filter(Boolean).map((x) => {
      const i = x.indexOf(':');
      return `${camel(x.slice(0, i).trim())}: ${JSON.stringify(x.slice(i + 1).trim())}`;
    });
    return `style={{ ${o.join(', ')} }}`;
  }
  value = value.replace(/var\(--(\w+)\)/g, (m, v) => {
    if (!VARS[v]) throw new Error(`unmapped css var --${v}`);
    return VARS[v];
  });
  value = mapColour(value);
  for (const m of value.matchAll(/var\((--[\w-]+)\)/g)) usedVars.add(m[1]);
  if (name === 'id') return `id={\`\${u}-${value}\`}`;
  if (value.includes('url(#')) return `${name}={\`${value.replace(/url\(#/g, 'url(#${u}-')}\`}`;
  return `${name}="${value}"`;
}
function jsx(html) {
  if (html.includes('{{')) throw new Error('template leftover');
  let out = html.replace(/<(\w+)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*>/g, (_, tag, attrs) => {
    const a = [...attrs.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] ?? '']);
    return `<${tag}${a.map(([n, v]) => ' ' + attr(n, v)).join('')}>`;
  });
  out = out.replace(/<(\w+)([^<>]*)><\/\1>/g, '<$1$2/>');
  // tag balance check
  const st = [];
  for (const m of out.matchAll(/<(\/?)(\w+)[^<>]*?(\/?)>/g)) {
    if (m[3]) continue;
    if (m[1]) { if (st.pop() !== m[2]) throw new Error('unbalanced near ' + m[2]); } else st.push(m[2]);
  }
  if (st.length) throw new Error('unclosed ' + st.join());

  return out;
}
const indent = (s, n) => s.split('\n').map((l) => ' '.repeat(n) + l).join('\n');
const comp = (name, body, ids) =>
  `function ${name}({ className, style, ...props }: SVGProps<SVGSVGElement>) {\n${ids ? '  const u = useId().replace(/:/g, \'\');\n' : ''}  return (\n${indent(body, 4)}\n  );\n}\n`;
// className/style of the board's svg become defaults the caller's className/style merge into.
const withProps = (s) =>
  s.replace(/<svg ([^>]*?)>/, (_, a) => {
    let cn = 'className={className}';
    let st = 'style={style}';
    a = a.replace(/className="([^"]*)"/, (_m, c) => ((cn = `className={cx("${c}", className)}`), ''));
    a = a.replace(/style=\{\{ (.*?) \}\}/, (_m, o) => ((st = `style={{ ${o}, ...style }}`), ''));
    return `<svg ${a.replace(/\s+/g, ' ').trim()} ${cn} ${st} {...props}>`;
  });

const heroSrc = slice(main, 269, 301, '<svg');
const hero = withProps(jsx(heroSrc));
const traces = withProps(jsx(slice(main, 204, 204, 'var(--trace)'))).replace(
  '<svg ',
  '<svg aria-hidden="true" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice" ',
);
const errRanges = [['notfound', 208, 215], ['error', 218, 226], ['offline', 229, 238], ['search', 241, 246]];
const errSize = {};
const errs = errRanges.map(([k, a, b]) => {
  let j = jsx(slice(pages, a, b, '<svg')).replace(/ role="img"| aria-label="[^"]*"/g, '');
  // the board's fixed width/height become the natural size ErrorArt scales from (width 100%, max-width, height auto)
  j = j.replace(/ width="(\d+)" height="(\d+)"/, (_, w, h) => ((errSize[k] = [+w, +h]), ''));
  if (!errSize[k]) throw new Error(`no size on error art ${k}`);
  return [k, withProps(j)];
});

const errFns = errs.map(([k, j]) => comp('Err_' + k, j, j.includes('${u}'))).join('\n');
const errMap = errs.map(([k]) => `  ${k}: [Err_${k}, ${errSize[k][0]}],`).join('\n');

const cat = KEYS.map((k) => `  ${k}: [\n    ${tuples(ART[k])},\n  ],`).join('\n');
const out = `// generated by scripts/design/extract-art.mjs — do not edit
// Sources: local/design/canvas-src/project/Main.dc.html 603-622 (ART, evaluated), 269-301 (hero PC), 204 (traces);
// Pages.dc.html 208-246 (error art). Illustration CSS vars used: ${[...usedVars].sort().join(' ')}
import { useId, type SVGProps } from 'react';

export type ArtCategory = ${KEYS.map((k) => `'${k}'`).join(' | ')};
type Shape = readonly [d: string, fill: string, stroke: string, width: number];

/** Shapes per category, viewBox 0 0 120 120 (static data computed from the board's R/C/blades helpers). */
const ART: Record<ArtCategory, Shape[]> = {
${cat}
};

/** The GPU with a light body, for product photos (board gpuArt(true)). */
const GPU_WHITE: Shape[] = [
    ${tuples(GPU_WHITE)},
];

export const ART_CATEGORIES = Object.keys(ART) as ArtCategory[];

const cx = (...c: (string | undefined)[]) => c.filter(Boolean).join(' ');

type CategoryArtProps = { cat: ArtCategory; size?: number; white?: boolean; label?: string } & Omit<SVGProps<SVGSVGElement>, 'children'>;

/** A category drawing; \`label\` (translated by the caller) makes it an image, else it is decorative. \`size\` is the default width and height. */
export function CategoryArt({ cat, size = 120, white = false, label, width = size, height = size, ...props }: CategoryArtProps) {
  const shapes = white && cat === 'gpu' ? GPU_WHITE : ART[cat];
  return (
    <svg viewBox="0 0 120 120" width={width} height={height} {...props} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      {shapes.map(([d, fill, stroke, w], i) => (
        <path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={w} />
      ))}
    </svg>
  );
}

${comp('HeroPc', hero, true).replace(/^function/, 'export function')}
${comp('CircuitTraces', traces, false).replace(/^function/, 'export function')}
${errFns}
// [drawing, natural width]: the board's size, used as max-width.
const ERR = {
${errMap}
} as const;
export type ErrorArtKind = keyof typeof ERR;

/** The four error-state illustrations; \`label\` (translated by the caller) makes it an image, else it is decorative. */
export function ErrorArt({ kind, label, width, height, style, ...props }: { kind: ErrorArtKind; label?: string } & SVGProps<SVGSVGElement>) {
  const [Art, natural] = ERR[kind];
  const w = width ?? '100%';
  return (
    <Art
      {...props}
      style={{ width: w, maxWidth: width ?? natural, height: height ?? 'auto', ...style }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
`;
writeFileSync('src/ui/art.tsx', out);
console.log(`wrote src/ui/art.tsx: ${total} shapes, css vars: ${[...usedVars].sort().join(' ')}`);
