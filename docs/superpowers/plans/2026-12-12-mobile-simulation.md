# Realistic phone / tablet simulation (2026-12-12)

Owner's decisions: both tests that fail and a screenshot gallery; devices iPhone (Safari), Android (Chrome), iPad, narrow
desktop; a small mobile subset on every push, real iOS / Android engines nightly; real iOS Safari first as screenshots
with scroll (Appium only if needed). €0/month: no paid device cloud.

**Changed later the same day (owner):** the point is to run these checks LOCALLY and look at the finished site for UI
flaws; he does not want extra CI load. So the CI jobs `e2e-mobile`, `breakpoints`, `gallery` and both real-device workflows
are now `workflow_dispatch` only (no push, no nightly cron). The "every push / nightly" wording below is the original
decision and the first validation run, not the current schedule.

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

## Validated on GitHub (2026-12-12, pushed as ac619349)

- Push run: `check`, `e2e`, `breakpoints`, `e2e-mobile` x4 all green on Linux; `gallery` skipped (schedule / dispatch only). Live `site-check.mjs` passed.
- Manual dispatch of `ci.yml` (gallery job), `android-sim.yml`, `ios-sim.yml`: all green. Gallery artifact `device-gallery`:
  432 PNGs (8 devices x 2 themes x 9 pages x 3 positions), no failed page, Greek fonts render on Linux.
- iOS (real Safari in a Simulator): every `#anchor` shot differs from the page's top shot and lands on its section
  (`#home-drops` "Falling now", `#faq` "Questions"); Appium is not needed for this. Only the first shot of the run
  (`01_.png`) is covered by Safari's one-time "View Bookmarks, Share Menu, and Open Tabs" popup.
- Android (real Chrome): the 3 swipes per page move the page.
- The orange outline round the header in the gallery is the intended "living light" (`shell.css` `.shell-bar::before`,
  a conic gradient arc); under `prefers-reduced-motion` (the gallery sets it) it stays at its start angle. Not a bug.
- The nightly crons were removed afterwards (see the note at the top): everything runs by hand.

## Rules learned

- Never run a Playwright run with its own `webServer` (it rebuilds `dist/`) while a separate `vite preview` serves the same `dist/`.
- Screenshot baselines (`toHaveScreenshot`) are not set up: they would have to be made on the CI's Linux, on pinned data (`pin-data.mjs`).

## Not done (open)

WebKit iPhone project (engine differences, needs `playwright install webkit`); Playwright `_android` tests on the
emulator (experimental); iOS scrolling beyond anchors (Appium); whether `safaridriver` drives a Simulator is unverified.
