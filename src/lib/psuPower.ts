// What we know about a power supply's wattage, by its builder key (psuProduct.psuProductKey: maker|series|watts|form|
// efficiency). The makers' pages behind the lists: docs/qa/psu-series-proposal.md (read 2026-12-25). Exact series and
// watts only: a variant word that is not listed (SE, RGB, White, V2…) is "not checked".
// shortcut: hand lists, re-check them when a maker reuses a name for a new version.
import type { Text } from './i18n';

/** List A: the maker states continuous or rated power. */
const RATED: Record<string, number[]> = {
  'bequiet|system11': [450, 550, 650, 750],
  'bequiet|bequietsystem11': [450, 550, 650, 750], // "Be Quiet! Be Quiet PSU System Power 11"
  'bequiet|pure12': [550, 650, 750, 850, 1000],
  'bequiet|pure12gold': [550, 650, 750, 850, 1000],
  'bequiet|pure13m': [550, 650, 750, 850, 1000, 1200],
  'bequiet|bequietpure13m': [550, 650, 750, 850, 1000, 1200],
  'sharkoon|rebelp10': [550, 650, 750, 850],
  'sharkoon|rebelp15': [650, 750, 850],
  'sharkoon|rebelp20gen2': [750, 850, 1000],
  'endorfy|verol6': [550, 650, 750],
  'endorfy|endurol6': [650, 750, 850],
  'endorfy|supremofm6': [750, 850, 1000],
  'fsp|vitabd': [550, 650, 750, 850],
  'fsp|vitagd': [550, 650, 750, 850],
  'fsp|vitagm': [650, 750, 850, 1000],
  'fsp|vicbd': [550, 650, 750],
  'fsp|vicgd': [650, 750, 850],
  'fsp|advangm': [750, 850, 1000],
  'thermaltake|tr2s': [700],
};

/** List B: the maker states only "max" or "total" power. With an efficiency where one name is sold at several. */
const MAX: Record<string, number[]> = {
  'thermaltake|smartbx1': [550, 650, 750],
  'thermaltake|smartbm3': [550, 650, 750, 850],
  'thermaltake|smartbm3bronze': [550, 650, 750, 850],
  'thermaltake|toughpowergf2argb': [650, 750, 850],
  'thermaltake|toughpowergt': [750, 850, 1000],
  'thermaltake|toughpowerpf1': [750, 850],
  'enermax|maxproiv': [550, 650, 750],
  'enermax|cybergii': [650, 750, 850],
  'enermax|revolutioniii': [650, 750, 850, 1000],
  'aerocool|aerobronze': [550, 650, 750],
  'lianli|rb': [550, 650, 750],
  'lianli|rb0550': [550],
  'lianli|rb550b': [550],
  'lianli|rb0650': [650],
  'lianli|rb650b': [650],
  'lianli|rb0750': [750],
  'lianli|rb750b': [750],
  'lianli|edgegold': [750, 850, 1000, 1200],
  'lianli|eg1200': [1200],
  'lianli|sx0850p': [850],
  'lianli|sx850p': [850],
  'lianli|sx850pplatinum': [850],
  'lianli|sx1000p': [1000],
  'lianli|sx1000pplatinum': [1000],
  'lianli|sx1200p': [1200],
  'lianli|sx1200pplatinum': [1200],
  'lianli|rs1000g': [1000],
  'lianli|rs1200g': [1200],
  'asus|prime|Bronze': [650, 750],
  'asus|prime|Gold': [750, 850],
  'asus|primegold': [750, 850],
  'asus|tuf|Bronze': [650, 750],
  'asus|tuf|Gold': [750, 850, 1000],
  'asus|tufgold': [750, 850, 1000],
  'asus|tufevo|Bronze': [650, 750],
  'asus|tufevo|Gold': [650, 750, 850],
  'asus|tufbronzeevo': [650, 750],
  'asus|tufgoldevo': [650, 750, 850],
  'nzxt|c750|Bronze': [750],
};

/** `watts`: the maker's figure, which rule 14 uses instead of the shop's; null = no figure to use. */
interface Known {
  watts: number | null;
  text: Text;
}
const rated = (w: number, peak?: number): Known => ({
  watts: w,
  text: {
    el: `Ο κατασκευαστής δηλώνει ονομαστική ισχύ ${w} W${peak ? ` και μέγιστη ${peak} W` : ''}`,
    en: `The manufacturer states a rated power of ${w} W${peak ? ` and a peak of ${peak} W` : ''}`,
  },
});
const continuous = (w: number, peak: number): Known => ({
  watts: w,
  text: {
    el: `Ο κατασκευαστής δηλώνει συνεχή ισχύ ${w} W. Τα ${peak} W είναι η μέγιστη στιγμιαία`,
    en: `The manufacturer states a continuous power of ${w} W. The ${peak} W figure is its momentary peak`,
  },
});
/** Made for mining rigs or servers: the maker's page names the use and the watts (read 2026-12-27; the pages stand beside the keys). */
const MINING = { el: 'mining', en: 'mining' };
const SERVER = { el: 'mining και server', en: 'mining and servers' };
const mining = (watts: number, use: { el: string; en: string }, pcieOnly = false): Known => ({
  watts,
  text: {
    el: `Ο κατασκευαστής το προορίζει για ${use.el}${pcieOnly ? ' και αναφέρει μόνο βύσματα PCI-E, όχι βύσμα μητρικής' : ''}`,
    en: `The manufacturer sells it for ${use.en}${pcieOnly ? ' and lists only PCI-E connectors, none for a motherboard' : ''}`,
  },
});
const FIRSTCOOL_MINER: Known = {
  watts: null,
  text: {
    el: 'Μάλλον προορίζεται για mining. Δεν βρήκαμε σελίδα του κατασκευαστή που να το επιβεβαιώνει',
    en: 'Probably meant for mining. We did not find a manufacturer page that confirms it',
  },
};

/** Never proposed: the shops' wattage is wrong or unfounded, or the supply is made for mining rigs or servers. At any wattage a shop gives. */
const KNOWN: Record<string, Known> = {
  'armaggeddon|voltronbronze300fx': rated(300, 600),
  'armaggeddon|voltronbronze350fx': rated(350, 362),
  'armaggeddon|voltronbronze235fx': {
    watts: null,
    text: {
      el: 'Δεν το βρήκαμε στη λίστα του κατασκευαστή, οπότε δεν ξέρουμε την πραγματική ισχύ του',
      en: "We did not find it in the manufacturer's list, so we do not know its actual power",
    },
  },
  'gamdias|auragp550': rated(400),
  'gamdias|auragp650': rated(500),
  'gamdias|auragp750': rated(600),
  'xilence|xp400r6': continuous(300, 400),
  'xilence|xp500r6': continuous(350, 500),
  'xilence|xp600r6': continuous(450, 600),
  'xilence|xp700r6': continuous(550, 700),
  'xilence|performancec|500': continuous(350, 500), // the same product: "PERFORMANCE C 500W XP500R6" at e-shop.gr
  // "Qoltec PCI-E 1800W": its title names no series, so each listing is a product of its own.
  // qoltec.com/product/qoltec-PCI-E-1800w-power-supply-80-plus-platinum-gaming-miner-1 (50349)
  'id:bestprice:2165372893': mining(1800, SERVER, true),
  'id:shopflix:SF-106978632': mining(1800, SERVER, true),
  'id:skroutz:54344986': mining(1800, SERVER, true),
  'qoltec|50350': mining(1850, SERVER, true), // qoltec.com/product/qoltec-1850w-PCI-E-80-plus-platinum-gaming-miner
  'qoltec|50342': mining(1650, { el: 'mining, server και σταθμούς εργασίας', en: 'mining, servers and workstations' }), // qoltec.com/product/qoltec-atx-1650w-power-supply-80-plus-platinum
  'qoltec|50147': mining(1600, SERVER), // qoltec.com/product/qoltec-atx-power-supply-1600w-80-plus-gold-bitcoin-miner
  // qoltec.com/product/qoltec-set-pci-e-smart-1600w-atx-silentline-350w-power-supply: the set with a 350 W ATX supply
  'qoltec|50351': mining(1600, SERVER),
  'qoltec|setsmart': mining(1600, SERVER),
  'qoltec|smart': mining(1600, MINING), // qoltec.com/product/qoltec-atx-power-supply-smart-1600w (50177)
  'lcpower|lc1800miningrev231': mining(1800, MINING), // lc-power.com/en/product/archive/pc-notebook-psus/lc1800-v231
  '1stcool|miner1600': FIRSTCOOL_MINER,
  '1stcool|ecp1600a1490': FIRSTCOOL_MINER,
};

const TEXT = {
  rated: { el: 'Ισχύς όπως τη δηλώνει ο κατασκευαστής', en: 'Power as stated by the manufacturer' },
  max: { el: 'Ο κατασκευαστής δηλώνει μόνο μέγιστη ισχύ', en: 'The manufacturer states only maximum power' },
  unchecked: { el: 'Δεν έχουμε ελέγξει την ισχύ του. Δεν σημαίνει ότι έχει πρόβλημα', en: 'We have not checked its power. That does not mean it has a problem' },
} satisfies Record<string, Text>;

export interface PsuPower {
  kind: 'rated' | 'max' | 'known' | 'unchecked';
  text: Text;
  /** Set on 'known' only (Known.watts). */
  watts?: number | null;
}

export function psuPower(key: string): PsuPower {
  const [maker, series, watts, , efficiency] = key.split('|');
  const name = `${maker}|${series}`;
  const known = KNOWN[key] ?? KNOWN[name] ?? KNOWN[`${name}|${watts}`];
  if (known) return { kind: 'known', ...known };
  const has = (list: Record<string, number[]>) => (list[name] ?? list[`${name}|${efficiency}`])?.includes(Number(watts));
  const kind = has(RATED) ? 'rated' : has(MAX) ? 'max' : 'unchecked';
  return { kind, text: TEXT[kind] };
}

/** What the site says about the power of a listing (or a model by its cheapest one): the shops' disagreement (derive.withLowestWatts) first. */
export const psuPowerText = (key: string, l: { lowestW?: number | null } | undefined): Text =>
  l?.lowestW == null ? psuPower(key).text : {
    el: `Οι πηγές διαφωνούν για την ισχύ του. Υπολογίζουμε με τη μικρότερη, ${l.lowestW} W`,
    en: `The sources disagree about its power. We count the lowest figure, ${l.lowestW} W`,
  };

/** Never proposed (KNOWN). It stays listed and selectable. */
export const blockedPsu = (key: string): boolean => psuPower(key).kind === 'known';

/** The watts to set against a need: the maker's where the shop's are wrong (`ratedW`), the fewest where shops disagree (`lowestW`), both attached by derive; null = not known. */
export const realWatts = (l: { watts: number; ratedW?: number | 'unknown' | null; lowestW?: number | null } | undefined): number | null =>
  !l || l.ratedW === 'unknown' ? null : (l.ratedW ?? l.lowestW ?? l.watts);
