# Realistic phone / tablet simulation (2026-12-12)

Owner's decisions: both tests that fail and a screenshot gallery; devices iPhone (Safari), Android (Chrome), iPad, narrow
desktop; a small mobile subset on every push, real iOS / Android engines nightly; real iOS Safari first as screenshots
with scroll (Appium only if needed). €0/month: no paid device cloud.

## Why

The 573 desktop e2e tests run as `Desktop Chrome` (DPR 1, no touch, `hover: hover`, `pointer: fine`), so at 360 / 390 px
they see a narrow desktop. The site has 8 `hover` / `pointer: coarse` rules, `TierLabel` picks a sheet or a popover by
`(hover: hover) and (pointer: fine)`, and `env(safe-area-inset-bottom)` is used in ~10 places: none of it ran on a phone.
Playwright's WebKit is not Safari (no collapsing toolbar, safe-area or `100vh` behaviour), so real Safari needs the macOS runner.

## Built

| Layer | What | Where |
|---|---|---|
| Touch projects | `iphone` (iPhone 15, 393x659), `pixel` (Pixel 7), `ipad` (iPad Mini portrait), `ipad-landscape` (iPad Pro 11, 1194 px: desktop header with touch and no hover). Chromium with the device's screen, DPR and touch. Subset `MOBILE_SPECS`. | `playwright.config.ts`, `npm run e2e:mobile` |
| Pinned commands | `npm run e2e` and `site-check.mjs` run `--project=chromium` only (plain `playwright test` runs every project). | `package.json`, `scripts/checks/site-check.mjs` |
| `@desktop` tag | 16 tests written against the default 1280 px viewport (desktop header, menus, sidebar filters) are skipped on `iphone`, `pixel`, `ipad`; they run on `ipad-landscape`. | `tests/e2e/shell.spec.ts` (+4 specs) |
| Safe area | CDP `Emulation.setSafeAreaInsetsOverride` (bottom 34 px): bottom bar and sheet clear the home bar. | `tests/e2e/mobile-safe-area.spec.ts` |
| Gallery | 8 devices x dark/light x 9 pages x 3 scroll positions, viewport-sized PNGs + `index.html` contact sheet; `--overflow` = horizontal overflow at 16 widths (319 ... 1280), exits 1 also when a page does not load. | `scripts/checks/device-gallery.mjs`, `scripts/checks/README.md` |
| CI | `e2e-mobile` (matrix, one job per project), `breakpoints` (overflow assert), `gallery` (nightly + manual, artifact 14 days). | `.github/workflows/ci.yml` |
| Real engines | Nightly crons; Android: top + 3 swipes per page; iOS: `#anchor` shots (simctl cannot scroll) + `INDEX.txt`. | `android-sim.yml`, `ios-sim.yml`, `scripts/checks/android-shots.sh` |

## Measured (2026-12-12, local Windows)

First touch run of the subset: 149 passed, 16 failed; all 16 were desktop-default tests (now `@desktop`), no touch bug found.
After tagging: mobile 594 passed / 2 skipped in 12 min (4 projects); desktop 574 passed / 6 skipped in 18 min; unit 2296;
overflow: 9 pages x 16 widths all ok.

## Only GitHub can validate

The three new CI jobs, the iOS anchors (does Safari reach `#prices` etc. on a fresh open?), the Android swipes, the
nightly schedules. After the first push run `gh workflow run ios-sim.yml` and `android-sim.yml` once and read the artifacts.

## Rules learned

- Never run a Playwright run with its own `webServer` (it rebuilds `dist/`) while a separate `vite preview` serves the same `dist/`.
- Screenshot baselines (`toHaveScreenshot`) are not set up: they would have to be made on the CI's Linux, on pinned data (`pin-data.mjs`).

## Not done (open)

WebKit iPhone project (engine differences, needs `playwright install webkit`); Playwright `_android` tests on the
emulator (experimental); iOS scrolling beyond anchors (Appium); whether `safaridriver` drives a Simulator is unverified.
