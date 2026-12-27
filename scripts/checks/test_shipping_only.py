"""--shipping-only: spends the whole page allowance, and starts at a different category each run (nothing is written, no request is made).
Run from the repo root: venv/Scripts/python scripts/checks/test_shipping_only.py"""
import collections
import pathlib
import sys
import time

sys.path.insert(0, "scraper")
import http_client as http  # noqa: E402
import main as M  # noqa: E402
import shipping  # noqa: E402

http.time.sleep = lambda x: None
M.write_atomic = lambda *a, **k: None
pathlib.Path.write_text = lambda *a, **k: 0  # shipping.enrich saves offers.json itself
pages, first, cur = collections.Counter(), [], [None]


def fake(s, url, price):
    pages[cur[0]] += 1
    return {"total": 1.0, "shipping": 0.0, "merchant": "x"}


shipping.FETCHERS["bestprice"] = fake
orig = M.enrich_shipping


def spy(cat, listings):
    cur[0] = cat.name
    if len(first) == len(totals):
        first.append(cat.name)
    orig(cat, listings)


M.enrich_shipping = spy
totals = []
for slot in (10, 11):
    shipping.RUN_LEFT["bestprice"] = 150
    shipping.BUDGET["skroutz"] = 0
    pages.clear()
    time.time = lambda s=slot: s * 4 * 3600 + 100
    sys.argv = ["main.py", "--shipping-only", "--only", "bestprice"]
    M.main()
    totals.append(sum(pages.values()))
ok = totals == [150, 150] and first[0] != first[1]
print("PASS shipping-only" if ok else f"FAIL shipping-only {totals} {first}")
sys.exit(0 if ok else 1)
