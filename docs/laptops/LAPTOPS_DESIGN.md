# Laptops: design (2026-12-06)

Status (updated 2026-12-06 evening): Phases 1 and 2 are built on branch `feat/laptops`, uncommitted, category hidden (`enabled:false, visible:false`). Decisions taken as recommended while the owner was away: tuple identity with part number as joining evidence only (an incomplete tuple with no part number is `no-identity`; rows that state different values under one part number keep their own models, so `identity-conflict` is no longer used); OS stays a spec (the measured gap does not trigger the rule); laptops run in `scrape-peripherals.yml` (re-measure after the first real run); e-shop list added; name «Laptops»; no price cap. Numbers and open choices: `LAPTOPS_DATA_REVIEW.md`. Not done: Snif (CI probe), a Playwright run with the category visible, Part B. Original text of the design follows. Nothing is committed (rule 1 of `docs/PROJECT-STATE.md`). Probe pages are in `local/laptops/probe/` (git-ignored). Every number is marked **Verified** (measured 2026-12-06 with the project's HTTP client from this PC) or **Assumed**.

## 1. Owner decisions so far (2026-12-06)

- One model = one exact configuration (not a family with variants).
- Part A = a price catalogue like monitors: `/laptops`, product pages, offers, history, deals, compare, My list. No PC Builder, no engine change, no guide step.
- Part B = a "laptop finder" page. Outline only (section 9); its spec waits for real data.
- Kept out: refurbished / used, accessories and bundles. Chromebooks and 2-in-1 laptops stay in. Pure tablets are not read because they sit outside the laptop category paths (there is no tablet reject rule).
- New registry domain `'laptops'` with its own menu group (not under Peripherals).
- Workflow: measure first, then decide (section 6).
- Working rule for the build: code is written by Sonnet at medium effort, planning and thinking by Sonnet at high effort, Opus is the advisor when needed.

## 2. Source map

| Source | Laptop list | Status |
| --- | --- | --- |
| Skroutz | `/c/25/laptop.html`, 2,204 products, 60 per page (about 37 pages) | **Verified** |
| BestPrice | `/cat/2591/laptops.html`; pagination reports 50 pages (the cap), so more than 800 products and price slices are needed | **Verified** (cap), count **Assumed** |
| Shopflix | `/c/2676/laptops` (Algolia; facet name comes from the live facet list, like the other categories) | page exists **Verified**, count **Assumed** |
| e-shop.gr | laptops exist, titles carry full spec and maker code (`M1607KA-MB154W`); **list path not found** (two guesses returned a generic page) | open |
| Snif | category id not found; `snif.gr` answers 403 (Cloudflare challenge) from this PC | open, needs a CI probe through WARP |

Carried forward: e-shop's robots.txt disallows the `offset=` paging every e-shop list uses (the open question from monitors); another e-shop list adds to it.

## 3. What titles state (Verified on page 1 of Skroutz and BestPrice)

- Skroutz: `Brand Family Screen" (CPU/RAM/SSD)`, for example `MSI Thin 15 B12VE 15.6" (i5-12450H/16GB/1TB)`. Some titles lack RAM or SSD (`Asus Vivobook 15 15.6" (Ryzen 5-125)`, `Dell Pro 15 … (Ryzen 5-7520U/512GB)`). A maker code appears only sometimes (`X1652XA-MB027W`).
- BestPrice: `Brand Family [code] (CPU/RAM/SSD/GPU/OS)`, for example `Gigabyte Gaming A16 CVHI3EE893SH (i7 13620H/16GB/512GB SSD/GeForce RTX 5060 8GB/Windows 11)`. Codes are common for Asus, Gigabyte, Acer; absent for Lenovo and Apple.
- Same family is spelled differently across lists (`Acer Nitro V 16 AI ANV16` and `Acer Nitro V AI ANV16`).
- Apple uses chip names (`M5`, `A18 Pro`) and colour words, not codes.

## 4. Identity rules (open owner decision: the default)

1. **The tuple is the identity:** brand + normalized family + screen size + CPU + RAM + SSD + dGPU. All parts must be stated.
2. **The part number is joining evidence, not the key.** Two listings that share a part number must share the tuple; if not, both are rejected `identity-conflict` (as for headphones). A part number lets a listing whose tuple is incomplete join a model.
3. **Unknown never bridges.** A listing with an incomplete tuple and no part number is rejected `no-identity` (option kept for the owner: keep it as a single-source model instead; this loses cross-source joins but keeps more listings; decide from the data review).
4. **OS, keyboard layout and colour are specs, not identity.** Risk: a Windows and a FreeDOS machine of one tuple differ by about 100 EUR, so a model's price may mix them. The data review measures the price spread inside models; if it exceeds about 50 EUR on a visible share of models, OS class (Windows / ChromeOS / macOS / none) becomes part of the tuple, for sources that state it. Skroutz titles do not state OS, so this is a real trade-off.
5. `settle()` is deterministic, idempotent and runs on all listings, kept ones too (as for mice, headphones, storage).
6. Reject reasons: `no-identity`, `refurbished`, `accessory` (bags, chargers, docks, stands, parts), `bundle`, `identity-conflict`, `not-laptop` (desktops, tablets that slip in).
7. Fixtures: observed titles from the saved pages, in `scripts/checks/fixtures/laptops-titles.json` and `scripts/checks/test_normalize_laptop.py` (real titles, never invented).

## 5. Data model (needs the owner's approval: touches `models.py` and `types.ts`)

`LaptopListing`, same shape as the other peripherals, every spec `None` when not stated, never a default:
`id source title url price shopCount brand chip scrapedAt partNumber colour reject` plus `family screenInch cpu cpuBrand ramGB ssdGB gpu (dedicated only, else null) gpuIntegrated os (Windows | macOS | ChromeOS | None | null) layout (GR | US | UK | null) touch refreshHz resolution weightKg batteryWh`.
Only the tuple fields are required; the rest are kept out of the first version where no source states them reliably, decided from the coverage report (as for headphones).

CPU strings reuse `scraper/normalize_cpu.py` where they fit; mobile chips (`i5-12450H`, `Ryzen AI 5 330`, `Core Ultra 5 125U`, `M5`) are new tables.

## 6. Run time and workflow (decide after the first measurement)

Verified: `scrape-peripherals.yml` runs 60 to 93 minutes of its 90 (runs of 2026-12-04 to 06). Laptops therefore do not fit in it unchanged. Options once the page counts are known: a separate job with its own 90-minute timeout in the same file, a separate `scrape-laptops.yml`, or a longer timeout. Skroutz laptop lists (about 37 pages) go in `scrape.yml` with the other Skroutz lists. Not measured: BestPrice slice count, Shopflix and Snif counts, shipping budget.

## 7. Measurement plan (Phase 1 and 2)

- Four sources from this PC into `local/laptops/collection-*/` (never `public/data/`); keep fetched pages so every parser change replays offline.
- Snif: a manual CI probe through WARP, the pattern of the recent "manual BestPrice probe" commits. Also find e-shop's list path and Shopflix's facet name.
- Data review for the owner: counts per source, every reject reason with samples, fifty random models on 2+ sources, the **cross-source join rate** (headphones: 41%), unknown share per field, price spread inside models (identity rule 4), expected list-file size and `MIN_MODELS`.

## 8. Site changes

Follow `docs/ADDING-A-CATEGORY.md` (scraper files, `types.ts`, `registry.ts`, `categoryRules.ts`, `categories.tsx`, `ranking.ts`, `shell/nav.ts`, `shell/texts.ts`, `ui/specs.ts`, `components/catalogue/specs.ts`, `components/product/keySpecs.ts`, `derive.ts`; at release `vercel.json`, `site-check.mjs`, `registry.test.ts`). Extra touch points because laptops are a new domain:

- `registry.ts`: `domain` union gains `'laptops'`.
- `shell/nav.ts`: the `Family` id union, the breadcrumb ternary (line 83), `PERIPHERAL_CATS`, the groups list; `shell/MegaMenu.tsx`: the `GroupId` union and the new group; `tests/unit/shellNav.test.ts` (`QUICK`); the `/parts` page lists the families.
- `lib/compare/table.ts`: check for per-category curated rows; laptops may need their own.
- `tierText.ts` / tier tables: **laptop GPUs and CPUs get no performance tier** (a laptop RTX 4060 is not a desktop 4060; the desktop tables do not cover `i5-12450H`). Never fps.
- `tests/unit/keySpecs.test.ts` (four header specs) and `facets.test.ts`, `modelChunks.test.ts` (`NO_CHEAPER`) may need a laptops entry.
- `LIST_SKIP_BY_CATEGORY`: keep the title and part number out of the list file from the start.
- Not touched: Builder, engine, `Slot`, guide.

Name and icon: `laptops`, `/laptops`, Greek «Laptops» / «Φορητοί υπολογιστές» (owner to confirm), Lucide `Laptop`.

## 9. Part B outline: laptop finder (not designed)

A page that helps choose a laptop; shape undecided (preset picker or step-by-step wizard). It reads the Part A data and links to normal product pages. Its spec is written only after the first real laptop data exists, with its own approval gate. Rule if it ranks anything: no fps claims, no laptop tier.

## 10. Phases and gates

0. This design; owner reviews and approves the written spec. (Gate: nothing below starts before it.)
1. Scraper: `models.py`, normalizer and tests, category config, capabilities; category stays `enabled:false, visible:false`. Trial collection in `local/laptops/`.
2. Data review (section 7) for the owner. Gate: owner decides identity default, incomplete tuples, OS split, workflow, e-shop robots, naming.
3. With the owner's yes: merge disabled; workflows collect; compare with the trial.
4. Site files and tests; local build with the category visible for screenshots and e2e; restore the flag.
5. With the owner's yes: public (`visible:true`, `vercel.json`, `site-check.mjs`, registry test), then `site-check.mjs` and `freshness.mjs`.
6. Part B: its own brainstorm, spec and plan.

Every push needs the owner's yes. Commits carry no `Co-Authored-By` line.

## 11. Risks

1. Identity (section 4): incomplete tuples, family spelling, OS price mixing, Sony-style colour-coded codes (Apple colours are specs here).
2. Run time and size: laptop titles are long; most models will be single-source (as for headphones).
3. Snif and e-shop cannot be measured from this PC.
4. A tuple that is wrong cannot be fixed by history: renames drop history points (`allow_history_shrink`, `allow_data_drop`).

## 12. Open decisions for the owner

1. Identity default (section 4, rules 1 to 3) and what to do with incomplete tuples.
2. OS split threshold (about 50 EUR), decided from the data review.
3. Workflow shape (section 6), decided from the first measurement.
4. e-shop.gr: add another `offset=` list while the robots.txt question is open?
5. Greek name of the category and the data model of section 5.
