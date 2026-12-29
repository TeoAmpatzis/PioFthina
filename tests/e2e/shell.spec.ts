// The shell's keyboard and motion behaviour (Phase 1, plan A4/A5): the Tab order through the header, a
// visible focus outline on every stop, the Κατηγορίες menu's keys, the search combobox's keys, and
// reduced motion turning every shell animation off.
/* global document, getComputedStyle */
import { expect, test, type Page } from '@playwright/test';
import { APP_SEGMENTS } from '../../src/lib/routes';
import { NAV } from '../../src/shell/navLinks';

// Header links this build has: every link whose page exists (navLinks.ts), the heart apart from the text links.
const hasPage = (segment: string) => (APP_SEGMENTS as readonly string[]).includes(segment);
const textLinks = NAV.filter((n) => n.enabled && n.id !== 'list').map((n) => n.href);

// Greek, the site's default for Greek browsers (the test browser is English).
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lang', 'el')));

/** What has focus now: a short description plus whether it shows the focus outline. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { name: 'body', outline: false };
    const cs = getComputedStyle(el);
    const name = el.getAttribute('aria-label') || el.getAttribute('href') || el.textContent?.trim().slice(0, 30) || el.tagName;
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
    const ring = /rgb/.test(cs.boxShadow) && cs.boxShadow !== 'none';
    return { name, outline: outline || ring };
  });

test('desktop header: Tab order, visible focus on every stop', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/');
  await page.locator('main h1').waitFor();
  const stops: { name: string; outline: boolean }[] = [];
  for (let i = 0; i < 7 + textLinks.length + (hasPage('list') ? 1 : 0); i++) {
    await page.keyboard.press('Tab');
    stops.push(await focused(page));
  }
  // Skip link, logo, Κατηγορίες, search, the text links, the heart (when /list exists), the theme button, the language button, then the page's first control (V4 home: the form's chosen use, «Gaming»).
  // V4: the theme button flips dark/light in one click, so its name says the theme and the switch (the test browser's device is light).
  expect(stops.map((s) => s.name)).toEqual([
    '#main',
    'PioFthina, αρχική σελίδα',
    'Κατηγορίες',
    expect.stringMatching(/Αναζήτηση/),
    ...textLinks,
    ...(hasPage('list') ? ['Η λίστα μου'] : []),
    'Θέμα: φωτεινό. Άλλαξε σε σκούρο',
    expect.stringMatching(/Switch to English$/),
    'Gaming', // the home form's use choice is one radio group: its single Tab stop is the chosen value
  ]);
  for (const s of stops) expect(s, s.name).toMatchObject({ outline: true });
});

test('desktop header: the links of this build, one language button, no dead link', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/');
  await page.locator('main h1').waitFor();
  const header = page.locator('header');
  await expect(header.getByRole('button', { name: 'Κατηγορίες' })).toBeVisible();
  await expect(header.locator('input[role=combobox]:visible')).toHaveAttribute('placeholder', 'Ψάξε προϊόν, π.χ. RTX 5060');
  await expect(header.getByRole('link', { name: 'Οδηγός' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'PC Builder' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Προσφορές' })).toHaveCount(hasPage('deals') ? 1 : 0);
  await expect(header.locator('a[href="/list"]')).toHaveCount(hasPage('list') ? 1 : 0);
  await expect(header.getByRole('link', { name: 'Σύγκριση' })).toHaveCount(0);
  // The language button names the current language and switches to the other one.
  const lang = header.getByRole('button', { name: 'Switch to English' });
  await expect(lang).toHaveText(/^EL/);
  await lang.click();
  await expect(header.getByRole('button', { name: 'Αλλαγή σε Ελληνικά' })).toHaveText(/^EN/);
});

test('the header marks the page you are on; the guide link opens /guide, whose results have the site header', async ({ page }) => {
  await page.goto('/builder');
  const header = page.locator('header');
  await expect(header.locator('a[aria-current=page]')).toHaveText('PC Builder');
  expect(NAV.find((n) => n.id === 'guide')!.href).toBe('/guide');
  // The guide's questions have their own simple header (tests/e2e/guide.spec.ts); its results the site's.
  await page.goto('/guide?gwhat=pc&guse=everyday&gbudget=900&gstep=results');
  await expect(header.locator('a[aria-current=page]')).toHaveText('Οδηγός');
  await page.goto('/gpu');
  await expect(header.locator('a[aria-current=page]')).toHaveCount(0);
});

test('Κατηγορίες menu: ↓ opens it on its filter, ↓ again reaches the first link, Esc closes it back to its button', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/');
  await page.locator('main h1').waitFor();
  const btn = page.locator('header button[aria-controls]');
  await btn.focus();
  await page.keyboard.press('ArrowDown');
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('header').getByRole('searchbox', { name: 'Βρες κατηγορία' })).toBeFocused();
  // The first link of the first family (Εξαρτήματα PC, its group Βασικά: CPU, boards, RAM, graphics cards, storage).
  await page.keyboard.press('ArrowDown');
  await expect(page.locator(':focus')).toHaveAttribute('href', '/cpu');
  // V4: Tab from a category reaches its quick links (Cats board: «AMD · Intel»), the category page with one pill group on.
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveAttribute('href', '/cpu?brand=amd');
  // ↓ skips the quick links: category to category.
  await page.keyboard.press('ArrowDown');
  await expect(page.locator(':focus')).toHaveAttribute('href', '/mobo');
  await page.keyboard.press('Escape');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await expect(btn).toBeFocused();
  // Enter opens it too; picking a link goes there and closes it.
  await page.keyboard.press('Enter');
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await page.locator('header a[href="/ram"]').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/ram$/);
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
});

test('Κατηγορίες menu: three groups (V4: Εξαρτήματα PC, Περιφερειακά, Εργαλεία), the filter finds a category by its words, Esc closes it back to its button', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/');
  await page.locator('main h1').waitFor();
  const btn = page.locator('header button[aria-controls]');
  await btn.click();
  const menu = page.locator('header nav[id]');
  const filter = menu.getByRole('searchbox', { name: 'Βρες κατηγορία' });
  await expect(menu.getByRole('button', { name: /Εξαρτήματα PC/ })).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: /Περιφερειακά/ }).click();
  // ↓ on a family button stays there (the arrows move between the filter and the links only).
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('button', { name: /Περιφερειακά/ })).toBeFocused();
  await expect(menu.locator('a[href="/mouse"]')).toBeVisible();
  await expect(menu.locator('a[href="/cpu"]')).toHaveCount(0);
  await menu.getByRole('button', { name: /Εργαλεία/ }).click();
  await expect(menu.locator('ul a[href="/builder"]')).toBeVisible();
  await filter.fill('ram');
  await expect(menu.locator('ul a')).toHaveCount(1);
  await expect(menu.locator('ul a')).toContainText('Μνήμη RAM');
  // Folded like the search: no accents, any case.
  await filter.fill('ΠΟΝΤΙΚΙΑ');
  await expect(menu.locator('ul a')).toHaveAttribute('href', '/mouse');
  await expect(menu.locator('a[href="/parts"]')).toHaveText('Όλες οι κατηγορίες');
  await page.keyboard.press('Escape'); // clears the filter
  await expect(filter).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await expect(btn).toBeFocused();
});

test('search combobox: typing lists suggestions, ↓ moves, Enter opens the model page, Esc closes', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/');
  await page.locator('main h1').waitFor();
  // The header's search box for desktop widths (the tablet one sits in a row hidden here).
  const box = page.locator('header input[role=combobox]:visible');
  await box.focus();
  await page.keyboard.type('rtx 50');
  const options = page.locator('header [role=listbox] [role=option]');
  await expect(options.first()).toBeVisible({ timeout: 10_000 });
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('ArrowDown');
  const active = await box.getAttribute('aria-activedescendant');
  expect(active).toBeTruthy();
  await expect(page.locator(`[id="${active}"]`)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(box).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(options.first()).toBeVisible();
  // Completions of the typed word come first (they open the search); ↓ on to the first model, then Enter opens its page.
  for (let i = 0; i < 12 && !(await box.getAttribute('aria-activedescendant'))?.includes('-m-'); i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/(gpu|cpu|laptops)\/[a-z0-9-]+$/);
});

test.describe('reduced motion', { tag: '@desktop' }, () => {
  test.use({ reducedMotion: 'reduce' });
  test('shell animations compute to 0 s', async ({ page }) => {
    await page.goto('/');
    await page.locator('main h1').waitFor();
    await page.locator('header button[aria-controls]').click();
    const panel = page.locator('header .ui-enter-pop');
    await expect(panel).toBeVisible();
    const durations = await page.evaluate(() => {
      const pop = document.querySelector('header .ui-enter-pop')!;
      // V4: the button has a grid icon before its name; the chevron is its last icon.
      const chevron = document.querySelector('header button[aria-controls] svg:last-child')!;
      return [getComputedStyle(pop).animationDuration, getComputedStyle(chevron).transitionDuration];
    });
    expect(durations).toEqual(['0s', '0s']);
  });
});

test.describe('phone navigation', () => {
  test.use({ viewport: { width: 360, height: 780 } });
  const bar = (page: Page) => page.getByRole('navigation', { name: 'Κύριο μενού' });
  const barSettled = (page: Page) => page.locator('main h1').waitFor();
  const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= 360);

  test('the bar has 4 or 5 tabs by the pages of this build, Κατηγορίες is the current one on /gpu', async ({ page }) => {
    await page.goto('/gpu');
    await barSettled(page);
    // Home, Κατηγορίες, Φτιάξε PC, Προσφορές (when /deals exists), then Η λίστα μου or, until /list exists, Αναζήτηση.
    await expect(bar(page).locator('a, button')).toHaveCount(4 + (hasPage('deals') ? 1 : 0));
    await expect(bar(page).locator('[aria-current=page]')).toHaveText('Κατηγορίες');
    for (const b of await bar(page).locator('a, button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
    // No label is cut off (14 px with 4 tabs, 12 px with 5).
    expect(await bar(page).locator('span.truncate').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent))).toEqual([]);
    expect(await noOverflow(page)).toBe(true);
  });

  test('/parts shows every family open on a phone; a family folds and opens on the same address', async ({ page }) => {
    await page.goto('/parts');
    await barSettled(page);
    const main = page.locator('main');
    const family = main.getByRole('button', { name: /Περιφερειακά/ });
    expect((await family.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
    await expect(family).toHaveAttribute('aria-expanded', 'true');
    for (const c of ['monitor', 'mouse', 'headphones', 'mousepad']) await expect(main.locator(`a[href="/${c}"]`)).toBeVisible();
    const all = await main.locator('ul li a:visible').count();
    expect(all).toBeGreaterThanOrEqual(13);
    expect(await noOverflow(page)).toBe(true);
    await family.click();
    await expect(page).toHaveURL(/\/parts$/);
    await expect(family).toHaveAttribute('aria-expanded', 'false');
    await expect(main.locator('ul li a:visible')).toHaveCount(all - 4);
    await family.click();
    await expect(main.locator('ul li a:visible')).toHaveCount(all);
  });

  test('Φτιάξε PC opens a sheet with the guide and the builder', async ({ page }) => {
    await page.goto('/gpu');
    await barSettled(page);
    await bar(page).getByRole('button', { name: 'Φτιάξε PC' }).click();
    const sheet = page.getByRole('dialog', { name: 'Φτιάξε PC' });
    await expect(sheet.getByRole('link')).toHaveCount(2);
    await expect(sheet.getByRole('link', { name: /Οδηγός βήμα-βήμα/ })).toHaveAttribute('href', NAV.find((n) => n.id === 'guide')!.href);
    await expect(sheet.getByRole('link', { name: /PC Builder/ })).toHaveAttribute('href', '/builder');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });

  test('⋯ opens the language and the information pages from any page', async ({ page }) => {
    await page.goto('/gpu');
    await barSettled(page);
    await page.locator('header').getByRole('button', { name: 'Περισσότερα' }).click();
    const sheet = page.getByRole('dialog'); // its name changes with the language
    for (const name of ['Σχετικά', 'Επικοινωνία', 'Απόρρητο', 'Ανάφερε λάθος']) await expect(sheet.getByRole('link', { name })).toBeVisible();
    // V4 (NavMob): the language is a segmented control «Ελληνικά | English».
    await sheet.getByRole('radio', { name: 'English' }).click();
    await expect(sheet.getByRole('link', { name: 'About' })).toBeVisible();
    await sheet.getByRole('link', { name: 'Report a mistake' }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(sheet).toBeHidden();
  });

  test('⋯ sheet covers the compare tray: its last row can be clicked', async ({ page }) => {
    await page.goto('/gpu');
    const adds = page.locator('[data-product-key] [data-compare-ref]');
    await adds.first().waitFor({ timeout: 20_000 });
    await adds.nth(0).click();
    await adds.nth(1).click(); // on a phone the tray shows from two products
    const tray = page.locator('[data-compare-tray]');
    await expect(tray).toBeVisible();
    await page.locator('header').getByRole('button', { name: 'Περισσότερα' }).click();
    const last = page.getByRole('dialog', { name: 'Περισσότερα' }).getByRole('link', { name: 'Ανάφερε λάθος' });
    await expect(last).toBeVisible();
    // Playwright's click fails when another element (the tray) would receive it.
    await last.click({ timeout: 5_000 });
    await expect(page).toHaveURL(/\/contact$/);
  });

  test('the builder start screen has no summary bar: the tab bar is visible and the page has no bottom gap', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('pcBuild'));
    await page.goto('/builder');
    await page.locator('main h1').waitFor();
    await expect(bar(page)).toBeVisible();
    await expect(page.locator('[data-builder-summary]')).toHaveCount(0);
    expect(await page.locator('.site-shell').evaluate((el) => getComputedStyle(el).paddingBottom)).toBe('0px');
    expect(await noOverflow(page)).toBe(true);
  });

  test('with parts in the build the summary bar replaces the tab bar; on another page the tab bar is back', async ({ page }) => {
    const file = await (await page.request.get('/data/builder/cpu.json')).json();
    const row = Object.fromEntries(file.cols.map((c: string, i: number) => [c, file.rows[0][i]]));
    await page.addInitScript((cpu) => localStorage.setItem('pcBuild', JSON.stringify({ cpu })), `${row.chip}|${row.coolerIncluded ?? '?'}`);
    await page.goto('/builder');
    await expect(page.locator('[data-builder-summary]')).toBeVisible({ timeout: 15_000 });
    await expect(bar(page)).toHaveCount(0);
    expect(await noOverflow(page)).toBe(true);
    // The builder stays mounted, hidden, once left: its summary must not keep the tab bar away.
    await page.evaluate(() => {
      history.pushState({}, '', '/gpu');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(bar(page)).toBeVisible();
    await expect(bar(page).locator('[aria-current=page]')).toHaveText('Κατηγορίες');
  });
});

test('breadcrumbs: one format, Περιφερειακά for peripherals', async ({ page }) => {
  await page.goto('/mouse');
  const trail = page.locator('main nav[aria-label="Διαδρομή"]').first();
  await expect(trail).toContainText('Αρχική');
  await expect(trail.locator('a', { hasText: 'Περιφερειακά' })).toHaveAttribute('href', '/parts');
  await expect(trail).toContainText('Ποντίκια');
  await page.goto('/gpu');
  await expect(page.locator('main nav[aria-label="Διαδρομή"]').first().locator('a', { hasText: 'Εξαρτήματα PC' })).toHaveAttribute('href', '/parts');
});

// ---- Theme (Task 6.2): Σκούρο / Φωτεινό / Όπως η συσκευή, stored in localStorage `theme`, set on <html> before first paint.
const themeOf = (page: Page) => page.locator('html').getAttribute('data-theme');
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('theme'));

test.describe('theme', () => {
  test('default is the device: the light device gets light, the dark device dark, and it follows a change', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.locator('main h1').waitFor();
    expect(await themeOf(page)).toBe('light');
    expect(await stored(page)).toBeNull();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => themeOf(page)).toBe('dark');
  });

  test('a fixed «Σκούρο» stays dark under a light device', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.locator('main h1').waitFor();
    expect(await themeOf(page)).toBe('dark');
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });

  test('the header theme button: one click from dark to light, stored, kept after a reload, and set before the first paint (no flash)', { tag: '@desktop' }, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    // From the start of every load: the value at DOMContentLoaded and every change of data-theme after it was first set.
    await page.addInitScript(() => {
      const w = window as unknown as { __seen: string[]; __dcl: string | null };
      w.__seen = [];
      let last: string | null = null;
      new MutationObserver(() => {
        const v = document.documentElement.getAttribute('data-theme');
        if (v !== last) w.__seen.push((last = v) ?? 'none');
      }).observe(document, { attributes: true, attributeFilter: ['data-theme'], subtree: true });
      document.addEventListener('DOMContentLoaded', () => (w.__dcl = document.documentElement.getAttribute('data-theme')));
    });
    await page.goto('/');
    await page.locator('main h1').waitFor();
    expect(await themeOf(page)).toBe('dark');
    // V4 (decision 14): on desktop the theme is one button that flips the theme on screen; the 3-way choice is in the gear and the «⋯» sheet.
    await page.locator('header').getByRole('button', { name: 'Θέμα: σκούρο. Άλλαξε σε φωτεινό' }).click();
    await expect(page.locator('header').getByRole('button', { name: 'Θέμα: φωτεινό. Άλλαξε σε σκούρο' })).toBeFocused();
    expect(await themeOf(page)).toBe('light');
    expect(await stored(page)).toBe('light');
    await page.reload();
    await page.locator('main h1').waitFor();
    const seen = await page.evaluate(() => {
      const w = window as unknown as { __seen: string[]; __dcl: string | null };
      return { __seen: w.__seen, __dcl: w.__dcl };
    });
    expect(seen.__dcl).toBe('light');
    expect(seen.__seen).toEqual(['light']);
    expect(await themeOf(page)).toBe('light');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 246, 238)'); // light --page #FFF6EE (V4 tokens)
  });

  // V4 (NavHdr w=t): from 1100 px down the theme button and EL/EN give way to a gear with both settings.
  test('the gear (≤ 1100 px): a theme radio group, current choice marked, arrows move it, Esc closes it back to its button', async ({ page }) => {
    await page.setViewportSize({ width: 1050, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await page.locator('main h1').waitFor();
    await expect(page.locator('header').getByRole('button', { name: /^Θέμα/ })).toBeHidden();
    const btn = page.locator('header').getByRole('button', { name: 'Ρυθμίσεις: θέμα και γλώσσα' });
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    const group = page.locator('header').getByRole('radiogroup', { name: 'Θέμα' });
    await expect(group.getByRole('radio')).toHaveText(['Σκούρο', 'Φωτεινό', 'Συσκευή']);
    await expect(group.getByRole('radio', { name: 'Συσκευή' })).toHaveAttribute('aria-checked', 'true');
    await expect(group.getByRole('radio', { name: 'Συσκευή' })).toBeFocused();
    await page.keyboard.press('ArrowLeft'); // Φωτεινό
    await expect(group.getByRole('radio', { name: 'Φωτεινό' })).toBeFocused();
    // The page cross-fades to the new theme, so it is painted a frame after the key.
    await expect.poll(() => themeOf(page)).toBe('light');
    await page.keyboard.press('ArrowLeft'); // Σκούρο
    await expect.poll(() => themeOf(page)).toBe('dark');
    expect(await stored(page)).toBe('dark');
    await page.keyboard.press('Escape');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(btn).toBeFocused();
    await btn.click();
    await page.locator('header').getByRole('radiogroup', { name: 'Γλώσσα' }).getByRole('radio', { name: 'English' }).click();
    await expect(page.locator('header').getByRole('button', { name: 'Settings: theme and language' })).toBeVisible();
  });

  test('«Διάγραψε τα δεδομένα μου» names the theme and the device decides again after it', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('theme', 'dark');
        sessionStorage.setItem('seeded', '1');
      }
    });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/privacy');
    await page.locator('main h1').waitFor();
    expect(await themeOf(page)).toBe('dark');
    await page.getByRole('button', { name: 'Διάγραψε τα δεδομένα μου' }).click();
    await expect(page.getByRole('dialog')).toContainText('το θέμα');
    await page.getByRole('dialog').getByRole('button', { name: 'Διάγραψε', exact: true }).click();
    await page.locator('main h1').waitFor();
    await expect.poll(() => stored(page)).toBeNull();
    expect(await themeOf(page)).toBe('light');
  });

  test.describe('phone', () => {
    test.use({ viewport: { width: 360, height: 780 } });
    test('⋯ sheet: three options of 44 px, the current one marked; «Φωτεινό» changes the page at once', async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto('/gpu');
      await page.locator('main h1').waitFor();
      await page.locator('header').getByRole('button', { name: 'Περισσότερα' }).click();
      const sheet = page.getByRole('dialog');
      const group = sheet.getByRole('radiogroup', { name: 'Θέμα' });
      await expect(group.getByRole('radio')).toHaveText(['Σκούρο', 'Φωτεινό', 'Συσκευή']);
      for (const r of await group.getByRole('radio').all()) expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
      await expect(group.getByRole('radio', { name: 'Συσκευή' })).toHaveAttribute('aria-checked', 'true');
      await group.getByRole('radio', { name: 'Φωτεινό' }).click();
      await expect(group.getByRole('radio', { name: 'Φωτεινό' })).toHaveAttribute('aria-checked', 'true');
      expect(await themeOf(page)).toBe('light');
      expect(await stored(page)).toBe('light');
      await expect(page.locator('header').getByRole('button', { name: /^Θέμα/ })).toBeHidden();
    });
  });
});

// ---- Review fixes (Phase 1): hover intent, touch, focus, label widths.
test.describe('mega menu pointer and focus', { tag: '@desktop' }, () => {
  const open = async (page: Page) => {
    await page.goto('/');
    await page.locator('main h1').waitFor();
    await page.locator('header button[aria-controls]').click();
    const menu = page.locator('header nav[id]');
    await expect(menu).toBeVisible();
    return menu;
  };

  test('hover switches the group after 150 ms, not on a quick pass; a pointer open focuses nothing', async ({ page }) => {
    const menu = await open(page);
    await expect(menu.getByRole('searchbox', { name: 'Βρες κατηγορία' })).not.toBeFocused();
    const parts = menu.getByRole('button', { name: /Εξαρτήματα PC/ });
    const periph = menu.getByRole('button', { name: /Περιφερειακά/ });
    await periph.hover();
    await page.mouse.move(5, 400); // away before the 150 ms
    await page.waitForTimeout(300);
    await expect(parts).toHaveAttribute('aria-pressed', 'true');
    await periph.hover();
    await expect(periph).toHaveAttribute('aria-pressed', 'true');
  });

  test('moving focus out of the menu closes it', async ({ page }) => {
    const menu = await open(page);
    await menu.getByRole('button', { name: /Περιφερειακά/ }).focus();
    const btn = page.locator('header button[aria-controls]');
    await page.locator('header a.shell-link', { hasText: 'PC Builder' }).focus();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
  });

  test('Esc in the filter clears its text first, then closes', async ({ page }) => {
    const menu = await open(page);
    const filter = menu.getByRole('searchbox', { name: 'Βρες κατηγορία' });
    await filter.fill('ram');
    await page.keyboard.press('Escape');
    await expect(filter).toHaveValue('');
    await expect(page.locator('header button[aria-controls]')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('header button[aria-controls]')).toHaveAttribute('aria-expanded', 'false');
  });

  test('touch never switches a group by hover', async ({ page }) => {
    const menu = await open(page);
    const periph = menu.getByRole('button', { name: /Περιφερειακά/ });
    await periph.dispatchEvent('pointerover', { pointerType: 'touch', bubbles: true });
    await page.waitForTimeout(300);
    await expect(menu.getByRole('button', { name: /Εξαρτήματα PC/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(periph).toHaveAttribute('aria-pressed', 'false');
  });
});

for (const width of [320, 390]) {
  for (const lang of ['el', 'en']) {
    test(`${width} px, ${lang}: header and bottom-bar labels are not cut off`, async ({ page }) => {
      await page.setViewportSize({ width, height: 780 });
      await page.addInitScript((l) => localStorage.setItem('lang', l), lang);
      await page.goto('/gpu');
      await page.locator('main h1').waitFor();
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('header .truncate, .shell-tabs .truncate')]
          .filter((e) => e.scrollWidth > e.clientWidth)
          .map((e) => e.textContent),
      );
      expect(cut).toEqual([]);
    });
  }
}
