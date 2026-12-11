// A Latin query typed with the keyboard on its Greek layout («ρτχ 5060» for «rtx 5060»): the search page offers the Latin
// reading when the Greek text finds nothing (V4 Search board, view «typo»). Pure.

/** The Greek key of each Latin key of the standard Greek layout, read the other way (accents are dropped first). */
const LATIN: Record<string, string> = {
  ε: 'e', ρ: 'r', τ: 't', υ: 'y', θ: 'u', ι: 'i', ο: 'o', π: 'p', α: 'a', σ: 's', δ: 'd', φ: 'f', γ: 'g', η: 'h', ξ: 'j', κ: 'k', λ: 'l',
  ζ: 'z', χ: 'x', ψ: 'c', ω: 'v', β: 'b', ν: 'n', μ: 'm', ς: 'w',
};

/** The query as the Latin keys it was typed with (capitals kept), or null when it has no Greek letter to read that way. */
export function greekLayoutToLatin(q: string): string | null {
  let any = false;
  const out = [...q.normalize('NFD').replace(/\p{M}/gu, '')].map((ch) => {
    const latin = LATIN[ch.toLowerCase()];
    if (!latin) return ch;
    any = true;
    return ch === ch.toLowerCase() ? latin : latin.toUpperCase();
  });
  return any ? out.join('') : null;
}
