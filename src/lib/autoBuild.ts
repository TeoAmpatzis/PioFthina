// The automatic build per budget (step 5 task 10, owner's answers 5–6), computed at build time from today's prices
// (derive.ts writes /data/builder/auto.json and index.json `minimum`; never in the browser's code).
//
// Per platform (AM5 + DDR5, AM4 + DDR4, LGA1851 + DDR5, LGA1700 + DDR5 / DDR4): the cheapest board, RAM and NVMe drive
// that meet the use's minimums (useMinimums.ts) and pass the engine with the CPU; then every CPU with a tier, and for
// gaming every card with a tier at the resolution, with the cheapest cooler (when the CPU has none in the box), case,
// fans (the fan plan, when the case doesn't bring them) and PSU (≥ the larger of the card maker's figure and the
// whole-build formula, known maker, stated efficiency; only ones whose maker states continuous or rated power,
// psuPower.ts, owner 2026-12-27). A build is kept only with no engine error or warning (notes and
// "not verified" are said in the builder, not blocking; rule 27's band is a warning, so it holds). For a budget a build
// without rule 30's note ("CPU well above the card", D5) wins, then the best card tier, then the rest's level, then the
// CPU tier, then the lower price. The parts are the builder's rows (their offer is never an unusual one:
// builderData.rowListing skips those).
//
// Levels (D1/D16): the same CPU and card with better other parts, for what is left of the budget: 1 = a board above the
// entry chipsets, a PCIe 4.0 drive and a Gold supply; 2 = also 32 GB; 3 = also 2 TB. Together they may cost up to
// EXTRA_SHARE of the budget, so they never hold a better card back by more than that. A bigger budget never gets a lower
// card or CPU tier, older or less memory, or a lower level than a smaller one (D15).
//
// Minimum quality (D6/D14): a cooler whose maker states at least the CPU's limit (over 65 W one of three approved ones);
// a board above the entry chipsets for a CPU over 65 W or a card that asks for 650 W or more; two memory sticks; a supply
// of 80 PLUS Bronze or better; a case that states its card length. From 800 W: 2x16 GB, Gold, a case for 380 mm cards;
// from 1000 W: ATX 3.x.
import { biosSupport, evaluate, powerEstimate, tierOf, type Context, type Finding, type Part, type RuleId } from '../engine';
import { coolerWatts } from '../engine/data/coolerPower';
import { coolingNeed, cpuPowerRow } from '../engine/data/cpuPower';
import type { AutoFile, BaseListing, BuilderIndex, CaseListing, CoolerListing, CpuListing, FanListing, GpuListing, MoboListing, PsuListing, RamListing, StorageListing } from '../types';
import { cpuSocket, moboMemory, moboSocket, type Build } from './builderData';
import { partOf } from './builderEngine';
import { storageType } from './categoryRules';
import type { Model } from './data';
import { fanPlan } from './fanPlan';
import { psuPower } from './psuPower';
import { psuEfficiency } from './psuProduct';
import { SLOTS, type Slot } from './slots';
import { USE_KEYS, USE_MINIMUMS, engineUseOf, ramSpeedOk, type UseKey } from './useMinimums';

type AnyModel = Model<BaseListing>;
export type AutoModels = { [S in Slot]: AnyModel[] };

export const PLATFORMS: { socket: string; memory: 'DDR4' | 'DDR5' }[] = [
  { socket: 'AM5', memory: 'DDR5' },
  { socket: 'AM4', memory: 'DDR4' },
  { socket: 'LGA1851', memory: 'DDR5' },
  { socket: 'LGA1700', memory: 'DDR5' },
  { socket: 'LGA1700', memory: 'DDR4' },
];

/** Budgets of auto.json: 400 € up to 10,000 € (owner 25/10), every 50 €; above the top there is no automatic build. */
export const AUTO_GRID = { from: 400, to: 10_000, step: 50 };

/** Physical fits (board size, card length, cooler height and socket, PSU size): the parts are first sought among those these rules don't leave "not verified". */
const FIT_RULES = new Set<RuleId>([5, 6, 9, 10, 16]);
const NONE = new Set<RuleId>();
/** Checks settled by a later step, left out until then: 11 the cooler (chosen after the card), 12 the card, 22 the case's fans. */
const LATER = { base: new Set<RuleId>([11, 12, 22]), gpu: new Set<RuleId>([11, 22]), cooler: new Set<RuleId>([22]) };
/** Per tier, the cheapest CPUs and cards tried (enough for the price order; every tier is kept). */
const PER_TIER = 2;

export interface AutoPick {
  parts: Partial<Record<Slot, string>>;
  /** Price per line (fans: the pack price × `fanQty`). */
  prices: Partial<Record<Slot, number>>;
  fanQty: number;
  total: number;
  cpuTier: number;
  /** 0 = no graphics card. */
  gpuTier: number;
  /** DDR generation and capacity (GB) of the memory. */
  ddr: number;
  ramGb: number;
  /** How good the other parts are (LEVELS), and what that costs over level 0 with the same CPU and card (€). */
  level: number;
  extra: number;
  /** Rule 30 notes that the CPU is well above the card. */
  overCpu: boolean;
}

/** The top level of the other parts, see the header. */
const LEVELS = 3;
/** The share of a budget that levels above 0 may take. */
export const EXTRA_SHARE = 0.075;

const price = (m: AnyModel) => m.cheapest.price;
const byPrice = <M extends AnyModel>(ms: M[]) => [...ms].sort((a, b) => price(a) - price(b));
const cents = (n: number) => Math.round(n * 100) / 100;

/** No error or warning anywhere; with `strict` also no "not verified" physical fit about `key`. */
const passes = (fs: Finding[], key: string, strict: boolean, skip: ReadonlySet<RuleId> = NONE) =>
  !fs.some((f) => !skip.has(f.rule) && (f.status === 'error' || f.status === 'warning')) &&
  (!strict || !fs.some((f) => f.status === 'unknown' && FIT_RULES.has(f.rule) && f.parts.includes(key)));

type Picked = { m: AnyModel; part: Part } | null;
/** A step's choice depends only on the parts its rules read: the same parts give the same choice. */
function memo<T>(cache: Map<string, unknown>, key: string, pick: () => T): T {
  if (!cache.has(key)) cache.set(key, pick());
  return cache.get(key) as T;
}
const keyOf = (b: Build, slots: Slot[]) => slots.map((s) => b[s]?.key ?? '-').join('|');

/** The cheapest model of `list` (price order) that passes with `parts`: physical fits verified first, else any. */
function cheapest(slot: Slot, list: AnyModel[], parts: Part[], ctx: Context, skip?: ReadonlySet<RuleId>, stated?: (m: AnyModel) => boolean): Picked {
  for (const strict of [true, false]) {
    // `stated`: only models that state what the fit rules need can pass the strict round (it saves engine calls).
    for (const m of strict && stated ? list.filter(stated) : list) {
      const part = partOf(slot, m);
      if (passes(evaluate([...parts, part], ctx), part.key, strict, skip)) return { m, part };
    }
  }
  return null;
}

/** The cheapest models per tier (best tier first in no particular price order). */
function perTier<M extends AnyModel>(ms: M[], tier: (m: M) => number | undefined): { m: M; tier: number }[] {
  const seen = new Map<number, number>();
  const out: { m: M; tier: number }[] = [];
  for (const m of byPrice(ms)) {
    const t = tier(m);
    if (t === undefined || (seen.get(t) ?? 0) >= PER_TIER) continue;
    seen.set(t, (seen.get(t) ?? 0) + 1);
    out.push({ m, tier: t });
  }
  return out;
}

/** Entry chipsets: a stand-in for the board's power stages, which no shop states. */
const ENTRY_CHIPSETS = new Set(['A520', 'A620', 'H610', 'H810', 'B840']);
/** The only coolers for a CPU over 65 W (owner 2026-12-26): builder cooler keys. */
const STRONG_COOLERS = new Set(['coolermasterhyper212pro', 'endorfyspartan5max', 'endorfyfera5']);
const GOLD_UP = new Set(['Gold', 'Platinum', 'Titanium', 'Diamond']);
const LONG_CARD_MM = 380;

/** Over 65 W, or no figure to tell. Intel's PL2 is not its base power, so Intel reads the listing's TDP (some shops state PL2 there: over 65 too). */
const overSixtyFive = (l: CpuListing) => !(((l.brand === 'AMD' ? cpuPowerRow(l.chip)?.watts : null) ?? l.tdp ?? Infinity) <= 65);
/** The cooler's maker states at least the CPU's limit; over 65 W only an approved cooler. */
const cools = (m: AnyModel, l: CpuListing) => {
  const need = coolingNeed(l.chip);
  return need != null && coolerWatts(m.key) >= need && (!overSixtyFive(l) || STRONG_COOLERS.has(m.key));
};
/** The cooler in the box is enough up to 65 W only (no maker states a box cooler's watts). */
const boxCooled = (l: CpuListing) => l.coolerIncluded === true && !overSixtyFive(l);
/** The supply the card's maker asks for (0 = no card, or not stated). */
const cardAsks = (gpu: AnyModel | null) => (gpu ? (powerEstimate([partOf('gpu', gpu)]).makerW ?? 0) : 0);
const goodSupply = (l: PsuListing, need: number, gold: boolean) => {
  const e = psuEfficiency(l);
  return gold || need >= 800 ? GOLD_UP.has(e ?? '') && (need < 1000 || l.atx3 === true) : e != null && e !== 'Standard';
};

const knownMaker = (l: PsuListing) => !!l.brand && l.brand !== 'Other';

/**
 * Every candidate build for a use (independent of the budget): per platform, CPU and card the cheapest complete build
 * that passes. `ctx`: the engine context without the use (chip lengths); the BIOS table is added here.
 */
export function autoCandidates(models: AutoModels, use: UseKey, ctx: Context = {}): AutoPick[] {
  const min = USE_MINIMUMS[use];
  const c: Context = { bios: biosSupport, ...ctx, use: engineUseOf(use) };
  const cpuTier = (m: AnyModel) => tierOf('cpu', m.cheapest.chip, min.res)?.tier;
  const gpuTier = (m: AnyModel) => {
    const g = m.cheapest as GpuListing;
    return tierOf('gpu', g.chip, min.res, g.vram)?.tier;
  };
  const gpus: ({ m: AnyModel; tier: number } | null)[] =
    min.card === 'no' ? [null] : [
      ...(min.card === 'optional' ? [null] : []),
      ...perTier(models.gpu.filter((m) => min.vramGb == null || (m.cheapest as GpuListing).vram >= min.vramGb), gpuTier),
    ];
  const ram = byPrice(models.ram.filter((m) => (m.cheapest as RamListing).capacity >= min.ramGb && ramSpeedOk((m.cheapest as RamListing).type, (m.cheapest as RamListing).speed)));
  const drives = byPrice(models.storage.filter((m) => storageType(m.cheapest as StorageListing) === 'NVMe' && (m.cheapest as StorageListing).capacity >= min.storageGb));
  const drivesAt = (level: number) =>
    level === 0 ? drives : drives.filter((m) => ((m.cheapest as StorageListing).pcie ?? 0) >= 4 && (level < 3 || (m.cheapest as StorageListing).capacity >= 2000));
  const coolers = byPrice(models.cooler);
  const cases = byPrice(models.case);
  const fans = models.fan;
  const psus = byPrice(models.psu.filter((m) => psuPower(m.key).kind === 'rated' && knownMaker(m.cheapest as PsuListing)));
  const out: AutoPick[] = [];
  const cache = new Map<string, unknown>();
  for (const p of PLATFORMS) {
    const boards = byPrice(models.mobo.filter((m) => moboSocket(m as Model<MoboListing>) === p.socket && moboMemory(m as Model<MoboListing>) === p.memory));
    const sticks = ram.filter((m) => (m.cheapest as RamListing).type === p.memory && (m.cheapest as RamListing).modules === 2);
    const cpus = perTier(
      models.cpu.filter((m) => {
        const l = m.cheapest as CpuListing;
        return cpuSocket(m as Model<CpuListing>) === p.socket && (l.cores ?? 0) >= min.cores && (!min.igpu || !!l.igpu) && (boxCooled(l) || coolers.some((k) => cools(k, l)));
      }),
      cpuTier,
    );
    for (const cpu of cpus) {
      const cpuPart = partOf('cpu', cpu.m);
      // Board, RAM and drive depend on what the card asks for and the level, not on which card it is.
      const baseFor = (asks: number, level: number) => {
        const better = level > 0 || asks >= 650 || overSixtyFive(cpu.m.cheapest as CpuListing);
        return memo(cache, `base|${p.socket}|${p.memory}|${cpu.m.key}|${better}|${asks >= 800}|${level}`, () => {
          const chipset = (m: AnyModel) => (m.cheapest as MoboListing).chipset;
          const board = cheapest('mobo', better ? boards.filter((m) => chipset(m) && !ENTRY_CHIPSETS.has(chipset(m)!)) : boards, [cpuPart], c, LATER.base);
          const kits = asks >= 800 || level >= 2 ? sticks.filter((m) => (m.cheapest as RamListing).capacity >= 32) : sticks;
          const kit = board && cheapest('ram', kits, [cpuPart, board.part], c, LATER.base);
          const drive = kit && cheapest('storage', drivesAt(level), [cpuPart, board.part, kit.part], c, LATER.base);
          if (!board || !kit || !drive) return null;
          return { base: { cpu: cpu.m, mobo: board.m, ram: kit.m, storage: drive.m } as Build, parts: [cpuPart, board.part, kit.part, drive.part] };
        });
      };
      for (const g of gpus) {
        const asks = cardAsks(g?.m ?? null);
        const at: AutoPick[] = [];
        for (let level = 0; level <= LEVELS; level++) {
          const b = baseFor(asks, level);
          const pick = b && complete(b.base, b.parts, g?.m ?? null, { coolers, cases, fans, psus, memo: cache }, c, level > 0);
          if (!pick) break;
          const last = at[at.length - 1];
          // The level below has these parts already: it is this level.
          if (last && SLOTS.every((s) => last.parts[s] === pick.parts[s])) {
            last.level = level;
            continue;
          }
          const kit = b.base.ram!.cheapest as RamListing;
          at.push({ ...pick, cpuTier: cpu.tier, gpuTier: g?.tier ?? 0, ddr: kit.type === 'DDR5' ? 5 : 4, ramGb: kit.capacity, level, extra: cents(pick.total - (at[0] ?? pick).total) });
        }
        out.push(...at);
      }
    }
  }
  return out;
}

/** The rest of a build around CPU, board, RAM and drive: card, cooler, case, fans, PSU (`gold`: Gold or better); null when nothing passes. */
function complete(
  base: Build,
  baseParts: Part[],
  gpu: AnyModel | null,
  lists: { coolers: AnyModel[]; cases: AnyModel[]; fans: AnyModel[]; psus: AnyModel[]; memo: Map<string, unknown> },
  c: Context,
  gold: boolean,
): Pick<AutoPick, 'parts' | 'prices' | 'fanQty' | 'total' | 'overCpu'> | null {
  const b: Build = { ...base };
  const parts = [...baseParts];
  if (gpu) {
    parts.push(partOf('gpu', gpu));
    b.gpu = gpu as Build['gpu'];
  }
  // Rule 27's band, rule 12 (no card: the CPU's own graphics)… before the steps whose choices are memoised.
  const early = evaluate(parts, c);
  if (!passes(early, '', false, LATER.gpu)) return null;
  const asks = cardAsks(gpu);
  const cpu = base.cpu!.cheapest as CpuListing;
  // A cooler when the box has none, and over 65 W always (rule 11 then passes without one).
  if (!boxCooled(cpu)) {
    // The card is left out of the key: no cooler rule reads the card (add it if one ever does).
    const cooler = memo(lists.memo, `cooler|${keyOf(base, ['cpu', 'mobo', 'ram'])}`, () => cheapest('cooler', lists.coolers.filter((m) => cools(m, cpu)), parts, c, LATER.cooler));
    if (!cooler) return null;
    parts.push(cooler.part);
    b.cooler = cooler.m as Build['cooler'];
  }
  const watts = (ps: Part[]) => {
    const e = powerEstimate(ps);
    return Math.max(e.makerW ?? 0, e.formulaW ?? 0) || null;
  };
  // Case and fans together (review I1): the first passing case in price order (stated fits first) whose fan step
  // passes too, so a case with too few fan positions never drops the combo. The fan plan reads the CPU's power, so the
  // CPU is in the memo key.
  const both = memo(lists.memo, `case|${keyOf(b, ['cpu', 'mobo', 'gpu', 'cooler', 'storage'])}`, () => {
    const air = (b.cooler?.cheapest as CoolerListing | undefined)?.type === 'Air';
    // Rules 6 and 9 can only verify a fit against a stated card length / cooler height limit.
    const stated = (m: AnyModel) => {
      const l = m.cheapest as CaseListing;
      return (!b.gpu || l.gpuMaxMm != null) && (!air || l.coolerMaxMm != null);
    };
    const cases = lists.cases.filter((m) => ((m.cheapest as CaseListing).gpuMaxMm ?? 0) >= (asks >= 800 ? LONG_CARD_MM : 1));
    for (const strict of [true, false]) {
      for (const m of strict ? cases.filter(stated) : cases) {
        const part = partOf('case', m);
        const ps = [...parts, part];
        if (!passes(evaluate(ps, c), part.key, strict, LATER.cooler)) continue;
        const fan = fansFor({ ...b, case: m as Build['case'] }, ps, watts(ps), lists.fans, c);
        if (fan) return { kase: { m, part }, fan: fan === 'none' ? null : fan };
      }
    }
    return null;
  });
  if (!both) return null;
  parts.push(both.kase.part);
  b.case = both.kase.m as Build['case'];
  const fanQty = both.fan?.qty ?? 0;
  if (both.fan) {
    parts.push(partOf('fan', both.fan.m, fanQty));
    b.fan = both.fan.m as Build['fan'];
  }
  const need = watts(parts) ?? 0;
  // The last part: its check is the whole build's (rule 22 included).
  const psu = cheapest('psu', lists.psus.filter((m) => (m.cheapest as PsuListing).watts >= need && goodSupply(m.cheapest as PsuListing, need, gold)), parts, c);
  if (!psu) return null;
  b.psu = psu.m as Build['psu'];
  const prices: AutoPick['prices'] = {};
  const keys: AutoPick['parts'] = {};
  for (const s of SLOTS) {
    const m = b[s];
    if (!m) continue;
    keys[s] = m.key;
    prices[s] = cents(m.cheapest.price * (s === 'fan' ? fanQty : 1));
  }
  const total = cents(Object.values(prices).reduce((n, v) => n + v, 0));
  return { parts: keys, prices, fanQty, total, overCpu: early.some((f) => f.rule === 30) };
}

/**
 * The fans of the fan plan for a build with its case: one fan product (the builder has one fan line) of the plan's
 * size when it names one, else 120 mm (every position takes it), the cheapest by pack price × packs that passes;
 * 'none' when the plan adds no fans, null when no fan product passes. A fan count the case's positions refused
 * (rule 21) is not tried again with another product.
 */
function fansFor(b: Build, parts: Part[], watts: number | null, fans: AnyModel[], c: Context): { m: AnyModel; qty: number } | 'none' | null {
  const plan = fanPlan(b, watts);
  if (plan.total <= 0) return 'none';
  const sizes = [...new Set(plan.add.map((a) => a.size))];
  const size = sizes.length === 1 ? sizes[0] : 120;
  const qty = (m: AnyModel) => Math.ceil(plan.total / Math.max(1, (m.cheapest as FanListing).pack));
  const list = fans.filter((m) => (m.cheapest as FanListing).size === size).sort((x, y) => price(x) * qty(x) - price(y) * qty(y));
  const refused = new Set<number>();
  for (const m of list) {
    const n = qty(m) * (m.cheapest as FanListing).pack;
    if (refused.has(n)) continue;
    const fs = evaluate([...parts, partOf('fan', m, qty(m))], c);
    if (passes(fs, m.key, false)) return { m, qty: qty(m) };
    if (fs.some((f) => f.rule === 21 && (f.status === 'error' || f.status === 'warning'))) refused.add(n);
  }
  return null;
}

/** A use that needs no card (office): the strongest CPU it gets, so a budget slider still moves it but not to a gaming chip (owner may tune, 2026-12-05). */
export const NO_CARD_CPU_TIER_CAP = 6;

/** What a bigger budget never lowers (D15). */
const KEPT = ['gpuTier', 'cpuTier', 'ddr', 'ramGb', 'level'] as const;
/** What makes a build better, the most important first (see the header). */
const rank = (p: AutoPick) => [p.overCpu ? 0 : 1, p.gpuTier, p.level, p.cpuTier, -p.total];
const better = (a: AutoPick, b: AutoPick) => {
  const [x, y] = [rank(a), rank(b)];
  const i = x.findIndex((v, k) => v !== y[k]);
  return i >= 0 && x[i] > y[i];
};

/**
 * The build for a budget: the best by `rank`; null when none fits the budget.
 * `cpuCap`: candidates above this CPU tier are skipped while any other fits (a use that needs no card).
 * `prev`: a smaller budget's build; the result is never below it in KEPT, so it is `prev` itself when nothing beats it.
 */
export function bestFor(cands: AutoPick[], budget: number, cpuCap = Infinity, prev: AutoPick | null = null): AutoPick | null {
  const fits = cands.filter((p) => p.total <= budget && p.extra <= EXTRA_SHARE * budget && (!prev || KEPT.every((k) => p[k] >= prev[k])));
  const capped = fits.filter((p) => p.cpuTier <= cpuCap);
  return (capped.length ? capped : fits).reduce<AutoPick | null>((a, p) => (!a || better(p, a) ? p : a), null);
}

/** The cheapest candidate: what the use costs at least today. */
export const cheapestPick = (cands: AutoPick[]): AutoPick | null =>
  cands.reduce<AutoPick | null>((a, p) => (!a || p.total < a.total ? p : a), null);

/** auto.json and index.json's `minimum` from the builder's rows (grouped as the browser groups them). */
export function autoFiles(models: AutoModels, builtAt: string, ctx: Context = {}): { file: AutoFile; minimum: BuilderIndex['minimum'] } {
  const keys: string[] = [];
  const keyIndex = new Map<string, number>();
  const builds: number[][] = [];
  const buildIndex = new Map<AutoPick, number>();
  const uses = {} as AutoFile['uses'];
  const min = {} as AutoFile['min'];
  const minimum: BuilderIndex['minimum'] = {};
  const cache = new Map<string, AutoPick[]>();
  const keyOf = (k: string) => keyIndex.get(k) ?? (keys.push(k), keyIndex.set(k, keys.length - 1), keys.length - 1);
  const encode = (p: AutoPick) => [p.fanQty, ...SLOTS.map((s) => (p.parts[s] ? keyOf(p.parts[s]!) : -1)), ...SLOTS.map((s) => p.prices[s] ?? 0)];
  for (const use of USE_KEYS) {
    // "Not sure" has gaming 1080p's minimums: the same candidates.
    const same = use === 'unsure' ? 'gaming-1080p' : use;
    const cands = cache.get(same) ?? autoCandidates(models, same, ctx);
    cache.set(same, cands);
    const low = cheapestPick(cands);
    minimum[use] = low ? { total: low.total, parts: low.parts } : null;
    if (low && !buildIndex.has(low)) buildIndex.set(low, builds.push(encode(low)) - 1);
    min[use] = low ? buildIndex.get(low)! : -1;
    uses[use] = [];
    let prev = low;
    for (let budget = AUTO_GRID.from; budget <= AUTO_GRID.to; budget += AUTO_GRID.step) {
      const p = bestFor(cands, budget, USE_MINIMUMS[same].card === 'no' ? NO_CARD_CPU_TIER_CAP : Infinity, prev);
      if (!p) {
        uses[use].push(-1);
        continue;
      }
      prev = p;
      if (!buildIndex.has(p)) buildIndex.set(p, builds.push(encode(p)) - 1);
      uses[use].push(buildIndex.get(p)!);
    }
  }
  return { file: { v: 1, builtAt, grid: AUTO_GRID, slots: SLOTS, keys, builds, uses, min }, minimum };
}
