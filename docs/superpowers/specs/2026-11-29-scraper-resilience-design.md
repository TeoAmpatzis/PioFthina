# Scraper resilience — design (2026-11-29)

Goal: the scrapers stay correct when a shop blocks, resets or goes down, and a real outage is visible instead of buried in a green run.

## Evidence (runs of 2026-11-26 … 11-29)
- All three scrape workflows are green; sources that fail keep their previous listings (`scrape failed; retained N`).
- **e-shop.gr**: connect timeout from GitHub runners and from the owner's PC alike (2026-11-29 evening). A site outage; no code can fix it. It must be loud and cheap (each category burned 35 s of retries).
- **BestPrice shipping**: `shipping bestprice: 3 failures in a row` in every shops run, in every category (~27 blocked requests per run). `bestprice_offer` (`scraper/shipping.py`) uses a raw `s.get` paced 1.2–2.5 s apart. The `specs` job reads the same kind of BestPrice item page through `http.get` at 5–8 s and had 0 blocked. Item pages work from the owner's PC. Working hypothesis: pace/rate limit, not an IP block (unproven; the trial run decides).
- **BestPrice / Snif lists** failed whole on 11-27 and 11-29 morning (27 "no answer" errors); commit `f3635611` added a retry, and the 11-29 evening run passed.
- **Makers**: Thermaltake catalogue 404 (moved to Shopify, `docs/v2-backlog.md` item 21), Noctua 429, Corsair 403; a failed catalogue skips the maker for the whole run.
- `scraper/overrides.json`: 140 monitor `pgHz` entries match 0 listings (log: `override … on 0 listings`).
- Skroutz (WARP proxy, `scrape.yml`): clean.

## Design

### 1. One request path (`scraper/http_client.py`)
Every outgoing request goes through `http.get` / new `http.post`: retry with backoff on 403/429/5xx and Cloudflare challenge, run-wide retry allowance, per-host circuit breaker, request counters. The "no answer" retry (reset, timeout) moves from `_CountingSession.request` into these functions so it exists once. Call sites moved: `shipping.bestprice_offer`, `sources/bestprice.py` (GET + page POSTs), `sources/eshop.py`, `sources/snif.py`, `sources/shopflix.py` (page, JS chunks, Algolia POST), `makers/common.fetch`, `makers/asus.py`.
Guard: a unit test fails when a file under `scraper/sources/`, `scraper/makers/` or `scraper/shipping.py` calls `s.get(` / `s.post(` / `requests.get(` directly.

### 2. Pacing and breaker
- `http_client` gets a per-host pause table; `www.bestprice.gr` item pages use 5–8 s (the pace that passed in `specs`). One constant, used by shipping.
- `shipping._refresh` drops its own "3 in a row" counter and relies on the host breaker; a tripped host skips the remaining shipping work for that host in all later categories of the same run (no 9× repeat).
- A connection-level failure on the first page of a source trips that host's breaker faster (e-shop outage costs one category's retries, not nine).

### 3. Makers
- `makers.collect`: when `maker.catalogue` fails, fall back to the page URLs already in the maker's cache file (apply cached data as today, fetch uncached nothing). Log `catalogue failed, using N cached pages`.
- Thermaltake: rewrite `catalogue` and `parse` for the Shopify site (`https://thermaltake.com/sitemap.xml` → `sitemap_products_N.xml`, pages `/products/<handle>`). First step of the work is inspecting the live pages; if the spec tables are no longer parseable the maker stays disabled with a log line, and the backlog item stays open.
- Delete the 140 dead `pgHz` overrides (those the log reports `on 0 listings`); keep any that still match.

### 4. Visibility
`freshness.yml` already fails when a source is over 30 h old and emails the owner, but 30 h hides a shop source that is down for a day. `scripts/checks/freshness.mjs` gets a per-source limit: Skroutz 30 h (it runs about twice a day), every other source 20 h (they really run about every 12 h: shared queue, median gap 11.9 h over 34 runs). an e-shop outage then goes red after one missed run instead of staying green. Extend `freshness.test` accordingly.

### 5. WARP trial (workflow change, off by default)
`scrape-shops.yml` and `scrape-peripherals.yml` get the WARP setup steps of `scrape.yml`, gated on the repository variable `SHOPS_WARP == '1'` (`SCRAPER_PROXY` set only then). Two manual dispatches, with and without the variable, compared on the `[timing]` blocked/error counts. Kept enabled only if blocked+errors clearly fall and no Greek shop starts failing; otherwise the steps stay in the file, gated off, or are removed.

## Out of scope
Fixing e-shop.gr's outage; Node 20 action deprecation (separate bump of the pinned SHAs); new sources.

## Testing
- Unit (`scripts/checks/test_http_stats.py` and a new test file) with a fake session: retry/backoff, breaker, per-host pause, direct-call guard, catalogue fallback.
- `npm run check` untouched by Python changes; run `venv/Scripts/python scripts/checks/test_*.py` and `node --test` for freshness.
- Live: `workflow_dispatch` of `scrape-shops` (twice for the WARP trial), only after the owner approves a push.

## Rules in force
No commit or push without the owner's explicit yes; no `Co-Authored-By` line in commits.
