// The tier texts that need no tier table: pages that load the table later (the guide) can show these at once.
import type { Res } from '../engine/data/tiers';
import type { Text } from './i18n';

// always the {el, en} form, so callers and tests can read both languages
type Both = Exclude<Text, string>;

export const resLabel = (r: Res) => (r === '4k' ? '4K' : r);

export const TIER_HELP_NAME: Both = { el: 'Τι σημαίνει το επίπεδο;', en: 'What does the tier mean?' };

export const TIER_HELP: Record<'gpu' | 'cpu', Both> = {
  gpu: {
    el: 'Το επίπεδο (1–10) δείχνει πόσο γρήγορη είναι η κάρτα σε αυτή την ανάλυση, με την RTX 5090 στο 10. Βασίζεται σε δημοσιευμένες δοκιμές.',
    en: 'The tier (1–10) shows how fast the card is at this resolution, with the RTX 5090 at 10. Based on published benchmarks.',
  },
  cpu: {
    el: 'Το επίπεδο (1–10) δείχνει πόσο γρήγορος είναι ο επεξεργαστής στα παιχνίδια, με τον Ryzen 7 9800X3D στο 10. Βασίζεται σε δημοσιευμένες δοκιμές.',
    en: 'The tier (1–10) shows how fast the CPU is in games, with the Ryzen 7 9800X3D at 10. Based on published benchmarks.',
  },
};

export const TIER_SOURCE: Both = {
  el: "Επίπεδο από δημοσιευμένες δοκιμές (Tom's Hardware, PC Games Hardware, ComputerBase), με την RTX 5090 = 10.",
  en: "Tier from published benchmarks (Tom's Hardware, PC Games Hardware, ComputerBase), with the RTX 5090 = 10.",
};
