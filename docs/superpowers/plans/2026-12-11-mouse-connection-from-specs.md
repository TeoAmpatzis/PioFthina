# Mouse connection from stated sources (2026-12-11)

Status: plan (Opus planning agent, 2026-12-11). Owner decisions in section 5.

## 1. Findings

### 1.1 `specs.py` today
`specs.PARSERS` covers gpu, cpu, case, cooler, fan, storage, mobo, monitor; no mouse/headphones (`scraper/specs.py:352-361`, `NEEDED`/`SITES` none at `:375-377`). Mouse specs would come only from BestPrice: Skroutz, e-shop and Shopflix specs are blocked for mice by `scraper/capabilities.py:13-15` (owner policy 2026-11-12). The mouse spec job would run in `scrape-peripherals.yml:138` (`--specs-only`, BUDGET 150 BestPrice pages, shared with monitor).

### 1.2 What a BestPrice mouse page states
5 pages fetched with `http_client`:

| Page | `Τύπος` | `Τύπος Σύνδεσης` |
|---|---|---|
| Logitech MX Master 3S (2157674145) | Ασύρματο | Bluetooth • USB |
| Baseus F01B (2158897496) | Ασύρματο | Bluetooth • USB |
| Dell MS116 (2164957701), wired | (none) | USB |
| Gembird MUSU-01 (2156869353) | empty table | |
| Trust GXT 144 Rexx (2157689767) | empty table | |

List filters (`local/mouse/preflight/bestprice.html`): filter 1121 `Τύπος` = Ασύρματο / Ενσύρματο only; filter 3239 `Τύπος Σύνδεσης` = Bluetooth / USB. No "both". `USB` covers the receiver and a cable (Baseus F01B has no cable). BestPrice titles are built from these fields (2,480 BestPrice titles: Ασύρματο only 1,728, Ενσύρματο only 528, neither 224, both 0), so a page states nothing the title lacks; the three title-less pages had no `Τύπος`. BestPrice cat/2569 is office mice (no "Gaming" titles). Expected gain of a BestPrice spec route: about 0.

### 1.3 Skroutz stated filters (list pages, not product pages)
From `local/mouse/preflight/skroutz-gaming.html` / `skroutz-office.html` (snapshot 2026-11-11), filter «Τρόπος Σύνδεσης»:

| List | Wireless | Both | Wired | Total |
|---|---|---|---|---|
| Gaming (c/1865) | `/c/1865/gaming_pontikia/f/534770/asyrmato.html` 415 | `/c/1865/gaming_pontikia/f/534771/asyrmato-ensyrmato.html` 189 | `/c/1865/gaming_pontikia/f/534772/ensyrmato.html` 1,137 | 1,741 |
| Office (c/69) | `/c/69/mice/f/5607/asyrmato.html` | `/c/69/mice/f/2225676/asyrmato-ensyrmato.html` 33 | `/c/69/mice/f/517562/ensyrmato.html` 644 | 2,248 |

Gaming values sum to the total: every gaming product states one. Skroutz gaming titles: 989 no word, 693 Ασύρματο, 4 Ενσύρματο, 0 both. 947 of the 1,502 unknown models have a Skroutz gaming listing; 646 wireless models too (candidates for both); 540 unknown models have no Skroutz listing. Precedent: mousepads read a filtered Skroutz path with a tag (`categories.py:315`).

### 1.4 Other shops
Shopflix (Algolia) asks only for name/sku/price fields (`sources/shopflix.py:36-38`); facets not checked. e-shop, Plaisio, PowerPC: list-only, no spec field.

### 1.5 Model-key risk
`normalize_mouse.settle` groups families by `row["connection"]` and names them with Wired / Wireless / Wired + Wireless (`normalize_mouse.py:321-337`); kept listings re-enter `settle` (`main.scrape_category:380-412`). Writing a stated value into `connection` would rename/split models (history keys, aliases). A separate field that grouping never reads keeps every key.

## 2. Rule (stated-only)
T = the listing's title value (`connection`, unchanged); F = set of Skroutz filter values (`facetConnection`) over the model's listings after `settle`. `statedConnection` per listing:
1. |F| > 1 (Skroutz disagrees with itself): T, logged.
2. T == 'both' or F == {'both'}: 'both'.
3. T is None: the one value of F, else None.
4. F empty or F == {T}: T.
5. Otherwise (opposite single modes): T; conflict counted in the log.

The filter adds information, never removes it; `chip` and model keys never change.

## 3. Tasks
1. `scraper/models.py` `MouseListing`: `facetConnection: str | None = None`, `statedConnection: str | None = None`.
2. `scraper/categories.py` mouse: filter paths appended to `skroutz_paths` with `skroutz_tags` (Option A: gaming both + office both; Option B: A + gaming wired + gaming wireless).
3. `scraper/sources/skroutz.py` `fetch` merge (~238): keep `facetConnection` across duplicates (None if they disagree).
4. `scraper/normalize_mouse.py` end of `settle`: per family compute F and set `statedConnection` by section 2; print the disagreement count; grouping still reads only `connection`; idempotent.
5. Site: `src/types.ts` MouseListing `statedConnection?`; `src/lib/categoryRules.ts` `mouseConnection = (l) => l.statedConnection ?? l.connection` used by `MOUSE_RULES.group`/`matchesGroup` and in `src/lib/categories.tsx`, `src/ui/specGroups.ts`, `src/ui/specs.ts`, `src/components/catalogue/specs.ts`.
6. `src/lib/derive.ts` `LIST_SKIP_BY_CATEGORY.mouse`: add `facetConnection`; keep `statedConnection`.
7. Docs: CLAUDE.md Mice paragraph, `docs/peripherals/MOUSE_CHECKPOINT.md`.

Not built: BestPrice mouse spec parser, Skroutz mouse product pages, headphones.

## 4. Tests
- `scripts/checks/test_skroutz_collector.py`: `facetConnection` survives the duplicate merge in both path orders.
- `scripts/checks/test_normalize_mouse.py` / `test_mouse_pipeline.py`: title wireless + filter both → chip "… Wireless", stated 'both'; no word + filter wired → no qualifier, stated 'wired'; title wireless + filter wired → 'wireless', conflict counted; filter wired + wireless in one model → no fill; settle twice = once; kept row with `facetConnection` gives the same chips.
- Offline replay on a copy of public/data/mouse/latest.json with and without tags: identical chip sets.
- Vitest: `statedConnection` 'both' under all three pills and overrides `connection`; facets counts.

## 5. Owner decisions
1. Option A (+~5 Skroutz list pages per run) or Option B (+~38 pages, ~1.5–2 min; also fills up to ~947 unknown gaming models).
2. Does `specs.PAUSED` ("no new kinds of product page") cover filtered list pages?
3. Failure policy: a failed filter path fails the whole Skroutz mouse scrape (previous listings kept, today's rule), or best-effort filter reads.

### Built (2026-12-11, uncommitted; owner may overturn any of these)
1. Option A + the gaming wired list (3 filter paths: gaming both, gaming wired, office both; ~29 pages, ~1 min per Skroutz run, which takes ~27 min today). The gaming wireless list is left out (its titles already say «Ασύρματο»).
2. Reading: `PAUSED` covers product pages only, not filtered list pages (mousepads already read one).
3. Failure policy changed after the review: a filter list is best-effort (a failure is skipped and logged, those products fall back to their title); a plain list still fails the Skroutz mouse scrape. Reason: under the stricter rule a renumbered filter id would drop every Skroutz mouse after 48 h.

Local measurement (one real Skroutz mouse scrape, data restored afterwards): models with «both» 27 → 246, not stated 1,396 → 542, wired 1,069 → 1,923, wireless only 3,144 → 2,925; 115 requests, 0 blocks; chip/reject diff with vs without tags: 0; title vs filter opposite modes: 0.

## 6. Risks
Filter ids can change (a broken path fails the Skroutz mouse scrape under the recommended policy); more pages = more 403 waits within `RETRY_CAP`; a wrong Skroutz value is still "stated" (conflicts logged); ~555 unknown models have no Skroutz listing; 166 models mix listings with and without a title word (unchanged).
