import type { Text } from '../lib/i18n';
import { SOURCE_NAMES } from '../lib/sources';

/**
 * The texts that paint with the first script: the hero's left column (Main board 206–263, MainEn). Every other home
 * text lives in the lazy sections chunk (src/shell/home/texts.ts), so the entry every page downloads stays small.
 */
export const HOME_TEXT = {
  prices: { el: `τιμές από ${SOURCE_NAMES.length} πηγές`, en: `prices from ${SOURCE_NAMES.length} sources` },
  updated: { el: 'Ενημέρωση', en: 'Updated' },
  titleA: { el: 'Πες μας το budget.', en: 'Tell us your budget.' },
  titleB: { el: 'Βρίσκουμε το PC.', en: 'We find the PC.' },
  intro: {
    el: 'Κομμάτια που ταιριάζουν μεταξύ τους, με τη χαμηλότερη τιμή από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα.',
    en: 'Parts that fit together, at the lowest price from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops.',
  },
  formTitle: { el: 'Φτιάξε το PC σου', en: 'Build your PC' },
  useQ: { el: 'Για τι θα το χρησιμοποιήσεις;', en: 'What will you use it for?' },
  gaming: { el: 'Gaming', en: 'Gaming' },
  everyday: { el: 'Σπίτι', en: 'Home' },
  creating: { el: 'Δημιουργία', en: 'Creating' },
  unsure: { el: 'Δεν ξέρω', en: 'I don’t know' },
  budgetQ: { el: 'Μέχρι πόσα θες να δώσεις;', en: 'How much do you want to spend?' },
  presets: { el: 'Γρήγορα ποσά', en: 'Quick amounts' },
  find: { el: 'Βρες μου 3 προτάσεις', en: 'Find me 3 suggestions' },
  guide: { el: 'Οδηγός βήμα-βήμα', en: 'Step-by-step guide' },
  stage: { el: 'Το PC που σου προτείνουμε τώρα', en: 'The PC we suggest now' },
} as const satisfies Record<string, Text>;
