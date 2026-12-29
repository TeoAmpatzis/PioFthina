import type { Text } from '../i18n';

export const CMP = {
  add: { el: 'Σύγκριση', en: 'Compare' },
  added: { el: 'Στη σύγκριση', en: 'Comparing' },
  addLabel: { el: 'Προσθήκη στη σύγκριση', en: 'Add to comparison' },
  removeLabel: { el: 'Αφαίρεση από τη σύγκριση', en: 'Remove from comparison' },
  trayLabel: { el: 'Σύγκριση', en: 'Comparison' },
  open: { el: 'Σύγκριση', en: 'Compare' },
  clear: { el: 'Καθαρισμός', en: 'Clear' },
  clearAll: { el: 'Καθαρισμός όλων', en: 'Clear all' },
  full: { el: 'Συγκρίνεις έως 4 προϊόντα. Βγάλε ένα για να προσθέσεις άλλο.', en: 'You can compare up to 4 products. Remove one to add another.' },
  groupsFull: { el: 'Μπορείς να συγκρίνεις μέχρι 3 κατηγορίες ταυτόχρονα. Καθάρισε μία πρώτα.', en: 'You can compare up to 3 categories at once. Clear one first.' },
  gone: { el: 'Δεν είναι πια διαθέσιμο', en: 'No longer available' },
} satisfies Record<string, Text>;
