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
| Gallery | 8 devices x dark/light x 9 pages x 3 scroll positions, viewport-sized PNGs + `index.html` contact sheet; `--overflow` = horizontal overflow at 16 widths (319 ... 1280), exits 1 also when a page does not load. A gallery page that answers with an error or has an empty `<main>` (reloaded once first) gets no PNG, is listed in red and makes the exit code 1 (before, it was saved as a blank picture and the exit code was 0). | `scripts/checks/device-gallery.mjs`, `scripts/checks/README.md` |
| WebKit iPhone (local only) | `webkit-iphone`: the iPhone 15 profile in Playwright's WebKit build (the engine of Safari), the mobile subset minus `mobile-safe-area` (CDP) and the share-button clipboard test (`clipboard-read`), which WebKit's harness lacks; DPR 2 because WebKit refuses a full-page screenshot over 32767 device pixels. Never in CI. It is WebKit, not Safari. | `playwright.config.ts`, `npm run e2e:webkit` (`npx playwright install webkit` once) |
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

## Fixes from the gallery review (2026-12-12, pushed as 4957ead9)

Found by looking at the gallery (a sample of the shots), checked again on the same devices after the fix:
- Guide header on a phone: `shell.css` squares every `.shell-bar` below 768 px, but the guide's bar keeps its 16 px `::before` outline, so the outline sat in a square box with sharp corners (also on real Android Chrome). `guide.css` gives the bar its rounded glass look back at <= 767 px.
- Guide title: the gradient words ("βήμα-βήμα") wrap as a whole (`white-space: nowrap`; the `.guide-h1` half of that rule matches nothing, harmless).
- Footer links <= 1023 px: `padding-block: 6px`, so a link that wraps to two lines is not read as one group with the next.
- Product photo pill <= 479 px: smaller (24 px high, 11 px text), the text unchanged (it is a disclosure); it still covers a little of the photo.

## First local WebKit run (`npm run e2e:webkit`, 2026-12-12, Windows)

140 tests: 132 passed, 8 failed. 5 failed on the harness (full-page screenshot over 32767 device pixels at DPR 3; fixed with DPR 2, then the whole home spec passed). 3 are a possible Safari-engine finding, not fixed (no test was changed): after a dialog closes with Escape the opener is not focused again (`builder-presentation.spec.ts` share dialog and saved list, `catalogue.spec.ts` mobile filters). `BottomSheet.tsx:32` and `ui/overlays.tsx:42` remember `document.activeElement` when they open, and WebKit does not focus a button that is clicked. Checked by hand on the share dialog (iPhone 15 profile): opened by a click, Escape leaves focus on `main` in WebKit and on the button in Chromium; opened from the keyboard (focus the button, Enter), both return to the button. So a keyboard user gets the button back; a pointer user has no focus to lose. Whether it matters is the owner's call.

## Rules learned

- Never run a Playwright run with its own `webServer` (it rebuilds `dist/`) while a separate `vite preview` serves the same `dist/`.
- Screenshot baselines (`toHaveScreenshot`) are not set up: they would have to be made on the CI's Linux, on pinned data (`pin-data.mjs`).

## Not done (open)

Playwright `_android` tests on the emulator (experimental); iOS scrolling beyond anchors (Appium); whether `safaridriver`
drives a Simulator is unverified; the 3 WebKit focus findings above (owner's call).
