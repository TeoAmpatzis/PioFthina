import { expect, test, type Page } from '@playwright/test';

async function automatic(page: Page) {
  await page.goto('/builder');
  await page.getByRole('button', { name: /^Gaming/ }).click();
  await page.getByRole('button', { name: '€1,800', exact: true }).click();
  const take = page.getByRole('button', { name: 'Build it for me', exact: true });
  await expect(take).toBeEnabled({ timeout: 30_000 });
  await take.click();
  await expect(page.locator('[data-line=cpu] [data-price]')).toBeVisible({ timeout: 30_000 });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('lang', 'en'); });
});

for (const width of [360, 959, 960, 961, 1440]) {
  test(`builder presentation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/builder?mode=quick');
    const summary = page.locator('[data-builder-summary]');
    await expect(summary).toBeVisible();
    await expect.poll(() => summary.evaluate((el) => getComputedStyle(el).position)).toBe(width <= 960 ? 'fixed' : 'relative'); // from 961 px the total scrolls with the sidebar's cards, and holds its loading overlay (builder.css)
    await expect(page.locator('[data-line=cpu]')).toContainText('Not selected');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width <= 960) {
      const reserve = await page.locator('.builder-workbench').evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
      expect(reserve).toBeGreaterThanOrEqual((await summary.boundingBox())!.height);
    }
  });
}

/** Today's cheapest RTX 5060 8 GB card in the builder's GPU file (its id is the card's model key). */
async function rtx5060(page: Page): Promise<string> {
  const g = (await (await page.request.get('/data/builder/gpu.json')).json()) as { cols: string[]; rows: unknown[][] };
  const [chip, vram, price] = ['chip', 'vram', 'price'].map((c) => g.cols.indexOf(c));
  const rows = g.rows.filter((r) => r[chip] === 'RTX 5060' && r[vram] === 8).sort((a, b) => (a[price] as number) - (b[price] as number));
  return rows[0][0] as string;
}
const link = (q: Record<string, string>) => `/builder?mode=quick&v=2&${new URLSearchParams(q)}`;

/**
 * A whole build whose every check passes: one made-up row per step file (each field the checks read stated), and no
 * product chunks, so the saved parts are restored from these rows. Ryzen 5 7600 Box: the card and cooler are optional.
 */
const STUB_ROWS: Record<string, Record<string, unknown>> = {
  cpu: { id: 'skroutz:1', source: 'skroutz', price: 240, brand: 'AMD', chip: 'Ryzen 5 7600', cores: 6, socket: 'AM5', packaging: 'Box', igpu: true, coolerIncluded: true, tdp: 65, boxCooler: 'AMD Wraith Stealth', pop: 10 },
  mobo: { id: 'skroutz:2', source: 'skroutz', price: 120, brand: 'ASRock', chip: 'ASRock B850M Test', chipset: 'B850', socket: 'AM5', formFactor: 'Micro ATX', memory: 'DDR5', wifi: false, ramSlots: 4, m2Slots: 2, m2Gen: 4, sataPorts: 4, maxMemoryGB: 192, biosFlashback: false, pop: 10 },
  ram: { id: 'skroutz:3', source: 'skroutz', price: 60, brand: 'Kingston', chip: 'DDR5 16GB (2×8GB) 5200MHz', type: 'DDR5', capacity: 16, modules: 2, speed: 5200, cas: 40, formFactor: 'Desktop', pop: 10 },
  storage: { id: 'skroutz:4', source: 'skroutz', price: 50, brand: 'Kingston', chip: 'Kingston NV3 1TB', media: 'SSD', iface: 'NVMe', pcie: 4, formFactor: 'M.2 2280', capacity: 1000, tier: 'Consumer', pop: 10 },
  case: {
    id: 'skroutz:5', source: 'skroutz', price: 70, brand: 'Fractal Design', chip: 'Fractal Design Test Mini', size: 'Mini Tower', window: false, rgb: false, maxBoard: 'Micro ATX',
    fansIncluded: [{ n: 2, pos: 'front', size: 120 }, { n: 1, pos: 'rear', size: 120 }], fanMounts: [{ n: 2, pos: 'front', size: 120 }, { n: 1, pos: 'rear', size: 120 }],
    radiators: [{ pos: 'front', sizes: [120, 240] }], gpuMaxMm: 340, coolerMaxMm: 170, fanSlots: 4, bays35: 2, bays25: 2, usbCFront: false, psuFormFactors: ['ATX'], pop: 10,
  },
  psu: { id: 'skroutz:6', source: 'skroutz', price: 60, brand: 'Corsair', chip: 'Corsair CX550 550W', watts: 550, efficiency: 'Bronze', modular: 'Non', formFactor: 'ATX', pop: 10 },
};
const WHOLE = {
  cpu: 'Ryzen 5 7600|true', mobo: 'asrockb850mtest', ram: 'DDR5 16GB (2×8GB) 5200MHz Desktop', storage: 'kingstonnv31tbssd',
  case: 'fractaldesigntestmini', psu: 'corsair|cx550|550|ATX|Bronze',
};
async function stubWholeBuild(page: Page, patch: Record<string, Record<string, unknown>> = {}) {
  await page.route(/\/data\/\w+\/model\//, (route) => route.fulfill({ status: 404, body: '' }));
  await page.route(/\/data\/builder\/(cpu|mobo|ram|storage|case|psu)\.json/, async (route) => {
    const slot = /builder\/(\w+)\.json/.exec(route.request().url())![1];
    const res = await route.fetch();
    const file = (await res.json()) as { cols: string[] };
    await route.fulfill({ response: res, json: { ...file, rows: [file.cols.map((c) => ({ ...STUB_ROWS[slot], ...patch[slot] })[c] ?? null)] } });
  });
}
const verdict = (page: Page) => page.locator('main aside [data-builder-verdict]');

for (const lang of ['el', 'en'] as const) {
  const W = lang === 'el'
    ? { one: '1 σημείωση', fit: 'Ταιριάζουν', fitRe: /ταιριάζ/i, missing: 'Λείπουν', parts: '1 από 8 κομμάτια', noProblems: 'Κανένα πρόβλημα συμβατότητας.' }
    : { one: '1 note', fit: 'Fit together', fitRe: /\bfit/i, missing: 'Missing', parts: '1 of 8 parts', noProblems: 'No compatibility problems.' };
  test.describe(`summary verdict and tier card, ${lang}`, { tag: '@desktop' }, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem('lang', l), lang);
    });

    test('one note: the summary says "1 note", never that the parts fit', async ({ page }) => {
      // RTX 5060 8 GB at 1440p: rule 29 (memory under 12 GB) is the build's only note.
      await page.goto(link({ gpu: await rtx5060(page), use: 'gaming', res: '1440p' }));
      await expect(verdict(page)).toHaveText(W.one, { timeout: 30_000 });
      await expect(page.locator('main aside')).not.toContainText(W.fitRe);
      // The badge links to the compatibility check on the same page: the build and its address stay.
      const before = new URL(page.url()).search;
      await verdict(page).click();
      await expect(page.locator('#builder-checks')).toBeInViewport();
      expect(new URL(page.url()).pathname).toBe('/builder');
      expect(new URL(page.url()).search).toBe(before);
      await expect(page.locator('[data-line=gpu] [data-price]')).toBeVisible();
    });

    test('a whole build with no note: the summary says the parts fit', async ({ page }) => {
      // No real build today has zero notes (every one lacks some stated field), so the step files are stubbed.
      await stubWholeBuild(page);
      await page.goto(link(WHOLE));
      await expect(verdict(page)).toHaveText(W.fit, { timeout: 30_000 });
      await expect(page.locator('main aside')).not.toContainText(W.missing);
    });

    test('an unfinished build with no note never says the parts fit (C8)', async ({ page }) => {
      // RTX 5060 8 GB alone at 1080p: no note, but the CPU, board, memory… are still missing.
      await page.goto(link({ gpu: await rtx5060(page), use: 'gaming', res: '1080p' }));
      await expect(page.locator('[data-messages]')).toContainText(W.noProblems, { timeout: 30_000 });
      await expect(page.locator('main aside')).toContainText(W.missing);
      await expect(page.locator('main aside')).toContainText(W.parts);
      await expect(verdict(page)).toHaveCount(0);
      await expect(page.locator('main aside')).not.toContainText(W.fitRe);
    });

    test('the tier card follows its resolution choice, without touching the build or its link', async ({ page }) => {
      await page.goto(link({ gpu: await rtx5060(page), use: 'gaming', res: '1080p' }));
      const card = page.locator('[data-tier-card]');
      const at = (r: string) => (lang === 'el' ? `σε ${r}` : `at ${r}`);
      await expect(card).toContainText(at('1080p'), { timeout: 30_000 });
      const before = await card.innerText();
      await card.getByRole('button', { name: '1440p', exact: true }).click();
      await expect(card).toContainText(at('1440p'));
      expect(await card.innerText()).not.toBe(before);
      expect(new URL(page.url()).searchParams.get('res')).toBe('1080p');
      expect(await page.evaluate(() => localStorage.getItem('pcBuild'))).toBeNull();
    });

    test('no "short", "fps" or "borderline" anywhere, the rule 30 note shown (S68)', async ({ page }) => {
      await page.goto(link({ cpu: 'Ryzen 9 9950X3D|false', gpu: await rtx5060(page), use: 'gaming', res: '1080p' }));
      await expect(page.locator('[data-rule="30"]')).toBeVisible({ timeout: 30_000 });
      const text = await page.locator('main').innerText();
      expect(text).not.toMatch(/fps/i);
      for (const word of lang === 'el' ? [/Σύντομο/, /Οριακά/] : [/\bShort\b/, /Borderline/]) expect(text).not.toMatch(word);
    });
  });
}

test('invalid link explains URL recovery without expiry claims', async ({ page }) => {
  await page.goto('/builder?v=2&o.cpu=broken');
  await expect(page.locator('[data-shared-recovery]')).toContainText('incomplete');
  await expect(page.locator('[data-shared-recovery]')).not.toContainText(/expir|12 months/i);
  await page.getByRole('button', { name: 'Use my current list', exact: true }).click();
  await expect(page.locator('[data-line=cpu]')).toBeVisible();
  expect(new URL(page.url()).searchParams.has('v')).toBe(false);
});

test('share dialog preserves encoded URL and returns keyboard focus', async ({ page }) => {
  await page.goto('/builder?mode=quick&v=2&cpu=missing&n.cpu=Old%20CPU');
  const trigger = page.locator('[data-share-open]').first();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Share this build' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Build link')).toHaveValue(/cpu=missing/);
  await expect(dialog).toContainText('encoded in the link');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('filled list, remove, undo and confirmed new list preserve the actual build', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await automatic(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const before = await page.evaluate(() => localStorage.getItem('pcBuild'));
  await page.locator('[data-line=cpu]').getByRole('button', { name: /^Remove / }).click();
  await expect(page.locator('[data-line=cpu]')).toContainText('Not selected');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('[data-line=cpu] [data-price]')).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => localStorage.getItem('pcBuild'))).toBe(before);
  await page.getByRole('button', { name: 'New PC', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Start a new PC?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'New PC', exact: true }).click();
  await expect(page.locator('[data-line=cpu]')).toContainText('Not selected');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('[data-line=cpu] [data-price]')).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => localStorage.getItem('pcBuild'))).toBe(before);
});

test('opening a saved build resets the tier card to that build\'s resolution', async ({ page }) => {
  const gpu = await rtx5060(page);
  const build = (res: string) => ({ parts: { gpu: { key: gpu } }, use: 'gaming', res });
  const saved = { v: 1, active: 'a', builds: { a: { name: 'A', savedAt: '2026-11-01T12:00:00Z', build: build('1080p') }, b: { name: 'B', savedAt: '2026-11-01T12:00:00Z', build: build('4k') } } };
  await page.addInitScript((s) => {
    localStorage.setItem('pcBuild', JSON.stringify(s.current));
    localStorage.setItem('pcBuilds', JSON.stringify(s.saved));
  }, { current: { gpu, use: 'gaming', res: '1080p' }, saved });
  await page.goto('/builder?mode=quick');
  const res = (name: string) => page.locator('[data-tier-card]').getByRole('button', { name, exact: true });
  await expect(res('1080p')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  await res('1440p').click();
  await expect(res('1440p')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-saved-builds]').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('[data-saved-build="B"]').getByRole('button', { name: 'Open' }).click();
  const confirm = dialog.locator('[data-confirm]');
  await expect(confirm.or(res('4K').and(page.locator('[aria-pressed=true]')))).toBeVisible();
  if (await confirm.isVisible()) await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(res('4K')).toHaveAttribute('aria-pressed', 'true');
});

test('saved list says browser local, closes with Escape and restores focus', async ({ page }) => {
  await page.goto('/builder?mode=quick');
  const trigger = page.locator('[data-saved-builds]');
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('This device only');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

// The PC schematic left the builder (V4 owner decision 17: it is not on the Builder board). Its incompatible-build case
// now checks the board's issue banner: the first incompatibility named at the top, with a way to compatible parts.
test('an incompatible build: the issue banner names the problem and opens the picker', async ({ page }) => {
  // The same whole build with an Intel-socket board under the AM5 processor: socket mismatch between cpu and mobo.
  await stubWholeBuild(page, { mobo: { socket: 'LGA1700', chipset: 'B760', memory: 'DDR5' } });
  await page.goto(link(WHOLE));
  const banner = page.locator('[data-builder-issue]');
  await expect(banner).toHaveAttribute('role', 'alert', { timeout: 30_000 });
  await expect(banner).toContainText('socket');
  await banner.getByRole('button').click();
  await expect(page.getByRole('dialog').locator('[data-picker=mobo]')).toBeVisible({ timeout: 30_000 });
});
