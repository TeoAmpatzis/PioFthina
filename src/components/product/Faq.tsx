// «Ερωτήσεις» (V4 boards Product / ProductAny; R2 restyle): accordion cards in two columns, each with its icon, the
// first answer open. Plain facts about how the site works (sources, final price, the usual price, the two kinds of
// sale) plus a few per category; every number comes from this model's data (its cheapest offer now, stated minimum
// PSU, socket, memory type, integrated graphics, the 30-day comparison) or from the rules' own constants. A question
// the data cannot answer is left out (no "we do not know" answers). Nothing here is a price estimate or a performance
// claim.
import { BadgeCheck, Box, Cpu, HardDrive, MemoryStick, Plus, Receipt, Ruler, Store, Tags, TrendingDown, Zap, type LucideIcon } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { formatPrice } from '../../lib/data';
import { DEAL_THRESHOLD, NEXT_OFFER_MAX } from '../../lib/deals';
import { tr, useLang, type Lang, type Text } from '../../lib/i18n';
import { headlinePrice } from '../../lib/priceHeadline';
import { contradictsMark, medianSummary } from '../../lib/priceSummary';
import { SOURCES } from '../../lib/sources';
import type { BaseListing, Category, ModelEntry } from '../../types';
import { DEAL_NAME } from '../../ui/dealStrings';
import { Fold } from '../../ui/Fold';
import { sellerLine } from '../../ui/PriceCell';

type Pair = { el: string; en: string };
type QA = [Pair, Pair, LucideIcon];
const t = (el: string, en: string): Pair => ({ el, en });

/** The most common stated value of a field across the model's listings. */
function common(ls: readonly BaseListing[], k: string): string | number | boolean | null {
  const n = new Map<string | number | boolean, number>();
  for (const l of ls) {
    const v = (l as unknown as Record<string, unknown>)[k];
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') n.set(v, (n.get(v) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Exported for its test: only the open answers are in the page's HTML. */
export function questions(cat: Category, entry: ModelEntry, lang: Lang): QA[] {
  const s = medianSummary(entry.history, entry.listings[0]);
  const now =
    s.kind === 'ok' && !contradictsMark(s, entry.listings[0])
      ? s.dir === 'equal'
        ? t('Τώρα η χαμηλότερη τιμή είναι ίδια με τη συνηθισμένη των τελευταίων 30 ημερών.', 'Right now the lowest price is at the usual price of the last 30 days.')
        : t(
            `Τώρα η χαμηλότερη τιμή είναι ${s.pct}% ${s.dir === 'below' ? 'κάτω' : 'πάνω'} από τη συνηθισμένη τιμή των τελευταίων 30 ημερών.`,
            `Right now the lowest price is ${s.pct}% ${s.dir === 'below' ? 'below' : 'above'} the usual price of the last 30 days.`,
          )
      : null;
  const pct = Math.round(DEAL_THRESHOLD * 100);
  const next = Math.round((NEXT_OFFER_MAX - 1) * 100);
  // The model's own sources (a model one source sells must not read "5 sources").
  const srcs = [...new Set(entry.listings.map((l) => l.source))];
  const n = srcs.length;
  const names = srcs.map((x) => SOURCES[x]?.label ?? x).join(', ');
  // The cheapest offer now (decision 10: the final price when its shipping is known), as the page's big price.
  const head = headlinePrice(entry.listings)!;
  const where = sellerLine(lang, head.listing.source, head.listing.merchant);
  const at = formatPrice(head.amount, lang);
  const out: QA[] = [
    [
      t('Πού το βρίσκω φθηνότερα τώρα;', 'Where is it cheapest right now?'),
      head.kind === 'total'
        ? t(`Η χαμηλότερη τελική τιμή τώρα είναι ${at}, μαζί με τα μεταφορικά (${where}).`, `The lowest final price now is ${at}, shipping included (${where}).`)
        : t(`Η χαμηλότερη τιμή τώρα είναι ${at}, συν τα μεταφορικά του καταστήματος (${where}).`, `The lowest price now is ${at}, plus the shop's shipping (${where}).`),
      Store,
    ],
    [
      t('Γιατί το ίδιο προϊόν έχει τόσες τιμές;', 'Why does the same product have so many prices?'),
      cat === 'gpu'
        ? t(
            'Κάθε κατασκευαστής (Zotac, Gigabyte, MSI…) φτιάχνει τη δική του εκδοχή με το ίδιο chip: αλλάζουν η ψύξη, το μέγεθος και η εμφάνιση. Κάθε εκδοχή πουλιέται σε πολλά καταστήματα, με τη δική τους τιμή.',
            'Each maker (Zotac, Gigabyte, MSI…) builds its own version on the same chip: cooling, size and looks differ. Each version is sold by many shops, each at its own price.',
          )
        : t(
            `Το βρίσκουμε ${n === 1 ? 'σε 1 πηγή τιμών' : `σε ${n} πηγές τιμών`} (${names}), συνολικά ${entry.listings.length} ${entry.listings.length === 1 ? 'τιμή' : 'τιμές'}. Κάθε κατάστημα ορίζει τη δική του τιμή και τα δικά του μεταφορικά.`,
            `We find it through ${n} price ${n === 1 ? 'source' : 'sources'} (${names}), ${entry.listings.length} ${entry.listings.length === 1 ? 'price' : 'prices'} in all. Each shop sets its own price and its own shipping.`,
          ),
      Tags,
    ],
    [
      t('Τι είναι η «τελική τιμή»;', 'What is the "final price"?'),
      t(
        'Η τιμή του προϊόντος μαζί με τα μεταφορικά, όταν η πηγή τα δείχνει. Όταν δεν τα ξέρουμε, γράφουμε την τιμή του προϊόντος με «+ μεταφορικά». Όλες οι τιμές έχουν ΦΠΑ.',
        'The product price with shipping, when the source shows it. When we do not know the shipping, we write the product price with "+ shipping". Every price includes VAT.',
      ),
      Receipt,
    ],
    [
      t('Πώς ξέρω αν η τιμή είναι καλή τώρα;', 'How do I know if the price is good now?'),
      now ? t(`${now.el} Δες και το ιστορικό τιμής πιο πάνω.`, `${now.en} See the price history above too.`) : t('Δες το ιστορικό τιμής πιο πάνω.', 'See the price history above.'),
      TrendingDown,
    ],
    [
      t('Τι σημαίνει «Επιβεβαιωμένη» και «Δηλωμένη» έκπτωση;', 'What do "Confirmed" and "Declared" sales mean?'),
      t(
        `«Επιβεβαιωμένη» λέμε μια τιμή όταν είναι τουλάχιστον ${pct}% κάτω από τη συνηθισμένη τιμή των τελευταίων 30 ημερών, με βάση το δικό μας ιστορικό, και μια δεύτερη τιμή είναι το πολύ ${next}% υψηλότερη· αλλιώς γράφουμε «${DEAL_NAME.alone.el}». «Δηλωμένη από το κατάστημα» είναι η έκπτωση που γράφει η ίδια η πηγή· δεν την έχουμε ελέγξει.`,
        `We call a price "Confirmed" when it is at least ${pct}% under the usual price of the last 30 days, from our own history, and a second price is at most ${next}% higher; otherwise we write "${DEAL_NAME.alone.en}". "Declared by the shop" is the discount the source itself states; we have not checked it.`,
      ),
      BadgeCheck,
    ],
  ];
  const psu = common(entry.listings, 'minPsu');
  const socket = common(entry.listings, 'socket');
  const mem = common(entry.listings, cat === 'ram' ? 'type' : 'memory');
  const igpu = common(entry.listings, 'igpu');
  const iface = common(entry.listings, 'iface');
  if (cat === 'gpu') {
    if (psu != null)
      out.push([
        t('Τι τροφοδοτικό χρειάζομαι;', 'What power supply do I need?'),
        t(`Ο κατασκευαστής δίνει ελάχιστο τροφοδοτικό ${psu} W για όλο το PC. Στο PC Builder ελέγχουμε αν φτάνει το δικό σου.`, `The maker states a minimum of ${psu} W for the whole PC. The PC Builder checks whether yours is enough.`),
        Zap,
      ]);
    out.push([
      t('Χωράει στο κουτί μου;', 'Does it fit my case?'),
      t(
        'Σύγκρινε το «μέγιστο μήκος κάρτας γραφικών» του κουτιού σου με το μήκος κάθε εκδοχής στις τιμές πιο πάνω. Αν βάλεις το κουτί σου στο PC Builder, το ελέγχουμε εμείς.',
        'Compare your case’s "maximum graphics card length" with each version’s length in the prices above. Put your case in the PC Builder and we check it.',
      ),
      Ruler,
    ]);
  } else if (cat === 'cpu') {
    out.push([
      t('Τι διαφορά έχει το Box από το Tray;', 'What is the difference between Box and Tray?'),
      t(
        'Το Box έρχεται στη συσκευασία του κατασκευαστή, και σε κάποια μοντέλα με ψύκτρα (δες τα χαρακτηριστικά). Το Tray είναι μόνο ο επεξεργαστής, χωρίς ψύκτρα.',
        'Box comes in the maker’s retail pack, with a cooler on some models (see the specs). Tray is the processor alone, without a cooler.',
      ),
      Box,
    ]);
    if (typeof igpu === 'boolean')
      out.push([
        t('Χρειάζομαι κάρτα γραφικών;', 'Do I need a graphics card?'),
        igpu
          ? t('Όχι για οθόνη και καθημερινή δουλειά: έχει ενσωματωμένα γραφικά. Για παιχνίδια θα θέλεις κάρτα γραφικών.', 'Not for a display and everyday work: it has integrated graphics. For games you will want a graphics card.')
          : t('Ναι: δεν έχει ενσωματωμένα γραφικά, οπότε χωρίς κάρτα γραφικών δεν βγάζει εικόνα.', 'Yes: it has no integrated graphics, so without a graphics card there is no picture.'),
        Cpu,
      ]);
  } else if (cat === 'mobo' && socket != null) {
    out.push([
      t('Ποιους επεξεργαστές δέχεται;', 'Which processors does it take?'),
      t(`Επεξεργαστές με socket ${socket}. Κάποιες μητρικές θέλουν ενημέρωση BIOS για νεότερους επεξεργαστές· δες τη σελίδα του κατασκευαστή.`, `Processors with socket ${socket}. Some boards need a BIOS update for newer processors; see the maker’s page.`),
      Cpu,
    ]);
  } else if (cat === 'ram' && mem != null) {
    out.push([
      t('Ταιριάζει με τη μητρική μου;', 'Does it work with my motherboard?'),
      t(`Η μητρική πρέπει να δέχεται μνήμη ${mem}. Στο PC Builder το ελέγχουμε για σένα.`, `The motherboard has to take ${mem} memory. The PC Builder checks it for you.`),
      MemoryStick,
    ]);
  } else if (cat === 'psu') {
    out.push([
      t('Πόσα W χρειάζομαι;', 'How many watts do I need?'),
      t('Δες το ελάχιστο τροφοδοτικό που δίνει ο κατασκευαστής της κάρτας γραφικών σου. Στο PC Builder ελέγχουμε αν φτάνει.', 'See the minimum power supply your graphics card’s maker states. The PC Builder checks whether it is enough.'),
      Zap,
    ]);
  } else if (cat === 'storage') {
    const own = iface === 'NVMe' || iface === 'SATA' ? t(` Αυτός ο δίσκος είναι ${iface}.`, ` This drive is ${iface}.`) : t('', '');
    out.push([
      t('Τι διαφορά έχει το NVMe από το SATA;', 'What is the difference between NVMe and SATA?'),
      t(
        `Οι δίσκοι NVMe μπαίνουν σε θύρα M.2 και είναι πολύ πιο γρήγοροι από τους SATA.${own.el} Δες αν η μητρική σου έχει ελεύθερη θύρα M.2.`,
        `NVMe drives go in an M.2 slot and are much faster than SATA drives.${own.en} Check that your motherboard has a free M.2 slot.`,
      ),
      HardDrive,
    ]);
  }
  return out;
}

const SUB: Text = { el: 'Απαντήσεις για όποιον αγοράζει πρώτη φορά', en: 'Answers for first-time buyers' };
const TITLE: Text = { el: 'Ερωτήσεις', en: 'Questions' };

export function Faq({ cat, entry }: { cat: Category; entry: ModelEntry }) {
  const lang = useLang();
  const id = useId();
  const qs = useMemo(() => questions(cat, entry, lang), [cat, entry, lang]);
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set([0]));
  const toggle = (i: number) =>
    setOpen((o) => {
      const n = new Set(o);
      if (!n.delete(i)) n.add(i);
      return n;
    });
  return (
    <section aria-labelledby={`${id}-t`} className="product-faq" data-faq>
      <div className="product-sec-head">
        <h2 id={`${id}-t`} className="disp product-h2">
          {tr(lang, TITLE)}
        </h2>
        <p className="product-sub">{tr(lang, SUB)}</p>
      </div>
      <div className="product-faq-grid">
        {qs.map(([q, a, Icon], i) => {
          const on = open.has(i);
          return (
            <div key={i} className="product-faq-item" data-open={on || undefined}>
              <button type="button" aria-expanded={on} aria-controls={on ? `${id}-${i}` : undefined} onClick={() => toggle(i)}>
                <span className="product-faq-ico" aria-hidden="true">
                  <Icon className="size-4" />
                </span>
                <span className="product-faq-q">{tr(lang, q)}</span>
                <span className="product-faq-plus" aria-hidden="true">
                  <Plus className="size-4" />
                </span>
              </button>
              <Fold open={on}>
                <p id={`${id}-${i}`} className="product-faq-a">
                  {tr(lang, a)}
                </p>
              </Fold>
            </div>
          );
        })}
      </div>
    </section>
  );
}
