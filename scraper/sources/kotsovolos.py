"""kotsovolos.gr (laptops only): the public product sitemap lists every product page; a product page carries its data
in `__NEXT_DATA__` (`pageProps.productDetails.catalogEntryView[0]`: name, `price_EUR`, `partNumber`, manufacturer) and its
stock state in `pageProps.availabilityData.availableStatusKey`. The list pages are filled in by the browser, so each
product page is read (about 2.4 MB each, 2-3 s apart; `PAGE_BUDGET` per run, the rest keep their previous listing through
`main.keep_previous`-style caching below). Price only: no shipping, no MPN (the part number is the shop's own).
"""

import json
import re
import time
from urllib.parse import urlsplit

import http_client as http
from categories import Category
from normalize import now_iso

BASE = "https://www.kotsovolos.gr"
SITEMAP = "https://assets.kotsovolos.gr/feeds/productSiteMap.xml"
NEXT_DATA = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)
SOLD_OUT = ("EXHAUSTED", "UNAVAILABLE", "OUT_OF_STOCK", "NOT_AVAILABLE")
PAGE_BUDGET = 260
PAUSE = (2.0, 3.0)


def _image_url(value) -> str | None:
    """The product photo (`thumbnail`), only from the shop's asset host over https: it is downloaded later by the photo job."""
    try:
        url = urlsplit(value) if isinstance(value, str) else None
    except ValueError:
        return None
    return value if url and url.scheme == "https" and url.netloc == "asset.productmarketingcloud.com" else None


def product_urls(sitemap: str, prefixes: tuple[str, ...]) -> list[str]:
    urls = re.findall(r"<loc>([^<]+)</loc>", sitemap)
    return [u for u in urls if any(u.startswith(f"{BASE}/{p}/") for p in prefixes)]


def parse(html: str, url: str, cat: Category, scraped_at: str):
    """One product page -> a listing, or None (not for sale now, no price, no name)."""
    m = NEXT_DATA.search(html)
    if not m:
        return None
    props = json.loads(m.group(1)).get("props", {}).get("pageProps", {})
    entries = (props.get("productDetails") or {}).get("catalogEntryView") or []
    if not entries:
        return None
    e = entries[0]
    status = ((props.get("availabilityData") or {}).get("availableStatusKey") or "").upper()
    if any(s in status for s in SOLD_OUT):
        return None
    try:
        price = float(e["price_EUR"])
    except (KeyError, TypeError, ValueError):
        return None
    name = re.sub(r"\s+", " ", e.get("name") or "").strip()
    maker = (e.get("manufacturer") or "").strip()
    if not name or price <= 0:
        return None
    title = name if maker.lower() in name.lower() else f"{maker} {name}".strip()
    listing = cat.make_listing(source="kotsovolos", native_id=str(e.get("partNumber") or url.rsplit("/", 1)[-1].split("-")[0]),
                               title=title, url=url, price=price, shop_count=None, scraped_at=scraped_at, specs="")
    if listing and (image := _image_url(e.get("thumbnail"))):
        listing.image = image
    return listing


def fetch(cat: Category) -> list:
    if not cat.kotsovolos_paths:
        return []
    s = http.session()
    r = http.get(s, SITEMAP)
    r.raise_for_status()
    urls = product_urls(r.text, cat.kotsovolos_paths)
    if not urls:
        raise RuntimeError("kotsovolos: no product URLs in the sitemap (layout changed?)")
    scraped_at, out, failed = now_iso(), [], 0
    for i, url in enumerate(urls[:PAGE_BUDGET]):
        if i:
            http.polite_sleep(*PAUSE)
        try:
            page = http.get(s, url)
            page.raise_for_status()
        except Exception as ex:  # one bad page must not lose the rest; too many bad pages is a failed read
            failed += 1
            print(f"  kotsovolos {url.rsplit('/', 1)[-1]}: {str(ex)[:80]}")
            if failed >= 8:
                raise RuntimeError("kotsovolos: 8 product pages failed")
            continue
        listing = parse(page.text, url, cat, scraped_at)
        if listing:
            out.append(listing)
    print(f"  kotsovolos {cat.name}: {len(out)} for sale of {len(urls)} pages")
    return out
