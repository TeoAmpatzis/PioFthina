// The product page's full specs (ui/specs.ts's spec line has the shared helpers). Its own module so the product
// page loads it with the specs section, after the first paint (the spec line stays in the page's first script).
import { tr, type Lang, type Text } from '../lib/i18n';
import { GROUP_NAMES, HEADPHONES_TYPE, LAPTOP_OS, MOUSE_CONNECTION, laptopCpuName, mouseConnection, padSize } from '../lib/categoryRules';
import type {
  Category,
  BaseListing,
  CaseListing,
  CoolerListing,
  CpuListing,
  FanListing,
  GpuListing,
  HeadphonesListing,
  MoboListing,
  MonitorListing,
  MouseListing,
  MousepadListing,
  LaptopListing,
  PsuListing,
  RamListing,
  StorageListing,
} from '../types';
import { clockOf, coolerSocketList, cpuPowerSpecs, type L, makersText, mm, mmRange, pick, threadsOf, w } from './specs';
import { num } from './strings';

// ---- The product page's full specs (step 4, task 9): the same fields as the spec line above, plus the ones the
// line has no room for, in four groups. A value the data does not state is left out (never a "—" row), and so is
// a group left without rows. Values are the most common across the model's listings, as in the spec line.
export type SpecGroupId = 'general' | 'dimensions' | 'power' | 'connections';
export const SPEC_GROUP_ORDER: readonly SpecGroupId[] = ['general', 'dimensions', 'power', 'connections'];
export interface SpecGroup {
  id: SpecGroupId;
  items: { label: string; value: string; tag?: string }[];
}
type Row = [SpecGroupId, string, string | null | undefined, string?]; // group, label, value, tag ("estimate")
type Estimate = { min: number; max: number } | null | undefined;

// Values the shops' pages state in Greek (case radiator mounts, monitor features); any other word is shown as it is.
const SHOP_WORDS: Record<string, Text> = {
  Άνω: { el: 'Άνω', en: 'Top' },
  Μπροστά: { el: 'Μπροστά', en: 'Front' },
  Πίσω: { el: 'Πίσω', en: 'Rear' },
  Κάτω: { el: 'Κάτω', en: 'Bottom' },
  Πλάι: { el: 'Πλάι', en: 'Side' },
  'Ενσωματωμένα Ηχεία': { el: 'Ενσωματωμένα Ηχεία', en: 'Built-in speakers' },
  'Ενσωματωμένη Κάμερα': { el: 'Ενσωματωμένη Κάμερα', en: 'Built-in camera' },
};
const shopWords = (lang: Lang, words: string[]) => words.map((v) => tr(lang, SHOP_WORDS[v] ?? v)).join(', ');
const cnt = (n: number | null) => (n == null ? null : String(n));
const yesNo = (lang: Lang, v: boolean | null | undefined) => (v == null ? null : v ? w(lang, 'Ναι', 'Yes') : w(lang, 'Όχι', 'No'));
const POS = { front: ['μπροστά', 'front'], rear: ['πίσω', 'rear'], top: ['πάνω', 'top'], bottom: ['κάτω', 'bottom'], side: ['πλάι', 'side'] } as const;
const firstOf = <T, V>(ls: L<T>, f: (l: T) => V | null | undefined): V | null => {
  for (const l of ls) {
    const v = f(l);
    if (v != null && !(Array.isArray(v) && v.length === 0)) return v;
  }
  return null;
};

const FULL: { [C in Category]: (ls: BaseListing[], lang: Lang, est?: Estimate) => Row[] } = {
  // Only what a source states: an unknown value has no row. OS, layout and colour are specs of the listing, not of the model.
  laptops: (raw, lang) => {
    const ls = raw as L<LaptopListing>;
    const screen = pick(ls, (l) => l.screenInch);
    const cpu = pick(ls, (l) => l.cpu);
    const ram = pick(ls, (l) => l.ramGB);
    const ssd = pick(ls, (l) => l.ssdGB);
    const gpu = pick(ls, (l) => l.gpu);
    const os = pick(ls, (l) => l.os);
    const hz = pick(ls, (l) => l.refreshHz);
    return [
      ['general', w(lang, 'Κατασκευαστής', 'Maker'), makersText(lang, ls.map((l) => l.brand))],
      ['general', w(lang, 'Οθόνη', 'Screen'), screen == null ? null : `${num(lang, screen)}"`],
      ['general', w(lang, 'Επεξεργαστής', 'Processor'), cpu == null ? null : laptopCpuName(cpu)],
      ['general', 'RAM', ram == null ? null : `${num(lang, ram)} GB`],
      ['general', w(lang, 'Αποθήκευση (SSD)', 'Storage (SSD)'), ssd == null ? null : ssd >= 1000 ? `${num(lang, ssd / 1000)} TB` : `${num(lang, ssd)} GB`],
      ['general', w(lang, 'Κάρτα γραφικών', 'Graphics'), gpu != null ? gpu.toUpperCase() : pick(ls, (l) => l.gpuIntegrated) ? w(lang, 'Ενσωματωμένη', 'Integrated') : null],
      ['general', w(lang, 'Συχνότητα οθόνης', 'Refresh rate'), hz == null ? null : `${num(lang, hz)} Hz`],
      ['general', w(lang, 'Οθόνη αφής', 'Touchscreen'), yesNo(lang, pick(ls, (l) => l.touch))],
      ['general', w(lang, 'Λειτουργικό', 'Operating system'), os == null ? null : tr(lang, LAPTOP_OS[os])],
    ];
  },
  // Only what a source states: an unknown value has no row, an explicit "no" is shown as No.
  mousepad: (raw, lang) => {
    const ls = raw as L<MousepadListing>;
    const shape = pick(ls, (l) => l.shape);
    const surface = pick(ls, (l) => l.surface);
    const thickness = pick(ls, (l) => l.thicknessMm);
    const shapes = { rectangular: ['Ορθογώνιο', 'Rectangular'], round: ['Στρογγυλό', 'Round'], heart: ['Καρδιά', 'Heart'] } as const;
    const surfaces = { cloth: ['Υφασμάτινη', 'Cloth'], glass: ['Γυάλινη', 'Glass'], leatherette: ['Δερματίνη', 'Leatherette'], plastic: ['Πλαστική', 'Plastic'], silicone: ['Σιλικόνη', 'Silicone'] } as const;
    return [
      ['general', w(lang, 'Κατασκευαστής', 'Maker'), makersText(lang, ls.map((l) => l.brand))],
      ['general', w(lang, 'Μέγεθος', 'Size'), pick(ls, (l) => l.size)],
      ['general', w(lang, 'Διαστάσεις', 'Dimensions'), padSize({ widthMm: pick(ls, (l) => l.widthMm) ?? null, heightMm: pick(ls, (l) => l.heightMm) ?? null })],
      ['general', w(lang, 'Πάχος', 'Thickness'), thickness == null ? null : `${num(lang, thickness)} mm`],
      ['general', w(lang, 'Σχήμα', 'Shape'), shape == null ? null : w(lang, shapes[shape][0], shapes[shape][1])],
      ['general', w(lang, 'Επιφάνεια', 'Surface'), surface == null ? null : w(lang, surfaces[surface][0], surfaces[surface][1])],
      ['general', 'Gaming', yesNo(lang, pick(ls, (l) => l.gaming))],
      ['general', w(lang, 'Desk mat (επεκτεταμένο)', 'Desk mat (extended)'), yesNo(lang, pick(ls, (l) => l.extended))],
      ['general', 'RGB', yesNo(lang, pick(ls, (l) => l.rgb))],
      ['general', w(lang, 'Στήριγμα καρπού', 'Wrist rest'), yesNo(lang, pick(ls, (l) => l.wristRest))],
      ['general', w(lang, 'Αντιολισθητική βάση', 'Anti-slip base'), yesNo(lang, pick(ls, (l) => l.antiSlip))],
      ['general', w(lang, 'Ραμμένες άκρες', 'Stitched edges'), yesNo(lang, pick(ls, (l) => l.stitchedEdges))],
      ['connections', 'USB', yesNo(lang, pick(ls, (l) => l.usbPort))],
      ['power', w(lang, 'Ασύρματη φόρτιση', 'Wireless charging'), yesNo(lang, pick(ls, (l) => l.wirelessCharging))],
    ];
  },
  // Only what a source states: an unknown value has no row, an explicit "no" is shown as No.
  headphones: (raw, lang) => {
    const ls = raw as L<HeadphonesListing>;
    const type = pick(ls, (l) => l.productType);
    const form = pick(ls, (l) => l.formFactor);
    const connection = pick(ls, (l) => l.connection);
    const driver = pick(ls, (l) => l.driverMm);
    const battery = pick(ls, (l) => l.batteryHours);
    return [
      ['general', w(lang, 'Κατασκευαστής', 'Maker'), makersText(lang, ls.map((l) => l.brand))],
      ['general', w(lang, 'Είδος', 'Kind'), type == null ? null : tr(lang, HEADPHONES_TYPE[type])],
      ['general', w(lang, 'Τύπος', 'Type'), form == null ? null : tr(lang, GROUP_NAMES[form])],
      ['general', 'Gaming', yesNo(lang, pick(ls, (l) => l.gaming))],
      ['general', w(lang, 'Ενεργή ακύρωση θορύβου', 'Active noise cancelling'), yesNo(lang, pick(ls, (l) => l.anc))],
      ['general', w(lang, 'Λειτουργία διαφάνειας', 'Transparency mode'), yesNo(lang, pick(ls, (l) => l.transparency))],
      ['general', w(lang, 'Μικρόφωνο', 'Microphone'), yesNo(lang, pick(ls, (l) => l.microphone))],
      ['general', w(lang, 'Χωρικός ήχος', 'Spatial audio'), yesNo(lang, pick(ls, (l) => l.spatialAudio))],
      ['general', w(lang, 'Driver', 'Driver'), driver == null ? null : `${driver} mm`],
      ['general', w(lang, 'Αδιάβροχα', 'Water resistance'), pick(ls, (l) => l.waterResistance)],
      ['general', w(lang, 'Πτυσσόμενα', 'Foldable'), yesNo(lang, pick(ls, (l) => l.foldable))],
      ['power', w(lang, 'Αυτονομία', 'Battery life'), battery == null ? null : `${num(lang, battery)} h`],
      ['power', w(lang, 'Θήκη φόρτισης', 'Charging case'), yesNo(lang, pick(ls, (l) => l.chargingCase))],
      ['connections', w(lang, 'Σύνδεση', 'Connection'), connection == null ? null : tr(lang, GROUP_NAMES[connection])],
      ['connections', 'Bluetooth', yesNo(lang, pick(ls, (l) => l.bluetooth))],
      ['connections', w(lang, 'Πραγματικά ασύρματα (TWS)', 'True wireless (TWS)'), yesNo(lang, pick(ls, (l) => l.trueWireless))],
      ['connections', w(lang, 'Δέκτης 2.4 GHz', '2.4 GHz receiver'), yesNo(lang, pick(ls, (l) => l.rf))],
      ['connections', 'Multipoint', yesNo(lang, pick(ls, (l) => l.multipoint))],
      ['connections', w(lang, 'Βύσμα', 'Connector'), pick(ls, (l) => l.connector)],
    ];
  },
  // Only what a source states: an unknown value has no row, an explicit "no" is shown as No.
  mouse: (raw, lang) => {
    const ls = raw as L<MouseListing>;
    const connection = pick(ls, mouseConnection);
    const gaming = pick(ls, (l) => l.gaming);
    const dpi = pick(ls, (l) => l.dpi);
    const hz = pick(ls, (l) => l.pollingHz);
    const buttons = pick(ls, (l) => l.buttons);
    return [
      ['general', w(lang, 'Κατασκευαστής', 'Maker'), makersText(lang, ls.map((l) => l.brand))],
      ['general', w(lang, 'Χρήση', 'Use'), gaming == null ? null : gaming ? 'Gaming' : w(lang, 'Γραφείου', 'Office')],
      ['general', w(lang, 'Κουμπιά', 'Buttons'), buttons == null ? null : String(buttons)],
      ['general', 'RGB', yesNo(lang, pick(ls, (l) => l.rgb))],
      ['general', w(lang, 'Αθόρυβο', 'Silent'), yesNo(lang, pick(ls, (l) => l.silent))],
      ['general', w(lang, 'Εργονομικό', 'Ergonomic'), yesNo(lang, pick(ls, (l) => l.ergonomic))],
      ['general', 'DPI', dpi == null ? null : num(lang, dpi)],
      ['general', 'Polling rate', hz == null ? null : `${num(lang, hz)} Hz`],
      ['power', w(lang, 'Επαναφορτιζόμενο', 'Rechargeable'), yesNo(lang, pick(ls, (l) => l.rechargeable))],
      ['connections', w(lang, 'Σύνδεση', 'Connection'), connection == null ? null : tr(lang, MOUSE_CONNECTION[connection])],
      ['connections', 'Bluetooth', yesNo(lang, pick(ls, (l) => l.bluetooth))],
      ['connections', w(lang, 'Δέκτης 2.4 GHz', '2.4 GHz receiver'), yesNo(lang, pick(ls, (l) => l.rf))],
    ];
  },
  gpu: (raw, lang, est) => {
    const ls = raw as L<GpuListing>;
    const vram = pick(ls, (l) => l.vram);
    const psu = pick(ls, (l) => l.minPsu);
    const len = mmRange(lang, ls.map((l) => l.lengthMm));
    // No measured length: the chip's range, marked as an estimate.
    const lenRow: Row =
      len != null || !est
        ? ['dimensions', w(lang, 'Μήκος', 'Length'), len]
        : ['dimensions', w(lang, 'Μήκος', 'Length'), `≈ ${num(lang, est.min)}–${num(lang, est.max)} mm`, w(lang, 'εκτίμηση', 'estimate')];
    return [
      ['general', w(lang, 'Κατασκευαστής', 'Maker'), makersText(lang, ls.map((l) => l.partner))],
      ['general', w(lang, 'Επεξεργαστής γραφικών', 'Graphics chip'), pick(ls, (l) => l.chip)],
      ['general', 'VRAM', vram == null ? null : `${vram} GB`],
      ['general', w(lang, 'Τύπος μνήμης', 'Memory type'), pick(ls, (l) => l.memType)],
      lenRow,
      ['power', w(lang, 'Ελάχιστο τροφοδοτικό', 'Minimum PSU'), psu == null ? null : `${num(lang, psu)} W`],
    ];
  },
  cpu: (raw, lang) => {
    const ls = raw as L<CpuListing>;
    const cores = pick(ls, (l) => l.cores);
    const threads = threadsOf(ls, cores);
    const clock = clockOf(lang, ls);
    return [
      ['general', w(lang, 'Πυρήνες', 'Cores'), cores == null ? null : String(cores)],
      ['general', w(lang, 'Νήματα', 'Threads'), threads == null ? null : String(threads)],
      ['general', w(lang, 'Ρολόι', 'Clock speed'), clock],
      ['general', w(lang, 'Συσκευασία', 'Packaging'), pick(ls, (l) => l.packaging)],
      ['general', w(lang, 'Ενσωματωμένα γραφικά', 'Integrated graphics'), yesNo(lang, pick(ls, (l) => l.igpu))],
      ['general', w(lang, 'Ψύκτρα στο κουτί', 'Cooler in the box'), yesNo(lang, pick(ls, (l) => l.coolerIncluded))],
      ...cpuPowerSpecs(ls).map(({ label, watts }): Row => ['power', tr(lang, label), watts == null ? null : `${num(lang, watts)} W`]),
      ['connections', 'Socket', pick(ls, (l) => l.socket)],
    ];
  },
  mobo: (raw, lang) => {
    const ls = raw as L<MoboListing>;
    const form = pick(ls, (l) => l.formFactor);
    const slots = pick(ls, (l) => l.ramSlots);
    const m2 = pick(ls, (l) => l.m2Slots);
    const gen = pick(ls, (l) => l.m2Gen);
    const sata = pick(ls, (l) => l.sataPorts);
    const maxMem = pick(ls, (l) => l.maxMemoryGB);
    return [
      ['general', 'Chipset', pick(ls, (l) => l.chipset)],
      ['general', w(lang, 'Μέγεθος', 'Form factor'), form && form !== 'Άλλο' ? form : null],
      ['general', 'WiFi', yesNo(lang, ls.some((l) => l.wifi))],
      ['general', 'BIOS Flashback', yesNo(lang, pick(ls, (l) => l.biosFlashback))],
      ['connections', 'Socket', pick(ls, (l) => l.socket)],
      ['connections', w(lang, 'Μνήμη', 'Memory'), pick(ls, (l) => l.memory)],
      ['connections', w(lang, 'Θέσεις RAM', 'RAM slots'), slots == null ? null : String(slots)],
      ['connections', w(lang, 'Μέγιστη μνήμη', 'Max memory'), maxMem == null ? null : `${num(lang, maxMem)} GB`],
      ['connections', w(lang, 'Θέσεις M.2', 'M.2 slots'), m2 == null ? null : `${m2}${gen ? ` (PCIe ${gen}.0)` : ''}`],
      ['connections', w(lang, 'Θύρες SATA', 'SATA ports'), sata == null ? null : String(sata)],
      ['general', w(lang, 'Συμβατοί επεξεργαστές', 'Compatible CPUs'), pick(ls, (l) => l.cpuSeries)],
      ['general', w(lang, 'Οικογένεια επεξεργαστή', 'CPU family'), pick(ls, (l) => l.cpuFamily)],
      ['general', 'Bluetooth', yesNo(lang, pick(ls, (l) => l.boardBluetooth))],
      ['general', w(lang, 'Φωτισμός RGB', 'RGB lighting'), yesNo(lang, pick(ls, (l) => l.boardRgb))],
      ['general', 'RGB header', yesNo(lang, pick(ls, (l) => l.rgbHeader))],
      ['general', 'Clear CMOS', yesNo(lang, pick(ls, (l) => l.clearCmos))],
      ['connections', w(lang, 'Κανάλια μνήμης', 'Memory channels'), pick(ls, (l) => l.memChannels)],
      ['connections', w(lang, 'Ταχύτητες μνήμης', 'Memory speeds'), pick(ls, (l) => l.memSpeeds)?.replace(/(\d+)OC/g, '$1 OC') ?? null],
      ['connections', w(lang, 'Κανάλια ήχου', 'Audio channels'), pick(ls, (l) => l.audioChannels)],
      ['connections', w(lang, 'Θέσεις PCIe x16', 'PCIe x16 slots'), (() => { const n = pick(ls, (l) => l.pcieX16); const g = pick(ls, (l) => l.pcieX16Gen); return n == null ? null : `${n}${g ? ` (PCIe ${g})` : ''}`; })()],
      ['connections', 'USB 3.2', cnt(pick(ls, (l) => l.usb32))],
      ['connections', 'USB 2.0', cnt(pick(ls, (l) => l.usb2))],
      ['connections', 'USB-C', cnt(pick(ls, (l) => l.usbC))],
      ['connections', 'HDMI', (() => { const n = pick(ls, (l) => l.hdmi); const v = pick(ls, (l) => l.hdmiVersion); return n == null ? null : `${n}${v ? ` (HDMI ${v})` : ''}`; })()],
      ['connections', 'DisplayPort', cnt(pick(ls, (l) => l.displayPort))],
      ['connections', 'Ethernet', cnt(pick(ls, (l) => l.ethernet))],
    ];
  },
  ram: (raw, lang) => {
    const ls = raw as L<RamListing>;
    const mods = pick(ls, (l) => l.modules);
    const cap = pick(ls, (l) => l.capacity);
    const speed = pick(ls, (l) => l.speed);
    const cl = pick(ls, (l) => l.cas);
    return [
      ['general', w(lang, 'Τύπος', 'Type'), pick(ls, (l) => l.type)],
      ['general', w(lang, 'Μορφή', 'Form factor'), pick(ls, (l) => l.formFactor)],
      ['general', w(lang, 'Σύνολο', 'Total'), cap == null ? null : `${num(lang, cap)} GB`],
      ['general', 'Kit', mods && cap ? `${mods} × ${num(lang, cap / mods)} GB` : null],
      ['general', w(lang, 'Ταχύτητα', 'Speed'), speed == null ? null : `${num(lang, speed)} MHz`],
      ['general', 'CL', cl == null ? null : `CL${cl}`],
    ];
  },
  storage: (raw, lang) => {
    const ls = raw as L<StorageListing>;
    const cap = pick(ls, (l) => l.capacity);
    const pcie = pick(ls, (l) => l.pcie);
    const rpm = pick(ls, (l) => l.rpm);
    const cache = pick(ls, (l) => l.cacheMB);
    const read = pick(ls, (l) => l.readMBs);
    const write = pick(ls, (l) => l.writeMBs);
    const tbw = pick(ls, (l) => l.tbw);
    const tier = pick(ls, (l) => l.tier);
    const TIER = { Consumer: w(lang, 'Οικιακός', 'Consumer'), NAS: 'NAS', Server: 'Server' };
    return [
      ['general', w(lang, 'Τύπος', 'Type'), pick(ls, (l) => l.media)],
      ['general', w(lang, 'Κατηγορία', 'Tier'), tier ? TIER[tier] : null],
      ['general', w(lang, 'Χωρητικότητα', 'Capacity'), cap == null ? null : cap >= 1000 ? `${num(lang, cap / 1000, 2)} TB` : `${num(lang, cap)} GB`],
      ['general', w(lang, 'Ανάγνωση', 'Read'), read == null ? null : `${num(lang, read)} MB/s`],
      ['general', w(lang, 'Εγγραφή', 'Write'), write == null ? null : `${num(lang, write)} MB/s`],
      ['general', 'DRAM', yesNo(lang, pick(ls, (l) => l.dram))],
      ['general', 'TBW', tbw == null ? null : `${num(lang, tbw)} TB`],
      ['general', w(lang, 'Ψύκτρα', 'Heatsink'), yesNo(lang, pick(ls, (l) => l.heatsink))],
      ['general', 'RPM', rpm == null ? null : num(lang, rpm)],
      ['general', w(lang, 'Μνήμη cache', 'Cache'), cache == null ? null : `${cache} MB`],
      ['dimensions', w(lang, 'Μέγεθος', 'Form factor'), pick(ls, (l) => l.formFactor)],
      ['connections', w(lang, 'Διεπαφή', 'Interface'), pick(ls, (l) => l.iface)],
      ['connections', 'PCIe', pcie == null ? null : `PCIe ${pcie}.0`],
    ];
  },
  psu: (raw, lang) => {
    const ls = raw as L<PsuListing>;
    const eff = pick(ls, (l) => l.efficiency);
    const mod = pick(ls, (l) => l.modular);
    const watts = pick(ls, (l) => l.watts);
    const MOD = { Full: w(lang, 'Πλήρως αρθρωτό', 'Fully modular'), Semi: w(lang, 'Ημι-αρθρωτό', 'Semi-modular'), Non: w(lang, 'Μη αρθρωτό', 'Non-modular') };
    return [
      ['general', w(lang, 'Απόδοση', 'Efficiency'), eff && eff !== 'Standard' ? `80 PLUS ${eff}` : null],
      ['general', w(lang, 'Καλώδια', 'Cables'), mod ? MOD[mod] : null],
      ['dimensions', w(lang, 'Μέγεθος', 'Form factor'), pick(ls, (l) => l.formFactor)],
      ['power', w(lang, 'Ισχύς', 'Power'), watts == null ? null : `${num(lang, watts)} W`],
    ];
  },
  case: (raw, lang) => {
    const ls = raw as L<CaseListing>;
    const size = pick(ls, (l) => l.size);
    const slots = pick(ls, (l) => l.fanSlots);
    const fans = firstOf(ls, (l) => l.fansIncluded);
    const rads = firstOf(ls, (l) => l.radiators);
    const posName = (p: keyof typeof POS | null) => (p ? w(lang, POS[p][0], POS[p][1]) : null);
    const fansText = fans?.map((f) => [`${f.n} ×${f.size ? ` ${f.size} mm` : ''}`, posName(f.pos)].filter(Boolean).join(' ')).join(', ');
    const radText = rads?.map((r) => `${posName(r.pos)} ${r.sizes.join('/')} mm`).join(', ');
    // '-' is a shop page's empty cell, not a mount.
    const mounts = pick(ls, (l) => (l.radiatorMounts === '-' ? null : l.radiatorMounts));
    return [
      ['general', w(lang, 'Μέγεθος', 'Size'), size && size !== 'Άλλο' ? size : null],
      ['general', w(lang, 'Παράθυρο', 'Window'), yesNo(lang, pick(ls, (l) => l.window))],
      ['general', 'RGB', yesNo(lang, ls.some((l) => l.rgb))],
      ['general', w(lang, 'Ανεμιστήρες στο κουτί', 'Fans included'), fansText ?? (pick(ls, (l) => l.hasFans) ? w(lang, 'Ναι', 'Yes') : null)],
      ['dimensions', w(lang, 'Μέγιστη μητρική', 'Largest board'), pick(ls, (l) => l.maxBoard)],
      ['dimensions', w(lang, 'Μέγιστη κάρτα γραφικών', 'Longest graphics card'), mm(lang, pick(ls, (l) => l.gpuMaxMm))],
      ['dimensions', w(lang, 'Μέγιστη ψύκτρα CPU', 'Tallest CPU cooler'), mm(lang, pick(ls, (l) => l.coolerMaxMm))],
      ['connections', w(lang, 'Θέσεις ανεμιστήρων', 'Fan positions'), slots == null ? null : String(slots)],
      ['connections', w(lang, 'Θέσεις ψυγείου', 'Radiator mounts'), radText ?? (mounts ? shopWords(lang, mounts.split(', ')) : null)],
    ];
  },
  fan: (raw, lang) => {
    const ls = raw as L<FanListing>;
    const pack = pick(ls, (l) => l.pack);
    const cfm = pick(ls, (l) => l.airflowCfm);
    const mmh = pick(ls, (l) => l.pressureMm);
    const type = pick(ls, (l) => l.fanType);
    return [
      ['general', w(lang, 'Μέγεθος', 'Size'), mm(lang, pick(ls, (l) => l.size))],
      ['general', w(lang, 'Τεμάχια', 'Pack'), pack == null ? null : String(pack)],
      ['general', w(lang, 'Τύπος', 'Type'), type == null ? null : type === 'airflow' ? w(lang, 'Ροή αέρα', 'Airflow') : w(lang, 'Στατική πίεση', 'Static pressure')],
      ['general', w(lang, 'Ροή αέρα', 'Airflow'), cfm == null ? null : `${num(lang, cfm, 1)} CFM`],
      ['general', w(lang, 'Στατική πίεση', 'Static pressure'), mmh == null ? null : `${num(lang, mmh, 2)} mmH₂O`],
      ['general', 'RGB', yesNo(lang, ls.some((l) => l.rgb))],
      ['connections', w(lang, 'Βύσμα', 'Connector'), pick(ls, (l) => l.connector) ?? (ls.some((l) => l.pwm) ? '4-pin PWM' : null)],
    ];
  },
  cooler: (raw, lang) => {
    const ls = raw as L<CoolerListing>;
    const aio = pick(ls, (l) => l.type) === 'AIO';
    const sockets = coolerSocketList(ls, lang);
    return [
      ['general', w(lang, 'Τύπος', 'Type'), aio ? 'AIO' : w(lang, 'Αέρα', 'Air')],
      ['general', 'RGB', yesNo(lang, ls.some((l) => l.rgb))],
      aio
        ? ['dimensions', w(lang, 'Ψυγείο', 'Radiator'), mm(lang, pick(ls, (l) => l.radiator))]
        : ['dimensions', w(lang, 'Ύψος', 'Height'), mm(lang, pick(ls, (l) => l.heightMm))],
      ['connections', 'Sockets', sockets],
    ];
  },
  monitor: (raw, lang) => {
    const ls = raw as L<MonitorListing>;
    const page = w(lang, 'από τη σελίδα του καταστήματος', 'from the shop page');
    // The title's value wins; what the title does not state is filled from the shop page, and tagged so.
    const both = <V,>(title: (l: MonitorListing) => V | null | undefined, pg: (l: MonitorListing) => V | null | undefined): [V | null, string | undefined] => {
      const t = pick(ls, title);
      if (t != null) return [t, undefined];
      const p = pick(ls, pg);
      return p == null ? [null, undefined] : [p, page];
    };
    const [size, sizeTag] = both((l) => l.size, (l) => l.pgSize);
    const [height, heightTag] = both((l) => l.height, (l) => l.pgHeight);
    const [width, widthTag] = both((l) => l.width, (l) => l.pgWidth);
    const [hz, hzTag] = both((l) => l.hz, (l) => l.pgHz);
    const [panel, panelTag] = both((l) => l.panel as string | null, (l) => l.pgPanel);
    const list = (get: (l: MonitorListing) => string[] | null | undefined) => pick(ls, (l) => { const v = get(l); return v && shopWords(lang, v); });
    const ms = pick(ls, (l) => l.pgResponseMs);
    const nits = pick(ls, (l) => l.pgNits);
    const contrast = pick(ls, (l) => l.pgContrast);
    return [
      ['general', w(lang, 'Διαγώνιος', 'Diagonal'), size == null ? null : `${num(lang, size)}"`, sizeTag],
      ['general', w(lang, 'Ανάλυση', 'Resolution'), height == null ? null : width == null ? `${height}p` : `${width} × ${height}`, heightTag ?? widthTag],
      ['general', w(lang, 'Ρυθμός ανανέωσης', 'Refresh rate'), hz == null ? null : `${hz} Hz`, hzTag],
      ['general', 'Panel', panel, panelTag],
      ['general', w(lang, 'Χρόνος απόκρισης', 'Response time'), ms == null ? null : `${num(lang, ms)} ms`],
      ['general', w(lang, 'Φωτεινότητα', 'Brightness'), nits == null ? null : `${num(lang, nits)} cd/m²`],
      ['general', w(lang, 'Αντίθεση', 'Contrast'), contrast == null ? null : `${num(lang, contrast)}:1`],
      ['general', 'HDR', yesNo(lang, pick(ls, (l) => l.pgHdr))],
      ['general', w(lang, 'Καμπυλωτή', 'Curved'), yesNo(lang, pick(ls, (l) => l.pgCurved))],
      ['general', 'Ultrawide', yesNo(lang, pick(ls, (l) => l.pgUltrawide))],
      ['general', w(lang, 'Λόγος διαστάσεων', 'Aspect ratio'), pick(ls, (l) => l.pgAspect)],
      ['dimensions', w(lang, 'Βάση VESA', 'VESA mount'), pick(ls, (l) => l.pgVesa)],
      ['power', w(lang, 'Ενεργειακή κλάση', 'Energy class'), pick(ls, (l) => l.pgEnergy)],
      ['connections', w(lang, 'Θύρες', 'Ports'), list((l) => l.pgConnectors)],
      ['connections', w(lang, 'Λειτουργίες', 'Features'), list((l) => l.pgFeatures)],
    ];
  },
};

/** The model's full specs in groups (general, dimensions, power, connections); empty values and groups are left out. */
export function specGroups(cat: Category, listings: BaseListing[], lang: Lang, estimate?: Estimate): SpecGroup[] {
  const rows = FULL[cat](listings, lang, estimate);
  return SPEC_GROUP_ORDER.map((id) => ({
    id,
    items: rows
      .filter((r): r is [SpecGroupId, string, string, string?] => r[0] === id && r[2] != null && r[2] !== '')
      .map((r) => ({ label: r[1], value: r[2], ...(r[3] ? { tag: r[3] } : {}) })),
  })).filter((g) => g.items.length > 0);
}
