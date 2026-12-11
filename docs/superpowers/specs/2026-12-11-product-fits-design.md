# Product page: maker chip and «Ταιριάζει με» (design)

Date: 2026-12-11 (revised after the Opus review and the owner's answers). Status: awaiting the owner's review.
Board: `local/design/canvas-src/project/Product.dc.html`, `ProductAny.dc.html` (section `#fits`, hero chip).
Owner decisions of 2026-12-11: build the maker chip and «Ταιριάζει με»; «Ταιριάζει με» only for PC parts the
builder can check; «Για ποιον» is **not** built now; the section's data downloads **only on tap**; a card shows
**something in between** cheapest and most popular (rule in 2.3).

## 1. Maker chip

- **What:** in the hero chip row next to «N τιμές»: «N κατασκευαστές» / "N makers".
- **Makers counted per category** (the groups that merge several makers): gpu = distinct `partner`; ram and psu
  = distinct `brand` (the vendor). Any other category, or fewer than 2 makers: no chip.
- **Data:** the listings the page already holds (`ModelEntry`). No request, no new chunk. The chip sits in the
  existing row with fixed height (CLS 0); strings `{el, en}` with `plural` from `ui/strings.ts`.

## 2. «Ταιριάζει με»

### 2.1 What the visitor sees
For the eligible categories (below) the page always has a section `id="fits"` after the price history, and a
tab «Ταιριάζει με» in the sticky section bar. Collapsed state (the initial one, fixed height): heading, the
subtitle «Κομμάτια που ταιριάζουν με <this part>, ένα για κάθε ρόλο.» and a button «Δες τι ταιριάζει». After a
tap the section keeps its height while loading (card skeletons), then shows up to 4 cards: photo (or category
icon), role, name, lowest price, a «Ταιριάζει» tick; a card opens that model's page. If fewer than 2 cards can be
confirmed, the section says so in one sentence (an honest empty state) and keeps its height: nothing shifts.
The subtitle names each part with a per-category string table (Greek case and article), not string joining.

### 2.2 Which roles
cpu → mobo, ram, cooler, psu; mobo → cpu, ram, case, cooler; gpu → psu, case, cpu; ram → mobo, cpu; psu → gpu,
case; case → mobo, gpu, cooler, psu; cooler → cpu, case, mobo. Every pair is one the engine reads in both
directions (`slots.CATEGORY_RULE_SLOTS`; `tests/unit` asserts it). Fans, storage, monitors, mice, headphones,
mousepads, laptops: no section, no tab.

### 2.3 How a card is found (starts on tap only)
1. **This part:** `mainCandidate`/`fitCandidates` from `entry.parts` (as `BuildFit` does): a GPU page is checked
   as its cheapest card, a CPU page as its cheaper offered version (Box or Tray); the card text says which
   when it matters ("Box"/"Tray", the card's length for a GPU is the engine's input).
2. **Role candidates:** `loadSlot(role)` + the role's extra file (`loadExtra`: the rule values), for the roles
   that need a card, in parallel. Cost measured (gzip, slot + extra): cpu 20 KB, mobo 74, ram 43, gpu 44,
   cooler 135, case 205, psu 168. A CPU page costs about 420 KB on tap, a case page about 520 KB; this is why
   nothing downloads before the tap.
3. **Check:** the role's models, in the site's Recommended order (`ranking.recommendedScores` on the slot
   rows; if the slot rows lack an input, the order falls back to listings count then price, stated in the
   code), go in batches of 40 to the existing checker (`pickChecker`) with `[this part]` as the build and
   `full: 'all'`. **A candidate counts only with a positive result:** every finding that reads both slots is
   `pass`, and none is `unknown`, `note`, `warning` or `error`. Unchecked, unknown, timed out: not a match.
4. **The pick (in between):** among the first 10 confirmed candidates in Recommended order, the one with the
   lowest price. Fewer than 10 confirmed: the cheapest of those found. Up to 200 candidates are tried per role;
   a role with no confirmed candidate has no card (never a guess).

Why this rule: "cheapest compatible" picks junk (a 300 W PSU, a very old CPU); "most popular" ignores price.
Ten sensible, confirmed parts and the cheapest of them is cheap and still a normal choice.

### 2.4 The button
«Ξεκίνα PC με <part>» when the saved build is empty: adds this part (existing `addWithUndo`, toast with Undo)
and opens `/builder`. When a saved build exists the button reads «Πρόσθεσε στο PC σου» and uses the existing
slot logic (`slotAction`): an occupied slot is replaced only through the same confirmation and Undo the page's
«Χωράει στο build σου» already uses. The hero already has the add-to-build control of `BuildFit`; the section
reuses its `add`, so there is one code path and no second saved-build writer. Several saved builds (`pcBuilds`):
the active one, as the builder does.

### 2.5 Reused, new
Reused unchanged: `builderFiles.loadSlot/loadExtra/loadIndex`, `pickChecker`, `buildFit.*`, `ProductPhoto`,
`ui/` primitives, `product.css` patterns, the card links' canonical slug from the builder rows (checked in a
test). New: `fitsRoles.ts` (2.2 and the subtitle table), `useFitsWith.ts` (2.3), `FitsWith.tsx` + strings, the
tab id. The new code is a lazy chunk requested on tap (or when the visitor focuses the button, as the menu is
prefetched); the entry and product chunks gain only the section shell and the tab.

## 3. Constraints
- **JS budget** (`scripts/checks/js-budget.mjs`, product ≤ 200 KB gzip static): the shell is small; re-measure and
  record in that file's comment.
- **Paint order and CLS 0:** nothing before the first contentful paint; the collapsed section has its final
  height from the first render (no data needed: category lookup), so it never shifts.
- **Open decision 2 (P4-010):** unchanged; the engine is only started by the tap.
- **Text:** `{el, en}` in strings files; `lucide-react` only; tokens only, no `dark:`; `ui-*` class names in full.
- **Privacy:** no new storage key; no third-party request. **Phones:** 2-column cards, full-width button, ≥ 44 px.
- **Bandwidth:** only visitors who tap pay the 420–520 KB; hosting limits are unaffected in practice.

## 4. Testing
- Unit: role table (≤ 4, pairs in `CATEGORY_RULE_SLOTS` both ways, all builder slots); card choice with a fake
  checker (positive pass only; unknown/note not accepted; Recommended order; cheapest of the first 10; batches
  40 → 200; timeout → no card; < 2 cards → honest empty state); maker counts per category; canonical card slug.
- e2e (own port, one spec at a time): a CPU page: section collapsed at its final height with no layout shift,
  tap → ≥ 2 cards, button adds the part, builder opens; nothing downloads before the tap (network log); a mouse
  page has no section and no tab; a GPU with 2+ partners shows the chip, one partner none.
- `npm run check`, JS budget, light and dark screenshots at 360 and 1366 px; evidence run on 3 real pages (a CPU,
  a GPU, a case): the cards the rule picks, shown to the owner before the final review.

## 5. Not in this change
«Για ποιον» (owner: not now); photo thumbnails (paused); «Χωράει στο build σου» (exists); build-time
precomputation (owner chose on-tap); any "recommended build" claim.
