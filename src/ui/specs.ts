// The spec line (plan, "Νέα ταυτότητα και design system"): the 3–5 specs that matter most in each
// category, always in the same order. A spec the data doesn't state is shown as "label —", never
// skipped, so the order stays the same from row to row. Values are the most common across a model's
// listings (as v1's builder takes them).
import { cpuWatts } from '../engine/data/cpuPower';
import { tr, type Lang, type Text } from '../lib/i18n';
import { GROUP_NAMES, MOUSE_CONNECTION, mouseConnection, padSize, laptopCpuName } from '../lib/categoryRules';
import { mostCommon } from '../lib/data';
import { cpuThreads } from '../lib/cpuThreads';
import { cpuClockGhz } from '../lib/cpuClock';
import type {
  BaseListing,
  Category,
  CaseListing,
  CoolerListing,
  CpuListing,
  FanListing,
  GpuListing,
  MoboListing,
  MonitorListing,
  MouseListing,
  MousepadListing,
  LaptopListing,
  HeadphonesListing,
  PsuListing,
  RamListing,
  StorageListing,
} from '../types';
import { num } from './strings';

export interface Spec {
  /** Shown before the value when the value alone would be unclear ("μήκος 300 mm"), and with "—". */
  label: string;
  value: string | null;
}

export type L<T> = T[];
export const pick = <T, V>(ls: L<T>, f: (l: T) => V | null | undefined) => mostCommon(ls.map(f));
/** A CPU model's threads (src/lib/cpuThreads.ts): its listings' titles, else the chip's line and the model's cores. */
export const threadsOf = (ls: CpuListing[], cores: number | null) => (ls.length ? cpuThreads(ls[0].chip, cores, ls.map((l) => l.title)) : null);
/** "3,8 GHz" or "3,6–5,2 GHz" (src/lib/cpuClock.ts); null when no title states a clock. */
export const clockOf = (lang: Lang, ls: CpuListing[]) => {
  const c = ls.length ? cpuClockGhz(ls.map((l) => l.title)) : null;
  return c == null ? null : `${c[0] === c[1] ? num(lang, c[0], 2) : `${num(lang, c[0], 2)}–${num(lang, c[1], 2)}`} GHz`;
};
const WATTS_LABEL = {
  base: { el: 'Βασική ισχύς (TDP)', en: 'Base power (TDP)' },
  max: { el: 'Μέγιστη ισχύς (turbo)', en: 'Max power (turbo)' },
  shop: { el: 'TDP (από κατάστημα)', en: 'TDP (from shops)' },
} satisfies Record<string, Text>;
/** A CPU's base and max power, the maker's figures; the shops' TDP mixes the two, so it shows only when the maker's are unknown, under its own label. */
export function cpuPowerSpecs(ls: CpuListing[]): { label: Text; watts: number | null }[] {
  const { base, max } = cpuWatts(String(ls[0]?.chip));
  return base == null && max == null
    ? [{ label: WATTS_LABEL.shop, watts: pick(ls, (l) => l.tdp) ?? null }, { label: WATTS_LABEL.max, watts: null }]
    : [{ label: WATTS_LABEL.base, watts: base }, { label: WATTS_LABEL.max, watts: max }];
}
export const w = (lang: Lang, el: string, en: string) => (lang === 'el' ? el : en);
export const mm = (lang: Lang, n: number | null) => (n == null ? null : `${num(lang, n)} mm`);
/** "221–281 mm" when the offers' cards differ (C1: the most common length misleads whoever checks the case). */
export const mmRange = (lang: Lang, values: (number | null | undefined)[]): string | null => {
  const v = values.filter((x): x is number => x != null);
  if (!v.length) return null;
  const min = Math.min(...v);
  const max = Math.max(...v);
  return min === max ? mm(lang, min) : `${num(lang, min)}–${mm(lang, max)}`;
};
/** The makers behind a model's offers, cheapest first: named up to four, else counted (C1: never one of many alone). */
export const makersText = (lang: Lang, values: (string | null | undefined)[]): string | null => {
  const names = new Map<string, string>();
  for (const v of values) if (v && !names.has(v.toLowerCase())) names.set(v.toLowerCase(), v);
  if (!names.size) return null;
  return names.size <= 4 ? [...names.values()].join(', ') : `${num(lang, names.size)} ${w(lang, 'κατασκευαστές', 'makers')}`;
};
/** A cooler's sockets: the stated ones, then those only a shop title names (`socketsTitle`), marked as such. */
export function coolerSocketList(ls: BaseListing[], lang: Lang, keep: (socket: string) => boolean = () => true): string | null {
  const read = (f: (l: CoolerListing) => string | null | undefined) =>
    (pick(ls as L<CoolerListing>, f) ?? '').split(',').map((x) => x.trim()).filter((x) => x && keep(x));
  const titled = read((l) => l.socketsTitle).join(', ');
  return [read((l) => l.sockets).join(', '), titled && `${w(lang, 'από τίτλο', 'from title')}: ${titled}`].filter(Boolean).join(' · ') || null;
}
/** "μήκος 300 mm": a labelled value, or null when unknown. */
const labelled = (label: string, v: string | null) => (v == null ? null : `${label} ${v}`);

const SPECS: { [C in Category]: (ls: BaseListing[], lang: Lang) => Spec[] } = {
  laptops: (raw, lang) => {
    const ls = raw as L<LaptopListing>;
    const screen = pick(ls, (l) => l.screenInch);
    const cpu = pick(ls, (l) => l.cpu);
    const ram = pick(ls, (l) => l.ramGB);
    const ssd = pick(ls, (l) => l.ssdGB);
    const gpu = pick(ls, (l) => l.gpu);
    return [
      { label: w(lang, 'οθόνη', 'screen'), value: screen == null ? null : `${num(lang, screen)}"` },
      { label: w(lang, 'επεξεργαστής', 'processor'), value: cpu == null ? null : laptopCpuName(cpu) },
      { label: 'RAM', value: ram == null ? null : `${num(lang, ram)} GB` },
      { label: w(lang, 'αποθήκευση', 'storage'), value: ssd == null ? null : ssd >= 1000 ? `${num(lang, ssd / 1000)} TB` : `${num(lang, ssd)} GB` },
      { label: w(lang, 'γραφικά', 'graphics'), value: gpu == null ? null : gpu.toUpperCase() },
    ];
  },
  mousepad: (raw, lang) => {
    const ls = raw as L<MousepadListing>;
    const size = pick(ls, (l) => l.size);
    const widths = pick(ls, (l) => l.widthMm);
    const heights = pick(ls, (l) => l.heightMm);
    const dims = padSize({ widthMm: widths ?? null, heightMm: heights ?? null });
    return [
      { label: w(lang, 'μέγεθος', 'size'), value: size ?? null },
      { label: w(lang, 'διαστάσεις', 'dimensions'), value: dims },
    ];
  },
  headphones: (raw, lang) => {
    const ls = raw as L<HeadphonesListing>;
    const form = pick(ls, (l) => l.formFactor);
    const connection = pick(ls, (l) => l.connection);
    const anc = pick(ls, (l) => l.anc);
    const battery = pick(ls, (l) => l.batteryHours);
    return [
      { label: w(lang, 'τύπος', 'type'), value: form == null ? null : tr(lang, GROUP_NAMES[form]) },
      { label: w(lang, 'σύνδεση', 'connection'), value: connection == null ? null : tr(lang, GROUP_NAMES[connection]) },
      { label: 'ANC', value: anc == null ? null : anc ? w(lang, 'Ναι', 'Yes') : w(lang, 'Όχι', 'No') },
      { label: w(lang, 'μπαταρία', 'battery'), value: battery == null ? null : `${num(lang, battery)} h` },
    ];
  },
  mouse: (raw, lang) => {
    const ls = raw as L<MouseListing>;
    const connection = pick(ls, mouseConnection);
    const dpi = pick(ls, (l) => l.dpi);
    const hz = pick(ls, (l) => l.pollingHz);
    const buttons = pick(ls, (l) => l.buttons);
    return [
      { label: w(lang, 'σύνδεση', 'connection'), value: connection == null ? null : tr(lang, MOUSE_CONNECTION[connection]) },
      { label: 'DPI', value: dpi == null ? null : `${num(lang, dpi)} DPI` },
      { label: 'polling', value: hz == null ? null : `${num(lang, hz)} Hz` },
      { label: w(lang, 'κουμπιά', 'buttons'), value: buttons == null ? null : `${buttons} ${w(lang, 'κουμπιά', 'buttons')}` },
    ];
  },
  gpu: (raw, lang) => {
    const ls = raw as L<GpuListing>;
    const vram = pick(ls, (l) => l.vram);
    const mem = pick(ls, (l) => l.memType);
    const psu = pick(ls, (l) => l.minPsu);
    return [
      { label: 'VRAM', value: vram == null ? null : `${vram} GB${mem ? ` ${mem}` : ''}` },
      { label: w(lang, 'μήκος', 'length'), value: labelled(w(lang, 'μήκος', 'length'), mmRange(lang, ls.map((l) => l.lengthMm))) },
      { label: w(lang, 'τροφοδοτικό', 'PSU'), value: psu == null ? null : `${w(lang, 'τροφοδοτικό', 'PSU')} ≥ ${num(lang, psu)} W` },
    ];
  },
  cpu: (raw, lang) => {
    const ls = raw as L<CpuListing>;
    const cores = pick(ls, (l) => l.cores);
    const threads = threadsOf(ls, cores);
    const clock = clockOf(lang, ls);
    const igpu = pick(ls, (l) => l.igpu);
    return [
      { label: w(lang, 'πυρήνες', 'cores'), value: cores == null ? null : `${cores} ${w(lang, 'πυρήνες', 'cores')}${threads == null ? '' : ` / ${threads} ${w(lang, 'νήματα', 'threads')}`}` },
      { label: 'socket', value: pick(ls, (l) => l.socket) },
      { label: w(lang, 'γραφικά', 'graphics'), value: igpu == null ? null : igpu ? w(lang, 'με γραφικά', 'with graphics') : w(lang, 'χωρίς γραφικά', 'no graphics') },
      ...cpuPowerSpecs(ls).map(({ label, watts }) => ({ label: tr(lang, label), value: labelled(tr(lang, label), watts == null ? null : `${watts} W`) })),
      { label: w(lang, 'ρολόι', 'clock'), value: clock },
    ];
  },
  mobo: (raw, lang) => {
    const ls = raw as L<MoboListing>;
    const form = pick(ls, (l) => l.formFactor);
    return [
      { label: 'socket', value: pick(ls, (l) => l.socket) },
      { label: 'chipset', value: pick(ls, (l) => l.chipset) },
      { label: w(lang, 'μέγεθος', 'size'), value: form && form !== 'Άλλο' ? form : null },
      { label: w(lang, 'μνήμη', 'memory'), value: pick(ls, (l) => l.memory) },
      { label: 'WiFi', value: ls.some((l) => l.wifi) ? 'WiFi' : w(lang, 'χωρίς WiFi', 'no WiFi') },
    ];
  },
  ram: (raw, lang) => {
    const ls = raw as L<RamListing>;
    const mods = pick(ls, (l) => l.modules);
    const cap = pick(ls, (l) => l.capacity);
    const speed = pick(ls, (l) => l.speed);
    const cl = pick(ls, (l) => l.cas);
    return [
      { label: w(lang, 'τύπος', 'type'), value: pick(ls, (l) => l.type) },
      { label: 'kit', value: mods && cap ? `${mods} × ${num(lang, cap / mods)} GB` : null },
      { label: w(lang, 'ταχύτητα', 'speed'), value: speed == null ? null : `${speed} MHz` },
      { label: 'CL', value: cl == null ? null : `CL${cl}` },
    ];
  },
  storage: (raw, lang) => {
    const ls = raw as L<StorageListing>;
    const media = pick(ls, (l) => l.media);
    const iface = pick(ls, (l) => l.iface);
    const pcie = pick(ls, (l) => l.pcie);
    const type = media === 'HDD' ? 'HDD' : iface === 'NVMe' ? `NVMe${pcie ? ` Gen${pcie}` : ''}` : iface ? `${iface} SSD` : 'SSD';
    if (media === 'HDD') {
      const rpm = pick(ls, (l) => l.rpm);
      const cache = pick(ls, (l) => l.cacheMB);
      return [
        { label: w(lang, 'τύπος', 'type'), value: type },
        { label: w(lang, 'μέγεθος', 'size'), value: pick(ls, (l) => l.formFactor) },
        { label: 'rpm', value: rpm == null ? null : `${num(lang, rpm)} rpm` },
        { label: 'cache', value: cache == null ? null : `${cache} MB cache` },
      ];
    }
    const read = pick(ls, (l) => l.readMBs);
    const dram = pick(ls, (l) => l.dram);
    return [
      { label: w(lang, 'τύπος', 'type'), value: type },
      { label: w(lang, 'μέγεθος', 'size'), value: pick(ls, (l) => l.formFactor) },
      { label: w(lang, 'ανάγνωση', 'read'), value: read == null ? null : `${num(lang, read)} MB/s` },
      { label: 'DRAM', value: dram == null ? null : dram ? 'DRAM' : w(lang, 'χωρίς DRAM', 'no DRAM') },
    ];
  },
  psu: (raw, lang) => {
    const ls = raw as L<PsuListing>;
    const eff = pick(ls, (l) => l.efficiency);
    const mod = pick(ls, (l) => l.modular);
    const MOD = { Full: w(lang, 'πλήρως αρθρωτό', 'fully modular'), Semi: w(lang, 'ημι-αρθρωτό', 'semi-modular'), Non: w(lang, 'μη αρθρωτό', 'non-modular') };
    return [
      { label: w(lang, 'ισχύς', 'power'), value: `${num(lang, pick(ls, (l) => l.watts) ?? 0)} W` },
      { label: w(lang, 'απόδοση', 'efficiency'), value: eff && eff !== 'Standard' ? `80 PLUS ${eff}` : null },
      { label: w(lang, 'καλώδια', 'cables'), value: mod ? MOD[mod] : null },
      { label: w(lang, 'μέγεθος', 'size'), value: pick(ls, (l) => l.formFactor) },
    ];
  },
  case: (raw, lang) => {
    const ls = raw as L<CaseListing>;
    const size = pick(ls, (l) => l.size);
    const board = pick(ls, (l) => l.maxBoard);
    return [
      { label: w(lang, 'μέγεθος', 'size'), value: size && size !== 'Άλλο' ? size : null },
      { label: w(lang, 'μητρική', 'board'), value: board ? w(lang, `έως ${board}`, `up to ${board}`) : null },
      { label: w(lang, 'κάρτα', 'card'), value: labelled(`${w(lang, 'κάρτα', 'card')} ≤`, mm(lang, pick(ls, (l) => l.gpuMaxMm))) },
      { label: w(lang, 'ψύκτρα', 'cooler'), value: labelled(`${w(lang, 'ψύκτρα', 'cooler')} ≤`, mm(lang, pick(ls, (l) => l.coolerMaxMm))) },
    ];
  },
  fan: (raw, lang) => {
    const ls = raw as L<FanListing>;
    const pack = pick(ls, (l) => l.pack);
    const conn = pick(ls, (l) => l.connector) ?? (ls.some((l) => l.pwm) ? '4-pin PWM' : null);
    return [
      { label: w(lang, 'μέγεθος', 'size'), value: mm(lang, pick(ls, (l) => l.size)) },
      { label: w(lang, 'τεμάχια', 'pack'), value: pack == null ? null : pack > 1 ? `× ${pack}` : w(lang, '1 τεμάχιο', 'single') },
      { label: w(lang, 'βύσμα', 'connector'), value: conn },
      { label: 'RGB', value: ls.some((l) => l.rgb) ? 'RGB' : w(lang, 'χωρίς RGB', 'no RGB') },
    ];
  },
  cooler: (raw, lang) => {
    const ls = raw as L<CoolerListing>;
    const aio = pick(ls, (l) => l.type) === 'AIO';
    const sockets = coolerSocketList(ls, lang, (x) => /^(AM5|AM4|LGA1851|LGA1700)$/.test(x));
    return [
      { label: w(lang, 'τύπος', 'type'), value: aio ? 'AIO' : w(lang, 'Αέρα', 'Air') },
      aio
        ? { label: w(lang, 'ψυγείο', 'radiator'), value: labelled(w(lang, 'ψυγείο', 'radiator'), mm(lang, pick(ls, (l) => l.radiator))) }
        : { label: w(lang, 'ύψος', 'height'), value: labelled(w(lang, 'ύψος', 'height'), mm(lang, pick(ls, (l) => l.heightMm))) },
      { label: 'sockets', value: sockets },
    ];
  },
  monitor: (raw, lang) => {
    const ls = raw as L<MonitorListing>;
    const size = pick(ls, (l) => l.size);
    const height = pick(ls, (l) => l.height);
    const hz = pick(ls, (l) => l.hz);
    return [
      { label: w(lang, 'διαγώνιος', 'diagonal'), value: size == null ? null : `${num(lang, size)}"` },
      { label: w(lang, 'ανάλυση', 'resolution'), value: height == null ? null : `${height}p` },
      { label: w(lang, 'ανανέωση', 'refresh'), value: hz == null ? null : `${hz} Hz` },
    ];
  },
};

export const specsOf = (cat: Category, listings: BaseListing[], lang: Lang): Spec[] => SPECS[cat](listings, lang);
