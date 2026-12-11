// Browser tests (Playwright, Chromium only) against the local production preview: `npm run e2e`
// builds the site and serves dist on port 4174 (4173 stays free for `npm run preview:local`).
// E2E_BASE_URL=http://localhost:4173 runs them against a preview that is already running instead.
import { defineConfig, devices } from '@playwright/test';

const external = process.env.E2E_BASE_URL;
// The comparison feature is off in production builds until approved (src/lib/compare/flag.ts): the e2e build turns it on.
process.env.VITE_COMPARE ??= '1';
const PORT = 4174;
const MOBILE_SPECS = ['smoke', 'design-layout', 'shell', 'catalogue', 'home', 'deals', 'mylist', 'builder-presentation', 'mobile-safe-area'].map((s) => new RegExp(`${s}\\.spec\\.ts$`));

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: external ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Touch devices: the same engine (Chromium) with their screen, pixel density, touch and no hover, so the site's
    // `(hover: none)` / `(pointer: coarse)` rules and `isMobile` run. Only a subset runs (MOBILE_SPECS, ~10 min a
    // project), and tests that assume the desktop header carry the `@desktop` tag. `npm run e2e:mobile` runs them all;
    // `npm run e2e` is pinned to `chromium`. Real Safari / Chrome on Android: .github/workflows/ios-sim.yml, android-sim.yml.
    // Viewports are the height the browser shows WITH its bars (Playwright's own profiles); the safe area is set in mobile-safe-area.spec.ts.
    { name: 'iphone', testMatch: MOBILE_SPECS, grepInvert: /@desktop/, use: { ...devices['iPhone 15'], defaultBrowserType: 'chromium' } },
    { name: 'pixel', testMatch: MOBILE_SPECS, grepInvert: /@desktop/, use: { ...devices['Pixel 7'] } },
    { name: 'ipad', testMatch: MOBILE_SPECS, grepInvert: /@desktop/, use: { ...devices['iPad Mini'], defaultBrowserType: 'chromium' } },
    // 1194 px wide: the desktop header and menus, but touch and no hover. The riskiest mix, so the @desktop tests run here too.
    { name: 'ipad-landscape', testMatch: MOBILE_SPECS, use: { ...devices['iPad Pro 11 landscape'], defaultBrowserType: 'chromium' } },
  ],
  webServer: external
    ? undefined
    : {
        command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: false,
        timeout: 300_000,
      },
});
