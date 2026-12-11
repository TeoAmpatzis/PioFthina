# Product page: maker chip and «Ταιριάζει με» (design)

Date: 2026-12-11. Status: awaiting the owner's review. Board: `local/design/canvas-src/project/Product.dc.html`
and `ProductAny.dc.html` (section `#fits`, hero chip). Owner decisions of 2026-12-11: build the maker chip and
«Ταιριάζει με»; «Ταιριάζει με» only for PC parts the builder can check; «Για ποιον» is **not** built now.

## 1. Maker chip

- **What:** in the hero chip row, next to the existing «N τιμές» chip: «N κατασκευαστές» / "N makers".
- **When:** only when the model has 2 or more makers (the groups that merge several makers: GPU, RAM, PSU).
  One maker, or a category with no maker count: no chip.
- **Data:** the page already holds the model's listings (`ModelEntry`); the count is the number of distinct
  makers there (the same notion `offerGroups.ts` groups by). No new request, no new JS chunk.
- **Layout:** a chip of fixed height inside the existing row, so CLS stays 0. Strings in `productStrings.ts`
  as `{el, en}` with the existing plural helper (`plural` in `ui/strings.ts`).

## 2. «Ταιριάζει με»

### What the visitor sees
A section after the price history (`id="fits"`), with a tab «Ταιριάζει με» in the sticky section bar, shown only
when at least two cards exist. Heading and subtitle as on the board («Κομμάτια που ταιριάζουν με …, στη
χαμηλότερη τιμή τους.»). Up to 4 cards, each: part photo (or the category icon), the role («Μητρική»), the name,
the lowest price, a «Ταιριάζει» tick; a tap opens that model's page. A button «Ξεκίνα PC με …» adds this part to
the build with the existing flow (`addWithUndo`: toast with Undo) and opens `/builder`. Nothing else is invented:
no advice text, only the engine's verdicts.

### Which roles
Per product category, in this order, at most 4 that exist in the builder: cpu → mobo, ram, cooler, psu; mobo →
cpu, ram, case, cooler; gpu → psu, case, cpu; ram → mobo, cpu; psu → gpu, case; case → mobo, gpu, cooler, psu;
cooler → cpu, case, mobo. Fans, storage, monitors, mice, headphones, mousepads, laptops: no section.

### How a card is found
1. After the first paint (`afterFirstPaint`, like the existing build-fit part) the page loads the builder index
   and, per role, `loadSlot(role, builtAt)` (the builder's own files, already cached for the builder).
2. The role's models are sorted by cheapest price. This page's part is the whole "build": `[toPart(slot, thisModel)]`.
3. The cheapest 40 candidates go to the existing checker (`pickChecker`: pick worker, main-thread fallback)
   with the existing rules (`full: false`: errors and warnings hide). The first candidate that is not hidden
   becomes the card. If all 40 are hidden, the next 40 are tried, up to 200; then the role has no card.
4. A role whose check times out or fails has no card (never a guess). Fewer than 2 cards: no section.

Why the cheapest: the board says «στη χαμηλότερη τιμή τους». The card is "the cheapest part the engine accepts
with this one", not a recommended build; the subtitle says so.

### What is reused, what is new
Reused unchanged: `builderFiles.loadSlot/loadIndex`, `pick.toPart`, `pickChecker`, `buildFit.addWithUndo`,
`ProductPhoto`, `PriceBlock`-style price text, `ui/` primitives, the section bar and `product.css` patterns.
New: `fitsRoles.ts` (the table above), `useFitsWith.ts` (the steps 1–4), `FitsWith.tsx` (+ strings), and the tab.
All new code is in a lazy chunk requested after the first paint; the entry and the product chunk gain only the
tab id.

## 3. Constraints

- **JS budget** (`scripts/checks/js-budget.mjs`): product page ≤ 200 KB gzip (static imports); the new code is
  lazy, so the measure must not rise by more than the tab id. Re-measure and record in that file's comment.
- **Paint order and CLS 0:** nothing starts before the first contentful paint; the section reserves its height
  (4 card skeletons) from the moment the product page knows it will show one (a role table lookup, no data).
- **Open decision 2 (P4-010)** is not changed: the engine still loads after the first paint only.
- **Text:** every string is `{el, en}` in a strings file; `lucide-react` icons only; tokens only, no `dark:`;
  `ui-*` class names written in full.
- **Privacy:** no new storage key (the existing build keys are used by `addWithUndo`); no third-party request.
- **Phones (< 1024 px):** cards in a 2-column grid, the button full width, touch targets ≥ 44 px.

## 4. Testing

- Unit: `fitsRoles` (table, no duplicate, ≤ 4, every role is a builder slot); the card choice with a fake
  checker (cheapest accepted, skips hidden, 40 then 200, timeout → no card, < 2 cards → no section).
- e2e (own port, one spec at a time): a CPU page shows a «Ταιριάζει με» section with ≥ 2 cards after load and
  no layout shift; a mouse page has none; the button adds the part and opens the builder; a model with 2+
  makers shows the maker chip, one maker shows none.
- `npm run check`, JS budget, light and dark theme screenshots at 360 and 1366 px.

## 5. Not in this change

«Για ποιον» (owner: not now), photo thumbnails (paused), «Χωράει στο build σου» (exists), a "recommended build"
claim of any kind.
