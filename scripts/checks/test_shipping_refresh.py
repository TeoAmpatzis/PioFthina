"""shipping._refresh: stops when the breaker opens, one log line per failure, not a traceback.
Run from the repo root: venv/Scripts/python scripts/checks/test_shipping_refresh.py"""
import io
import sys
from contextlib import redirect_stdout

sys.path.insert(0, "scraper")
import http_client as http  # noqa: E402
import shipping  # noqa: E402

sleeps = []
http.time.sleep = lambda x: sleeps.append(x)
todo = [{"id": f"bestprice:{i}", "url": f"https://x/{i}", "price": 10.0} for i in range(5)]
seen = []


def fetch(s, url):
    seen.append(url)
    if len(seen) <= 2:
        raise RuntimeError("HTTP 403")
    if len(seen) == 3:
        raise http.CircuitOpen("circuit open for x: 2 requests in a row failed")
    return {"price": 10.0, "shipping": 1.0, "total": 11.0, "merchant": "m"}


shipping.FETCHERS["bestprice"] = fetch
cache = {}
buf = io.StringIO()
with redirect_stdout(buf):
    done = shipping._refresh("bestprice", todo, cache)
out = buf.getvalue()
ok = done == 0 and len(seen) == 3 and "Traceback" not in out and "circuit open" in out.lower()
print("PASS" if ok else f"FAIL done={done} seen={len(seen)} out={out!r}")
lo, hi = shipping.PAUSE["bestprice"]
ok2 = all(lo <= x <= hi for x in sleeps) and lo >= 3.0
print("PASS pace" if ok2 else f"FAIL pace {sleeps} {shipping.PAUSE}")
# the run allowance is shared: it ends the loop, and the next category gets only what is left
shipping.RUN_LEFT["bestprice"] = 3
seen.clear()
shipping.FETCHERS["bestprice"] = lambda s, url: seen.append(url) or {"price": 10.0, "shipping": 1.0, "total": 11.0, "merchant": "m"}
d1 = shipping._refresh("bestprice", todo, {})
d2 = shipping._refresh("bestprice", todo, {})
ok3 = d1 == 3 and d2 == 0 and len(seen) == 3 and shipping.RUN_LEFT["bestprice"] == 0
print("PASS allowance" if ok3 else f"FAIL allowance {d1} {d2} {len(seen)}")
# a blocked item page is not retried: one request, no waiting, and two in a row open the breaker
import http_client as _h
class _R:
    status_code, text, headers = 403, "", {}
    def raise_for_status(self): raise RuntimeError("HTTP 403")
calls, slept = [], []
_h._fetch = lambda s, method, url, **kw: calls.append(url) or _R()
_h.time.sleep = slept.append
_h._failed_in_a_row.clear(); _h._opened_at.clear()
fails = 0
for _ in range(3):
    try: shipping.bestprice_offer(None, "https://www.bestprice.gr/to/1/x.html")
    except _h.CircuitOpen: break
    except RuntimeError: fails += 1
ok4 = fails == 2 and len(calls) == 2 and not slept
print("PASS blocked page: no retry, breaker after 2" if ok4 else f"FAIL no retry fails={fails} calls={len(calls)} slept={slept}")
sys.exit(0 if ok and ok2 and ok3 and ok4 else 1)
