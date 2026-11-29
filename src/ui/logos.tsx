// The PioFthina logo (owner's brand sheet of 2026-11-29, local/design/brand/new-logo-sheet.png): a rounded swoosh «P»
// (the symbol) in the orange → coral → pink gradient, and the word "PioFthina" with «Pio» in the text colour and
// «Fthina» in the gradient. The symbol is traced from the sheet (potrace); the word is Plus Jakarta Sans (SIL OFL)
// weight 740 turned once into outlines (no font file is shipped; 200 units per em, tracking -0.008 em, round i dots as
// on the sheet). The gradient is the sheet's own palette, not the UI's --brand-grad tokens (#FF6A2B → #FF3D7F).
import { useId } from 'react';

/** The sheet's palette: the gradient's three stops, the light page and the dark ink. */
export const BRAND = { orange: '#FF8A00', coral: '#FF4D6D', pink: '#E91E63', cream: '#FFF8F0', ink: '#1A1210' };

/** 58 × 58 viewBox, the symbol (57.7 × 48) centred in it. `grad` = the gradient line in the symbol's own box. */
export const SYMBOL = {
  box: '0 0 58 58',
  d: 'M2.4,52.8C1.2,52.3 .3,51.1 .3,49.8C.3,49.2 3.9,35.2 4.4,33.8C6.4,28.4 10,24.6 14.9,22.5C18,21.1 19.2,21 27.6,21L33.7,21L34.1,21.2C35.9,22.2 35.1,24.2 32.5,25.1C26.4,27.4 23,31.1 19.9,38.9C17.8,44.2 16.2,46.7 13.6,49C10.3,51.9 4.8,53.8 2.4,52.8ZM23.8,41C23.6,40.8 24.6,38.2 25.6,36.2C27.9,31.6 32.5,28.3 36.6,28.3C42.1,28.3 45.3,22.1 41.7,18.5C40.1,17 40.5,17 27,17C16.1,17 15.7,17 15.1,16.8C9.5,15.1 13.8,6.4 20.9,5.1C22,4.9 41.1,4.9 42.9,5.1C48.8,5.8 53.4,9 56,14.1C61.9,25.6 53.5,39.7 40,41C38.9,41.1 24,41.1 23.8,41Z',
  grad: { x1: 0.29, y1: 0.15, x2: 0.91, y2: 0.48 },
};

// Outlines of "PioFthina", baseline at y = 0, cap height 149. `box` is as tall as the symbol and placed like the sheet's
// lockup (symbol top 246 above the baseline), so the two svgs line up with a plain items-center.
export const WORD = {
  box: '14 -246 878 388',
  pio: 'M14 0V-149H70Q85 -149 97 -144Q109 -138 116 -128Q122 -117 122 -102Q122 -87 116 -76Q109 -66 97 -60Q85 -55 70 -55H43V0ZM43 -80H70Q78 -80 83 -83Q88 -85 91 -90Q94 -95 94 -102Q94 -108 91 -113Q88 -118 83 -121Q78 -124 70 -124H43ZM140 0V-109H167V0ZM138 -135a15 15 0 1 0 31 0a15 15 0 1 0 -31 0ZM243 2Q227 2 213 -5Q200 -12 192 -25Q185 -38 185 -54Q185 -71 192 -84Q200 -97 213 -104Q227 -111 243 -111Q259 -111 272 -104Q285 -97 293 -84Q300 -71 300 -54Q300 -38 293 -25Q285 -12 272 -5Q259 2 243 2ZM243 -23Q251 -23 258 -27Q264 -31 268 -38Q272 -45 272 -54Q272 -64 268 -71Q264 -78 258 -82Q251 -86 243 -86Q234 -86 227 -82Q221 -78 217 -71Q213 -64 213 -54Q213 -45 217 -38Q221 -31 227 -27Q234 -23 243 -23Z',
  fthina: 'M320 0V-149H421V-124H349V-84H411V-59H349V0ZM484 1Q465 1 455 -9Q444 -20 444 -38V-85H426V-109H427Q436 -109 440 -113Q444 -117 444 -126V-134H472V-109H498V-85H472V-40Q472 -34 474 -31Q476 -27 480 -25Q484 -23 491 -23Q492 -23 494 -23Q496 -23 498 -24V0Q495 0 491 1Q487 1 484 1ZM515 0V-151H543V-87L539 -92Q543 -102 552 -106Q560 -111 572 -111Q584 -111 593 -106Q603 -101 608 -92Q613 -82 613 -70V0H585V-64Q585 -71 583 -76Q580 -81 575 -83Q570 -86 564 -86Q558 -86 553 -83Q548 -81 545 -76Q543 -71 543 -64V0ZM632 0V-109H660V0ZM631 -135a15 15 0 1 0 31 0a15 15 0 1 0 -31 0ZM682 0V-109H708V-87L706 -92Q710 -102 718 -106Q727 -111 739 -111Q751 -111 760 -106Q769 -101 775 -92Q780 -82 780 -70V0H752V-64Q752 -71 749 -76Q747 -81 742 -83Q737 -86 731 -86Q725 -86 720 -83Q715 -81 712 -76Q710 -71 710 -64V0ZM833 2Q821 2 813 -1Q804 -5 799 -12Q795 -19 795 -29Q795 -38 799 -45Q803 -52 812 -57Q820 -62 833 -64L868 -69V-49L838 -44Q831 -42 827 -39Q824 -36 824 -30Q824 -25 828 -21Q832 -18 838 -18Q846 -18 852 -22Q858 -25 861 -31Q864 -37 864 -44V-72Q864 -79 859 -83Q854 -88 845 -88Q837 -88 831 -83Q824 -79 821 -72L799 -82Q802 -91 809 -98Q816 -104 826 -108Q835 -111 846 -111Q860 -111 870 -106Q881 -101 886 -93Q892 -84 892 -72V0H866V-18L872 -19Q868 -12 862 -7Q856 -2 849 0Q842 2 833 2Z',
};

/** The lockup in em of the font size (cap height 0.63 em): symbol box, gap, word box. Total 6.08 em. */
export const MARK = { symbol: 1.98, gap: 0.39, wordW: 3.71, wordH: 1.64 };

const stops = [BRAND.orange, BRAND.coral, BRAND.pink].map((c, i) => <stop key={c} offset={i / 2} stopColor={c} />);

/** The symbol; `size` is a number (px) or any CSS length (the wordmark gives it in em). */
export function BrandMark({ size, className = '', title }: { size: number | string; className?: string; title?: string }) {
  const id = useId(); // one gradient id per instance: a hidden copy (phone/desktop header) must not take the visible one's gradient
  return (
    <svg viewBox={SYMBOL.box} width={size} height={size} className={`shrink-0 ${className}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <linearGradient id={id} {...SYMBOL.grad}>
        {stops}
      </linearGradient>
      <path d={SYMBOL.d} fill={`url(#${id})`} />
    </svg>
  );
}

/** The name alone, at the font-size `className` sets: «Pio» in the text colour, «Fthina» in the gradient. */
export function WordOnly({ className = '' }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox={WORD.box} width={`${MARK.wordW}em`} height={`${MARK.wordH}em`} className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <linearGradient id={id}>{stops}</linearGradient>
      <path d={WORD.pio} fill="currentColor" />
      <path d={WORD.fthina} fill={`url(#${id})`} />
    </svg>
  );
}

/** The wordmark (sheet lockup; the header sets 21 px: symbol box 42 px, word 78 px wide), in the size (font-size) and colour `className` sets. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span role="img" aria-label="PioFthina" className={`inline-flex items-center whitespace-nowrap leading-none ${className}`} style={{ gap: `${MARK.gap}em` }}>
      <BrandMark size={`${MARK.symbol}em`} />
      <WordOnly />
    </span>
  );
}

/** The symbol as a stand-alone SVG string (brand files): the gradient, or one colour `fill` (monochrome); `size` sets width and height. */
export function symbolSvg(size?: number, fill?: string): string {
  const g = SYMBOL.grad;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL.box}"${size ? ` width="${size}" height="${size}"` : ''}>` +
    (fill
      ? ''
      : `<linearGradient id="g" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}"><stop stop-color="${BRAND.orange}"/><stop offset=".5" stop-color="${BRAND.coral}"/><stop offset="1" stop-color="${BRAND.pink}"/></linearGradient>`) +
    `<path d="${SYMBOL.d}" fill="${fill ?? 'url(#g)'}"/></svg>`
  );
}

/** Stand-alone favicon SVG (as on the sheet): the gradient symbol on a dark rounded tile, the same in light and dark tabs. */
export function faviconSvg(): string {
  return symbolSvg()
    .replace('<path', `<rect width="58" height="58" rx="13" fill="${BRAND.ink}"/><path transform="translate(4.6 4.6) scale(.84)"`);
}
