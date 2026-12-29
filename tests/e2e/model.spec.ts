// Model addresses (step 4, task 5): /<cat>/<slug> shows the model, an unknown slug says "no longer available" with a
// link to the category, a path that isn't /<cat>/<slug> is still the 404 page. (The "moved" alias case needs an alias
// table entry, which the static build doesn't have: covered in tests/unit/modelAddress.test.ts.)
// Product page (task 6; V4 board Product): header (lowest price, shop link, photo) and the offers accordion (one row per
// version, the first open, six rows then «Δες και τις υπόλοιπες N», ⚠ on prices older than 24 h).
// Fit with the saved build (task 8): no build, no section; a verdict against a preset build; add / replace without
// leaving the page, then /builder restores the part; graphics cards per offer; a stale saved part refreshed first.
import { expect, test, type Page } from '@playwright/test';
import { unpackChunk } from '../../src/lib/modelData';
import { medianSummary } from '../../src/lib/priceSummary';

interface Listing {
  url: string;
  price: number;
  shipping?: number | null;
  total?: number | null;
  dealPct?: number | null;
  dealRef?: number | null;
  dealAlone?: boolean | null;
}
interface Entry {
  key: string;
  slug: string;
  chip: string;
  photo: boolean;
  listings: Listing[];
  history: { d: string; min: number; i?: 1 }[];
  dips: string[];
  imported: { low?: number } | string | null;
}

/** The offers accordion shows this many versions before «Δες και τις υπόλοιπες N» (OfferAccordion SHOWN). */
const SHOWN_GROUPS = 6;

/** A real model of the build: the first entry (of the first chunk of `cat` that has one) that `wanted` accepts. */
async function aModel(page: Page, wanted: (m: Entry) => boolean = () => true, cat = 'gpu'): Promise<Entry> {
  const { builtAt } = await (await page.request.get('/data/manifest.json')).json();
  for (let n = 0; n < 256; n++) {
    const r = await page.request.get(`/data/${cat}/model/${String(n).padStart(3, '0')}.json?v=${builtAt}`);
    const found = Object.values(unpackChunk(await r.json()).models as unknown as Record<string, Entry>).find(wanted);
    if (found) return found;
  }
  throw new Error(`no such ${cat} model in any chunk`);
}

/** Daily points in the 30 days before the series' last day (the usual price's window), and the days the whole history spans. */
const in30 = (h: Entry['history']) => {
  // lib/priceSummary.medianSummary's window: the 30 days before the last point.
  const last = h.reduce((m, p) => (p.d > m ? p.d : m), '');
  const from = new Date(Date.parse(`${last}T00:00:00Z`) - 30 * 864e5).toISOString().slice(0, 10);
  return h.filter((p) => p.d >= from && p.d < last).length;
};
const days = (h: Entry['history']) => new Set(h.map((p) => p.d)).size;
const in90 = (h: Entry['history']) => {
  const last = h.reduce((m, p) => (p.d > m ? p.d : m), '');
  const from = new Date(Date.parse(`${last}T00:00:00Z`) - 89 * 864e5).toISOString().slice(0, 10);
  return h.filter((p) => p.d >= from).length;
};
const spanDays = (h: Entry['history']) => (Date.parse(h[h.length - 1].d) - Date.parse(h[0].d)) / 864e5;
/** The model's all-time low as the page works it out: lowest non-dip daily low, or a strictly lower Skroutz import. */
/** As data.historyLow: Skroutz's undated imported low, else the lowest day (a scraped one wins a tie), Skroutz's when imported. */
const lowOf = (m: Entry): { source: 'own' | 'skroutz'; date: string | null } => {
  const own = m.history
    .filter((p) => !m.dips.includes(p.d))
    .reduce((a, p) => (!a || p.min < a.min || (p.min === a.min && a.i === 1 && p.i !== 1) ? p : a), null as Entry['history'][number] | null);
  const imp = typeof m.imported === 'object' && m.imported ? m.imported.low : undefined;
  if (imp != null && (!own || imp < own.min)) return { source: 'skroutz', date: null };
  return { source: own?.i === 1 ? 'skroutz' : 'own', date: own?.d ?? '' };
};
const MORE_GROUPS = /^(Δες και τις υπόλοιπες \d+|Δες και την υπόλοιπη 1|Show the other \d+|Show 1 more)$/;
/** "1.234,56 €" (el) / "€1,234.56" (en) → 1234.56: the last "," or "." before two digits is the decimal mark. */
const cents = (text: string) => {
  const digits = text.replace(/[^\d.,]/g, '');
  const m = digits.match(/^(.*)[.,](\d{2})$/);
  return m ? Number(`${m[1].replace(/[.,]/g, '')}.${m[2]}`) : Number(digits.replace(/[.,]/g, ''));
};

// ---- Task 8: fit with the saved build -------------------------------------------------------------------------------
type Fields = Record<string, unknown>;
interface PartEntry extends Entry {
  key: string;
  parts: Record<string, Fields> | null;
  listings: (Listing & { id: string; title: string })[];
}
const manifestBuiltAt = async (page: Page) => ((await (await page.request.get('/data/manifest.json')).json()) as { builtAt: string }).builtAt;
const found = new Map<string, unknown>();
/** The first model entry of `cat` (scanning its 256 chunks) that `wanted` accepts; remembered per name. */
async function anEntry(page: Page, cat: string, name: string, wanted: (m: PartEntry) => boolean): Promise<PartEntry> {
  if (found.has(name)) return found.get(name) as PartEntry;
  const builtAt = await manifestBuiltAt(page);
  for (let n = 0; n < 256; n++) {
    const r = await page.request.get(`/data/${cat}/model/${String(n).padStart(3, '0')}.json?v=${builtAt}`);
    const hit = Object.values(unpackChunk(await r.json()).models as unknown as Record<string, PartEntry>).find(wanted);
    if (hit) {
      found.set(name, hit);
      return hit;
    }
  }
  throw new Error(`no such ${cat} model`);
}
/** Every compat row of a slot (the builder's usable parts with their engine fields). */
async function compatRows(page: Page, slot: string): Promise<Record<string, Fields>> {
  const key = `compat:${slot}`;
  if (found.has(key)) return found.get(key) as Record<string, Fields>;
  const builtAt = await manifestBuiltAt(page);
  const rows: Record<string, Fields> = {};
  for (let n = 0; n < 64; n++) {
    const r = await page.request.get(`/data/compat/${slot}-${String(n).padStart(2, '0')}.json?v=${builtAt}`);
    Object.assign(rows, (await r.json()).rows);
  }
  found.set(key, rows);
  return rows;
}
/** Opens a light page, stores the build (and the language), then opens `url` in a fresh document (as pick.spec). */
async function withBuild(page: Page, build: object | null, url: string, lang: 'el' | 'en' = 'en') {
  await page.goto('/about');
  await page.evaluate(
    ([b, l]) => {
      localStorage.clear();
      localStorage.setItem('lang', l as string);
      if (b) localStorage.setItem('pcBuild', JSON.stringify(b));
    },
    [build, lang] as const,
  );
  await page.goto(url);
}
const savedBuild = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pcBuild') ?? '{}') as Record<string, unknown>);
const mmText = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)} mm`;
const AM5_CPU = 'Ryzen 7 7700|true';
const AM5_FIELDS = { chip: 'Ryzen 7 7700', socket: 'AM5', igpu: true, coolerIncluded: true };
/** A case with a stated card limit (in the compat rows: one the builder offers) and a card longer than it. */
async function caseAndLongCard(page: Page) {
  const cases = await compatRows(page, 'case');
  const pc = await anEntry(page, 'case', 'case-with-limit', (m) => {
    const f = m.parts?.[m.key];
    return !!f && typeof f.gpuMaxMm === 'number' && (f.gpuMaxMm as number) < 330 && m.key in cases;
  });
  const max = pc.parts![pc.key].gpuMaxMm as number;
  const [cardKey, card] = Object.entries(await compatRows(page, 'gpu')).find(([, f]) => typeof f.lengthMm === 'number' && (f.lengthMm as number) > max + 5)!;
  return { pc, max, cardKey, card };
}
/** A graphics chip with 3 to 20 offers, every one a card the builder offers. */
async function offeredChip(page: Page) {
  const gpus = await compatRows(page, 'gpu');
  return anEntry(page, 'gpu', 'gpu-3-offered', (m) => m.listings.length >= 3 && m.listings.length <= 20 && m.listings.every((l) => l.id in gpus));
}

for (const [name, size] of [['360', { width: 360, height: 740 }], ['1366', { width: 1366, height: 800 }]] as const) {
  test.describe(`at ${name} px`, () => {
    test.use({ viewport: size });
    const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

    test('a current slug shows the model name', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const m = await aModel(page);
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      await expect(page.locator('nav[aria-label] a[href="/gpu"]').first()).toBeAttached();
      expect(await noOverflow(page)).toBe(true);
      expect(errors).toEqual([]);
    });

    test('the header shows the lowest price and links the cheapest offer; the table lists the offers', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const m = await aModel(page, (x) => x.listings.length >= 3);
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      await expect.poll(() => page.title()).toMatch(/ — PioFthina$/); // "<model> — <category> — PioFthina" (audit F-04)
      expect(await page.title()).toContain(`${m.chip} — `);
      const header = page.locator('[data-product-header]');
      const shop = header.getByRole('link', { name: /^(Δες στο|See on) / }); // «Δες στο <πηγή>» (A2-8)
      const rel = (await shop.getAttribute('rel')) ?? '';
      expect(rel.split(' ')).toEqual(expect.arrayContaining(['noopener', 'nofollow']));
      expect(await shop.getAttribute('target')).toBe('_blank');
      expect(m.listings.map((l) => l.url)).toContain(await shop.getAttribute('href'));
      // Every offer is in one version row (data-offers), the first version is open with at least one offer.
      await expect(page.locator('[data-offers]')).toHaveAttribute('data-offers', String(m.listings.length));
      await expect(page.locator('[data-offer]').first()).toBeVisible();
      // The first offer is the header's one: same link.
      expect(await page.locator('[data-offer]').first().getByRole('link').getAttribute('href')).toBe(await shop.getAttribute('href'));
      // Every row adds up: price + shipping = total (to the cent); a row with unknown shipping (a quiet «—», R2) shows
      // the product price «+ μεταφ.» instead of a total.
      const rows = await page.locator('[data-offer]').evaluateAll((els) =>
        els.map((e) => [
          ...['price', 'shipping', 'total'].map((c) => {
            // The price cell also holds the shop's «−N%» badge (drop ≥ 5): read the price without it.
            const cell = e.querySelector(`[data-cell="${c}"]`)!.cloneNode(true) as Element;
            cell.querySelectorAll('.badge').forEach((b) => b.remove());
            return cell.textContent ?? '';
          }),
          e.querySelector('[data-cell="total"][data-unknown]') ? 'u' : '',
        ]),
      );
      for (const [p, s, t, u] of rows) {
        if (u) {
          expect(s).toContain('—');
          expect(cents(t)).toBe(cents(p));
        } else expect(Math.round((cents(p) + cents(s)) * 100) / 100).toBe(cents(t));
      }
      // The big price (PriceBlock's amount) is the first row's total, or its product price when shipping is unknown.
      expect(rows[0][2].includes('—') ? rows[0][0] : rows[0][2]).toBe(await header.locator('[data-lowest] [role=group] > span').first().textContent());
      if (m.photo) expect(await header.locator('img').getAttribute('loading')).toBe('eager'); // the LCP element
      if (size.width < 1024) {
        expect((await shop.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
      }
      await expect(page.locator('table [data-offer]')).toHaveCount(0); // the board's rows, no table
      expect(await noOverflow(page)).toBe(true);
      expect(errors).toEqual([]);
    });

    test('versions: six rows, then «Δες και τις υπόλοιπες N» shows the rest; a row opens and closes its offers', async ({ page }) => {
      const m = await aModel(page, (x) => new Set(x.listings.map((l) => (l as Listing & { partner?: string }).partner ?? '')).size > SHOWN_GROUPS);
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      const groups = page.locator('[data-group]');
      await expect(groups).toHaveCount(SHOWN_GROUPS);
      const total = Number(await page.locator('[data-groups]').getAttribute('data-groups'));
      const more = page.getByRole('button', { name: MORE_GROUPS });
      await expect(more).toHaveText(new RegExp(`${total - SHOWN_GROUPS}$`));
      if (size.width < 1024) expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(43.9); // `tap` on touch sizes
      await more.focus();
      await page.keyboard.press('Enter');
      await expect(groups).toHaveCount(total);
      // Only the first version is open; the second opens on Enter, with its offers.
      const second = groups.nth(1).locator('button[aria-expanded]');
      await expect(second).toHaveAttribute('aria-expanded', 'false');
      const before = await page.locator('[data-offer]').count();
      await second.focus();
      await page.keyboard.press('Enter');
      await expect(second).toHaveAttribute('aria-expanded', 'true');
      // On a phone one version is open at a time: opening the second closes the first.
      if (size.width < 768) await expect(groups.nth(0).locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'false');
      else expect(await page.locator('[data-offer]').count()).toBeGreaterThan(before);
      expect(await noOverflow(page)).toBe(true);
    });

    test('a one-listing model: one offer, no "Show all"; no photo request when the model has none', async ({ page }) => {
      const img: string[] = [];
      page.on('request', (r) => {
        if (new URL(r.url()).pathname.includes('/img/')) img.push(r.url());
      });
      const m = await aModel(page, (x) => x.listings.length === 1 && !x.photo);
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      const header = page.locator('[data-product-header]');
      await expect(header.locator('img')).toHaveCount(0);
      await expect(header.locator('.product-stage svg').first()).toBeVisible();
      await expect(page.locator('[data-offer]')).toHaveCount(1);
      await expect(page.getByRole('button', { name: MORE_GROUPS })).toHaveCount(0);
      // The only photos requested are the alternatives' cards (R2), never one for this model.
      const alts = await page.locator('[data-alternatives] img').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src));
      expect(img.filter((u) => !alts.includes(u))).toEqual([]);
      expect(await noOverflow(page)).toBe(true);
    });

    test('a photo that fails to load shows the category icon', async ({ page }) => {
      await page.route('**/img/**', (r) => r.abort());
      const m = await aModel(page, (x) => x.photo);
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      const header = page.locator('[data-product-header]');
      await expect(header.locator('img')).toHaveCount(0);
      await expect(header.locator('.product-stage svg').first()).toBeVisible();
    });

    test('prices read more than 24 h ago are marked', async ({ page }) => {
      const m = await aModel(page, (x) => x.listings.length >= 2 && x.listings.length <= 20);
      // The chunk as built, with every source last read three days ago.
      const old = new Date(Date.now() - 3 * 86_400_000).toISOString();
      await page.route('**/data/gpu/model/*.json*', async (route) => {
        const response = await route.fetch();
        const json = await response.json();
        for (const s of Object.values(json.sources as Record<string, { updatedAt: string | null }>)) s.updatedAt = old;
        await route.fulfill({ response, json });
      });
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      const rows = page.locator('[data-offer]');
      // Every shown offer (the open version's) is marked.
      await expect(rows.first()).toBeVisible();
      await expect(page.locator('[data-offer] [data-checked="stale"]')).toHaveCount(await rows.count());
      await expect(rows.first().locator('[data-checked="stale"]')).toContainText(/μπορεί να έχει αλλάξει|may have changed/);
      await expect(rows.first().locator('[data-checked="stale"] svg')).toBeVisible();
      expect(await noOverflow(page)).toBe(true);
    });

    test('price history: the median sentence, and the range buttons change the chart x-axis', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const m = await aModel(page, (x) => in30(x.history) >= 10 && in90(x.history) >= 30 && spanDays(x.history) > 200);
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      const section = page.locator('[data-price-history]');
      // The 30-day usual price card (V4 board): "now N% above / below", or "at the usual price".
      await expect(section.locator('[data-median]')).toHaveText(/τώρα είναι (\d+% (κάτω|πάνω) από τη|στη) συνηθισμένη τιμή|now (\d+% (below|above)|at) the usual price/);
      const ranges = section.locator('[data-range]');
      await expect(ranges).toHaveCount(4);
      await expect(section.locator('[data-range="365"]')).toHaveAttribute('aria-pressed', 'true'); // default (board: 1 έτος)
      if (size.width < 1024) for (const r of await ranges.all()) expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
      // The chart's date labels: first one (left edge) per range.
      const firstLabel = async () => section.locator('[data-x-start]').textContent();
      await section.scrollIntoViewIfNeeded();
      await expect(section.locator('svg')).toBeVisible();
      const l365 = await firstLabel();
      await section.locator('[data-range="30"]').click();
      await expect(section.locator('[data-range="30"]')).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(firstLabel).not.toBe(l365);
      const l30 = await firstLabel();
      await section.locator('[data-range="180"]').focus();
      await page.keyboard.press('Enter'); // keyboard works
      await expect(section.locator('[data-range="180"]')).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(firstLabel).not.toBe(l30);
      expect(await noOverflow(page)).toBe(true);
      expect(errors).toEqual([]);
    });

    test('price history: the low line says where the record comes from; a low outside the drawn range says so', async ({ page }) => {
      const sk = await aModel(page, (x) => spanDays(x.history) > 200 && lowOf(x).source === 'skroutz' && lowOf(x).date === null);
      await page.goto(`/gpu/${sk.slug}`);
      const note = page.locator('[data-price-history] [data-all-time-low]');
      await expect(note).toHaveAttribute('data-all-time-low', 'skroutz', { timeout: 20_000 });
      await expect(note).toHaveText(/στο Skroutz, πριν ξεκινήσουμε την καταγραφή|on Skroutz, before our own tracking began/);
      await page.locator('[data-price-history] [data-range="365"]').click();
      await expect(note).toHaveText(/Skroutz/); // still said under 1 year, whether or not the line is drawn
      const old = await aModel(page, (x) => {
        const l = lowOf(x);
        const last = x.history.reduce((m, p) => (p.d > m ? p.d : m), '');
        const from = new Date(Date.parse(`${last}T00:00:00Z`) - 29 * 864e5).toISOString().slice(0, 10);
        // A dated low (ours, or an imported Skroutz day: in v2's data every graphics card's own scrape is younger than 30
        // days, so this is a Skroutz day) older than the 30-day range.
        return l.date !== null && l.date < from;
      });
      await page.goto(`/gpu/${old.slug}`);
      const note2 = page.locator('[data-price-history] [data-all-time-low]');
      await expect(note2).toHaveAttribute('data-all-time-low', lowOf(old).source, { timeout: 20_000 });
      await page.locator('[data-price-history] [data-range="30"]').click();
      await expect(note2).toHaveText(/before this chart|πριν από αυτό το διάγραμμα/);
    });

    test('price history: the low line\'s label is a price as the rest of the page writes it (task 13)', async ({ page }) => {
      const m = await aModel(page, (x) => spanDays(x.history) > 200 && lowOf(x).date !== null);
      await page.goto(`/gpu/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      await page.locator('[data-price-history] [data-range="365"]').click();
      // formatPrice: "1.234,56 €" (el) / "€1,234.56" (en), never a rounded "1235€".
      await expect(page.locator('[data-price-history] [data-low-line]')).toHaveText(/(\d,\d{2}\s€|€[\d,]+\.\d{2})$/);
    });

    test('price history: a Skroutz low that 3+ models share (import glitch, task 7b) is not shown; an imported low day says Skroutz', async ({ page }) => {
      const m = await aModel(page, (x) => x.key === 'RTX 3050 6GB'); // Skroutz's 115.43, shared by six cards
      const low = lowOf(m);
      await page.goto(`/gpu/${m.slug}`);
      const note = page.locator('[data-price-history] [data-all-time-low]');
      // Its lowest day is an imported Skroutz point (owner, 18/10): Skroutz's, never "from our 5 shops".
      expect(low).toMatchObject({ source: 'skroutz' });
      await expect(note).toHaveAttribute('data-all-time-low', 'skroutz', { timeout: 20_000 });
      // A dated low names its day; an undated imported low (history_imported.json `low` under every scraped day, as in the 2026-12-05 data) has no day to name.
      if (low.date !== null) {
        const date = low.date.split('-').reverse().join('/');
        await expect(note).toHaveText(new RegExp(`(στο Skroutz, στις|on Skroutz on) ${date}`));
      }
      await expect(note).not.toHaveText(/115[,.]43|5 (πηγές|shops)/);
    });

    test('price history: a model with little history says so, no sentence', async ({ page }) => {
      // Two weeks of days (so the chart shows) but under 10 points in the 30-day window: any category that has one.
      let hit: { cat: string; m: Entry } | null = null;
      for (const cat of ['gpu', 'monitor', 'mouse', 'headphones', 'mousepad', 'case']) {
        try {
          hit = { cat, m: await anEntry(page, cat, `${cat}-few-30`, (x) => in30(x.history) < 10 && days(x.history) >= 14) };
          break;
        } catch {
          /* none in this category */
        }
      }
      test.skip(!hit, 'no model with 14+ days but under 10 points in 30 days in this build');
      const { cat, m } = hit!;
      await page.goto(`/${cat}/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      await expect(page.locator('[data-price-history] [data-median]')).toHaveText(/Δεν υπάρχει ακόμα αρκετό ιστορικό|Not enough history yet/);
      expect(await noOverflow(page)).toBe(true);
    });

    test('an unknown slug says not available, with a link to the category', async ({ page }) => {
      await page.goto('/gpu/no-such-card-1234gb');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/δεν είναι διαθέσιμο|not available/, { timeout: 20_000 });
      await expect(page.locator('main')).not.toContainText('no-such-card-1234gb');
      const link = page.locator('main a[href="/gpu"]').last();
      await expect(link).toBeVisible();
      if (size.width < 1024) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(43.9); // tap targets on touch sizes
      expect(await noOverflow(page)).toBe(true);
      await link.click();
      await expect(page).toHaveURL(/\/gpu$/);
    });

    test('a path that is not /<category>/<slug> is still the 404 page', async ({ page }) => {
      await page.goto('/gpu/a/b');
      await expect(page.getByText('404', { exact: true })).toBeVisible();
      await page.goto('/nonsense/page');
      await expect(page.getByText('404', { exact: true })).toBeVisible();
    });

    test('fit: no saved build, no section and no check; "Add to build" adds at once and stays on the page', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const requests: string[] = [];
      page.on('request', (r) => requests.push(new URL(r.url()).pathname));
      const { pc } = await caseAndLongCard(page);
      await withBuild(page, null, `/case/${pc.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(pc.chip, { timeout: 20_000 });
      const add = page.locator('[data-product-header] [data-fit-header=add]');
      await expect(add).toHaveText('Add to build');
      await expect.poll(() => requests.some((p) => /\/assets\/BuildFit-/.test(p))).toBe(true); // after the first paint
      await expect(page.locator('[data-build-fit]')).toHaveCount(0);
      // No engine: neither the worker nor the engine chunk (pickCheck-…). pickChecker-… (the checker, no engine) is a chunk
      // of its own since the builder imports it too (step 5 task 9); before, it came inside useBuildCheck's chunk.
      expect(requests.filter((p) => p.startsWith('/data/compat/') || /pick\.worker|pickCheck-/.test(p))).toEqual([]);
      if (size.width < 1024) expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);

      await add.click();
      await expect(page).toHaveURL(new RegExp(`/case/${pc.slug}$`)); // stays
      await expect(page.locator('[data-build-fit] [data-in-build]')).toContainText('Added to your build.');
      await expect(page.locator('[data-product-header] [data-fit-header=in-build]')).toHaveText("It's in your build");
      // The focus moves to what replaced the clicked button, and screen readers hear which part was added.
      await expect(page.locator('[data-product-header] [data-fit-header=in-build]')).toBeFocused();
      await expect(page.locator('[data-product-header] [role=status]')).toHaveText(`Added to your build: ${pc.chip}.`);
      const saved = await savedBuild(page);
      expect(saved.case).toBe(pc.key);
      expect((saved.compat as Record<string, unknown>).case).toEqual({ fields: pc.parts![pc.key], builtAt: await manifestBuiltAt(page) });
      expect(await noOverflow(page)).toBe(true);
      expect(errors).toEqual([]);
    });

    test("fit: a case page with a longer card in the build says it doesn't fit, with both lengths, and offers no add", async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const { pc, max, cardKey, card } = await caseAndLongCard(page);
      const builtAt = await manifestBuiltAt(page);
      await withBuild(page, { gpu: cardKey, compat: { gpu: { fields: card, builtAt } } }, `/case/${pc.slug}`);
      const section = page.locator('[data-build-fit]');
      await expect(section.locator('[data-fit=blocked]')).toBeVisible({ timeout: 20_000 });
      await expect(section.locator('[data-fit-status]')).toHaveText(/Checked against your build: 1\spart/);
      await expect(section).toContainText("Doesn't fit");
      await expect(section.locator('[data-finding="6"]').first()).toContainText(
        `The card is ${mmText(card.lengthMm as number)}; the case takes up to ${mmText(max)}.`,
      );
      await expect(section.locator('[data-fit-action]')).toBeDisabled();
      // The header goes to the section (there is a build to check against), it doesn't add.
      await page.locator('[data-product-header] [data-fit-header=add]').click();
      await expect(page.locator('#build-fit-title')).toBeFocused();
      expect((await savedBuild(page)).case).toBeUndefined();
      expect(await noOverflow(page)).toBe(true);
      expect(errors).toEqual([]);
    });

    test('fit: Add on the section saves the part as pick mode does, then /builder restores it', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const { pc } = await caseAndLongCard(page);
      const builtAt = await manifestBuiltAt(page);
      await withBuild(page, { cpu: AM5_CPU, compat: { cpu: { fields: AM5_FIELDS, builtAt } } }, `/case/${pc.slug}`);
      const section = page.locator('[data-build-fit]');
      // A CPU alone: nothing the case's rules check against.
      await expect(section.locator('[data-fit-status]')).toHaveText('Nothing in your build is checked against it.', { timeout: 20_000 });
      await section.locator('[data-fit-action=add]').click();
      await expect(section.locator('[data-in-build]')).toContainText('Added to your build.');
      await expect(section.getByRole('link', { name: 'Open the build' })).toBeFocused();
      const saved = await savedBuild(page);
      expect(saved.cpu).toBe(AM5_CPU);
      expect(saved.case).toBe(pc.key);
      await section.getByRole('link', { name: 'Open the build' }).click();
      await expect(page).toHaveURL(/\/builder/);
      // The builder lists the parts beside the steps from 1024 px (phones: a summary bar, closed).
      if (size.width >= 1024) {
        await expect(page.locator('main').getByText(pc.chip, { exact: false }).filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 });
        await page.reload();
        await expect(page.locator('main').getByText(pc.chip, { exact: false }).filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 });
        await expect(page.locator('main').getByText('Ryzen 7 7700').filter({ visible: true }).first()).toBeVisible();
      }
      expect(Object.keys((await savedBuild(page)).compat as object).sort()).toEqual(['case', 'cpu']);
      expect(errors).toEqual([]);
    });

    test('fit: a graphics card page checks and adds per offer (the card key), replacing the saved card', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const { pc } = await caseAndLongCard(page);
      const gpus = await compatRows(page, 'gpu');
      const chip = await offeredChip(page);
      const other = Object.keys(gpus).find((k) => !chip.listings.some((l) => l.id === k))!;
      const builtAt = await manifestBuiltAt(page);
      const build = {
        case: pc.key,
        gpu: other,
        compat: { case: { fields: pc.parts![pc.key], builtAt }, gpu: { fields: gpus[other], builtAt } },
      };
      await withBuild(page, build, `/gpu/${chip.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(chip.chip, { timeout: 20_000 });
      // Every shown offer row carries its fit mark (on a phone only the first rows of the open version are shown).
      await expect(page.locator('[data-offer]:visible').first()).toBeVisible();
      const shown = size.width < 768 ? await page.locator('[data-offer]:visible').count() : chip.listings.length;
      await expect(page.locator('[data-offer]:visible [data-offer-fit]')).toHaveCount(shown);
      await expect(page.locator('[data-offer]:visible [data-offer-fit=checking]')).toHaveCount(0, { timeout: 20_000 });
      // The header points to the offers.
      await page.locator('[data-product-header] [data-fit-header=cards]').click();
      await expect(page.locator('#offers-title')).toBeFocused();
      // The first offer with a working "Replace" (pinned by position: after the click it has none).
      const offers = page.locator('[data-offer]:visible');
      let at = -1;
      for (let i = 0; i < (await offers.count()) && at < 0; i++) if (await offers.nth(i).locator('[data-fit-action=replace]:enabled').count()) at = i;
      expect(at).toBeGreaterThanOrEqual(0);
      const row = offers.nth(at);
      const replace = row.locator('[data-fit-action=replace]');
      if (size.width < 1024) expect((await replace.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
      await replace.click();
      await expect(row.locator('[data-fit-action]')).toHaveCount(0);
      // The focus stays in the row: its "In build" (table) / "Open the build" (phone card) link.
      await expect(row.locator('a[href="/builder"]')).toBeFocused();
      const saved = await savedBuild(page);
      expect(saved.gpu).toMatch(/^[a-z]+:/); // a listing id: one card, not the chip
      expect(chip.listings.map((l) => l.id)).toContain(saved.gpu);
      expect(saved.case).toBe(pc.key);
      await expect(page.locator('[data-build-fit] [data-in-build]')).toContainText('It took the previous one’s place in your build.');
      expect(await noOverflow(page)).toBe(true);
      expect(errors).toEqual([]);
    });

    test('fit: a saved part from older data is refreshed from its compat chunk first (A7) and saved back', async ({ page }) => {
      const requests: string[] = [];
      page.on('request', (r) => requests.push(new URL(r.url()).pathname));
      const { pc, max } = await caseAndLongCard(page);
      const chip = await offeredChip(page);
      const stale = { ...pc.parts![pc.key], gpuMaxMm: 999 };
      await withBuild(page, { case: pc.key, compat: { case: { fields: stale, builtAt: '2020-01-01T00:00:00.000Z' } } }, `/gpu/${chip.slug}`);
      await expect(page.locator('[data-build-fit] [data-fit-status]')).toHaveText(/Checked against your build: 1\spart/, { timeout: 20_000 });
      expect(requests.some((p) => p.startsWith('/data/compat/case-'))).toBe(true);
      const compat = (await savedBuild(page)).compat as Record<string, { fields: Fields; builtAt: string }>;
      expect(compat.case.builtAt).toBe(await manifestBuiltAt(page));
      expect(compat.case.fields.gpuMaxMm).toBe(max);
    });

    test('fit: a saved part the data no longer has is never checked as "fits": rows and section say so', async ({ page }) => {
      const chip = await offeredChip(page);
      await withBuild(page, { case: 'nosuchcase12345' }, `/gpu/${chip.slug}`);
      const section = page.locator('[data-build-fit]');
      await expect(section.locator('[data-fit-status]')).toHaveText("None of your build's parts could be checked against it.", { timeout: 20_000 });
      await expect(section).toContainText('no longer available');
      await expect(page.locator('[data-offer]:visible').first()).toBeVisible();
      const shown = size.width < 768 ? await page.locator('[data-offer]:visible').count() : chip.listings.length;
      await expect(page.locator('[data-offer]:visible [data-offer-fit=unchecked]')).toHaveCount(shown);
      await expect(page.locator('[data-offer]:visible [data-offer-fit=fits], [data-offer]:visible [data-offer-fit=alone]')).toHaveCount(0);
    });

    test('fit: a CPU page adds the Box/Tray key of its cheapest offer', async ({ page }) => {
      const cpu = await anEntry(page, 'cpu', 'cpu-desktop', (m) => !!m.parts && Object.keys(m.parts).some((k) => /\|(true|false)$/.test(k)) && /Ryzen|Core/.test(m.chip));
      await withBuild(page, null, `/cpu/${cpu.slug}`);
      const add = page.locator('[data-product-header] [data-fit-header=add]');
      await expect(add).toBeVisible({ timeout: 20_000 });
      await add.click();
      await expect(page.locator('[data-build-fit] [data-in-build]')).toContainText('Added to your build.');
      await expect(page.locator('[data-product-header] [data-fit-header=in-build]')).toBeFocused();
      const saved = await savedBuild(page);
      expect(Object.keys(cpu.parts!)).toContain(saved.cpu);
      expect(saved.cpu).toMatch(/\|(true|false|\?)$/);
    });

    test('fit: a CPU saved as either version of the same chip is "in your build", not "replace it with itself"', async ({ page }) => {
      const both = await anEntry(page, 'cpu', 'cpu-box-and-tray', (m) => {
        const keys = Object.keys(m.parts ?? {});
        return keys.some((k) => k.endsWith('|true')) && keys.some((k) => k.endsWith('|false')) && /Ryzen|Core/.test(m.chip);
      });
      const builtAt = await manifestBuiltAt(page);
      for (const key of Object.keys(both.parts!).filter((k) => /\|(true|false)$/.test(k))) {
        await withBuild(page, { cpu: key, compat: { cpu: { fields: both.parts![key], builtAt } } }, `/cpu/${both.slug}`);
        await expect(page.locator('[data-product-header] [data-fit-header=in-build]')).toHaveText("It's in your build", { timeout: 20_000 });
        const section = page.locator('[data-build-fit]');
        await expect(section.locator('[data-in-build]')).toContainText("It's in your build");
        await expect(section.locator('[data-fit-action]')).toHaveCount(0);
        await expect(section).toContainText(key.endsWith('|true') ? 'Box version (cooler in the box)' : 'No cooler in the box');
      }
    });

    // ---- Task 9: variants, alternatives, full specs, report a mistake
    type WithMore = PartEntry & { variants: { slug: string; label: string }[]; alternatives: { kind: string; slug: string; chip: string }[] };

    test('variants: one line, the current version selected, another one opens its own page', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const m = (await anEntry(page, 'gpu', 'gpu-with-variants', (x) => ((x as WithMore).variants?.length ?? 0) > 0)) as WithMore;
      await withBuild(page, null, `/gpu/${m.slug}`);
      const line = page.locator('[data-variants]');
      await expect(line).toBeVisible({ timeout: 20_000 });
      await expect(line.locator('[data-variant-current]')).toHaveCount(1);
      await expect(line.locator('[data-variant]')).toHaveCount(m.variants.length);
      const first = line.locator('[data-variant]').first();
      if (size.width < 1024) expect(await first.evaluate((a) => a.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44); // .tap applies on touch widths
      expect(await noOverflow(page)).toBe(true);
      const target = await first.getAttribute('href');
      await first.click();
      await expect(page).toHaveURL(new RegExp(`${target}$`));
      await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(m.chip, { timeout: 20_000 });
      expect(errors).toEqual([]);
    });

    test('specs and alternatives: a case page has grouped specs and alternative links', async ({ page }) => {
      const m = (await anEntry(page, 'case', 'case-with-alternatives', (x) => ((x as WithMore).alternatives?.length ?? 0) > 0)) as WithMore;
      await withBuild(page, null, `/case/${m.slug}`);
      const alts = page.locator('[data-alternatives]');
      await expect(alts).toBeVisible({ timeout: 20_000 });
      const first = alts.locator('[data-alt]').first();
      await expect(first).toHaveAttribute('href', /^\/case\/.+/);
      if (size.width < 1024) expect(await first.evaluate((a) => a.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44); // .tap applies on touch widths
      await expect(alts.locator('[data-alt]')).toHaveCount(m.alternatives.length);
      const specs = page.locator('[data-spec-groups]');
      await expect(specs.locator('[data-spec-group]').first()).toBeVisible();
      await expect(specs).not.toContainText('—');
      expect(await noOverflow(page)).toBe(true);
      await first.click();
      await expect(page).toHaveURL(/\/case\/.+/);
      await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(m.chip, { timeout: 20_000 });
    });

    test('report a mistake: a mailto link to the site mailbox with the model and address in the subject', async ({ page }) => {
      const m = await aModel(page);
      await withBuild(page, null, `/gpu/${m.slug}`);
      const link = page.locator('[data-report-error]');
      await expect(link).toBeVisible({ timeout: 20_000 });
      await expect(link).toHaveText('See a wrong price or spec? Report it');
      if (size.width < 1024) expect(await link.evaluate((a) => a.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44); // .tap applies on touch widths
      const href = (await link.getAttribute('href'))!;
      expect(href.startsWith('mailto:PioFthina@proton.me?subject=')).toBe(true);
      expect(decodeURIComponent(href.split('subject=')[1])).toBe(`${m.chip} — ${page.url()}`);
    });
  });
}

// Step 4 gate fix (task 12): a product page loads only the manifest, its model chunk and lazy code; never its category's
// list.v2.json while it loads (it shared the phone's link with the photo, the page's LCP: /case/<model> phone 87).
test.describe('product page data', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  // A 1×1 PNG for every photo, so the photo check doesn't depend on the images site being reachable.
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
  for (const cat of ['case', 'storage']) {
    test(`a ${cat} page requests no category list during load, and its photo appears`, async ({ page }) => {
      const m = await anEntry(page, cat, `${cat}-with-photo`, (x) => x.photo && x.listings.length >= 2);
      await page.route('**/img/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
      const data: string[] = [];
      page.on('request', (r) => {
        const p = new URL(r.url()).pathname;
        if (p.startsWith('/data/')) data.push(p);
      });
      await withBuild(page, null, `/${cat}/${m.slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
      const photo = page.locator('[data-product-header] img');
      await expect(photo).toHaveAttribute('src', /^https:\/\/teoampatzis\.github\.io\/PioFthina-Images\/img\//);
      await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500); // idle-time work (the fit check's code) has started by now
      expect(data.filter((p) => /\/list(\.v\d+)?\.json$/.test(p))).toEqual([]);
      expect(data.some((p) => p.startsWith(`/data/${cat}/model/`))).toBe(true); // its model chunk
    });
  }
});

// Task 13 (final review I1): shops spell one model differently; the address in any shop's spelling, or in another letter
// case, shows the model and is replaced (no history entry) by the canonical one, query string kept.
// G9: the address' #anchor is not there yet when the browser looks for it; the page scrolls once it is.
test('/gpu/<slug>#prices opened directly lands on the offers', async ({ page }) => {
  const m = await aModel(page, (x) => x.listings.length >= 2);
  await page.goto(`/gpu/${m.slug}#prices`);
  await expect(page.locator('[data-offer]').first()).toBeVisible({ timeout: 20_000 });
  // Where the «Τιμές» tab lands too: under the header (scroll-padding) and the section bar (scroll-margin), 232 px.
  await expect.poll(() => page.locator('#prices').evaluate((e) => e.getBoundingClientRect().top)).toBeLessThan(250);
});

test.describe('stable model addresses', () => {
  /** As lib/slug.nameSlug. */
  const nameSlug = (s: string) =>
    s
      .toLowerCase()
      .replace(/×/g, 'x')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const spellings = (m: PartEntry) => [...new Set(m.listings.map((l) => nameSlug((l as unknown as { chip: string }).chip)))];

  test("/case/<another shop's spelling> lands on the canonical address with the case shown", async ({ page }) => {
    const m = await anEntry(page, 'case', 'case-two-spellings', (x) => spellings(x).some((s) => s !== x.slug));
    const other = spellings(m).find((s) => s !== m.slug)!;
    await withBuild(page, null, `/case/${other}?from=test`);
    await expect(page).toHaveURL(new RegExp(`/case/${m.slug}\\?from=test$`), { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
    await page.goBack(); // the other spelling left no history entry: back is the page before it
    await expect(page).toHaveURL(/\/about$/);
  });

  test('/gpu/<SLUG IN UPPER CASE> lands on the canonical address', async ({ page }) => {
    const m = await aModel(page);
    await withBuild(page, null, `/gpu/${m.slug.toUpperCase()}`);
    await expect(page).toHaveURL(new RegExp(`/gpu/${m.slug}$`), { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
  });
});

// Task 3.2 (V3): the big price is the first row's, the −N% sits with the product price, the sections are in-page
// anchors, phones get a sticky price bar instead of the tab bar, and a model no source sells says so.
test.describe('V3 product page', () => {
  /** The 30-day usual price's percent below, as lib/priceSummary.medianSummary (dips left out, today excluded); null below 10 points. */
  const belowPct = (m: Entry) => {
    const line = m.history.filter((p) => !m.dips.includes(p.d)).sort((a, b) => (a.d < b.d ? -1 : 1));
    if (!line.length) return null;
    const last = line[line.length - 1];
    const from = new Date(Date.parse(`${last.d}T00:00:00Z`) - 30 * 864e5).toISOString().slice(0, 10);
    const w = line.filter((p) => p.d >= from && p.d < last.d).map((p) => p.min).sort((a, b) => a - b);
    if (w.length < 10) return null;
    const mid = w.length >> 1;
    const median = w.length % 2 ? w[mid] : (w[mid - 1] + w[mid]) / 2;
    return last.min < median ? Math.round(((median - last.min) / median) * 100) : null;
  };
  const known = (l: Listing) => l.total != null && l.shipping != null;

  for (const [name, size] of [['360', { width: 360, height: 740 }], ['1366', { width: 1366, height: 800 }]] as const) {
    test.describe(`at ${name} px`, () => {
      test.use({ viewport: size });

      test('(a) the big price is the first row: its final price, or its product price with "+ shipping"', async ({ page }) => {
        const m = await aModel(page, (x) => x.listings.length >= 3);
        await withBuild(page, null, `/gpu/${m.slug}`);
        const big = page.locator('[data-product-header] [data-lowest] [role=group] > span').first();
        await expect(big).toHaveText(/\d/, { timeout: 20_000 });
        const first = page.locator('[data-offer]').first();
        const total = (await first.locator('[data-cell=total]').textContent()) ?? '';
        // Without the shop's «−N%» badge (drop ≥ 5) that sits in the same cell.
        const price = await first.locator('[data-cell=price]').evaluate((e) => {
          const c = e.cloneNode(true) as Element;
          c.querySelectorAll('.badge').forEach((b) => b.remove());
          return c.textContent ?? '';
        });
        // Unknown shipping: the row's button carries its product price (board), marked data-unknown.
        if ((await first.locator('[data-cell=total]').getAttribute('data-unknown')) != null) {
          expect(cents((await big.textContent())!)).toBe(cents(price));
          await expect(page.locator('[data-product-header] [data-lowest]')).toContainText(/\+ (μεταφορικά|shipping)/);
        } else expect(cents((await big.textContent())!)).toBe(cents(total));
      });

      test('(b) the −N% is on the product-price line, not on the big final price; the usual-price pill names 30 days', async ({ page }) => {
        const m = await aModel(page, (x) => {
          const low = Math.min(...x.listings.map((l) => l.price));
          const pct = belowPct(x);
          // The −N% is the Confirmed deal's (data.saleOf: the cheapest listing at least 7% under dealRef), not the pill's any-percent.
          const cheapest = x.listings.filter((l) => l.price === low);
          return pct != null && pct >= 2 && cheapest.every(known) && cheapest.every((l) => !!l.dealPct && !l.dealAlone && !!l.dealRef &&l.price <= l.dealRef * 0.93);
        }, 'cpu'); // graphics cards can have no deal with a second offer (the CI's pinned data has none)
        await withBuild(page, null, `/cpu/${m.slug}`);
        const block = page.locator('[data-product-header] [data-lowest] [role=group]');
        const pct = block.getByText(/^−\d+%$/);
        await expect(pct).toHaveCount(1, { timeout: 20_000 });
        // The badge's line is the product-price line (the "free shipping" one when the product price is the big number)…
        await expect(pct.locator('xpath=..')).toContainText(/τιμή προϊόντος|product price|δωρεάν μεταφορικά|free shipping/);
        // …and the big amount (the final price) carries no percent.
        await expect(block.locator('> span').first()).not.toContainText('%');
        await expect(page.locator('[data-product-header] [data-usual]')).toHaveText(/(κάτω από τη συνηθισμένη τιμή των τελευταίων 30 ημερών|below the usual price of the last 30 days)/);
      });

      test('(c) the five section links go to their anchors without changing the address', async ({ page }) => {
        const m = await aModel(page, (x) => x.listings.length >= 2);
        const builtAt = await manifestBuiltAt(page);
        await withBuild(page, { cpu: AM5_CPU, compat: { cpu: { fields: AM5_FIELDS, builtAt } } }, `/gpu/${m.slug}`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
        const nav = page.locator('nav[data-product-tabs]');
        await expect(nav).toHaveAttribute('aria-label', /.+/);
        await expect(nav.getByRole('tab')).toHaveCount(0); // links, not ARIA tabs
        // The «Ενότητες» bar (V4): five section links; from 1024 px also the name, price and «Στο κατάστημα».
        const links = nav.locator('a[href^="#"]');
        await expect(links).toHaveCount(5);
        expect(await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(['#prices', '#history', '#fit', '#specs', '#faq']);
        for (const id of ['prices', 'history', 'fit', 'specs', 'faq']) {
          await nav.locator(`a[href="#${id}"]`).click();
          await expect(page).toHaveURL(new RegExp(`/gpu/${m.slug}#${id}$`));
          await expect(page.locator(`#${id}`)).toBeInViewport();
          if (size.width < 1024) expect((await nav.locator(`a[href="#${id}"]`).boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
        }
        expect(new URL(page.url()).pathname).toBe(`/gpu/${m.slug}`);
      });

      test('(d) phones: the sticky price bar shows, the bottom tab bar does not', async ({ page }) => {
        const m = await aModel(page, (x) => x.listings.length >= 2);
        await withBuild(page, null, `/gpu/${m.slug}`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.chip, { timeout: 20_000 });
        const bar = page.locator('[data-price-bar]');
        const tabs = page.locator('nav[aria-label="Main menu"], nav[aria-label="Κύριο μενού"]');
        if (size.width < 1024) {
          // The bar waits until the header's own buy button has scrolled out of view.
          await expect(bar).toBeHidden();
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
          await expect(bar).toBeVisible();
          await expect(bar.getByRole('link', { name: /^(Δες στο|See on) / })).toBeVisible();
          await expect(tabs).toHaveCount(0);
          // The bar's price is the header's big price.
          expect(cents((await bar.locator('[data-bar-price]').textContent())!)).toBe(
            cents((await page.locator('[data-product-header] [data-lowest] [role=group] > span').first().textContent())!),
          );
        } else await expect(bar).toBeHidden();
      });

      test('(e) a product no source sells says it is not on sale', async ({ page }) => {
        await withBuild(page, null, '/gpu/no-such-card-1234gb');
        await expect(page.locator('main')).toContainText(/δεν πωλείται|not on sale/, { timeout: 20_000 });
      });

      test('(f) under two weeks of history: «Μαζεύουμε ιστορικό» with the first date in place of the chart', async ({ page }) => {
        // Any category (the rule is the same for all): the first one whose build has such a model.
        let hit: { cat: string; m: Entry } | null = null;
        for (const cat of ['mousepad', 'headphones', 'mouse', 'monitor', 'gpu']) {
          try {
            hit = { cat, m: await anEntry(page, cat, `${cat}-under-14-days`, (x) => x.history.length > 0 && new Set(x.history.map((p) => p.d)).size < 14) };
            break;
          } catch {
            /* none in this category */
          }
        }
        test.skip(!hit, 'no model with under 14 days of history in this build');
        const { cat, m } = hit!;
        await withBuild(page, null, `/${cat}/${m.slug}`);
        const first = m.history.reduce((a, p) => (p.d < a ? p.d : a), m.history[0].d).split('-').reverse().join('/');
        await expect(page.locator('[data-price-history] [data-collecting]')).toContainText(new RegExp(`(Παρακολουθούμε αυτό το προϊόν από τις|We have been tracking this product since) ${first}`), { timeout: 20_000 });
      });
    });
  }
});

test.describe('QA section 6: prices that must agree', () => {
  const known = (l: Listing) => l.total != null && l.shipping != null;
  const minPrice = (m: Entry) => Math.min(...m.listings.map((l) => l.price));
  const cell = (row: ReturnType<Page['locator']>, name: 'price' | 'total') =>
    row.locator(`[data-cell=${name}]`).evaluate((e) => {
      const c = e.cloneNode(true) as Element;
      c.querySelectorAll('.badge').forEach((b) => b.remove()); // the shop's «−N%» sits in the price cell
      return c.textContent ?? '';
    });

  // Test 12 (A9).
  test("each version's «From» is its first offer, with shipping on and off; the header price does not move", async ({ page }) => {
    // Two card makers or more, one of whose cheapest offer has a known shipping cost: there the switch has to change the figure.
    const m = await aModel(page, (x) => {
      const by = new Map<string, Listing[]>();
      for (const l of x.listings) {
        const k = (l as Listing & { partner?: string }).partner ?? '';
        by.set(k, [...(by.get(k) ?? []), l]);
      }
      return by.size > 1 && by.size <= SHOWN_GROUPS && [...by.values()].some((ls) => {
        const low = Math.min(...ls.map((l) => l.price));
        return ls.filter((l) => l.price === low).every((l) => known(l) && l.shipping! > 0);
      });
    });
    await page.goto(`/gpu/${m.slug}`);
    const header = page.locator('[data-product-header] [data-lowest] [role=group] > span').first();
    await expect(header).toHaveText(/\d/, { timeout: 20_000 });
    const headline = await header.textContent();
    const groups = page.locator('[data-group]');
    expect(await groups.count()).toBeGreaterThan(1);
    for (const g of await groups.all()) {
      const button = g.locator('button[aria-expanded]');
      if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
      await expect(g.locator('[data-offer]').first()).toBeVisible();
    }
    const ship = page.getByRole('switch', { name: /Με μεταφορικά|With shipping/ });
    const read = async (name: 'price' | 'total') => {
      const out: [number, number][] = [];
      for (const g of await groups.all()) out.push([cents((await g.locator('.product-gbest .disp').textContent())!), cents(await cell(g.locator('[data-offer]').first(), name))]);
      return out;
    };
    await expect(ship).toHaveAttribute('aria-checked', 'true');
    const on = await read('total');
    for (const [from, first] of on) expect(from).toBe(first);
    expect(cents(headline!)).toBe(on[0][0]);
    await ship.click();
    await expect(ship).toHaveAttribute('aria-checked', 'false');
    const off = await read('price');
    for (const [from, first] of off) expect(from).toBe(first);
    expect(off.some(([from], i) => from !== on[i][0])).toBe(true);
    expect(await header.textContent()).toBe(headline);
  });

  // Test 15 (A13), every product of the build: the plugin puts the listed price on the newest day (derive.withCurrentToday).
  test("the newest history point of every product, and its usual-price sentence, are the cheapest price it lists", async ({ page }) => {
    test.setTimeout(180_000);
    const { builtAt, cats } = (await (await page.request.get('/data/manifest.json')).json()) as { builtAt: string; cats: Record<string, unknown> };
    const wrong: string[] = [];
    let checked = 0;
    for (const cat of Object.keys(cats)) {
      const entries: Entry[] = [];
      for (let n = 0; n < 256; n += 16) {
        const chunks = Array.from({ length: 16 }, async (_, i) => {
          const r = await page.request.get(`/data/${cat}/model/${String(n + i).padStart(3, '0')}.json?v=${builtAt}`);
          return Object.values(unpackChunk(await r.json()).models as unknown as Record<string, Entry>);
        });
        entries.push(...(await Promise.all(chunks)).flat());
      }
      const newest = entries.reduce((d, e) => e.history.reduce((m, p) => (p.d > m ? p.d : m), d), '');
      for (const e of entries) {
        const today = e.history.find((p) => p.d === newest && !e.dips.includes(p.d));
        if (!today || !e.listings.length) continue;
        const low = Math.min(...e.listings.map((l) => l.price));
        const usual = medianSummary(e.history, e.listings.find((l) => l.price === low));
        if (today.min !== low || (usual.kind === 'ok' && usual.price !== low)) wrong.push(`${cat} ${e.key}: ${today.min} / ${usual.kind === 'ok' ? usual.price : '-'}, listed ${low}`);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(wrong.slice(0, 20)).toEqual([]);
  });

  test('the «Today» figure and the usual-price percent are those of the cheapest price on the page', async ({ page }) => {
    // The usual price as lib/priceSummary.medianSummary: a Confirmed deal's own reference, else the median of the 30 days before the last day.
    const usual = (m: Entry) => {
      const cheapest = m.listings.find((l) => l.price === minPrice(m))!;
      if (cheapest.dealRef) return cheapest.dealRef;
      const line = m.history.filter((p) => !m.dips.includes(p.d));
      const last = line.reduce((d, p) => (p.d > d ? p.d : d), '');
      const from = new Date(Date.parse(`${last}T00:00:00Z`) - 30 * 864e5).toISOString().slice(0, 10);
      const w = line.filter((p) => p.d >= from && p.d < last).map((p) => p.min).sort((a, b) => a - b);
      const mid = w.length >> 1;
      return w.length < 10 ? null : w.length % 2 ? w[mid] : (w[mid - 1] + w[mid]) / 2;
    };
    const pctBelow = (m: Entry) => Math.round(((usual(m)! - minPrice(m)) / usual(m)!) * 100);
    const m = await aModel(page, (x) => x.listings.length >= 2 && x.history.length > 30 && usual(x) != null && pctBelow(x) >= 2);
    // «Today» is said only when the last point's day is the visitor's day: the clock is put on it (the data's day is not the runner's).
    const day = m.history.reduce((d, p) => (p.d > d ? p.d : d), '');
    await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
    await page.goto(`/gpu/${m.slug}`);
    const stats = page.locator('[data-price-history] .product-stat');
    await expect(stats.first().locator('.product-stat-k')).toHaveText(/^(Σήμερα|Today)$/, { timeout: 20_000 });
    expect(cents((await stats.first().locator('.product-stat-v').textContent())!)).toBe(Math.round(minPrice(m) * 100) / 100);
    await expect(page.locator('[data-product-header] [data-usual]')).toContainText(new RegExp(`(^|\\D)${pctBelow(m)}% (κάτω|below)`));
  });
});
