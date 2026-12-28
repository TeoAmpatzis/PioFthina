"""Best total price per listing: item price + cheapest shipping, VAT included (Greek retail
prices always include 24% VAT, so nothing is added for VAT).

Listing cards only show the lowest item price, so for aggregators the total needs one extra
request per product:
  Skroutz:   /s/<sku>/shops_list?order_by=final_price — every shop's price and cheapest delivery
             fee ("Δωρεάν" / "2,50 € σε Skroutz Point"), shop name in `.merchant-logo img[alt]`.
  BestPrice: the product page — one `li.i3-card[data-mid]` per offer: price in `data-price` (cents),
             total with delivery in `.i3-card-price button b`, "Δωρεάν μεταφορικά" or "+ μεταφορικά"
             (not stated), shop in `.i2-row__seller`; sponsored cards are not offers.
  e-shop.gr, Plaisio: one shop each, so its published delivery prices are used (OWN_SHOPS), without any request.

That is thousands of requests, so results are cached in public/data/<cat>/offers.json and each run
refreshes a budget per site: the cheapest listing per model and site, most-listed models first,
missing/stale/price-changed entries before fresh ones. Everything else keeps its cached total.
"""

import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

from selectolax.parser import HTMLParser

import http_client as http
from normalize import now_iso

# Product pages per site, per category, per run: 8 categories × 60 ≈ 480 per site (~20 min, both
# sites in parallel), which keeps a whole run under the workflow's 60-minute limit. Four runs a day
# refresh the most-listed models daily; the long tail of cases/fans/coolers/boards fills in over days.
BUDGET = {"skroutz": 60, "bestprice": 60}
# Seconds between two item pages of a source (PAUSE below, tuned by trial runs). The per-run page allowance of BestPrice is RUN_LEFT.
# One allowance for the whole run, shared by every category (categories start in a rotating order), so the breaker never trips.
RUN_LEFT = {"bestprice": 150}  # per run of shipping.yml, which does nothing else (the list jobs take no shipping pages: --no-shipping); main.py rotates the categories per run so the first ones don't take all of it
PAUSE = {"skroutz": (1.2, 2.5), "bestprice": (3.0, 5.0)}
SHIPPING_WAITS = ()  # no retry: a blocked item page stayed blocked through 15 s and 45 s retries in every run (2026-12-07), and each retry cost ~65 s; the page is tried again next run
MAX_AGE = timedelta(hours=36)
PRICE_DRIFT = 0.01  # a cached total is reused while the listing price has moved less than 1%
# (free from, standard fee below that, shop name), as each shop publishes them (read 2026-12-28): e-shop.gr outside remote areas
# (3 € and the 0.50 € it adds to every order),
# Plaisio inside its own delivery network. Both charge more for bulky orders, so a case below the limit stays unknown.
OWN_SHOPS = {"eshop": (90.0, 3.5, "e-shop.gr"), "plaisio": (85.0, 3.0, None)}
SAME_OFFER = 0.02  # the site's margin for "this total belongs to the listed price" (src/lib/data.ts)


def _best(offers: list[dict], price: float) -> dict | None:
    """The lowest total among the offers at the listing's own price (within SAME_OFFER); without one, the lowest total of all. The site shows a
    total only for the offer whose price it lists (data.ownTotal), so another shop's lower total was thrown away (QA A14)."""
    own = [o for o in offers if abs(o["price"] - price) <= SAME_OFFER * price]
    return min(own or offers, key=lambda o: o["total"], default=None)


def skroutz_offer(s, url: str, listed: float) -> dict | None:
    sku = re.search(r"/s/(\d+)/", url)
    if not sku:
        return None
    r = http.get(
        s,
        f"https://www.skroutz.gr/s/{sku.group(1)}/shops_list?order_by=final_price",
        headers={"Turbo-Frame": "shops-list-frame"},
    )
    offers = []
    for card in HTMLParser(r.text).css("li.product-card-redesigned"):
        fee_el = card.css_first(".product-card-fee-value")
        try:
            price = float(card.attributes.get("data-raw-price") or 0)
        except ValueError:
            continue
        if not price or not fee_el:
            continue
        fee_text = fee_el.text()
        fee = 0.0 if "Δωρεάν" in fee_text else http.parse_price(fee_text)
        if fee is None:
            continue
        logo = card.css_first(".merchant-logo img")
        offer = {"price": price, "shipping": fee, "total": round(price + fee, 2),
                 "merchant": logo.attributes.get("alt") if logo else None}
        offers.append(offer)
    return _best(offers, listed)


def bestprice_offer(s, url: str, listed: float) -> dict | None:
    r = http.get(s, url, scope="bestprice-shipping", waits=SHIPPING_WAITS)
    page = HTMLParser(r.text)
    for hidden in page.css("[inert], [data-other]"):
        hidden.decompose()
    cards = [c for c in page.css("li.i3-card[data-mid]") if "i2-sponsor" not in c.attributes["class"]]
    if not cards:  # a changed layout: keep the cached total and show in the log, never store "no shipping"
        raise ValueError("no offer cards on the page")
    offers = []
    for c in cards:
        cents, block = c.css_first("[data-price]"), c.css_first(".i3-card-price")
        cents = cents.attributes.get("data-price") if cents else None
        if not (cents and cents.isdigit() and block):
            continue
        price = int(cents) / 100
        bold = block.css_first("button b")
        total = price if "Δωρεάν μεταφορικά" in block.text() else http.parse_price(bold.text()) if bold else None
        if total is None:  # "+ μεταφορικά": the shop does not say how much
            continue
        seller = c.css_first(".i2-row__seller")
        offers.append({"price": price, "shipping": round(total - price, 2), "total": total,
                       "merchant": seller.text(strip=True) if seller else None})
    return _best(offers, listed)


FETCHERS = {"skroutz": skroutz_offer, "bestprice": bestprice_offer}


def own_shops(category: str, listings: list[dict]) -> None:
    """Shipping of the shops that publish one price list: every category, no request."""
    for l in listings:
        if l["source"] not in OWN_SHOPS:
            continue
        free_from, fee, l["merchant"] = OWN_SHOPS[l["source"]]
        l["shipping"] = 0.0 if l["price"] >= free_from else None if category == "case" else fee
        l["total"] = None if l["shipping"] is None else round(l["price"] + l["shipping"], 2)


def _fresh(entry: dict | None, listing: dict, now: datetime) -> bool:
    if not entry:
        return False
    checked = datetime.fromisoformat(entry["checked"])
    moved = abs(listing["price"] - entry["listingPrice"]) > PRICE_DRIFT * entry["listingPrice"]
    return now - checked < MAX_AGE and not moved


def _usable(entry: dict | None, listing: dict) -> bool:
    """A cached total still describes this listing (price hasn't moved)."""
    return bool(entry) and abs(listing["price"] - entry["listingPrice"]) <= PRICE_DRIFT * entry["listingPrice"]


def _refresh(source: str, todo: list[dict], cache: dict) -> int:
    s = http.session()
    done = 0
    for i, l in enumerate(todo):
        if i:
            http.polite_sleep(*PAUSE[source])
        if source in RUN_LEFT:
            if RUN_LEFT[source] <= 0:
                break
            RUN_LEFT[source] -= 1
        try:
            offer = FETCHERS[source](s, l["url"], l["price"])
        except http.CircuitOpen as e:  # the source is down: the rest waits for the next run
            print(f"  shipping {source}: {e}, stopping")
            break
        except Exception as e:
            print(f"  shipping {source}: {type(e).__name__}: {str(e)[:100]} ({l['url'][:70]})")
            continue
        cache[l["id"]] = {**(offer or {"total": None}), "listingPrice": l["price"], "checked": now_iso()}
        done += 1
    return done


def enrich(out_dir: Path, listings: list[dict], model_key) -> None:
    """Refresh a budget of best-total offers, then set `shipping`, `total`, `merchant` on every listing."""
    path = out_dir / "offers.json"
    try:
        cache = json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        cache = {}
    now = datetime.now(timezone.utc)

    models: dict[str, list[dict]] = {}
    for l in listings:
        models.setdefault(model_key(l), []).append(l)
    todo: dict[str, list[dict]] = {src: [] for src in FETCHERS}
    stale: dict[str, list[dict]] = {src: [] for src in FETCHERS}
    for ls in sorted(models.values(), key=len, reverse=True):  # most-listed models first
        for src in FETCHERS:
            mine = [l for l in ls if l["source"] == src and "/to/" not in l["url"]]  # a /to/ link leaves for the shop: no offer page
            if not mine:
                continue
            cheapest = min(mine, key=lambda l: l["price"])
            entry = cache.get(cheapest["id"])
            if not entry:
                todo[src].append(cheapest)
            elif not _fresh(entry, cheapest, now):
                stale[src].append(cheapest)
    stale = {src: sorted(v, key=lambda l: cache[l["id"]]["checked"]) for src, v in stale.items()}
    batches = {src: (todo[src] + stale[src])[: min(BUDGET[src], RUN_LEFT.get(src, BUDGET[src]))] for src in FETCHERS}
    with ThreadPoolExecutor(max_workers=len(FETCHERS)) as pool:
        futures = {src: pool.submit(_refresh, src, batch, cache) for src, batch in batches.items() if batch}
        for src, f in futures.items():
            print(f"  shipping {src}: refreshed {f.result()}/{len(batches[src])} "
                  f"(missing {len(todo[src])}, stale {len(stale[src])})")

    live = {l["id"] for l in listings}
    cache = {k: v for k, v in cache.items() if k in live}  # forget delisted products
    path.write_text(json.dumps(cache, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    for l in listings:
        entry = cache.get(l["id"])
        # The list page itself said "free delivery" at this price (sources/skroutz.py): kept until the offers page says more.
        free = l["source"] == "skroutz" and l.get("shipping") == 0 and l.get("total") == l["price"]
        l["shipping"], l["total"], l["merchant"] = (0.0, l["price"], None) if free else (None, None, None)
        if _usable(entry, l) and entry.get("total") is not None:
            l["shipping"], l["total"], l["merchant"] = entry["shipping"], entry["total"], entry["merchant"]
