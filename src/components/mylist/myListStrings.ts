import type { Text } from '../../lib/i18n';

/** "My list" (heart, badge, /list). {n}, {price}, {name} are filled where they are shown. */
export const LIST = {
  add: { el: 'Πρόσθεσε στη λίστα μου', en: 'Add to my list' },
  remove: { el: 'Βγάλε από τη λίστα μου', en: 'Remove from my list' },
  countSr: { el: '{n} στη λίστα μου', en: '{n} on my list' },
  dropped: { el: 'Έπεσε η τιμή σε {n} προϊόντα της λίστας μου', en: '{n} products on my list got cheaper' },
  note: {
    el: 'Η λίστα σου ζει μόνο σε αυτόν τον browser. Αν καθαρίσεις τα δεδομένα του, χάνεται.',
    en: 'Your list lives only in this browser. Clearing its data removes it.',
  },
  empty: {
    el: 'Η λίστα σου είναι άδεια. Πάτα την καρδιά σε ένα προϊόν για να το κρατήσεις εδώ.',
    en: 'Your list is empty. Press the heart on a product to keep it here.',
  },
  count: { el: '{n} στη λίστα σου (έως 50)', en: '{n} on your list (up to 50)' },
  down: { el: '↓ {price} από τότε που το αποθήκευσες', en: '↓ {price} since you saved it' },
  up: { el: '↑ {price} από τότε που το αποθήκευσες', en: '↑ {price} since you saved it' },
  same: { el: 'Ίδια τιμή από τότε που το αποθήκευσες', en: 'Same price as when you saved it' },
  gone: { el: 'Δεν πουλιέται πια', en: 'No longer sold' },
  failed: { el: 'Δεν φορτώθηκε η τιμή. Δοκίμασε ξανά με ανανέωση της σελίδας.', en: 'The price did not load. Reload the page to try again.' },
  heartFull: { el: 'Η λίστα σου έχει ήδη 50 προϊόντα. Αφαίρεσε ένα για να προσθέσεις άλλο.', en: 'Your list already has 50 products. Remove one to add another.' },
  saved: { el: 'Αποθηκεύτηκε στη λίστα σου', en: 'Saved to your list' },
  removed: { el: 'Αφαιρέθηκε από τη λίστα: {name}', en: 'Removed from the list: {name}' },
  removeFrom: { el: 'Αφαίρεση', en: 'Remove' },
  removeOf: { el: 'Αφαίρεση από τη λίστα: {name}', en: 'Remove from the list: {name}' },
  copy: { el: 'Αντιγραφή συνδέσμου κοινοποίησης', en: 'Copy share link' },
  copied: { el: 'Ο σύνδεσμος αντιγράφηκε.', en: 'Link copied.' },
  copyFailed: { el: 'Δεν αντιγράφηκε. Πάρε τον σύνδεσμο από τη γραμμή διευθύνσεων.', en: 'Not copied. Take the link from the address bar.' },
  shared: {
    el: 'Αυτή είναι μια λίστα που σου έστειλαν, μόνο για ανάγνωση. Δεν αποθηκεύεται πουθενά αν δεν πατήσεις το κουμπί.',
    en: 'This is a list someone sent you, read only. Nothing is saved unless you press the button.',
  },
  addThem: { el: 'Πρόσθεσέ τα στη λίστα μου', en: 'Add them to my list' },
  full: { el: 'Η λίστα χωράει έως 50 προϊόντα: μπαίνουν όσα χωράνε ({n} θέσεις ελεύθερες).', en: 'The list holds up to 50 products: as many as fit go in ({n} places free).' },
  mine: { el: 'Δες τη λίστα μου', en: 'See my list' },
  badLink: { el: 'Ο σύνδεσμος κοινοποίησης δεν είναι έγκυρος.', en: 'This share link is not valid.' },
} satisfies Record<string, Text>;
