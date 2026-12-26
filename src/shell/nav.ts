// The site's sections, in one place: names (docs/phase1/glossary.md), icons, the menu families and their groups
// (plan, "Αρχική σελίδα, πλοήγηση και URLs") and the words global search matches categories by.
// Σύγκριση and Προσφορές are not listed until their pages exist (owner, 2026-10-04; backlog #11, #12).
import { Box, CircuitBoard, Cpu, Fan, HardDrive, Headphones, Laptop, MemoryStick, Microchip, Monitor, Mouse, Plug, RectangleHorizontal, Snowflake, Wrench, type LucideIcon } from 'lucide-react';
import { tr, type Lang, type Text } from '../lib/i18n';
import { REGISTRY } from '../lib/registry';
import type { Category } from '../types';
import type { Crumb } from '../ui/nav';
import { UI } from '../ui/strings';

export interface Section {
  name: Text;
  /** One of them, for a builder slot ("Κάρτα γραφικών"). */
  one?: Text;
  icon: LucideIcon;
  /** Extra words search matches this section by (both languages, common abbreviations). */
  words: string[];
}

export const CATS: Record<Category, Section> = {
  cpu: { name: { el: 'Επεξεργαστές', en: 'Processors' }, one: { el: 'Επεξεργαστής', en: 'Processor' }, icon: Cpu, words: ['επεξεργαστής', 'cpu', 'cpus', 'processor'] },
  mobo: { name: { el: 'Μητρικές', en: 'Motherboards' }, one: { el: 'Μητρική', en: 'Motherboard' }, icon: Microchip, words: ['μητρική', 'motherboard', 'mobo', 'mainboard', 'mainboards'] },
  ram: { name: { el: 'Μνήμη RAM', en: 'Memory' }, one: { el: 'Μνήμη RAM', en: 'Memory' }, icon: MemoryStick, words: ['μνήμη', 'μνήμες', 'ram', 'memory'] },
  gpu: { name: { el: 'Κάρτες γραφικών', en: 'Graphics cards' }, one: { el: 'Κάρτα γραφικών', en: 'Graphics card' }, icon: CircuitBoard, words: ['κάρτα γραφικών', 'gpu', 'gpus', 'vga'] },
  storage: { name: { el: 'Δίσκοι', en: 'Storage' }, one: { el: 'Δίσκος', en: 'Storage drive' }, icon: HardDrive, words: ['δίσκος', 'ssd', 'ssds', 'hdd', 'hdds', 'nvme', 'σκληρός', 'σκληροί'] },
  case: { name: { el: 'Κουτιά', en: 'Cases' }, one: { el: 'Κουτί', en: 'Case' }, icon: Box, words: ['κουτί', 'case', 'tower', 'πύργος', 'πύργοι'] },
  psu: { name: { el: 'Τροφοδοτικά', en: 'Power supplies' }, one: { el: 'Τροφοδοτικό', en: 'Power supply' }, icon: Plug, words: ['τροφοδοτικό', 'psu', 'psus', 'power supply'] },
  cooler: { name: { el: 'Ψύκτρες CPU', en: 'CPU coolers' }, one: { el: 'Ψύκτρα CPU', en: 'CPU cooler' }, icon: Snowflake, words: ['ψύκτρα', 'ψύκτρες', 'cooler', 'coolers', 'aio', 'υδρόψυξη'] },
  fan: { name: { el: 'Ανεμιστήρες', en: 'Case fans' }, one: { el: 'Ανεμιστήρες', en: 'Case fans' }, icon: Fan, words: ['ανεμιστήρας', 'fan', 'fans', 'case fan'] },
  // In the menu only once published (registry `visible`).
  monitor: { name: { el: 'Οθόνες', en: 'Monitors' }, one: { el: 'Οθόνη', en: 'Monitor' }, icon: Monitor, words: ['οθόνη', 'monitor', 'display', 'displays', 'screen', 'screens'] },
  mouse: { name: { el: 'Ποντίκια', en: 'Mice' }, one: { el: 'Ποντίκι', en: 'Mouse' }, icon: Mouse, words: ['ποντίκι', 'ποντίκια', 'mouse', 'mice'] },
  headphones: { name: { el: 'Ακουστικά', en: 'Headphones & Earphones' }, one: { el: 'Ακουστικά', en: 'Headphones' }, icon: Headphones, words: ['ακουστικά', 'ακουστικό', 'ψείρες', 'headphone', 'headphones', 'earphone', 'earphones', 'earbud', 'earbuds', 'headset', 'headsets', 'airpods', 'handsfree'] },
  laptops: { name: { el: 'Laptops', en: 'Laptops' }, one: { el: 'Laptop', en: 'Laptop' }, icon: Laptop, words: ['laptop', 'laptops', 'notebook', 'notebooks', 'φορητός', 'φορητό', 'φορητοί', 'λάπτοπ', 'macbook', 'chromebook', 'ultrabook'] },
  mousepad: { name: { el: 'Mousepads', en: 'Mousepads' }, one: { el: 'Mousepad', en: 'Mousepad' }, icon: RectangleHorizontal, words: ['mousepad', 'mousepads', 'mouse pad', 'mouse pads', 'desk mat', 'deskmat', 'πατάκι ποντικιού', 'επιφάνεια ποντικιού'] },
};

export const BUILDER: Section = { name: 'PC Builder', icon: Wrench, words: ['builder', 'συναρμολόγηση', 'build', 'σύνθεση'] };

const PERIPHERALS_TITLE: Text = { el: 'Περιφερειακά', en: 'Peripherals' };
const LAPTOPS_TITLE: Text = { el: 'Laptops', en: 'Laptops' };
const PARTS_TITLE: Text = { el: 'Εξαρτήματα PC', en: 'PC parts' };

export interface Group { title: Text; cats: Category[] }
export interface Family { id: 'parts' | 'peripherals' | 'laptops'; title: Text; groups: Group[] }

// Families hold groups; a family with one group shows no group title (it would repeat the family's).
const ALL_FAMILIES: Family[] = [
  {
    id: 'parts',
    title: PARTS_TITLE,
    groups: [
      { title: { el: 'Βασικά', en: 'Core parts' }, cats: ['cpu', 'mobo', 'ram', 'gpu', 'storage'] },
      { title: { el: 'Κουτί, ρεύμα και ψύξη', en: 'Case, power and cooling' }, cats: ['case', 'psu', 'cooler', 'fan'] },
    ],
  },
  { id: 'peripherals', title: PERIPHERALS_TITLE, groups: [{ title: PERIPHERALS_TITLE, cats: ['monitor', 'mouse', 'headphones', 'mousepad'] }] },
  { id: 'laptops', title: LAPTOPS_TITLE, groups: [{ title: LAPTOPS_TITLE, cats: ['laptops'] }] },
];
/** Menu families of the published categories only: a hidden one (registry `visible: false`) is in no menu. */
export const FAMILIES: Family[] = ALL_FAMILIES.map((f) => ({
  ...f,
  groups: f.groups.map((g) => ({ ...g, cats: g.cats.filter((c) => REGISTRY[c].visible) })).filter((g) => g.cats.length > 0),
})).filter((f) => f.groups.length > 0);
export const GROUPS = FAMILIES.flatMap((f) => f.groups);
export const familyCats = (f: Family) => f.groups.flatMap((g) => g.cats);
/** Published peripherals, for the home page's own row. */
export const PERIPHERAL_CATS = GROUPS.flatMap((g) => g.cats).filter((c) => REGISTRY[c].domain === 'peripherals');

/** Phase 1 links (real URLs; the model pages come in Phase 3, so a model opens its category searched). */
export const href = {
  home: '/',
  parts: '/parts',
  builder: '/builder',
  category: (c: Category) => `/${c}`,
  /** A model's page: /<category>/<slug> (the slug comes with the search hit / lib/slug.modelSlug). */
  model: (c: Category, slug: string) => `/${c}/${slug}`,
  search: (c: Category, q: string) => `/search?q=${encodeURIComponent(q.trim())}&cat=${c}`,
  maker: (c: Category, maker: string) =>
    `/${c}?${c === 'gpu' ? 'partner' : 'brand'}=${encodeURIComponent(maker.toLowerCase().replace(/[^\p{L}\p{N}.+×]+/gu, '-'))}`,
};

/** One breadcrumb format everywhere: Αρχική / Εξαρτήματα PC (Περιφερειακά; none for laptops) / <category> [/ <product>]. */
export const catCrumbs = (lang: Lang, cat: Category, last?: string): Crumb[] => {
  const { domain } = REGISTRY[cat];
  return [
    { label: tr(lang, UI.home), href: href.home },
    // Laptops are a family of one: its crumb would repeat the category's.
    ...(domain === 'laptops' ? [] : [{ label: tr(lang, { peripherals: PERIPHERALS_TITLE, components: PARTS_TITLE }[domain]), href: href.parts }]),
    last ? { label: tr(lang, CATS[cat].name), href: href.category(cat) } : { label: tr(lang, CATS[cat].name) },
    ...(last ? [{ label: last }] : []),
  ];
};
