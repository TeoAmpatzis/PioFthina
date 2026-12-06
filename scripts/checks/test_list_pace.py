"""BestPrice list pace is fast until BestPrice blocks, then the old one; Snif stops for the run after one block.
Run from the repo root: venv/Scripts/python scripts/checks/test_list_pace.py"""
import sys

sys.path.insert(0, "scraper")
sys.path.insert(0, "scraper/sources")
import http_client as http  # noqa: E402
from sources import bestprice, snif  # noqa: E402

paces = []
http.polite_sleep = lambda lo=1.2, hi=2.5: paces.append((lo, hi))
bestprice._pause()
http._blocked.add("www.bestprice.gr")
bestprice._pause()
print("PASS pace" if paces == [bestprice.FAST, bestprice.SLOW] else f"FAIL pace {paces}")

calls = []


def blocked(s, url, **kw):
    calls.append(kw.get("waits"))
    raise RuntimeError("HTTP 403")


http.get = blocked
class Cat:  # noqa: E302
    name, snif_categories = "psu", ["1"]
errors = []
for _ in range(2):
    try:
        snif.fetch(Cat)
    except Exception as e:
        errors.append(type(e).__name__)
ok = calls == [snif.WAITS] and errors == ["RuntimeError", "CircuitOpen"]
print("PASS snif stops" if ok else f"FAIL snif {calls} {errors}")
sys.exit(0 if ok and paces == [bestprice.FAST, bestprice.SLOW] else 1)
