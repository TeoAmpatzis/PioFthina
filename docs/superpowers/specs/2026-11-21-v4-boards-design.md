# V4 — make the site match the boards (spec + plan, APPROVED 2026-11-21: owner said go with all recommendations)

Source of truth: boards `local/design/canvas-src/project/*.dc.html` (HTML wins over the JPGs in `local/design/PioFthina-designs/`).
Evidence: `local/design/v4-analysis/{A-shell-home,B-category-product,C-flows,D-system-svg}.md` (element catalogues, MISSING/WRONG/OK per src file, SVG line ranges, data needs).
Progress log: `local/design/V4-PROGRESS.md`. Base: branch `feat/v3-redesign` working tree (v3 logic stays: data, routes, guards, tests; the visuals are rebuilt).

## Approach
1. Port, do not redraw: tokens, fonts, art and markup come from the board files; React keeps the existing data/logic layers.
2. Illustrations are copied mechanically by line range (`scripts/design/extract-art.mjs`): 13-category ART (Main 603–622), hero PC (Main 267–324), error-state art (Pages 208–246), circuit traces (Main 204).
3. Check each page against its board at 1440 / 820 / 390, dark and light (owner's rule: both themes, desktop and 360 px), by screenshot pairs. Phase 0 first makes the boards render (support.js missing).
4. Boards win over v3 behaviour. Existing project rules stay unless a decision below changes them.

## Phases (each ends with build+lint+tests, screenshots, owner visual check; no commit without a yes)
0. Foundations: render boards; tokens.css + tokens test (board palette, glass/dot/trace/tile/blob roles, radii to 34); self-host Commissioner + Play; `extract-art.mjs` → `src/ui/art.tsx`, `HeroStage`; shared primitives (pill tabs, switch, segmented, `.gt` tile, CTA sheen, dashed add-card, drawer/dialog r26, sparkline, fit badge); breakpoints 1279/1023/767/479/379.
1. Shell: glass floating header (desktop/tablet/phone), bottom bar, ⋯ sheet, mega menu (3 columns), footer, logo tag.
2. Home (Main): hero form + PC stage + tag card, stats, «Τρία εργαλεία», deals with tabs/sparklines/photos, category mosaic, ready builds, my list / recently seen, guide banner. Data: `home.json` (6 deals, `n`, `pts`, `img`, build `short`+`tier`, hero part labels, model counts, `since`).
3. Category + product: hero/insight card, help card, sort chips, 3-column light cards, multi-select filters with named buckets (`lib/data.ts`, `filterUrl`, `facets`, `catalogueFilters`, `FilterBar`), mobile sticky bar + sheets; product hero 2 columns, variant accordion, history stats, FAQ, «Για ποιον». Data: 30-day trend, per-model sparklines, OC/white/water tags.
4. Flows: Builder, Guide (intro + steps), Compare (quick answers, 2-up phone), Deals (hero, «Πώς» dialog, photo cards), Search (landing, best match, rows), My list (builds, comparisons, sparklines, move dialog).
5. Static pages (Pages, privacy table, error states), EN copy for the 36 missing strings, docs/CLAUDE.md/PROJECT-STATE rewrite for v4, JS budget limits re-measured.

## Decisions for the owner (recommendation first; "go with all recommendations" is a valid answer)
| # | Decision | Recommendation |
|---|---|---|
| 1 | Light brand colours | Hybrid: board buttons (dark text on gradient), deeper light-only gradient text (~#C2410C→#C81455); fixes the 2.68:1 / 1.50:1 fails |
| 2 | Light values that exist only in JPGs (accent, faint, pink…) | Eyedrop from the `_L` JPGs; owner checks light pages after Phase 2 |
| 3 | Dark faint `#8A786E` on cards = 4.34:1 | Lift it to ≥4.5:1 |
| 4 | Form border below 3:1 (2.07 dark / 2.97 light) | Darker border, keep the 3:1 rule |
| 5 | Logo | Board tag with the hole (all variants); regenerate icons/og.png (superseded 2026-11-29: owner's brand sheet, `local/design/brand/new-logo-sheet.png`) |
| 6 | Icons | lucide only (mapping in A §R1); ART pictures are not icons, ported as `art.tsx` |
| 7 | Motion | Allow stroke-dashoffset and header layout transition; all off under reduced-motion |
| 8 | Small text (boards use 10–13 px) | 12 px floor for eyebrows/meta/labels; 14 px stays for body text and controls |
| 9 | «Είδες πρόσφατα» new key `pfRecent:v1` (+ privacy text, PRIVACY_UPDATED) | Approve |
| 10 | Product images | Real photos, ART as fallback |
| 11 | Contact topic picker + report dialog (new UI) | Defer to after Phase 5 |
| 12 | Source colour dots (reverses "sources are not meanings") | Adopt |
| 13 | Big-screen zoom ≥2100 px | Skip |
| 14 | Tablet header | Follow H_T (collapsed search icon); phone follows NavMob; bars 58/40 desktop, 44 touch; stats = 3 columns; one icon set; one logo; bottom bar 64; desktop toggle cycles dark/light with the 3-way choice in the gear/⋯ (C1–C8) |
| 15 | Footer © | Keep the licence rule's text, board styling (A R3) |
| 16 | «Τρία εργαλεία» demo | Feed it a real product from home.json, no hard-coded price (A R5) |
| 17 | PC schematic in the builder (not on any Builder board; it is only the home hero) | Remove from builder; keep only the home hero PC |
| 18 | Builder extras (Start screen, GuidedWalk), 3 vs 4 presets | Follow the boards; drop extras not on a board |
| 19 | Guide steps games/details/monitor (G10) | Build the steps; games table = small curated list, no fps, tiers only |
| 20 | MyList QR | Skip the QR (JS budget); rest of MyList as board |
| 21 | New data fields (`DealRow` img/ref/server/since, recent-searches key, curated compare rows for non-GPU) | Approve fields; recent-searches key only with decision 9's privacy update; compare rows GPU first |
| 22 | JS budget | Boards win; limits raised only with a measurement in `js-budget.mjs` |
| 23 | Mega-menu / D7–D14 minor items in A §9 | Follow A's recommendations |
