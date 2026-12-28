// Step 5 task 10: the automatic build per budget (src/lib/autoBuild.ts) on a small set of builder rows. The grid on
// today's real data is scripts/checks/auto-build.test.mts.
import { describe, expect, it } from 'vitest';
import { evaluate, powerEstimate } from '../../src/engine';
import { AUTO_GRID, autoCandidates, autoFiles, bestFor, cheapestPick, EXTRA_SHARE, NO_CARD_CPU_TIER_CAP, type AutoModels, type AutoPick } from '../../src/lib/autoBuild';
import { slotFields } from '../../src/lib/builderData';
import { partOf } from '../../src/lib/builderEngine';
import { autoFor } from '../../src/lib/recommend';
import type { Model } from '../../src/lib/data';
import { SLOTS, type Slot } from '../../src/lib/slots';
import { engineUseOf, ramSpeedOk } from '../../src/lib/useMinimums';
import type { PsuListing } from '../../src/types';

const model = (key: string, price: number, row: Record<string, unknown>) => {
  const cheapest = { id: key, chip: key, price, ...row };
  return { key, chip: (row.chip as string) ?? key, cheapest, listings: [cheapest] } as unknown as Model<never>;
};

const models: AutoModels = {
  cpu: [
    model('Ryzen 5 7600|true', 180, { chip: 'Ryzen 5 7600', brand: 'AMD', socket: 'AM5', cores: 6, igpu: true, coolerIncluded: true, boxCooler: 'AMD Wraith Stealth' }),
    model('Ryzen 7 7800X3D|false', 380, { chip: 'Ryzen 7 7800X3D', brand: 'AMD', socket: 'AM5', cores: 8, igpu: true, coolerIncluded: false }),
    model('Ryzen 3 8300G|true', 90, { chip: 'Ryzen 3 8300G', brand: 'AMD', socket: 'AM5', cores: 4, igpu: true, coolerIncluded: true }),
  ],
  mobo: [model('board', 120, { chip: 'Asus TUF B650-Plus', chipset: 'B650', socket: 'AM5', formFactor: 'ATX', memory: 'DDR5', ramSlots: 4 })],
  ram: [
    model('DDR5 16GB (2×8GB) 6000MHz', 50, { type: 'DDR5', capacity: 16, modules: 2, speed: 6000, formFactor: 'Desktop' }),
    model('DDR5 32GB (2×16GB) 6000MHz', 90, { type: 'DDR5', capacity: 32, modules: 2, speed: 6000, formFactor: 'Desktop' }),
  ],
  gpu: [
    model('b570', 220, { chip: 'Arc B570', vram: 10, lengthMm: 250, minPsu: 450 }),
    model('9070xt', 650, { chip: 'RX 9070 XT', vram: 16, lengthMm: 300, minPsu: 650 }),
  ],
  cooler: [model('endorfyspartan5max', 30, { type: 'Air', sockets: 'AM4,AM5,LGA1700,LGA1851', heightMm: 155 })],
  storage: [model('ssd', 60, { media: 'SSD', iface: 'NVMe', pcie: 4, formFactor: 'M.2 2280', capacity: 1000 })],
  case: [
    model('case', 70, {
      size: 'Midi Tower', maxBoard: 'ATX', gpuMaxMm: 400, coolerMaxMm: 170, fanSlots: 7,
      fanMounts: [{ pos: 'front', size: 120, n: 3 }, { pos: 'rear', size: 120, n: 1 }, { pos: 'top', size: 120, n: 3 }],
      fansIncluded: [],
    }),
    // Cheaper, every fit stated, but only 2 fan positions: the fan plan (3+) can't go in it (review I1).
    model('small', 50, { size: 'Midi Tower', maxBoard: 'ATX', gpuMaxMm: 400, coolerMaxMm: 170, fanSlots: 2, fansIncluded: [] }),
  ],
  psu: [
    // Keys of products whose maker states rated or continuous power (psuPower.ts): only those are proposed.
    model('fsp|advangm|1000|ATX|Gold', 40, { brand: 'Other', watts: 1000, efficiency: 'Gold', formFactor: 'ATX' }),
    model('fsp|advangm|1000|ATX|?', 45, { brand: 'FSP', watts: 1000, efficiency: null, formFactor: 'ATX' }),
    model('fsp|vitabd|650|ATX|Bronze', 70, { brand: 'FSP', watts: 650, efficiency: 'Bronze', formFactor: 'ATX' }),
    model('fsp|vitagm|850|ATX|Gold', 110, { brand: 'FSP', watts: 850, efficiency: 'Gold', formFactor: 'ATX' }),
    model('fsp|vitagm|1000|ATX|Gold', 160, { brand: 'FSP', watts: 1000, efficiency: 'Gold', formFactor: 'ATX' }),
  ],
  fan: [model('fan3', 20, { size: 120, pack: 3 }), model('fan1', 9, { size: 120, pack: 1 })],
};

const byKey = (slot: Slot, key: string) => models[slot].find((m) => m.key === key)!;

describe('autoCandidates + bestFor (answers 5–6)', () => {
  const gaming = autoCandidates(models, 'gaming-1080p');
  it('the best card tier first, then the CPU tier, within the budget', () => {
    const rich = bestFor(gaming, 5000)!;
    expect(rich.parts.gpu).toBe('9070xt');
    expect(rich.parts.cpu).toBe('Ryzen 7 7800X3D|false');
    const cheap = cheapestPick(gaming)!;
    expect(cheap.parts.gpu).toBe('b570');
    expect(bestFor(gaming, cheap.total)).toBe(cheap);
    expect(bestFor(gaming, cheap.total - 1)).toBeNull(); // under the minimum: no build
  });
  it('every candidate: within its total, no engine error or warning, gaming ≥ 6 cores, PSU ≥ the recommended, known maker and efficiency', () => {
    for (const p of gaming) {
      const parts = SLOTS.filter((s) => p.parts[s]).map((s) => partOf(s, byKey(s, p.parts[s]!), s === 'fan' ? p.fanQty : 1));
      const f = evaluate(parts, { use: engineUseOf('gaming-1080p') });
      expect(f.filter((x) => x.status === 'error' || x.status === 'warning')).toEqual([]);
      expect(p.parts.cpu).not.toBe('Ryzen 3 8300G|true');
      const e = powerEstimate(parts);
      const psu = byKey('psu', p.parts.psu!).cheapest as unknown as { watts: number; brand: string; efficiency: string | null };
      expect(psu.watts).toBeGreaterThanOrEqual(Math.max(e.makerW ?? 0, e.formulaW ?? 0));
      expect(psu.brand).not.toBe('Other');
      expect(psu.efficiency).not.toBeNull();
      expect(p.total).toBeCloseTo(Object.values(p.prices).reduce((n, v) => n + v, 0), 2);
      // The fan plan's fans (3 front + 1 rear at least, none in the box), one 120 mm product; the cheaper 2-position
      // case can't take them, so the next case is used (review I1: case and fans are chosen together).
      expect(p.parts.fan).toBeDefined();
      expect(p.parts.case).toBe('case');
    }
  });
  it('everyday: no graphics card, the CPU has graphics of its own', () => {
    const p = bestFor(autoCandidates(models, 'everyday'), 5000)!;
    expect(p.parts.gpu).toBeUndefined();
    expect(p.gpuTier).toBe(0);
  });
  it('bestFor: a CPU cap skips stronger chips, and yields when nothing else fits', () => {
    const pick = (cpuTier: number, total: number) => ({ cpuTier, gpuTier: 0, total, level: 0, extra: 0, parts: {} }) as unknown as AutoPick;
    const cands = [pick(10, 900), pick(5, 600), pick(6, 700)];
    expect(bestFor(cands, 5000)!.cpuTier).toBe(10);
    expect(bestFor(cands, 5000, NO_CARD_CPU_TIER_CAP)!.cpuTier).toBe(6);
    expect(bestFor(cands, 650, NO_CARD_CPU_TIER_CAP)!.cpuTier).toBe(5);
    expect(bestFor([pick(10, 900)], 5000, NO_CARD_CPU_TIER_CAP)!.cpuTier).toBe(10); // only a strong chip fits: no build is lost
  });
  it('gaming 1440p: 32 GB of RAM and a 12 GB+ card', () => {
    const p = cheapestPick(autoCandidates(models, 'gaming-1440p'))!;
    expect(p.parts.ram).toBe('DDR5 32GB (2×16GB) 6000MHz');
    expect(p.parts.gpu).toBe('9070xt');
  });
});

describe('a power supply that is never proposed', () => {
  it.each([
    ['300FX: 300 W at one shop, 600 W at another', 'armaggeddon|voltronbronze300fx|600|ATX|Bronze'],
    ['235FX: listed as 470 W, no maker figure', 'armaggeddon|voltronbronze235fx|470|ATX|Bronze'],
    ['Qoltec 1800W: likely a mining or server unit', 'id:bestprice:2165372893'],
  ])('the next supply stands in (%s)', (_why, key) => {
    const blocked = model(key, 10, { brand: 'Armaggeddon', watts: 1800, efficiency: 'Bronze', formFactor: 'ATX' });
    // It is the cheapest, so it would be picked; the builds are the same as without it.
    expect(autoCandidates({ ...models, psu: [...models.psu, blocked] }, 'gaming-1080p')).toEqual(autoCandidates(models, 'gaming-1080p'));
  });
});

describe('the power supply of an automatic build: only one whose maker states its power (owner 2026-12-27)', () => {
  const psu = (key: string, price: number, watts: number) => model(key, price, { brand: 'FSP', watts, efficiency: 'Gold', formFactor: 'ATX' });
  const picks = (list: ReturnType<typeof psu>[]) => new Set(autoCandidates({ ...models, psu: list }, 'gaming-1080p').map((p) => p.parts.psu));
  const unchecked = psu('corsair|rme|1000|ATX|Gold', 10, 1000);
  it('the cheapest verified supply wins over a cheaper unchecked one', () => {
    const [cheap, dear] = [psu('fsp|vitagm|1000|ATX|Gold', 200, 1000), psu('fsp|vitagm|850|ATX|Gold', 300, 850)];
    expect(picks([unchecked, cheap, dear])).toEqual(new Set([cheap.key]));
  });
  it('an unchecked supply is never proposed, not even when nothing else is strong enough', () => {
    const small = psu('bequiet|system11|450|ATX|Bronze', 10, 100); // 100 W: under every build's need
    expect(picks([unchecked, small])).toEqual(new Set());
  });
  it('a row says ATX 3.x when any offer of the product does', () => {
    const offers = [{ id: 'a', price: 90, atx3: null, formFactor: 'ATX', title: 'a' }, { id: 'b', price: 95, atx3: true, formFactor: 'ATX', title: 'b' }];
    const of = (listings: unknown[]) => slotFields('psu', { key: 'k', chip: 'k', cheapest: listings[0], listings } as unknown as Model<PsuListing>).atx3;
    expect(of(offers)).toBe(true);
    expect(of(offers.slice(0, 1))).toBeNull();
  });
});

describe('the other parts and the budget (D1, D5, D15, D16)', () => {
  const pick = (o: Partial<AutoPick>) => ({ parts: {}, prices: {}, fanQty: 0, total: 1000, cpuTier: 6, gpuTier: 5, ddr: 4, ramGb: 16, level: 0, extra: 0, overCpu: false, ...o }) as AutoPick;
  it('a CPU well above the card only when no balanced build fits', () => {
    const [over, balanced] = [pick({ cpuTier: 8, overCpu: true, total: 800 }), pick({ cpuTier: 5, total: 900 })];
    expect(bestFor([over, balanced], 1000)).toBe(balanced);
    expect(bestFor([over, balanced], 850)).toBe(over);
  });
  it('better other parts before a faster CPU, up to their share of the budget', () => {
    const [plain, good, fast] = [pick({}), pick({ level: 1, extra: 60, total: 1060 }), pick({ cpuTier: 7, total: 1100 })];
    expect(bestFor([plain, good, fast], 1200)).toBe(good);
    const dear = pick({ level: 2, extra: EXTRA_SHARE * 1200 + 1, total: 1150 });
    expect(bestFor([plain, dear], 1200)).toBe(plain);
  });
  const kept: { what: string; had: Partial<AutoPick>; next: Partial<AutoPick> }[] = [
    { what: 'card', had: { gpuTier: 6 }, next: { cpuTier: 9 } },
    { what: 'CPU', had: { cpuTier: 8 }, next: { gpuTier: 6, cpuTier: 7 } },
    { what: 'memory type', had: { ddr: 5 }, next: { gpuTier: 6 } },
    { what: 'memory size', had: { ramGb: 32 }, next: { gpuTier: 6 } },
    { what: 'level', had: { level: 1 }, next: { gpuTier: 6 } },
  ];
  it.each(kept)('a bigger budget never lowers the $what', ({ had, next }) => {
    const prev = pick(had);
    expect(bestFor([prev, pick(next)], 2000, Infinity, prev)).toBe(prev);
    expect(bestFor([prev, pick({ ...had, gpuTier: 7 })], 2000, Infinity, prev)!.gpuTier).toBe(7);
  });
  it('level 1: a better board, drive and supply; 2: 32 GB; 3: 2 TB; and what they cost', () => {
    const board = (key: string, price: number, chipset: string) => model(key, price, { ...models.mobo[0].cheapest, id: key, chip: key, price, chipset });
    const drive = (key: string, price: number, pcie: number, capacity: number) => model(key, price, { ...models.storage[0].cheapest, id: key, chip: key, price, pcie, capacity });
    const all = { ...models, mobo: [board('a620', 60, 'A620'), board('b650', 90, 'B650')], storage: [drive('gen3', 50, 3, 1000), drive('gen4', 60, 4, 1000), drive('gen4big', 110, 4, 2000)] } as AutoModels;
    const ps = autoCandidates(all, 'gaming-1080p').filter((p) => p.parts.cpu === 'Ryzen 5 7600|true' && p.parts.gpu === 'b570');
    expect(ps.map((p) => p.level)).toEqual([0, 1, 2, 3]);
    expect(ps[0].parts).toMatchObject({ mobo: 'a620', storage: 'gen3', psu: 'fsp|vitabd|650|ATX|Bronze', ram: 'DDR5 16GB (2×8GB) 6000MHz' });
    expect(ps[1].parts).toMatchObject({ mobo: 'b650', storage: 'gen4', psu: 'fsp|vitagm|850|ATX|Gold', ram: 'DDR5 16GB (2×8GB) 6000MHz' });
    expect(ps[2].parts).toMatchObject({ storage: 'gen4', ram: 'DDR5 32GB (2×16GB) 6000MHz' });
    expect(ps[3].parts).toMatchObject({ storage: 'gen4big', ram: 'DDR5 32GB (2×16GB) 6000MHz' });
    for (const p of ps) expect(p.extra).toBeCloseTo(p.total - ps[0].total, 2);
  });
});

describe('autoFiles: auto.json and the minimum per use', () => {
  const { file, minimum } = autoFiles(models, 'now');
  it('one entry per grid point from 400 € to 10,000 €, -1 under the minimum', () => {
    const points = (AUTO_GRID.to - AUTO_GRID.from) / AUTO_GRID.step + 1;
    expect(AUTO_GRID.to).toBeGreaterThanOrEqual(10_000);
    expect(file.uses['gaming-1080p']).toHaveLength(points);
    const min = minimum['gaming-1080p']!.total;
    file.uses['gaming-1080p'].forEach((b, i) => expect(b === -1).toBe(AUTO_GRID.from + i * AUTO_GRID.step < min));
  });
  it('a budget at or above the minimum but under the next grid point gets the minimum build (review I2)', () => {
    const min = minimum['gaming-1080p']!;
    const r = autoFor(file, 'gaming-1080p', min.total);
    expect(r.kind).toBe('build');
    if (r.kind === 'build') {
      expect(r.build.total).toBeCloseTo(min.total, 2);
      expect(r.build.parts).toEqual(min.parts);
    }
    expect(autoFor(file, 'gaming-1080p', min.total - 0.01).kind).toBe('under');
    expect(file.min['gaming-4k']).toBe(-1);
  });
  it('"not sure" has gaming 1080p’s builds and minimum', () => {
    expect(file.uses.unsure).toEqual(file.uses['gaming-1080p']);
    expect(minimum.unsure).toEqual(minimum['gaming-1080p']);
  });
  it('a use nothing can meet (4K needs a 16 GB card and 2 TB): null, every point -1', () => {
    expect(minimum['gaming-4k']).toBeNull();
    expect(file.uses['gaming-4k'].every((b) => b === -1)).toBe(true);
  });
  it('RAM: two sticks always, whatever a single stick costs (D14)', () => {
    const single = model('DDR5 16GB (1×16GB) 6000MHz', 40, { type: 'DDR5', capacity: 16, modules: 1, speed: 6000, formFactor: 'Desktop' });
    const dual = model('DDR5 16GB (2×8GB) 6000MHz', 45, { type: 'DDR5', capacity: 16, modules: 2, speed: 6000, formFactor: 'Desktop' });
    const pricey = model('DDR5 16GB (2×8GB) 7200MHz', 60, { type: 'DDR5', capacity: 16, modules: 2, speed: 7200, formFactor: 'Desktop' });
    const pick = (ram: typeof models.ram) => cheapestPick(autoCandidates({ ...models, ram }, 'everyday'))!.parts.ram;
    expect(pick([single, dual])).toBe(dual.key);
    expect(pick([single, pricey])).toBe(pricey.key);
  });
  it('RAM: slow or unstated speed is skipped even when it is cheaper (DDR5 under 5600, DDR4 under 3200)', () => {
    const slow = model('DDR5 16GB (2×8GB) 4800MHz', 30, { type: 'DDR5', capacity: 16, modules: 2, speed: 4800, formFactor: 'Desktop' });
    const unstated = model('DDR5 16GB (2×8GB) ?', 25, { type: 'DDR5', capacity: 16, modules: 2, speed: null, formFactor: 'Desktop' });
    const ok = model('DDR5 16GB (2×8GB) 5600MHz', 45, { type: 'DDR5', capacity: 16, modules: 2, speed: 5600, formFactor: 'Desktop' });
    const pick = (ram: typeof models.ram) => cheapestPick(autoCandidates({ ...models, ram }, 'everyday'))!.parts.ram;
    expect(pick([slow, unstated, ok])).toBe(ok.key);
    expect(ramSpeedOk('DDR4', 2666)).toBe(false);
    expect(ramSpeedOk('DDR4', 3200)).toBe(true);
    expect(ramSpeedOk('DDR5', null)).toBe(false);
  });
});

describe('minimum quality (D6/D14, owner 2026-12-26)', () => {
  type Row = AutoModels['cpu'][number];
  const builds = (m: Partial<AutoModels>) => autoCandidates({ ...models, ...m }, 'gaming-1080p');
  const of = (ps: AutoPick[], cpu: string, gpu?: string) => ps.find((p) => p.parts.cpu?.startsWith(cpu) && (!gpu || p.parts.gpu === gpu))!.parts;
  const has = (ps: AutoPick[], cpu: string) => ps.some((p) => p.parts.cpu!.startsWith(cpu));
  const cooler = (key: string, price: number) => model(key, price, { type: 'Air', sockets: 'AM5', heightMm: 140 }) as Row;
  const card = (minPsu: number) => [model('card', 700, { chip: 'RX 9070 XT', vram: 16, lengthMm: 300, minPsu }) as Row];
  it('over 65 W only the three approved coolers, stated or not', () => {
    const ps = builds({ cooler: [cooler('arcticalpine23', 5), cooler('lcpowerlccc120w4', 6), cooler('endorfyspartan5max', 17)] });
    expect(of(ps, 'Ryzen 7 7800X3D').cooler).toBe('endorfyspartan5max');
    expect(has(builds({ cooler: [cooler('arcticalpine23', 5), cooler('lcpowerlccc120w4', 6)] }), 'Ryzen 7 7800X3D')).toBe(false);
  });
  it('up to 65 W a cooler whose maker states enough (TDP x 1.35 = 88 W), when the box has none', () => {
    const tray = model('Ryzen 5 7600|false', 170, { ...models.cpu[0].cheapest, coolerIncluded: false }) as Row;
    const ps = builds({ cpu: [tray], cooler: [cooler('arcticalpine23', 5), cooler('lcpowerlccc85', 6), cooler('xilencea250pwm', 7)] });
    expect(of(ps, 'Ryzen 5 7600').cooler).toBe('xilencea250pwm');
  });
  it('an entry chipset only with a CPU up to 65 W and a card that asks for less than 650 W', () => {
    const board = (key: string, price: number, chipset: string) => model(key, price, { chip: key, chipset, socket: 'AM5', formFactor: 'ATX', memory: 'DDR5', ramSlots: 4 }) as Row;
    const ps = builds({ mobo: [board('a620', 60, 'A620'), board('b650', 90, 'B650')] });
    expect(of(ps, 'Ryzen 5 7600', 'b570').mobo).toBe('a620');
    expect(of(ps, 'Ryzen 5 7600', '9070xt').mobo).toBe('b650');
    expect(of(ps, 'Ryzen 7 7800X3D', 'b570').mobo).toBe('b650');
  });
  it('no supply below Bronze; Gold from 800 W; ATX 3.x from 1000 W', () => {
    const psu = (series: string, price: number, efficiency: string, atx3: boolean | null = null) => model(`${series}|1000|ATX|${efficiency}`, price, { brand: 'FSP', watts: 1000, efficiency, atx3, formFactor: 'ATX' }) as Row;
    const psus = [psu('fsp|vitagm', 20, 'Standard'), psu('fsp|vitagm', 40, 'Bronze'), psu('fsp|vitagm', 60, 'Gold'), psu('fsp|advangm', 80, 'Gold', true)];
    const at = (w: number) => of(builds({ psu: psus, gpu: card(w) }), 'Ryzen 5 7600').psu;
    expect(at(750)).toBe('fsp|vitagm|1000|ATX|Bronze');
    expect(at(800)).toBe('fsp|vitagm|1000|ATX|Gold');
    expect(at(1000)).toBe('fsp|advangm|1000|ATX|Gold');
  });
  it('from 800 W: 2x16 GB and a case for a 380 mm card; a case that states no length never', () => {
    const kase = (key: string, price: number, gpuMaxMm: number | null) => model(key, price, { ...models.case[0].cheapest, id: key, chip: key, price, gpuMaxMm }) as Row;
    const cases = [kase('unstated', 30, null), kase('short', 40, 330), kase('long', 60, 400)];
    const at = (w: number) => of(builds({ case: cases, gpu: card(w) }), 'Ryzen 5 7600');
    expect(at(750)).toMatchObject({ case: 'short', ram: 'DDR5 16GB (2×8GB) 6000MHz' });
    expect(at(850)).toMatchObject({ case: 'long', ram: 'DDR5 32GB (2×16GB) 6000MHz' });
  });
});
