import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteMyData } from '../lib/myData';
import { tr, useLang } from '../lib/i18n';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/overlays';
import { UI } from '../ui/strings';

const S = {
  open: { el: 'Διάγραψε τα δεδομένα μου', en: 'Delete my data' },
  // Pages board: the note beside the button and the dialog's second line.
  note: { el: 'Σβήνει όλα τα παραπάνω από αυτόν τον browser. Θα σε ρωτήσουμε πρώτα.', en: 'Deletes all of the above from this browser. We ask you first.' },
  confirm: { el: 'Διάγραψε', en: 'Delete' },
  // Names what STORED_KEYS holds now: lang, theme, pcBuild, pcBuilds, pfCompare:v1, bdCompare:v1, pfList:v1, pfRecent:v1, pfSearches:v1 (a new key is added here too).
  body: {
    el: 'Θα σβηστούν η γλώσσα, το θέμα, το PC που φτιάχνεις, τα αποθηκευμένα builds, η σύγκριση, η λίστα σου, τα προϊόντα που είδες πρόσφατα και οι πρόσφατες αναζητήσεις σου από αυτόν τον browser. Δεν αναιρείται.',
    en: 'This deletes the language, the theme, the PC you are building, the saved builds, the comparison, your list, the products you recently viewed and your recent searches from this browser. It cannot be undone.',
  },
  others: { el: 'Σε άλλες συσκευές και browsers τα δεδομένα μένουν όπως είναι.', en: 'On other devices and browsers the data stays as it is.' },
};

/** Privacy page: removes every key the site keeps in the browser (src/lib/myData.ts), then reloads so no open page keeps them. */
export default function DeleteMyData() {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="info-del">
        <Button className="tap" icon={Trash2} onClick={() => setOpen(true)}>{tr(lang, S.open)}</Button>
        <span>{tr(lang, S.note)}</span>
      </div>
      <Dialog
        open={open}
        title={tr(lang, S.open)}
        onClose={() => setOpen(false)}
        actions={
          <>
            <Button className="tap" onClick={() => setOpen(false)}>{tr(lang, UI.cancel)}</Button>
            <Button className="tap" variant="danger" onClick={() => { deleteMyData(); setOpen(false); location.reload(); }}>{tr(lang, S.confirm)}</Button>
          </>
        }
      >
        <p>{tr(lang, S.body)}</p>
        <p className="mt-2 text-sm text-muted">{tr(lang, S.others)}</p>
      </Dialog>
    </>
  );
}
