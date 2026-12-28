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


def fetch(s, url, price):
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
shipping.FETCHERS["bestprice"] = lambda s, url, price: seen.append(url) or {"price": 10.0, "shipping": 1.0, "total": 11.0, "merchant": "m"}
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
    try: shipping.bestprice_offer(None, "https://www.bestprice.gr/to/1/x.html", 10.0)
    except _h.CircuitOpen: break
    except RuntimeError: fails += 1
ok4 = fails == 2 and len(calls) == 2 and not slept
print("PASS blocked page: no retry, breaker after 2" if ok4 else f"FAIL no retry fails={fails} calls={len(calls)} slept={slept}")
# QA A14: the total kept is the listing's own offer (its price), not another shop's lower total: the site shows only the former
class _P:
    def __init__(self, text): self.text = text
card = '<li class="product-card-redesigned" data-raw-price="{}"><span class="product-card-fee-value">{}</span></li>'
page = card.format("50.0", "6,00 €") + card.format("52.0", "Δωρεάν")
def bp(cents, block, cls="i2-row", seller="Shop"):  # one offer card, as the live page writes it (2026-12-28)
    return (f'<li class="i3-card {cls}" data-mid="1"><span class="i2-row__seller">{seller}</span><a data-price="{cents}"></a>'
            f'<div class="i3-card-price">{block}</div></li>')
paid = lambda total: f'<strong>x</strong><button><b>{total}</b> με μεταφορικά</button>'
page_bp = (bp(4000, paid("41,00€"), "i2-sponsor i2-sponsor__body") + bp(5000, paid("56,00€")) + bp(5200, '<button>Δωρεάν μεταφορικά</button>')
           + bp(4900, '<strong>49,00€</strong> + μεταφορικά') + f'<ul inert>{bp(5000, paid("50,10€"))}</ul>')
_h.get = lambda s, url, **kw: _P(page_bp if "bestprice" in url else page)
own = [(f(None, u, 50.0)["price"], f(None, u, 50.0)["total"]) for f, u in
       ((shipping.skroutz_offer, "https://www.skroutz.gr/s/1/x.html"), (shipping.bestprice_offer, "https://www.bestprice.gr/to/1/x.html"))]
other = shipping.bestprice_offer(None, "https://www.bestprice.gr/to/1/x.html", 80.0)["total"]  # no offer at that price: the lowest total, as before
near = shipping.bestprice_offer(None, "https://www.bestprice.gr/to/1/x.html", 50.9)["total"]  # 1.8% off: still the listing's offer, as the site's 2%
ok5 = own == [(50.0, 56.0)] * 2 and other == 52.0 and near == 56.0
print("PASS the listing's own offer" if ok5 else f"FAIL own offer {own} {other} {near}")
full = shipping.bestprice_offer(None, "https://www.bestprice.gr/item/1/x.html", 50.0)
ok6 = full == {"price": 50.0, "shipping": 6.0, "total": 56.0, "merchant": "Shop"}
print("PASS the offer card" if ok6 else f"FAIL offer card {full}")
page_bp = "<p>another layout</p>"
cache = {"x": {"total": 9.0}}
shipping.RUN_LEFT["bestprice"] = 5
done = shipping._refresh("bestprice", [{"id": "x", "url": "https://www.bestprice.gr/item/1/x.html", "price": 9.0}], cache) if shipping.FETCHERS.update(bestprice=shipping.bestprice_offer) is None else None
ok7 = done == 0 and cache == {"x": {"total": 9.0}}
print("PASS a page without cards keeps the cached total" if ok7 else f"FAIL layout change {done} {cache}")
# the shops with a published price list: free from their limit, the standard fee below it, a cheap case (bulky) unknown
rows = [{"source": s, "price": p} for s, p in (("eshop", 90.0), ("eshop", 89.99), ("plaisio", 85.0), ("plaisio", 20.0), ("skroutz", 5.0))]
shipping.own_shops("mouse", rows)
ok8 = [(r.get("shipping"), r.get("total")) for r in rows] == [(0.0, 90.0), (3.5, 93.49), (0.0, 85.0), (3.0, 23.0), (None, None)]
shipping.own_shops("case", rows)
ok8 = ok8 and rows[1]["shipping"] is None and rows[1]["total"] is None and rows[2]["shipping"] == 0
print("PASS published price lists" if ok8 else f"FAIL published price lists {rows}")
# "free delivery" read on the list page survives a run without an offers record; a record at the same price wins; an old total does not stay
import json
import tempfile
from pathlib import Path
shipping.BUDGET.update(skroutz=0, bestprice=0)
rows = [{"id": f"skroutz:{i}", "source": "skroutz", "url": "u", "price": 50.0, "shipping": f, "total": 50.0 + f} for i, f in enumerate((0.0, 0.0, 2.5))]
with tempfile.TemporaryDirectory() as d, redirect_stdout(io.StringIO()):
    Path(d, "offers.json").write_text(json.dumps({"skroutz:1": {"price": 50.0, "shipping": 2.0, "total": 52.0, "merchant": "m", "listingPrice": 50.0,
                                                                "checked": "2026-12-28T00:00:00+00:00"}}), encoding="utf-8")
    shipping.enrich(Path(d), rows, lambda l: l["id"])
ok9 = [r["shipping"] for r in rows] == [0.0, 2.0, None]
print("PASS free delivery from the list page" if ok9 else f"FAIL free delivery from the list page {rows}")
sys.exit(0 if ok and ok2 and ok3 and ok4 and ok5 and ok6 and ok7 and ok8 and ok9 else 1)
