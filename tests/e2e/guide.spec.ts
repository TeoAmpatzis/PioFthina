// The step-by-step guide at /guide (V3 Task 4.2, V4 board Guide.dc.html): an intro, then one question at a time (a tile
// tapped with a pointer moves on by itself), the answers in the address (g… parameters only), up to three builds within
// the budget, "the budget is not enough", and the hand-over to the builder.
// The «Παιχνίδια», details and monitor steps wait for G10 (nothing in auto.json changes with them yet).
/* global window, localStorage, PerformanceObserver, Element */
import { expect, test, type Page } from '@playwright/test';

const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '360', width: 360, height: 780 },
] as const;
const PARTS = ['cpu', 'mobo', 'ram', 'gpu', 'cooler', 'storage', 'case', 'psu'];

async function open(page: Page, url = '/guide?gstep=what', lang: 'el' | 'en' = 'el') {
  await page.addInitScript((l) => {
    if (!sessionStorage.getItem('guide-test')) {
      localStorage.clear();
      sessionStorage.setItem('guide-test', '1');
    }
    localStorage.setItem('lang', l);
  }, lang);
  await page.goto(url);
}

/** The step's controls: on phones the bar is fixed at the bottom, on desktop it sits under the question. */
const bar = (page: Page) => page.locator('[data-guide-bar]');
const next = (page: Page) => bar(page).getByRole('button', { name: 'Επόμενο' });
const seePcs = (page: Page) => bar(page).getByRole('button', { name: 'Δες τις προτάσεις' });
const skip = (page: Page) => bar(page).getByRole('button', { name: /^Δεν ξέρω/ });
const BUDGET_Q = 'Μέχρι πόσα θες να δώσεις για το PC;';
const title = (page: Page) => page.locator('[data-guide-title]');
/** A tile tapped with the mouse answers and moves on by itself (board `advance`, 320 ms). */
const pick = async (page: Page, name: string | RegExp) => {
  const before = await title(page).textContent();
  await page.getByRole('radio', { name }).click();
  await expect(title(page)).not.toHaveText(before!);
};
const cards = (page: Page) => page.locator('[data-guide-card]');

/** Every card: 8 part lines (fans apart), a total within the budget, a builder link. */
async function checkCards(page: Page, budget: number) {
  await expect(cards(page).first()).toBeVisible({ timeout: 20_000 });
  const n = await cards(page).count();
  expect(n).toBeGreaterThanOrEqual(1);
  expect(n).toBeLessThanOrEqual(3);
  for (let i = 0; i < n; i++) {
    const card = cards(page).nth(i);
    await expect(card.locator('[data-part]:not([data-part=fan])')).toHaveCount(8);
    await expect(card.locator('[data-part=fan]')).toHaveCount(1);
    expect(Number(await card.getAttribute('data-total'))).toBeLessThanOrEqual(budget);
    await expect(card.getByText('8 από 8 κομμάτια + ανεμιστήρες')).toHaveCount(1);
    // With a graphics card: the connector note, outside the part that collapses on phones.
    await expect(card.locator('[data-connector]')).toBeVisible({ visible: (await card.locator('[data-part=gpu]').count()) > 0 });
  }
}

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('(α–γ) PC → gaming → 1440p → 1.300 €: up to 3 cards of 8 parts; reload stays; Back returns to the budget', async ({ page }) => {
      test.setTimeout(120_000);
      await open(page);
      await expect(title(page)).toHaveText('Ολόκληρο PC ή ένα εξάρτημα;');
      await expect(page.getByText('Ερώτηση 1', { exact: true })).toBeVisible();
      await pick(page, 'Ολόκληρο PC');
      await expect(title(page)).toHaveText('Τι θα κάνεις κυρίως;');
      await expect(title(page)).toBeFocused();
      await expect(page.getByText('Ερώτηση 2 από 4')).toBeVisible();
      // The answer so far stays as a chip with a pencil.
      await expect(page.locator('[data-guide-chips]').getByRole('link', { name: /Ολόκληρο PC/ })).toBeVisible();
      await pick(page, /^Gaming/);
      await expect(page.getByText('Ερώτηση 3 από 4')).toBeVisible();
      await pick(page, /1440p/);
      await expect(title(page)).toHaveText(BUDGET_Q);
      await expect(page.getByText('Ερώτηση 4 από 4')).toBeVisible();
      await page.getByRole('radio', { name: 'έως 1.300 €', exact: true }).check();
      const preview = page.locator('[data-guide-preview]');
      await expect(preview).toHaveAttribute('aria-live', 'polite');
      await expect(preview).toHaveText(/^Με 1\.300\s€ παίρνεις κάρτα επιπέδου \d+ σε 1440p\.$/, { timeout: 20_000 });
      const tier = (await preview.textContent())!.match(/επιπέδου (\d+)/)![1];
      // The board's preview card shows the same tier.
      await expect(page.locator('.guide-prev__tier')).toContainText(`επίπεδο ${tier} σε 1440p`);
      await seePcs(page).click();

      await expect(page.getByRole('heading', { name: 'Για gaming σε 1440p με 1.300 €' })).toBeVisible();
      await checkCards(page, 1300);
      // The preview spoke of the strongest build, the last card, with the same parts.
      await expect(cards(page).last().locator('[data-tier]')).toContainText(`επίπεδο ${tier} σε 1440p`);
      const url = new URL(page.url());
      expect([...url.searchParams.keys()].sort()).toEqual(['gbudget', 'gres', 'gstep', 'guse', 'gwhat']);
      expect(Object.fromEntries(url.searchParams)).toEqual({ gwhat: 'pc', guse: 'gaming', gres: '1440p', gbudget: '1300', gstep: 'results' });

      // (β) Reload keeps the results.
      await page.reload();
      await checkCards(page, 1300);
      // (γ) The browser's Back returns to the budget, with its answer.
      await page.goBack();
      await expect(title(page)).toHaveText(BUDGET_Q);
      await expect(page.getByRole('radio', { name: 'έως 1.300 €', exact: true })).toBeChecked();
      await expect(page.getByLabel('Άλλο ποσό')).toHaveValue('1300'); // the field shows the chosen amount
    });

    test('(δ) 300 € is not enough: the minimum, what to leave out, and «Δες με N €» shows builds within it', async ({ page }) => {
      test.setTimeout(120_000);
      await open(page, '/guide?gwhat=pc&guse=gaming&gres=1080p&gstep=budget');
      await page.getByLabel('Άλλο ποσό').fill('300');
      await seePcs(page).click();
      const under = page.locator('[data-guide-under]');
      await expect(under).toContainText(/Με 300\s€ δεν βγαίνει ολόκληρο PC για gaming σε 1080p\. Το πιο κοντινό κοστίζει [\d.]+(,\d\d)?\s€, [\d.]+(,\d\d)?\s€ πάνω από το budget σου\./, { timeout: 20_000 });
      await expect(under.locator('[data-guide-tips] li').first()).toBeVisible();
      await expect(cards(page)).toHaveCount(0);
      const see = under.getByRole('button', { name: /^Δες με [\d.]+\s€$/ });
      await see.click();
      const budget = Number(new URL(page.url()).searchParams.get('gbudget'));
      expect(budget).toBeGreaterThan(300);
      await checkCards(page, budget);
    });

    test('(ε) «Άνοιξέ το στον builder» opens /builder with the same parts and keeps from=guide', async ({ page }) => {
      test.setTimeout(120_000);
      await open(page, '/guide?gwhat=pc&guse=gaming&gres=1440p&gbudget=1300&gstep=results');
      await checkCards(page, 1300);
      const link = page.locator('[data-guide-card][data-open] a', { hasText: 'Άνοιξέ το στον builder' }).first();
      await expect(link).toBeVisible();
      const href = new URL((await link.getAttribute('href'))!, 'http://x');
      expect(href.pathname).toBe('/builder');
      expect(href.searchParams.get('from')).toBe('guide');
      expect(href.searchParams.get('use')).toBe('gaming');
      expect(href.searchParams.get('res')).toBe('1440p');
      expect(href.searchParams.get('budget')).toBe('1300');
      for (const k of href.searchParams.keys()) expect(k).not.toMatch(/^g(what|part|use|games|res|hz|budget|step)$/);
      // The names the builder shows the same way (the card and the offer lines of gpu/psu are named by the chosen offer there).
      const card = page.locator('[data-guide-card][data-open]').first();
      const same = ['cpu', 'mobo', 'ram', 'cooler', 'storage', 'case', 'fan'];
      const names = await Promise.all(same.map((s) => card.locator(`[data-part=${s}] [data-part-name]`).textContent()));
      await link.click();
      await expect(page).toHaveURL(/\/builder\?/);
      for (const s of [...PARTS, 'fan']) await expect(page.locator(`[data-line=${s}]:not([data-empty]) .builder-part-name`).first()).toBeVisible({ timeout: 30_000 });
      expect(new URL(page.url()).searchParams.get('from')).toBe('guide');
      for (const [j, s] of same.entries()) await expect(page.locator(`[data-line=${s}] .builder-part-name`)).toHaveText(names[j]!);
      // The builder's «Πίσω στον οδηγό» returns to the same results, answers intact (the guide's own entry in the history).
      await page.locator('[data-from-guide]').getByRole('link', { name: 'Πίσω στον οδηγό' }).click();
      await expect(page).toHaveURL(/\/guide\?gwhat=pc&guse=gaming&gres=1440p&gbudget=1300&gstep=results$/);
      await checkCards(page, 1300);
    });

    test('(ζ) every step but the budget has «Δεν ξέρω (θα πάμε σε …)», in the bottom bar on phones', async ({ page }) => {
      await open(page);
      const dontKnow = skip(page);
      if (size.width < 1024) {
        const box = (await bar(page).boundingBox())!;
        expect(box.y + box.height).toBeGreaterThan(size.height - 2);
        await expect(page.locator('nav.fixed')).toHaveCount(0); // the tab bar (BottomBar) steps aside
      }
      // «Δεν ξέρω» answers with the default and moves on: whole PC, gaming, 1080p.
      await expect(dontKnow).toHaveText('Δεν ξέρω (θα πάμε σε ολόκληρο PC)');
      await dontKnow.click();
      await expect(title(page)).toHaveText('Τι θα κάνεις κυρίως;');
      await dontKnow.click();
      await expect(title(page)).toHaveText('Σε τι ανάλυση θα παίζεις;');
      await expect(dontKnow).toHaveText('Δεν ξέρω (θα πάμε σε 1080p)');
      await dontKnow.click();
      await expect(title(page)).toHaveText(BUDGET_Q);
      await expect(dontKnow).toHaveCount(0);
      expect(Object.fromEntries(new URL(page.url()).searchParams)).toMatchObject({ gwhat: 'pc', guse: 'gaming', gres: '1080p' });
      // The part question has it too.
      await open(page, '/guide?gwhat=part&gstep=part');
      await expect(title(page)).toHaveText('Ποιο εξάρτημα ψάχνεις;');
      await expect(skip(page)).toBeVisible();
      // Touch targets: every option and bar button is at least 44 px tall.
      for (const el of await page.locator('[data-guide-option], [data-guide-bar] button').all()) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
    });

    test('(η) home and office: no resolution step, and M shrinks; keys select without moving on', async ({ page }) => {
      await open(page);
      await pick(page, 'Ολόκληρο PC');
      await expect(page.getByText('Ερώτηση 2 από 4')).toBeVisible();
      // Keyboard: Space selects the tile and stays (only a pointer tap moves on by itself).
      await page.getByRole('radio', { name: /Σπίτι και γραφείο/ }).focus();
      await page.keyboard.press('Space');
      await expect(page.getByText('Ερώτηση 2 από 3')).toBeVisible();
      await page.waitForTimeout(600);
      await expect(title(page)).toHaveText('Τι θα κάνεις κυρίως;');
      await next(page).click();
      await expect(title(page)).toHaveText(BUDGET_Q);
      await expect(page.getByText('Ερώτηση 3 από 3')).toBeVisible();
    });

    test('one part: CPU → the processor it replaces → budget ends at the category list with that socket, capped at the budget (no use question)', async ({ page }) => {
      await open(page);
      await pick(page, 'Ένα εξάρτημα');
      await expect(page.getByText('Ερώτηση 2', { exact: true })).toBeVisible(); // no total until the part is known
      await pick(page, 'Επεξεργαστής');
      await expect(page.getByText('Ερώτηση 3 από 4')).toBeVisible();
      await expect(title(page)).toHaveText('Τι επεξεργαστή έχει τώρα το PC σου;');
      await pick(page, /Ryzen 7000/);
      await expect(page.getByText('Ερώτηση 4 από 4')).toBeVisible();
      await expect(title(page)).toHaveText('Μέχρι πόσα θες να δώσεις;');
      await expect(page.locator('[data-guide-preview]')).toHaveCount(0);
      await page.getByLabel('Άλλο ποσό').fill('300');
      await bar(page).getByRole('button', { name: 'Δες τη λίστα' }).click();
      await expect(page).toHaveURL(/\/cpu\?socket=am5&max=300$/);
      await page.goBack();
      await expect(title(page)).toHaveText('Μέχρι πόσα θες να δώσεις;');
    });

    test('CLS stays 0 on every step and on the results (fresh and reload)', async ({ page }) => {
      test.setTimeout(120_000);
      await page.addInitScript(() => {
        const w = window as unknown as { __cls: number; __shifts: string[] };
        w.__cls = 0;
        w.__shifts = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] })[]) {
            if (e.hadRecentInput) continue;
            w.__cls += e.value;
            w.__shifts.push(`${e.value.toFixed(4)} ${(e.sources ?? []).map((s) => (s.node as Element | undefined)?.className ?? '?').join(',')}`);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      const cls = () =>
        page.evaluate(() => {
          const w = window as unknown as { __cls: number; __shifts: string[] };
          return { __cls: w.__cls, __shifts: w.__shifts };
        });
      await open(page);
      await expect(title(page)).toBeVisible();
      await page.waitForTimeout(800);
      await pick(page, 'Ολόκληρο PC');
      await page.waitForTimeout(600);
      await pick(page, /^Gaming/);
      await page.waitForTimeout(600);
      await pick(page, /1440p/);
      await page.getByRole('radio', { name: 'έως 1.300 €', exact: true }).check();
      await expect(page.locator('[data-guide-preview]')).toHaveText(/παίρνεις/, { timeout: 20_000 });
      await page.waitForTimeout(600);
      await seePcs(page).click();
      await expect(cards(page).first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      const walk = await cls();
      console.log(`CLS walk ${size.name}: ${walk.__cls.toFixed(4)} ${walk.__shifts.join(' | ')}`);
      expect(walk.__cls, walk.__shifts.join(' | ')).toBeLessThanOrEqual(0.001);
      for (const url of ['/guide?gwhat=pc&guse=gaming&gres=1440p&gbudget=1300&gstep=results', '/guide?gwhat=pc&guse=gaming&gres=1440p&gbudget=1300&gstep=budget', '/guide?gwhat=pc&guse=gaming&gres=1080p&gbudget=300&gstep=results']) {
        await page.goto(url);
        await page.waitForTimeout(3000);
        const r = await cls();
        console.log(`CLS reload ${size.name} ${url}: ${r.__cls.toFixed(4)} ${r.__shifts.join(' | ')}`);
        expect(r.__cls, r.__shifts.join(' | ')).toBeLessThanOrEqual(0.001);
      }
    });
  });
}

test('phone: a non-empty compare tray stays out of the guide, so Πίσω and Συνέχεια can be pressed', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await open(page, '/gpu');
  await page.locator('[data-product-key] [data-compare-ref]').first().click({ timeout: 20_000 });
  await page.locator('[data-product-key] [data-compare-ref]').nth(1).click(); // on a phone the tray waits for a second item
  await expect(page.locator('[data-compare-tray]')).toBeVisible();
  await page.goto('/guide?gstep=what');
  await expect(title(page)).toHaveText('Ολόκληρο PC ή ένα εξάρτημα;');
  await expect(page.locator('[data-compare-tray]')).toHaveCount(0);
  await pick(page, /^Ολόκληρο PC/);
  await expect(title(page)).toHaveText('Τι θα κάνεις κυρίως;');
  await bar(page).getByRole('button', { name: 'Πίσω' }).click(); // a covered button would fail Playwright's hit test here
  await expect(title(page)).toHaveText('Ολόκληρο PC ή ένα εξάρτημα;');
  await next(page).click();
  await expect(title(page)).toHaveText('Τι θα κάνεις κυρίως;');
});

test('(στ) outside the guide no page counts questions or steps', async ({ page }) => {
  await open(page, '/');
  await page.locator('main h1').waitFor();
  const none = async () => {
    const text = (await page.locator('body').innerText()) ?? '';
    expect(text).not.toMatch(/Βήμα \d+ από \d+/);
    expect(text).not.toMatch(/Ερώτηση \d+ από \d+/);
    expect(text).not.toMatch(/\d+ ερωτήσεις/);
  };
  await none();
  await page.goto('/builder');
  await expect(page.getByText('Για τι θα χρησιμοποιηθεί ο υπολογιστής;')).toBeVisible();
  await none();
});

test('the guide has the simple header on its questions (logo, progress, «Κλείσε», language) and the site header on the results', async ({ page }) => {
  await open(page);
  const header = page.locator('[data-guide-header]');
  await expect(header.getByRole('link', { name: 'PioFthina, αρχική σελίδα' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Κλείσε' })).toHaveAttribute('href', '/');
  await expect(header.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await expect(page.locator('header input[role=combobox]')).toHaveCount(0);
  await header.getByRole('button', { name: 'Switch to English' }).click();
  await expect(title(page)).toHaveText('A whole PC or one part?');
  await expect(page.getByText('Question 1', { exact: true })).toBeVisible();
  await page.goto('/guide?gwhat=pc&guse=gaming&gres=1440p&gbudget=1300&gstep=results');
  await expect(page.locator('header a[aria-current=page]').first()).toHaveText('Οδηγός'); // open() sets Greek on every load
  await expect(page.locator('[data-guide-header]')).toHaveCount(0);
});

test('results asked for without a usable budget (a home quick line with an empty field): one header, and nothing shifts while typing', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await open(page, '/guide?gwhat=pc&guse=gaming&gres=1440p&gstep=results');
  await expect(page.locator('[data-guide-header]')).toHaveCount(1);
  await expect(page.locator('header')).toHaveCount(0); // the site's <header> is not there
  await expect(title(page)).toHaveText(BUDGET_Q);
  await page.getByLabel('Άλλο ποσό').pressSequentially('1300', { delay: 80 });
  await expect(page.locator('[data-guide-header]')).toHaveCount(1);
  await expect(page.locator('header')).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThanOrEqual(0.001);
});

test('English: the preview and the results heading', async ({ page }) => {
  await open(page, '/guide?gwhat=pc&guse=gaming&gres=1440p&gbudget=1300&gstep=budget', 'en');
  await expect(page.locator('[data-guide-preview]')).toHaveText(/^With €1,300 you get a tier \d+ card at 1440p\.$/, { timeout: 20_000 });
  await bar(page).getByRole('button', { name: 'See the suggestions' }).click();
  await expect(page.getByRole('heading', { name: 'For gaming at 1440p with €1,300' })).toBeVisible();
  await expect(cards(page).first().getByText('Why this one')).toBeVisible({ timeout: 20_000 });
});

test('the intro (board step 0): /guide with no answers, its own header without progress, start leads to question 1', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/guide');
  await expect(title(page)).toHaveText('Βρες το PC σου βήμα-βήμα');
  await expect(page.locator('[data-guide-header]')).toHaveCount(1);
  await expect(page.locator('[data-guide-header] [role=progressbar]')).toHaveCount(0);
  await expect(page.locator('nav.fixed')).toHaveCount(0); // no tab bar anywhere in the guide (board)
  await expect(page.getByRole('link', { name: 'Ξέρω τι θέλω: PC Builder' })).toHaveAttribute('href', '/builder');
  await page.getByRole('link', { name: 'Ξεκίνα βήμα-βήμα' }).click();
  await expect(title(page)).toHaveText('Ολόκληρο PC ή ένα εξάρτημα;');
  expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({ gstep: 'what' });
  // «Πίσω» on the first question returns to the intro.
  await bar(page).getByRole('button', { name: 'Πίσω' }).click();
  await expect(title(page)).toHaveText('Βρες το PC σου βήμα-βήμα');
});
