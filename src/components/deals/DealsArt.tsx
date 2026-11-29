/** Decorative price tag with a falling line, top right of the deals head. Tokens only; moves (transform) when the head is hovered. */
export function DealsArt() {
  return (
    <svg className="deals-art" viewBox="0 0 220 130" aria-hidden="true" focusable="false">
      <path className="deals-art-line" d="M8 28 38 44 66 36 100 70 128 62 160 100 196 108" />
      <circle className="deals-art-dot" cx="196" cy="108" r="6" />
      <g className="deals-art-tag">
        <path className="deals-art-tagbody" d="M90 8H146Q154 8 154 16V56L118 92 82 56V16Q82 8 90 8Z" />
        <circle className="deals-art-hole" cx="118" cy="24" r="5" />
        <path className="deals-art-arrow" d="M118 38v26m-9-9 9 9 9-9" />
      </g>
    </svg>
  );
}
