// The builder on the v2 engine (step 5 task 9; replaces v1's rules in builder.ts): the build as engine parts, which
// steps can be skipped, the build's status and the summary's "not checked yet" line. Types only from the engine: the
// findings come from the pick worker (candidates) or the engine's lazy chunk (the build, builderState.ts).
import type { Finding, Part, Resolution, RuleId, Use } from '../engine';
import { slotFields, slotModels, type Build } from './builderData';
import type { Model } from './data';
import { labelOfFinding, type Label } from './fitLabel';
import { plural, type Lang, type Text } from './text';
import type { Line } from './buildStore';
import { NOTE_FORMS, PROBLEM_FORMS } from '../ui/builderStrings';
import { PART_FIELDS, SLOTS, type Slot } from './slots';
import type { BaseListing, StorageListing } from '../types';

/** The builder's in-memory build (rows loaded from the step files). */
export interface ActiveBuild {
  /** Exact loaded choices only; a pinned line without its listing is not checked using a sibling. */
  resolvedOffers?: Partial<Record<Slot | 'storage2', BaseListing | null>>;
  parts: Build;
  storage2?: Model<StorageListing>;
  fanQty: number;
  offers: Partial<Record<Slot | 'storage2', string>>;
  use: Use['kind'] | null;
  res: Resolution | null;
  budget: number | null;
}

/**
 * A builder model as an engine part: the step file's row carries every engine field (derive.ts builderRow writes the
 * model-wide values on it), so the part is the row's `PART_FIELDS` — the same fields pick mode's `toPart` copies.
 */
export function partOf(slot: Slot, m: Model<BaseListing>, quantity = 1, key = m.key): Part {
  const row = m.cheapest as unknown as Record<string, unknown>;
  const fields: Record<string, unknown> = {};
  for (const f of PART_FIELDS[slot]) fields[f] = row[f] ?? null;
  return { category: slot, key, name: m.chip, quantity, fields };
}

/** The existing adapters applied to one exact listing, without borrowing sibling measurements. */
export function fieldsForListing(slot: Slot, listing: BaseListing): Record<string, unknown> {
  const model = slotModels(slot, [listing] as never[])[0];
  const shared = slotFields(slot, model);
  const own = listing as unknown as Record<string, unknown>;
  return Object.fromEntries(PART_FIELDS[slot].map((f) => [f, f in shared ? shared[f] : own[f] ?? null]));
}

/** The build's parts in `SLOTS` order: fans with their quantity, the second drive a part of its own (key `<key>#2`). */
export function toParts(b: ActiveBuild): Part[] {
  const out = SLOTS.filter((s) => b.parts[s]).map((s) => partOf(s, b.parts[s] as never, s === 'fan' ? b.fanQty : 1));
  if (b.storage2) out.push(partOf('storage', b.storage2 as never, 1, `${b.storage2.key}#2`));
  return out.map((part) => {
    const line = part.category === 'storage' && part.key.endsWith('#2') ? 'storage2' : part.category as Slot;
    if (!b.offers[line]) return part;
    const listing = b.resolvedOffers?.[line];
    if (!listing) return { ...part, fields: {} };
    return { ...part, fields: fieldsForListing(part.category as Slot, listing) };
  });
}

/** The engine context the builder adds to the BIOS table (the worker adds that itself: a function can't be posted). */
export const engineUse = (b: Pick<ActiveBuild, 'use' | 'res'>): Use | undefined =>
  b.use ? (b.res ? { kind: b.use, res: b.res } : { kind: b.use }) : undefined;

/**
 * The build without its card and cooler: evaluated, it gives the CPU's own rule 11 / 12 findings that `optionalSlot`
 * reads, also when a card or cooler is chosen (a chosen cooler for an 8600G Box is still optional).
 */
export const withoutOptional = (parts: Part[]): Part[] => parts.filter((p) => p.category !== 'gpu' && p.category !== 'cooler');

/** A finding about the CPU alone (rules 11 and 12 with no cooler / card chosen). */
const alone = (findings: Finding[], rule: RuleId) => findings.find((f) => f.rule === rule && f.parts.length === 1);

/**
 * Can the step be skipped, and why (#8; both modes): the card when the CPU has graphics (rule 12), the cooler when the
 * CPU has one in the box (rule 11), fans always. `findings`: of the build `withoutOptional`; null while the engine
 * hasn't answered (then the card and cooler count as required). With no CPU yet the card is optional and the cooler is
 * not (as v1). Any other part is required.
 */
export function optionalSlot(slot: Slot, findings: Finding[] | null): { optional: boolean; why?: Text } {
  if (slot === 'fan') return { optional: true };
  if (!findings) return { optional: false };
  if (slot === 'gpu') {
    const f = alone(findings, 12);
    if (!f) return { optional: !findings.some((x) => x.rule === 12) };
    if (f.status === 'pass') return { optional: true, why: { el: 'Ο επεξεργαστής έχει ενσωματωμένα γραφικά: η κάρτα είναι προαιρετική.', en: 'The CPU has integrated graphics: a card is optional.' } };
    return { optional: false, why: f.message };
  }
  if (slot === 'cooler') {
    const f = alone(findings, 11);
    if (!f) return { optional: false };
    if (f.status === 'pass') return { optional: true, why: f.message };
    return { optional: false, why: f.message };
  }
  return { optional: false };
}

/** The parts still to choose (C8): every required slot without a part. */
export const missingSlots = (b: Build, findings: Finding[] | null): Slot[] =>
  SLOTS.filter((s) => !b[s] && !optionalSlot(s, findings).optional);

/**
 * The build's status (#18, C8): `missing` while required parts are missing (never "everything fits" for an unfinished
 * build), then `checking` while the engine hasn't answered (null findings: never "everything fits"), then errors, then
 * warnings, else ok; with the count of checks per label. Rules 26–30 are advice (notes): they never set the kind.
 */
export function buildStatus(
  findings: Finding[] | null,
  missing: Slot[],
): { kind: 'missing' | 'checking' | 'error' | 'warning' | 'ok'; counts: Record<Label, number> } {
  const counts: Record<Label, number> = { fits: 0, likely: 0, unverified: 0, check: 0, no: 0 };
  const fit = (findings ?? []).filter((f) => f.rule < 26);
  for (const f of fit) if (f.parts.length > 1) counts[labelOfFinding(f)]++;
  const errors = fit.some((f) => f.status === 'error');
  const warnings = fit.some((f) => f.status === 'warning');
  const kind = missing.length ? 'missing' : !findings ? 'checking' : errors ? 'error' : warnings ? 'warning' : 'ok';
  return { kind, counts };
}

/**
 * Checks whose fields no data has yet (`pick.NOT_IN_DATA`, audit M1): their unknowns are one summary line, not a note
 * each. Rule 24's unknown counts only when it is about the board's USB-C header (the one with a fix); the case's front
 * ports are known for half the cases, so that unknown stays a note of its own.
 */
const NOT_CHECKED: Partial<Record<RuleId, { name: Text; when?: (f: Finding) => boolean }>> = {
  7: { name: { el: 'πάχος κάρτας γραφικών', en: 'graphics card thickness' } },
  15: { name: { el: 'βύσμα ρεύματος κάρτας', en: "card's power connector" } },
  20: { name: { el: 'θέση M.2 PCIe 5.0', en: 'PCIe 5.0 M.2 slot' } },
  24: { name: { el: 'header USB-C μητρικής', en: "board's USB-C header" }, when: (f) => f.fix != null },
};

export const notCheckedYetFinding = (f: Finding): boolean => {
  const c = f.status === 'unknown' ? NOT_CHECKED[f.rule] : undefined;
  return !!c && (!c.when || c.when(f));
};

/** "Δεν ελέγχεται ακόμη: … / Not checked yet: …", or null. */
export function notCheckedYet(findings: Finding[]): { el: string; en: string } | null {
  const rules = [...new Set(findings.filter(notCheckedYetFinding).map((f) => f.rule))].sort((a, b) => a - b);
  if (!rules.length) return null;
  const names = rules.map((r) => NOT_CHECKED[r]!.name as { el: string; en: string });
  return { el: `Δεν ελέγχεται ακόμη: ${names.map((n) => n.el).join(', ')}`, en: `Not checked yet: ${names.map((n) => n.en).join(', ')}` };
}

/** The card's power connection is not confirmed (rule 15 without a stated answer). `cardAndPsu` answers while there are no
 *  findings, so the note's line is there from the start (no layout shift) and stays if the checks fail. */
export const connectorUnconfirmed = (findings: Finding[] | null, cardAndPsu: boolean): boolean =>
  findings ? findings.some((f) => f.rule === 15 && f.basis !== 'stated') : cardAndPsu;

/** The findings the summary and Review list (passes and the "not checked yet" ones left out), errors first. */
export function shownFindings(findings: Finding[]): Finding[] {
  const order = { error: 0, warning: 1, unknown: 2, note: 3, pass: 4 };
  const seen = new Set<string>();
  return findings
    .filter((f) => f.status !== 'pass' && !notCheckedYetFinding(f))
    .filter((f) => !seen.has(f.message.en) && !!seen.add(f.message.en))
    .sort((a, b) => order[a.status] - order[b.status]);
}

/**
 * The summary's verdict badge (V3): `notes` with their count (advice included) as soon as the checks have answered;
 * `fit` («Ταιριάζουν») only for a whole build (C8: nothing missing, status ok) with no note and no "not checked yet"
 * line; null otherwise (checking, or an unfinished build with no note: the summary then says what is missing).
 */
export function buildVerdict(findings: Finding[] | null, missing: Slot[]): { kind: 'fit' | 'notes'; notes: number } | null {
  if (!findings) return null;
  const notes = shownFindings(findings).length;
  if (notes > 0) return { kind: 'notes', notes };
  return buildStatus(findings, missing).kind === 'ok' && !notCheckedYet(findings) ? { kind: 'fit', notes: 0 } : null;
}

/** Rules 26–30: advice, shown as information whatever their level. */
export const isAdvice = (f: Finding): boolean => f.rule >= 26;

/** A required part that is simply not chosen yet (rules 11 and 12 on the CPU alone): «Missing», not an incompatibility. */
export const missingPart = (f: Finding): Slot | null =>
  f.status !== 'error' || f.parts.length !== 1 ? null : f.rule === 11 ? 'cooler' : f.rule === 12 ? 'gpu' : null;

/** Something chosen that does not work: an error that is neither advice nor a part still to choose. */
export const isProblem = (f: Finding): boolean => f.status === 'error' && !isAdvice(f) && !missingPart(f);

/** «4 problems, 5 notes» over the findings `shownFindings` lists. */
export function countsText(lang: Lang, shown: Finding[]): string {
  const problems = shown.filter(isProblem).length;
  const notes = shown.length - problems;
  return [problems > 0 && plural(lang, problems, PROBLEM_FORMS), notes > 0 && plural(lang, notes, NOTE_FORMS)].filter(Boolean).join(', ');
}

/** A saved part's step file can still arrive (not failed): only then does the builder say «loading» (D7). */
export const partsLoading = (s: { pending: Slot[]; pendingStorage2: boolean; slotFailed: (slot: Slot) => boolean }): boolean =>
  [...s.pending, ...(s.pendingStorage2 ? (['storage'] as const) : [])].some((slot) => !s.slotFailed(slot));

/**
 * The first incompatibility and the line whose picker shows compatible parts; with none, the first part still to choose
 * (`missing`, its own line).
 */
export function firstIssue(findings: Finding[], parts: Part[]) {
  const shown = shownFindings(findings);
  const f = shown.find(isProblem) ?? shown.find((x) => missingPart(x));
  if (!f) return null;
  const miss = missingPart(f);
  if (miss) return { f, line: miss as Line | null, missing: true };
  // The part chosen last in the list order is the one to change (memory against the board, the board against the CPU).
  const lines = f.parts.map((k): Line | null => {
    const p = parts.find((x) => x.key === k);
    return p ? (k.endsWith('#2') ? 'storage2' : (p.category as Slot)) : null;
  }).filter((l): l is Line => l != null);
  const order = (l: Line) => (l === 'storage2' ? SLOTS.indexOf('storage') + 0.5 : SLOTS.indexOf(l));
  return { f, line: lines.sort((a, b) => order(b) - order(a))[0] ?? null, missing: false };
}

/** States of the engine and the checker, said in one line. */
export const ENGINE_TEXT = {
  checking: { el: 'Έλεγχος συμβατότητας…', en: 'Checking compatibility…' },
  unavailable: {
    el: 'Ο έλεγχος συμβατότητας δεν φόρτωσε· θα ξαναδοκιμάσει στην επόμενη αλλαγή.',
    en: "The compatibility check didn't load; it retries on your next change.",
  },
  checkerFailed: {
    el: 'Ο έλεγχος συμβατότητας δεν φόρτωσε: τα εξαρτήματα εμφανίζονται χωρίς ετικέτα συμβατότητας.',
    en: "The compatibility check didn't load: parts are shown without fit labels.",
  },
} satisfies Record<string, Text>;

export const MISSING: Record<Slot, Text> = {
  cpu: { el: 'Διάλεξε επεξεργαστή.', en: 'Pick a processor.' },
  mobo: { el: 'Διάλεξε μητρική.', en: 'Pick a motherboard.' },
  ram: { el: 'Διάλεξε μνήμη RAM.', en: 'Pick memory (RAM).' },
  gpu: { el: 'Διάλεξε κάρτα γραφικών.', en: 'Pick a graphics card.' },
  cooler: { el: 'Διάλεξε ψύκτρα.', en: 'Pick a cooler.' },
  storage: { el: 'Διάλεξε δίσκο (SSD).', en: 'Pick a drive (SSD).' },
  case: { el: 'Διάλεξε κουτί.', en: 'Pick a case.' },
  fan: { el: 'Διάλεξε ανεμιστήρες.', en: 'Pick fans.' },
  psu: { el: 'Διάλεξε τροφοδοτικό.', en: 'Pick a power supply.' },
};
