# PioFthina Scraper Investigation

**Investigation date:** 27 November 2026  
**Repository:** [TeoAmpatzis/PioFthina](https://github.com/TeoAmpatzis/PioFthina)  
**Branch inspected:** `main`  
**Inspected data/code snapshot:** latest repository state observed on 27 November 2026 (main data commit `8a2c19c39b1c977279d4fb399d454229755b4221`)

## 1. Executive summary

The main product-list scrapers are operating successfully in the latest observed runs. The recurring scraping problem is **BestPrice shipping-cost enrichment**, not BestPrice product discovery: BestPrice category pages are collected, but requests to individual BestPrice product pages frequently receive HTTP `403` while the scraper is trying to calculate delivery costs.

There are two manufacturer-catalogue problems:

- **Thermaltake:** the integration still targets the old Magento sitemap and old `.html` product-page format, while the repository's own backlog records that Thermaltake moved to Shopify. The old sitemap returns HTTP `404`.
- **Noctua:** its sitemap request returned HTTP `429`, indicating request-rate limiting. A cache of previously collected Noctua specifications exists and can still be applied.

There is also a separate CI problem. On 27 November, the browser suite had two data-dependent failures and one extremely small touch-target measurement failure. The unit-test run's assertions all passed, but Vitest reported a worker communication timeout.

**No code or GitHub changes were made during this investigation.**

## 2. Findings at a glance

| Area | Observed result | Main cause | Impact | Priority |
|---|---|---|---|---|
| Skroutz product lists | Latest observed run succeeded | No current failure evidenced in the latest run | No current issue identified | Low |
| BestPrice product lists | Latest observed runs succeeded | Category-list requests completed without reported blocks/errors | Product offers continue to be collected | Low |
| Snif, Shopflix, e-shop.gr lists | Latest observed runs succeeded | No relevant failure in the sampled latest logs | Product offers continue to be collected | Low |
| BestPrice shipping | Repeated HTTP `403` responses | Direct product-page requests do not use the shared retry helper; batches stop after three consecutive failures | Some shipping/total-price records remain missing or are not refreshed | **High** |
| Thermaltake manufacturer specs | HTTP `404` on the catalogue request | Scraper expects the old sitemap and old page format | No new Thermaltake maker data is collected through this integration | **High** |
| Noctua manufacturer specs | HTTP `429` on the catalogue request | Server-side rate limiting; catalogue fetch has no retry/backoff wrapper | Existing cached data remains usable, but new maker data is not collected on those runs | Medium |
| CI: browser tests | 335 passed, 3 failed, 3 skipped | Data-dependent GPU test and a 44 px boundary measurement | CI workflow reports failure even though most browser tests pass | Medium |
| CI: unit tests | 1,745 passed, 4 skipped; Vitest reports 1 unhandled error | Vitest worker `onTaskUpdate` timeout | CI reports failure despite all listed test assertions passing | Medium |

## 3. BestPrice shipping-cost enrichment

### What failed

The scraper successfully collected BestPrice product listings, but later encountered repeated HTTP `403` responses while requesting individual product pages to extract offer prices and shipping costs.

The failure pattern appeared in multiple runs between 25 and 27 November, so this is recurring rather than an isolated incident.

For the 27 November runs inspected:

- `scrape-shops` run **#46** recorded 12 HTTP `403` responses in shipping requests.
- `scrape-peripherals` run **#33** recorded 28 blocked requests in the unlabelled-request counter; the associated log entries show HTTP `403` failures while refreshing BestPrice shipping.
- Combined, the inspected logs show **40 HTTP 403 responses** associated with these shipping-refresh attempts.
- Multiple category batches stopped after three consecutive failures. Some batches refreshed only part of their intended work; others refreshed none.

The important distinction is that the BestPrice **category listing** requests were working. The logs show the BestPrice category-list fetches completing with zero blocked requests and zero request errors in the sampled 27 November run. The failures occurred in the later per-product shipping step.

### Why it happens in the code

In `scraper/shipping.py`, `bestprice_offer()` makes a direct request:

- `s.get(url)`
- `r.raise_for_status()`

The shared HTTP helper in `scraper/http_client.py` has a `get()` function that recognises blocked responses, including HTTP `403` and `429`, waits between retries, clears cookies before retrying, and has a per-run retry allowance. The BestPrice shipping function does not use that helper.

The shipping refresh loop in `scraper/shipping.py` also deliberately stops a source batch after three consecutive failures. That protects the run from repeatedly hammering a failing source, but it means one sequence of blocked requests can leave the remaining entries in that batch untouched.

Relevant settings in `scraper/shipping.py` include a 36-hour cache freshness window and a budget of 60 product pages per source, per category, per run. Consequently, interrupted refreshes can leave cached delivery information older than intended.

### Impact

- Product listings and their item prices can still be present.
- Shipping costs, delivered totals, and merchant details may be missing for affected listings.
- Previously cached values can continue to be used when they still match the listing price, but unsuccessful refreshes mean some values may age.
- This affects the reliability of the site's delivered-cost comparison, which is an important part of the product's value.

The logs prove that BestPrice returns `403` to these requests. They do **not** prove the precise reason BestPrice rejects them (for example, a particular anti-bot rule, IP policy, or request pattern). That needs separate verification.

### Fix difficulty

**Moderate overall; easy first code-level improvement.** The missing shared retry handling is a clear weakness and is relatively straightforward to address. However, retries alone may not solve persistent server-side refusal. The actual response body/headers and behaviour from a controlled request would need to be investigated before deciding on a durable approach.

Code references:

- [scraper/shipping.py](https://github.com/TeoAmpatzis/PioFthina/blob/main/scraper/shipping.py)
- [scraper/http_client.py](https://github.com/TeoAmpatzis/PioFthina/blob/main/scraper/http_client.py)

### Relevant workflow evidence

- [scrape-shops run #46](https://github.com/TeoAmpatzis/PioFthina/actions/runs/46004472659)
- [scrape-peripherals run #33](https://github.com/TeoAmpatzis/PioFthina/actions/runs/45970841139)
- Earlier examples were also found in the 25 and 26 November runs, including `scrape-shops` run #45 and `scrape-peripherals` run #31.

## 4. Thermaltake manufacturer specifications

### What failed

The Thermaltake maker catalogue request returned HTTP `404` in both specification jobs inspected on 27 November.

The repository's Thermaltake integration currently expects:

- Old sitemap: `https://www.thermaltake.com/pub/pub/sitemaps/sitemap.xml`
- Product URLs matching the old `/<slug>.html` format
- Product pages whose specification tables use the old structure expected by the parser

The repository's own `docs/v2-backlog.md` records that Thermaltake moved to Shopify and identifies the newer sitemap as:

`https://thermaltake.com/sitemap.xml`

It also records the newer `/products/<handle>` page format and says the old parser needs a rewrite.

The current repository tree does not contain `public/data/makers/thermaltake.json`, so there is no Thermaltake maker cache file present in the inspected snapshot.

### Why it happens

The integration is built around a website structure that no longer matches the manufacturer's current one. The failure is therefore not simply a temporary network problem: the code's sitemap URL and its assumptions about product URLs/page structure are outdated.

The maker catalogue helper in `scraper/makers/common.py` also performs a direct request and raises on failure. It does not use the shared retry helper. However, retries are not the real solution to a sitemap that returns `404`; the integration needs to understand the new site structure.

### Impact

New Thermaltake manufacturer specifications are not being discovered and collected through this maker integration. Other data sources may still provide some specifications for Thermaltake products, so this does not mean every Thermaltake listing is devoid of specifications.

### Fix difficulty

**Medium.** The sitemap reader, product URL discovery and specification parser need to be adapted to the current Shopify site. This is a small, well-defined integration rewrite, not a complete scraper-system redesign.

Code and documentation references:

- [scraper/makers/thermaltake.py](https://github.com/TeoAmpatzis/PioFthina/blob/main/scraper/makers/thermaltake.py)
- [scraper/makers/common.py](https://github.com/TeoAmpatzis/PioFthina/blob/main/scraper/makers/common.py)
- [docs/v2-backlog.md](https://github.com/TeoAmpatzis/PioFthina/blob/main/docs/v2-backlog.md) — item 21 records the Shopify migration and the stale integration.

Workflow evidence:

- [scrape-shops run #46](https://github.com/TeoAmpatzis/PioFthina/actions/runs/46004472659)
- [scrape-peripherals run #33](https://github.com/TeoAmpatzis/PioFthina/actions/runs/45970841139)

## 5. Noctua manufacturer specifications

### What failed

The Noctua sitemap request returned HTTP `429` in both specification jobs inspected on 27 November.

The current integration reads the sitemap at `https://www.noctua.at/sitemap.xml`, then discovers product specification pages under `/en/products/<slug>/specifications`.

Unlike Thermaltake, the Noctua integration is not documented as having moved to a different website structure. The observed error is a rate-limit response.

### Why it happens

HTTP `429` indicates that the server is limiting requests. The catalogue request uses the direct fetch helper in `scraper/makers/common.py`, which raises on the response rather than retrying with backoff.

The repository does contain `public/data/makers/noctua.json` with 29 cached product records. The cache is separate from the live catalogue request, so already-collected Noctua specification data can continue to be applied when a catalogue refresh fails.

### Impact

The current cache protects previously collected data, but new Noctua products or updated maker specifications are not discovered during runs where the catalogue request is rejected.

### Fix difficulty

**Low to moderate.** First investigate appropriate request spacing and retry/backoff for the sitemap. If the server continues returning `429`, the request frequency and access policy need further investigation. The evidence does not establish whether the rate limiting is caused by this scraper alone or by a broader server-side policy.

Code references:

- [scraper/makers/noctua.py](https://github.com/TeoAmpatzis/PioFthina/blob/main/scraper/makers/noctua.py)
- [scraper/makers/common.py](https://github.com/TeoAmpatzis/PioFthina/blob/main/scraper/makers/common.py)
- [public/data/makers/noctua.json](https://github.com/TeoAmpatzis/PioFthina/blob/main/public/data/makers/noctua.json)

Workflow evidence:

- [scrape-shops run #46](https://github.com/TeoAmpatzis/PioFthina/actions/runs/46004472659)
- [scrape-peripherals run #33](https://github.com/TeoAmpatzis/PioFthina/actions/runs/45970841139)

## 6. Separate issue: CI workflow failures

These findings are not failures of the product-list scraping process. They were discovered because the CI workflow also failed on 27 November.

### 6.1 Browser tests

The `e2e` job in CI run #47 reported:

- **335 passed**
- **3 failed**
- **3 skipped**

The three failures were:

**A. Two failures of the same GPU price-history test**

The test is `tests/e2e/model.spec.ts`, around line 339. It searches generated GPU model data for a model whose price history contains fewer than 30 points in the last 90 days. The helper scans the available GPU model chunks and throws `no such gpu model in any chunk` if no model satisfies that condition.

The failure occurred at both 360 px and 1366 px viewport widths. This points to a test-data assumption: the test expects a particular kind of model history to exist in the generated dataset. The failure does not, by itself, demonstrate that the price-history page is broken.

**B. One mobile touch-target measurement failure**

The test `tests/e2e/pick.spec.ts`, around line 261, expects a switch control to be at least 44 px high. The measured height was `43.999969482421875` px.

This misses the threshold by roughly `0.00003` px. It is consistent with fractional-pixel layout/measurement rounding at the exact boundary. The control should still be inspected in a browser, but the log does not show a meaningful 1 px or larger size deficit.

Relevant references:

- [tests/e2e/model.spec.ts](https://github.com/TeoAmpatzis/PioFthina/blob/main/tests/e2e/model.spec.ts)
- [tests/e2e/pick.spec.ts](https://github.com/TeoAmpatzis/PioFthina/blob/main/tests/e2e/pick.spec.ts)
- [CI run #47](https://github.com/TeoAmpatzis/PioFthina/actions/runs/46014833733)

### 6.2 Unit-test runner error

The `check` job in the same CI run reported:

- **88 test files passed**
- **1,745 tests passed**
- **4 tests skipped**
- **1 unhandled Vitest error**

The unhandled error was:

`[vitest-worker]: Timeout calling "onTaskUpdate"`

This is a worker-to-runner communication timeout, not a reported failed test assertion. The job still exits with failure because Vitest treats the unhandled error as a failure. A similar worker timeout was also present in the 24 November CI run.

The available logs do not establish the exact underlying cause. Runner load, slow test reporting, or worker communication are possibilities, but they would need verification rather than assumption.

Relevant references:

- [CI workflow](https://github.com/TeoAmpatzis/PioFthina/blob/main/.github/workflows/ci.yml)
- [CI run #47](https://github.com/TeoAmpatzis/PioFthina/actions/runs/46014833733)
- [CI run #44](https://github.com/TeoAmpatzis/PioFthina/actions/runs/45423459493)

## 7. Monitoring and stale-data visibility

The repository's `docs/v2-backlog.md` already identifies a monitoring weakness:

- The overall freshness check looks at the newest available data.
- A single source can remain stale while another source has updated more recently.
- The backlog proposes a per-source, per-category staleness check and showing each source's own last-update time in the site UI.

This matters to the BestPrice shipping issue. Even when the overall data-freshness workflow succeeds, that should not be interpreted as proof that every source's shipping information has been refreshed successfully.

Relevant documentation: [docs/v2-backlog.md](https://github.com/TeoAmpatzis/PioFthina/blob/main/docs/v2-backlog.md), especially items 8 and 9.

## 8. What is working

Based on the latest observed runs on 27 November:

- Skroutz product-list scraping completed successfully in run #196. Its validation gate also passed.
- The BestPrice listing collection and other-shop collection completed successfully in the sampled `scrape-shops` and `scrape-peripherals` runs.
- Snif, Shopflix and e-shop.gr were collected in those runs without relevant HTTP failures in the category-list timing summaries.
- The shipping failures did not cause the entire price-scrape workflows to fail; the workflows continued and committed their collected data.

This is why a GitHub Actions workflow can show **success** even when an optional enrichment step had partial failures: the main listing collection and data commit can still complete.

## 9. Recommended investigation order (no changes made)

1. **BestPrice shipping:** capture and inspect the actual 403 response details, then determine whether retry/backoff is sufficient or whether the server is consistently refusing the request pattern. Check the impact on cached shipping records by source and category.
2. **Thermaltake:** plan a focused Shopify-compatible sitemap/product/spec parser update. The existing backlog already documents the old/new URL formats.
3. **Noctua:** investigate rate-limit behaviour and suitable catalogue request spacing/backoff while preserving the existing cache.
4. **CI tests:** make the “little history” case independent of volatile production data; inspect the mobile switch's computed dimensions and test tolerance; separately investigate the Vitest worker timeout.
5. **Per-source freshness:** ensure monitoring makes an old BestPrice or maker record visible even when another source has fresh data.

## 10. Investigation scope and limitations

This was a read-only inspection of repository files, the current `main` tree, stored data files, and selected GitHub Actions job logs. It was not a live scraping experiment against BestPrice, Noctua or Thermaltake.

Therefore:

- The HTTP status codes and logged batch behaviour are directly evidenced by the workflow logs.
- The direct-request/retry differences are visible in the repository code.
- The Thermaltake Shopify migration is recorded in the repository's own backlog and matches the current stale scraper implementation.
- The exact reasons the third-party sites reject particular requests cannot be proven from GitHub logs alone.
- No proposed fix has been implemented or tested.

**GitHub was not modified.** No source files, workflow files, data files, branches, commits, pull requests, or workflow runs were changed or created as part of this investigation.
