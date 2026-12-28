import type { BaseListing, Category, MouseListing } from '../../types';
import { tr, type Lang, type Text } from '../../lib/i18n';
import { cpuWatts } from '../../engine/data/cpuPower';
import { cpuThreads } from '../../lib/cpuThreads';
import { formatPrice } from '../../lib/format';
import { MODULAR_LABEL, laptopCpuName, mouseConnection, padSize } from '../../lib/categoryRules';
import { mmRange } from '../../ui/specs';

interface Spec {
  label: Text;
  value: string | null;
  hide?: boolean;
}
const PAD_SIZE_EL: Record<string, string> = { Small: 'Μικρό', Medium: 'Μεσαίο', Large: 'Μεγάλο' };
/** The name already says "3x", "x3", "3 pack", "3 τεμ" or "3pcs": the card must not say it twice. */
export const statesPack = (text: string, n: number): boolean =>
  [...text.matchAll(/(\d+)\s*(?:x(?![a-z])|×|-?pack|pcs|τεμ)|[x×]\s*(\d+)/gi)].some((m) => Number(m[1] ?? m[2]) === n);
/**
 * The values of a list row's spec line. RAM and power supplies keep the same four fields in the same places (A7): one the
 * data does not state reads "label —", so the third figure is never a CL on one card and a €/GB on the next. ATX 3.x
 * follows them when stated. Other categories: the first three stated values.
 */
export function lineValues(cat: Category, specs: Spec[], lang: Lang): string[] {
  if (cat !== 'ram' && cat !== 'psu') return specs.map((s) => s.value).filter((v): v is string => !!v).slice(0, 3);
  const flag = (s: Spec) => tr('en', s.label) === 'Standard';
  return [...specs.filter((s) => !flag(s)).map((s) => s.value ?? `${tr(lang, s.label)} —`), ...specs.filter(flag).flatMap((s) => s.value ?? [])];
}
/** Read the selected listing only. Absent measurements stay absent, including unsupported source fields. */
export function productSpecs(cat: Category, listing: BaseListing, lang: Lang): Spec[] {
  const l = listing as unknown as Record<string, unknown>;
  const number = (key: string, unit = '') => (typeof l[key] === 'number' ? `${l[key]}${unit}` : null);
  const word = (key: string) => (typeof l[key] === 'string' && l[key] !== 'Άλλο' ? String(l[key]) : null);
  const yes = (key: string) => (typeof l[key] === 'boolean' ? (l[key] ? (lang === 'el' ? 'Ναι' : 'Yes') : lang === 'el' ? 'Όχι' : 'No') : null);
  // A bare Yes/No says nothing in a list line: the label itself, only when stated true.
  const flag = (key: string, label: string) => (l[key] === true ? label : null);
  const ratio = (key: string, divisor: number, unit: string) =>
    typeof l[key] === 'number' && Number(l[key]) > 0 ? `${formatPrice(listing.price / (Number(l[key]) / divisor), lang)}/${unit}` : null;
  const spec = (el: string, en: string, value: string | null, hide = false): Spec => ({ label: { el, en }, value, hide });
  switch (cat) {
    case 'headphones': {
      const form = { 'over-ear': ['Over-ear', 'Over-ear'], 'on-ear': ['On-ear', 'On-ear'], 'in-ear': ['In-ear', 'In-ear'], 'open-ear': ['Open-ear', 'Open-ear'], 'bone-conduction': ['Οστική αγωγή', 'Bone conduction'] }[String(l.formFactor)];
      const connection = { wireless: ['Ασύρματα', 'Wireless'], wired: ['Ενσύρματα', 'Wired'], both: ['Ασύρματα και ενσύρματα', 'Wireless and wired'] }[String(l.connection)];
      return [
        spec('Τύπος', 'Type', form ? form[lang === 'el' ? 0 : 1] : null),
        spec('Σύνδεση', 'Connection', connection ? connection[lang === 'el' ? 0 : 1] : null),
        spec('ANC', 'ANC', flag('anc', 'ANC')),
        spec('Αυτονομία', 'Battery', number('batteryHours', ' h'), true),
      ];
    }
    case 'laptops':
      return [
        spec('Οθόνη', 'Screen', typeof l.screenInch === 'number' ? `${l.screenInch}"` : null),
        spec('Επεξεργαστής', 'Processor', typeof l.cpu === 'string' ? laptopCpuName(l.cpu) : null),
        spec('RAM', 'RAM', number('ramGB', ' GB')),
        spec('Αποθήκευση', 'Storage', typeof l.ssdGB === 'number' ? (l.ssdGB >= 1000 ? `${l.ssdGB / 1000} TB` : `${l.ssdGB} GB`) : null),
      ];
    case 'mousepad': {
      const dims = padSize({ widthMm: l.widthMm as number | null, heightMm: l.heightMm as number | null });
      return [
        spec('Μέγεθος', 'Size', lang === 'el' ? (PAD_SIZE_EL[String(l.size)] ?? word('size')) : word('size')),
        spec('Διαστάσεις', 'Dimensions', dims),
        spec('Gaming', 'Gaming', flag('gaming', 'Gaming')),
        spec('RGB', 'RGB', yes('rgb'), true),
      ];
    }
    case 'mouse': {
      const connection = { wireless: ['Ασύρματο', 'Wireless'], wired: ['Ενσύρματο', 'Wired'], both: ['Ασύρματο και ενσύρματο', 'Wireless and wired'] }[String(mouseConnection(listing as unknown as MouseListing))];
      return [
        spec('Σύνδεση', 'Connection', connection ? connection[lang === 'el' ? 0 : 1] : null),
        spec('DPI', 'DPI', number('dpi', ' DPI')),
        spec('Polling rate', 'Polling rate', number('pollingHz', ' Hz'), true),
        spec('Κουμπιά', 'Buttons', number('buttons')),
      ];
    }
    case 'gpu':
      return [
        // A list passes every length of the model (C1): a range when they differ.
        spec('Μήκος', 'Length', mmRange(lang, [l.lengthMm].flat() as (number | null)[])),
        spec('Προτεινόμενο PSU', 'Recommended PSU', number('minPsu', ' W'), true),
        spec('Βύσμα', 'Connector', null),
      ];
    case 'cpu': {
      // The maker's two figures, each named; the shops' TDP (base for some chips, turbo for others) only without them.
      const { base, max } = cpuWatts(String(l.chip));
      const watts = [base && `${base} W ${lang === 'el' ? 'βασική' : 'base'}`, max && `${max} W ${lang === 'el' ? 'μέγιστη' : 'max'}`].filter(Boolean).join(' / ');
      return [
        spec('Socket', 'Socket', word('socket')),
        spec('Πυρήνες / νήματα', 'Cores / threads', number('cores') ? `${number('cores')} / ${cpuThreads(String(l.chip), l.cores as number, [String(l.title ?? '')]) ?? '—'}` : null),
        spec('Boost', 'Boost', null),
        spec('Ισχύς', 'Power', watts || number('tdp', ' W TDP'), true),
        spec('Γραφικά', 'Graphics', flag('igpu', lang === 'el' ? 'ενσωματωμένη γραφική' : 'iGPU'), true),
      ];
    }
    case 'mobo':
      return [
        spec('Chipset', 'Chipset', word('chipset')),
        spec('Μέγεθος', 'Form', word('formFactor')),
        spec('Μνήμη', 'Memory', word('memory'), true),
        spec('M.2', 'M.2', number('m2Slots')),
        spec('WiFi', 'WiFi', flag('wifi', 'WiFi'), true),
      ];
    case 'ram':
      return [
        spec('Kit', 'Kit', number('modules') && number('capacity') ? `${number('modules')} × ${Number(l.capacity) / Number(l.modules)} GB` : null),
        spec('Ταχύτητα', 'Speed', number('speed', ' MT/s')),
        spec('CL', 'CL', typeof l.cas === 'number' ? `CL${l.cas}` : null, true),
        spec('€/GB', '€/GB', ratio('capacity', 1, 'GB')),
      ];
    case 'storage':
      return [
        spec('Τύπος', 'Type', [word('iface') ?? word('media'), word('formFactor')].filter(Boolean).join(' · ') || null),
        spec('Χωρητικότητα', 'Capacity', number('capacity', ' GB')),
        // Third, so the list line (first three stated values) shows it whenever a shop states it.
        spec('TBW', 'TBW', number('tbw', ' TBW')),
        spec('Ανάγνωση', 'Read speed', number('readMBs', ' MB/s'), true),
        spec('€/TB', '€/TB', ratio('capacity', 1000, 'TB')),
      ];
    case 'case':
      return [
        spec('Μητρικές', 'Motherboards', word('maxBoard')),
        spec('Μέγιστο GPU', 'GPU maximum', number('gpuMaxMm', ' mm') && `GPU ${number('gpuMaxMm', ' mm')}`),
        spec('Μέγιστο ψύκτρας', 'Cooler maximum', number('coolerMaxMm', ' mm') && `${lang === 'el' ? 'Ψύκτρα' : 'Cooler'} ${number('coolerMaxMm', ' mm')}`, true),
        spec('Ανεμιστήρες', 'Fans', Array.isArray(l.fansIncluded) ? String(l.fansIncluded.reduce((n: number, f: { n: number }) => n + f.n, 0)) : null),
      ];
    case 'psu':
      return [
        spec('Ισχύς', 'Wattage', number('watts', ' W')),
        spec('80+', '80+', word('efficiency')),
        spec('Καλωδίωση', 'Modular', MODULAR_LABEL[String(l.modular)] ? tr(lang, MODULAR_LABEL[String(l.modular)]) : null, true),
        spec('Πρότυπο', 'Standard', l.atx3 === true ? 'ATX 3.x' : null),
        spec('€/W', '€/W', ratio('watts', 1, 'W')),
      ];
    case 'cooler':
      return [
        spec('Τύπος', 'Type', word('type')),
        spec('Ύψος / ψυγείο', 'Height / radiator', l.type === 'AIO' ? number('radiator', ' mm') : number('heightMm', ' mm')),
        spec('Θόρυβος', 'Noise', null, true),
      ];
    case 'monitor':
      return [
        spec('Διαγώνιος', 'Diagonal', number('size', '"')),
        spec('Ανάλυση', 'Resolution', typeof l.height === 'number' ? `${l.height}p` : null),
        spec('Ρυθμός ανανέωσης', 'Refresh rate', number('hz', ' Hz')),
        spec('Panel', 'Panel', word('panel')),
      ];
    case 'fan':
      return [
        spec('Μέγεθος', 'Size', number('size', ' mm')),
        spec('Συσκευασία', 'Pack', typeof l.pack === 'number' && l.pack > 1 && !statesPack(`${l.chip ?? ''} ${l.title ?? ''}`, l.pack) ? `×${l.pack}` : null),
        spec('Βύσμα', 'Connector', word('connector'), true),
        spec('Θόρυβος', 'Noise', null),
        spec('€/ανεμιστήρα', '€/fan', ratio('pack', 1, lang === 'el' ? 'ανεμιστήρα' : 'fan')),
      ];
  }
}
