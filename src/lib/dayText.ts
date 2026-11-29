const MONTHS = {
  el: ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μαΐ', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
/** «13 Νοε 2025» / "13 Nov 2025" (the board's dates). */
export const dayText = (lang: 'el' | 'en', d: string) => `${Number(d.slice(8, 10))} ${MONTHS[lang][Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
