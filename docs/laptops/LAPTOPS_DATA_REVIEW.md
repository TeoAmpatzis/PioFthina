# Laptops: data review (trial of 2026-12-06)

Status: for the owner's review. Nothing is committed. The trial ran from this PC into `local/laptops/collection-20261206T155623Z/` (git-ignored; raw rows kept, so every parser change replays offline with `local/laptops/replay.py`). **Snif was not collected** (Cloudflare 403 from this PC; needs a CI probe through WARP). No price floor or cap was applied (owner, 2026-12-06).

## Counts

| Source | Listings read | Requests | Notes |
| --- | --- | --- | --- |
| Skroutz | 2,226 | 46 list pages (114 s) | `/c/25/laptop.html` |
| BestPrice | 2,428 | 160 list pages in 12 price slices (337 s) | no slice reached the 50-page cap (largest 28 pages) |
| Shopflix | 1,701 | Algolia | many listings per model (marketplace shops) |
| e-shop.gr | 183 | `ypologistes-laptops-list` | path found from the `/laptops-asus` page links |
| Snif | not collected locally (403) | | category 191941 checked in a real browser: «Φορητοί Η/Υ (Laptops)», 287 products, 5 pages; many old or refurbished shop titles. Supported for lists now; the HTTP parse is untested until the first CI run |

All collected sources ended without block or error. 6,538 listings read; **5,468 kept, 1,070 rejected `no-identity`**, 3,724 models (final parser; figures below use it).

## Rejects

- `no-identity` 816 of 6,538 (12.5%), re-checked 2026-12-06 evening: **about 566 are Skroutz family cards** (a title like `Asus Vivobook 15 15.6" (Ryzen 5-125)` that states no RAM or SSD). In the saved Skroutz pages 564 of those 566 cards carry Skroutz's variation marker (one card for several configurations, price of one of them), against 100 of 1,695 complete cards, so rejecting them is right: their price belongs to no single configuration. About 60 more were parser gaps and are fixed (`i5-1135G7`, `Ryzen 5-5 430`, `Ryzen AI PRO 300 Series-5 340`, `J4125`, e-shop's comma lists `ULTRA5-325,32GB,1TB`). The remaining ~190 non-Skroutz rows name no model (`Dell 16" IPS FHD+ Core 5-120U/16GB/1TB`) or clash on screen size inside one tuple. A title that names only a CPU series ("Ultra 7") counts as no CPU: two such titles can be different chips. Unknown never bridges (spec rule 3). **Open choice for the owner:** keep them as single-source models instead (default: no).
- `accessory`, `refurbished`, `bundle`, `not-laptop`: 0 left after the parser fix. "με Φορτιστή 65W" in a Shopflix title is the charger in the box, not an accessory: a title that names a CPU or memory is a machine.
- `identity-conflict`: not used any more. A part number shared by rows that state different values (Lenovo `16IAX10H`) is a family code, so each tuple stands. A part number is used only to complete an incomplete tuple when no stated value contradicts.

## Join rate and field coverage (share of models that state the field)

- Models on 1 / 2 / 3 / 4 sources: 2,976 / 652 / 94 / 2. **Cross-source join 20.1%** (headphones: 41%; laptop titles omit the RAM or SSD, and Shopflix has long marketplace titles).
- family 100%, CPU 96%, RAM 99%, SSD 99%, dedicated GPU 15% (most laptops have none), OS 75% (936 models state none anywhere: Skroutz titles never do), layout 25%, refresh rate 10%, part number 33%.
- Spot checks (twelve random multi-source models) were correct: the same CPU, RAM and SSD across sources.

## OS rule (spec rule 4: split only if the spread exceeds about 50 EUR on a visible share)

Of 3,789 models only 130 have both a Windows and a no-OS listing, median cheapest gap 32 EUR, and 58 (1.5%) differ by more than 50 EUR. **The rule does not trigger: OS stays a spec, not identity.** Models with a wide price range (hundreds of euros) come from marketplace shops pricing one tuple differently, not from the OS.

## Size and limits

- Kept listings as JSON: 2.9 MB raw, about 260 KB gzip before the list file's column format. The build's `list.v2.json` is expected well below that; check at the first real build.
- Prices run from 209 EUR to 63,732 EUR (one clearly wrong marketplace price); there is no cap, so such an outlier shows as a model's most expensive offer only (the cheapest offer is what the site leads with).
- `MIN_MODELS.laptops` = 1890 (half of the 3,789 of an earlier parser pass; the final 3,724 would give 1,862, left as is because Snif will add models).
- Front end on the staged trial data (temporary, removed): all data-reading Vitest files pass for laptops (largest model chunk 10.7 KiB gzip of the 40 KiB limit), and the new `tests/e2e/laptops.spec.ts` passes with the category visible (list, 360 px, screen filter, product page). The category is hidden again.
- **Build gate found and fixed:** `checkData` demanded data for every category, so a merge with no laptop data in `public/data` would have failed the Vercel build. It now skips every category that is not `enabled` in the registry, so a thin first laptop scrape cannot block a deploy. When the owner enables laptops, the check applies (MIN_MODELS 1890).

## Run time

The trial needed about 9 minutes for four sources, lists only, no shipping. `scrape-peripherals.yml` ran 56 to 67 minutes of its 90 on 2026-12-05 and 06, so laptops were added to it (`--category laptops` in both jobs; `main.PERIPHERALS`; `--skip-category laptops` in `scrape-shops.yml`). **Re-measure after the first real run**; if the prices job passes about 80 minutes, move laptops to their own `scrape-laptops.yml`. Laptops are lists only for every source (`capabilities.py`); the time of shipping and spec requests for laptops was not measured, so none run. Snif lists are supported (category checked in a browser); every scrape workflow, history included, runs the scraper through WARP, and no code reads robots.txt.

## Open for the owner

1. Keep the 978 `no-identity` listings as single-source models? (default: no)
2. Snif: confirm the first CI run returns rows (the browser showed the category; the HTTP list parse is untested).
3. e-shop.gr: the new list uses `offset=` paging, which robots.txt disallows (same open question as the other e-shop lists).
4. Greek name of the category (now «Laptops»).
