"""BestPrice list pace is fast until BestPrice blocks, then the old one.
Run from the repo root: venv/Scripts/python scripts/checks/test_list_pace.py"""
import sys

sys.path.insert(0, "scraper")
sys.path.insert(0, "scraper/sources")
import http_client as http  # noqa: E402
from sources import bestprice  # noqa: E402

paces = []
http.polite_sleep = lambda lo=1.2, hi=2.5: paces.append((lo, hi))
bestprice._pause()
http._blocked.add("www.bestprice.gr")
bestprice._pause()
print("PASS pace" if paces == [bestprice.FAST, bestprice.SLOW] else f"FAIL pace {paces}")

sys.exit(0 if paces == [bestprice.FAST, bestprice.SLOW] else 1)
