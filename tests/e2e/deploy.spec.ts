// A tab left open across a deploy asks for a file that is gone (QA 4.0): never a blank page, at most one reload.
import { expect, test, type Page } from '@playwright/test';

const SAVED = { v: 1, items: [{ cat: 'gpu', slug: 'rtx-5070-12gb', savedAt: '2026-12-01T00:00:00.000Z', savedPrice: 600 }] };
const ERROR_SCREEN = /Δοκίμασε ξανά|Try again/;

/** Opens /about while the files matching `gone` answer 404; returns how many times the page itself was requested.
 *  Not `load` events: a reload can come before the first one fires. */
async function openWithMissing(page: Page, gone: string, liveId?: string) {
  await page.route(gone, (r) => r.fulfill({ status: 404, body: 'gone' }));
  if (liveId) await page.route('**/version.json', (r) => r.fulfill({ json: { id: liveId } }));
  let requests = 0;
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) requests++;
  });
  await page.goto('/about');
  await page.waitForTimeout(3000);
  return () => requests;
}

/** A visitor with a saved list: the header loads its badge lazily, and that chunk is the missing one. */
async function openWithMissingChunk(page: Page, liveId?: string) {
  await page.addInitScript((v) => localStorage.setItem('pfList:v1', v), JSON.stringify(SAVED));
  return openWithMissing(page, '**/assets/HeartButton-*.js', liveId);
}

test('a missing chunk after a deploy reloads once, then shows the error screen', async ({ page }) => {
  const requests = await openWithMissingChunk(page, 'a-newer-build');
  await expect(page.locator('#root')).toContainText(ERROR_SCREEN);
  expect(requests()).toBe(2);
});

test('a missing app script (nothing of the app runs) reloads once', async ({ page }) => {
  const requests = await openWithMissing(page, '**/assets/index-*.js', 'a-newer-build');
  expect(requests()).toBe(2);
});

test('the same build with a failed chunk shows the error screen and does not reload', async ({ page }) => {
  const requests = await openWithMissingChunk(page);
  await expect(page.locator('#root')).toContainText(ERROR_SCREEN);
  expect(requests()).toBe(1);
});

// The browser may hold a manifest of one build while the data files are of the next (or the other way round).
const DATA: [string, string, string][] = [['/gpu', '/data/gpu/list.v2.json', '.catalogue-count'], ['/', '/data/home.json', '[data-home-build]']];
for (const [address, file, loaded] of DATA) {
  test(`${file} of another build than the manifest: the manifest is read again, silently`, async ({ page }) => {
    const old = '2000-01-01T00:00:00.000Z';
    let manifests = 0;
    await page.route('**/data/manifest.json', async (r) => {
      const res = await r.fetch();
      const json = (await res.json()) as { builtAt: string };
      await r.fulfill({ response: res, json: manifests++ ? json : { ...json, builtAt: old } });
    });
    const urls: string[] = [];
    let navigations = 0;
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.pathname === file) urls.push(u.search);
      if (r.isNavigationRequest() && r.frame() === page.mainFrame()) navigations++;
    });
    await page.goto(address);
    const { builtAt } = (await (await page.request.get('/data/manifest.json')).json()) as { builtAt: string };
    await expect.poll(() => urls.at(-1)).toBe(`?v=${builtAt}`);
    await expect(page.locator(loaded).first()).toBeVisible();
    expect(urls).toContain(`?v=${old}`);
    await expect(page.locator('#root')).not.toContainText(ERROR_SCREEN);
    expect(navigations).toBe(1);
  });
}

// index.html preloads the plain monitor list: a second download would cost a request and about 180 KB.
test('/monitor downloads its list once', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/data/monitor/list.v2.json')) urls.push(new URL(r.url()).search);
  });
  await page.goto('/monitor');
  await expect(page.locator('.catalogue-count')).toBeVisible();
  expect(new Set(urls)).toEqual(new Set(['']));
});
