"""powerpc.gr: a small WooCommerce shop (about 970 products, mostly not PC parts), read through its public Store API
(`/wp-json/wc/store/v1/products?per_page=100&page=N`, 10 requests for the whole shop). Prices are integers in the
currency's minor unit (`prices.currency_minor_unit`, 2 for EUR: "2421" = 24,21 €). Price only: no part number, no shipping.
The whole shop is read once per run and every category takes its slice by WooCommerce category slug
(`Category.powerpc_slugs`). Used and refurbished stock (titles with "used", "Refurbished", "Grade A/B") is left out: the site lists new products.
"""

import html
import re
import threading

import http_client as http
from categories import Category
from normalize import now_iso

BASE = "https://powerpc.gr"
API = f"{BASE}/wp-json/wc/store/v1/products"
PER_PAGE = 100
MAX_PAGES = 30
NOT_NEW = re.compile(r"\b(?:used|refurbished|grade\s*[a-c])\b", re.I)

# The mouse slug also holds keyboards, keyboard+mouse sets and stickers: only a title that is a mouse (and not a set) stays.
ACCEPT = {"mouse": (re.compile(r"ποντίκι|ποντικι|\bmouse\b|gaming\s+ποντ", re.I), re.compile(r"πληκτρολ|keyboard|\bset\b|σετ|αυτοκόλλητ", re.I))}

_lock = threading.Lock()
_cache: list[dict] | None = None


def price_of(prices: dict) -> float | None:
    """'2421' with currency_minor_unit 2 -> 24.21 (the unit is read, never assumed)."""
    try:
        return int(prices["price"]) / 10 ** int(prices.get("currency_minor_unit", 2))
    except (KeyError, TypeError, ValueError):
        return None


def _shop() -> list[dict]:
    """Every product of the shop, fetched once per process."""
    global _cache
    with _lock:
        if _cache is None:
            s = http.session()
            rows: list[dict] = []
            for page in range(1, MAX_PAGES + 1):
                if page > 1:
                    http.polite_sleep()
                r = http.get(s, f"{API}?per_page={PER_PAGE}&page={page}")
                r.raise_for_status()
                got = r.json()
                rows += got
                total_pages = int(r.headers.get("x-wp-totalpages") or 0)
                print(f"  powerpc shop page {page}/{total_pages or '?'}: {len(got)} products")
                if not got or page >= (total_pages or page):
                    break
            _cache = rows
        return _cache


def parse(products: list[dict], cat: Category, scraped_at: str) -> list:
    out = []
    for p in products:
        if not (p.get("is_in_stock") and p.get("is_purchasable")):
            continue
        slugs = {c.get("slug") for c in p.get("categories", [])}
        if not slugs & set(cat.powerpc_slugs) or "refurbished-laptops" in slugs:  # a refurbished laptop's title does not always say so
            continue
        title = re.sub(r"\s+", " ", html.unescape(p.get("name") or "")).strip()
        price = price_of(p.get("prices") or {})
        if not title or not price or NOT_NEW.search(title):
            continue
        want, reject = ACCEPT.get(cat.name, (None, None))
        if want and (not want.search(title) or reject.search(title)):
            continue
        listing = cat.make_listing(source="powerpc", native_id=str(p["id"]), title=title, url=p.get("permalink") or "",
                                   price=price, shop_count=None, scraped_at=scraped_at, specs="")
        if listing:
            images = p.get("images") or []
            if images and images[0].get("src"):
                listing.image = images[0]["src"]
            out.append(listing)
    return out


def fetch(cat: Category) -> list:
    if not cat.powerpc_slugs:
        return []
    listings = parse(_shop(), cat, now_iso())
    print(f"  powerpc {cat.name}: {len(listings)} listings")
    return listings
