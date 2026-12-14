// Audit P3-009: without JavaScript every address answers with its own title and preview tags, and a product that is
// no longer sold tells crawlers not to index it.
import { expect, test } from '@playwright/test';

// The files are read by their own path: the local preview server answers a clean address (/gpu) with index.html,
// while the host serves a folder's index.html there (checked on the live site after a deploy).
test('the raw HTML of a category and of a product carries its own title, canonical and preview tags', async ({ request }) => {
  const home = await (await request.get('/')).text();
  const cat = await (await request.get('/gpu/index.html')).text();
  expect(cat).toContain('<link rel="canonical" href="https://gpu-prices-gr.vercel.app/gpu" />');
  expect(cat.match(/<title>[^<]*<\/title>/)![0]).not.toBe(home.match(/<title>[^<]*<\/title>/)![0]);

  const sitemap = await (await request.get('/sitemap-gpu.xml')).text();
  const path = new URL(sitemap.match(/<loc>([^<]+\/gpu\/[^<]+)<\/loc>/)![1]).pathname;
  const res = await request.get(path + '/index.html');
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain(`<link rel="canonical" href="https://gpu-prices-gr.vercel.app${path}" />`);
  expect(html).toContain(`<meta property="og:url" content="https://gpu-prices-gr.vercel.app${path}" />`);
  expect(html).toMatch(/<meta name="description" content="[^"]*χαμηλότερη τιμή/);
});

test('a per-address page starts the app like index.html does', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap-gpu.xml')).text();
  const path = new URL(sitemap.match(/<loc>([^<]+\/gpu\/[^<]+)<\/loc>/)![1]).pathname;
  await page.goto(path);
  await expect(page.locator('h1')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test('a product that is no longer sold is marked noindex, and the mark goes away on the next page', async ({ page }) => {
  await page.goto('/gpu/no-such-model-xyz');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex', { timeout: 20_000 });
  await page.locator('header a[href="/builder"]').first().click();
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

// Task 5.1 (V3 info pages): About, How prices, Contact, Privacy and Terms share one text-page format, and the rule texts
// on «Πώς βγαίνουν οι τιμές» are the very constants the UI shows (tier help, price headline, deal badges).
import { DEAL_THRESHOLD, LOWEST_MARGIN, MIN_POINTS, REFERENCE_DAYS } from '../../src/lib/deals';
import { STORED_KEYS } from '../../src/lib/myData';
import { CATEGORY_LIST } from '../../src/lib/routes';
import { MEDIAN_DAYS } from '../../src/lib/priceSummary';
import { TIER_HELP } from '../../src/lib/tierText';
import { PAGE } from '../../src/shell/texts';
import { DEAL, DEAL_NAME } from '../../src/ui/dealStrings';
import { PRICE } from '../../src/ui/priceStrings';

type Both = { el: string; en: string };
const PAGES = ['about', 'how-prices', 'contact', 'privacy', 'terms'] as const;
const LANGS = ['el', 'en'] as const;
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const heading = (id: (typeof PAGES)[number], lang: 'el' | 'en') => ((PAGE[id] as { heading?: Both }).heading ?? (PAGE[id].title as Both))[lang];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

for (const lang of LANGS) {
  test(`every info page has its ${lang} title, heading and a canonical address`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem('lang', l), lang);
    for (const id of PAGES) {
      await page.goto(`/${id}`);
      await expect(page.locator('main h1'), id).toHaveText(heading(id, lang), { timeout: 15_000 });
      await expect(page, id).toHaveTitle(new RegExp(`^${escape((PAGE[id].title as Both)[lang])}`));
      await expect(page.locator('link[rel="canonical"]'), id).toHaveAttribute('href', new RegExp(`/${id}$`));
      await expect(page.locator('meta[name="robots"]'), id).toHaveCount(0);
    }
  });

  test(`«Πώς βγαίνουν οι τιμές» (${lang}) carries the UI's own rule texts word for word`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem('lang', l), lang);
    await page.goto('/how-prices');
    const article = page.locator('main article');
    await expect(article).toBeVisible({ timeout: 15_000 });
    const text = flat(await article.innerText());
    const must = [
      TIER_HELP.gpu[lang],
      TIER_HELP.cpu[lang],
      PRICE.plusShipping[lang],
      PRICE.finalPrice[lang],
      DEAL_NAME.confirmed[lang],
      DEAL_NAME.declared[lang],
      DEAL.confirmedHelp[lang],
      DEAL.declaredHelp[lang].split('{source}')[1],
      DEAL.low[lang],
      `${Math.round(DEAL_THRESHOLD * 100)}%`,
      `${REFERENCE_DAYS}`,
      `${MIN_POINTS}`,
      `${Math.round(LOWEST_MARGIN * 100)}%`,
      `${MEDIAN_DAYS}`,
    ];
    for (const m of must) expect(text, m).toContain(flat(m));
  });
}

test('the last line of the method changes is the V3 one, the first the newest, and /how-prices#deals opens the deals section', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', localStorage.getItem('lang') ?? 'el'));
  await page.goto('/how-prices#deals');
  await expect(page.locator('#changes li').last()).toHaveText('2026-11-18: νέα εμφάνιση· η μεγάλη τιμή είναι η φθηνότερη τιμή προϊόντος.', { timeout: 15_000 });
  await expect(page.locator('#changes li').first()).toContainText('2026-12-05');
  await expect(page.locator('#deals')).toBeInViewport();
  await page.evaluate(() => localStorage.setItem('lang', 'en'));
  await page.reload();
  await expect(page.locator('#changes li').last()).toHaveText('2026-11-18: new look; the big price is the cheapest product price.');
});

test('About says 14 categories, 7 sources, free without an account, photo removal as soon as possible, no comparison with other sites', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/about');
  await expect(page.locator('.info-stats')).toContainText(String(CATEGORY_LIST.length), { timeout: 15_000 });
  const text = flat(await page.locator('main article').innerText());
  expect(CATEGORY_LIST.length).toBe(14);
  for (const s of ['Skroutz', 'BestPrice', 'Shopflix', 'e-shop.gr', 'Plaisio', 'PowerPC.gr', 'Kotsovolos', 'Δωρεάν, χωρίς λογαριασμό', 'το συντομότερο δυνατό', 'από τη στιγμή που παρακολουθείται']) expect(text, s).toContain(s);
  for (const s of ['24 ώρες', 'Δωρεάν για πάντα', 'διαφημίσεις', 'Αυτό που δεν δείχνουν']) expect(text, s).not.toContain(s);
});

test('Privacy lists every browser key; Terms makes the four short points; Terms is indexable and in the sitemap', async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/privacy');
  await expect(page.locator('main article h2').first()).toBeVisible({ timeout: 15_000 });
  const privacy = flat(await page.locator('main article').innerText());
  for (const k of STORED_KEYS) expect(privacy, k).toContain(k);
  await page.goto('/terms');
  await expect(page.locator('main article h2').first()).toBeVisible({ timeout: 15_000 });
  const terms = flat(await page.locator('main article').innerText());
  for (const s of ['χωρίς εγγύηση', 'στο κατάστημα', 'PolyForm Noncommercial', 'εμπορικά σήματα']) expect(terms, s).toContain(s);
  expect(await (await request.get('/sitemap-pages.xml')).text()).toContain('/terms</loc>');
  const raw = await (await request.get('/terms/index.html')).text();
  expect(raw).toContain('<title>Όροι χρήσης — PioFthina</title>');
  expect(raw).not.toContain('name="robots"');
  await expect(page.locator('footer a[href="/terms"]')).toBeVisible();
});

test('the 404 says «Αυτή η σελίδα δεν υπάρχει» (Pages board), offers search and «Πήγαινε στην αρχική»', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/no-such-page');
  await expect(page.locator('main h1')).toHaveText('Αυτή η σελίδα δεν υπάρχει');
  await expect(page.locator('main p', { hasText: 'Σφάλμα 404' })).toBeVisible();
  await expect(page.getByText('404', { exact: true })).toBeVisible(); // the drawing's tag
  await expect(page.locator('main input[role=combobox]')).toBeVisible();
  const home = page.locator('main a[href="/"]', { hasText: 'Πήγαινε στην αρχική' });
  await expect(home).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  expect((await home.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
});

for (const [name, viewport] of [['360px', { width: 360, height: 800 }], ['desktop', { width: 1440, height: 900 }]] as const) {
  test(`info pages at ${name}: no sideways scroll, lines at most 68ch, touch targets at least 44px, contents link to every section, CLS 0`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      localStorage.setItem('lang', 'el');
      const w = window as unknown as { __cls: number };
      w.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    for (const id of PAGES) {
      await page.goto(`/${id}`);
      await expect(page.locator('main article h2').first()).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(700);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${id} scrolls sideways`).toBe(true);
      expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls), `${id} CLS`).toBe(0);
      const excess = await page.evaluate(() => {
        const paras = [...document.querySelectorAll<HTMLElement>('main article .info-section p, main article .info-section li')];
        const probe = Object.assign(document.createElement('span'), { style: 'position:absolute;visibility:hidden;width:68ch;white-space:nowrap' });
        paras[0].appendChild(probe);
        const limit = probe.getBoundingClientRect().width;
        probe.remove();
        return Math.max(...paras.map((p) => p.getBoundingClientRect().width)) - limit;
      });
      expect(excess, `${id}: a text line is wider than 68ch`).toBeLessThanOrEqual(1);
      const sections = await page.locator('main article .info-section').evaluateAll((s) => s.map((e) => e.id));
      const contents = page.locator('main article nav.info-contents a');
      expect(await contents.evaluateAll((as) => as.map((a) => a.getAttribute('href')!.slice(1))), id).toEqual(sections);
      if (viewport.width < 1024) {
        // touch targets (the 44px rule applies below 1024px, src/index.css)
        for (const h of await contents.evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) expect(h, `${id}: contents link height`).toBeGreaterThanOrEqual(44);
        for (const h of await page.locator('main article a.ui-btn').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) expect(h, `${id}: button height`).toBeGreaterThanOrEqual(44);
      }
    }
  });
}

test('on desktop the contents sit beside the text, as on the boards', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/how-prices');
  await expect(page.locator('nav.info-contents')).toBeVisible({ timeout: 15_000 });
  const nav = (await page.locator('nav.info-contents').boundingBox())!;
  const first = (await page.locator('.info-section').first().boundingBox())!;
  expect(nav.x + nav.width).toBeLessThanOrEqual(first.x + 1);
});

test('a malformed #anchor does not break the page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/about#%E0%A4%A');
  await expect(page.locator('main article .info-section').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('main h1')).toBeVisible();
  expect(errors).toEqual([]);
});

// Task 5.2: «Διάγραψε τα δεδομένα μου» asks first, then removes every key the site writes and reloads.
for (const [lang, open, confirm, cancel] of [['el', 'Διάγραψε τα δεδομένα μου', 'Διάγραψε', 'Άκυρο'], ['en', 'Delete my data', 'Delete', 'Cancel']] as const) {
  test(`Privacy (${lang}): «${open}» cancels cleanly, then deletes every STORED_KEYS key and reloads`, async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.locator('main article h2').first()).toBeVisible({ timeout: 15_000 });
    await page.evaluate(([l, keys]) => { for (const k of keys) localStorage.setItem(k, k === 'lang' ? l : '{}'); }, [lang, [...STORED_KEYS]] as const);
    await page.reload();
    const button = page.getByRole('button', { name: open, exact: true });
    await expect(button).toBeVisible({ timeout: 15_000 });
    await button.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: confirm, exact: true })).toHaveClass(/ui-btn--danger/);
    await dialog.getByRole('button', { name: cancel, exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(button).toBeFocused();
    expect(await page.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) === null), [...STORED_KEYS]), 'cancel must delete nothing').toEqual([]);
    await button.click();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await button.click();
    await Promise.all([page.waitForEvent('load'), dialog.getByRole('button', { name: confirm, exact: true }).click()]);
    await expect(page.locator('main article h2').first()).toBeVisible({ timeout: 15_000 });
    expect(await page.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) !== null), [...STORED_KEYS])).toEqual([]);
  });
}

test('the delete button and its dialog buttons are at least 44px high at 360px, and the page does not shift', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem('lang', 'el');
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/privacy');
  const button = page.getByRole('button', { name: 'Διάγραψε τα δεδομένα μου', exact: true });
  await expect(button).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(700);
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBe(0);
  await button.click();
  for (const b of await page.getByRole('dialog').getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Contact: the address shows once, «Copy» says Copied for 3 s, and a blocked clipboard selects the address', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lang', 'en');
    (window as unknown as { __copied: string }).__copied = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t: string) => ((window as unknown as { __block?: boolean }).__block ? Promise.reject(new Error('blocked')) : ((window as unknown as { __copied: string }).__copied = t, Promise.resolve())) } });
  });
  await page.goto('/contact');
  const mail = page.locator('a.info-mail');
  await expect(mail).toBeVisible({ timeout: 15_000 });
  expect(await page.locator('main article').innerText()).not.toContain('@');
  const status = page.locator('.info-copy-status');
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(status).toHaveText('Copied.');
  expect(await page.evaluate(() => (window as unknown as { __copied: string }).__copied)).toBe((await mail.innerText()).trim());
  await expect(status).toHaveText('', { timeout: 5_000 });
  await page.evaluate(() => { (window as unknown as { __block: boolean }).__block = true; });
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(status).toContainText('Ctrl+C');
  expect(await page.evaluate(() => getSelection()?.toString())).toBe((await mail.innerText()).trim());
  await expect(page.locator('#topics a[href="/privacy"]')).toBeVisible();
});

test('Terms shows its date and links Privacy and Contact', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.goto('/terms');
  await expect(page.locator('.info-meta')).toHaveText('Last updated: 14 December 2026', { timeout: 15_000 });
  await expect(page.locator('main article a[href="/privacy"]')).toBeVisible();
  await expect(page.locator('main article a[href="/contact"]').first()).toBeVisible();
});

test('Privacy: each table row shows one line and folds the rest under «More»', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.goto('/privacy');
  const more = page.locator('.info-table details.info-more');
  await expect(more.first()).toBeVisible({ timeout: 15_000 });
  await more.first().locator('summary').click();
  await expect(more.first()).toContainText('Also the second drive');
});
