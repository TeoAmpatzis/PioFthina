"""BE QUIET! CPU coolers (bequiet.com, Shopify).

Catalogue: https://www.bequiet.com/sitemap.xml -> `sitemap_products_N.xml` (the language folders are skipped),
one `/en-eur/products/<slug>` page per product (the English one: the page language follows the visitor) ("dark-rock-pro-6"). The page has a Product JSON-LD with the part
number ("sku": "BK048") and a spec list of label line / value line:
  Overall dimensions without mounting material (L x W x H), (mm) | 147 x 140 x 169
  Socket compatibility Intel | 1851 / 1700 / 1200 / 1150 / 1151 / 1155
  Socket compatibility AMD   | AM5 / AM4
Air coolers are in the collection "Air Coolers" (breadcrumb); for water coolers the dimensions are the
radiator's, so only the sockets are kept.
Matching: the part number in the shop's title ("Dark Rock 5 BK035", "… LOOP 360MM BW025"), else the
name without the brand and the shops' extra words, letters and digits only.
"""

import json
import re

import specs

from .common import alnum, bare_key, dimensions, fetch, page_lines, value_after

NAME = "bequiet"
BRANDS = {"cooler": {"Be Quiet"}}
ROOT = "https://www.bequiet.com/sitemap.xml"
PRODUCT = re.compile(r"https://www\.bequiet\.com/products/([a-z0-9-]+)$", re.I)
COOLER_SLUG = re.compile(r"(?:^|-)(?:rock|loop)(?:-|$)")
CODE = re.compile(r"\bB[A-Z]\d{3}\b", re.I)
# The shops write "CPU HYDRO COOLER SILENT LOOP 360MM", "… PROCESSOR ALL-IN-ONE", "… 160W".
NOISE = re.compile(r"\bCPU\s+HYDRO\s+COOLER\b|\bPROCESSOR\b|\bALL[- ]IN[- ]ONE\b|\bAIO\b|\bCPU\s+COOLER\b|\bB[A-Z]\d{3}\b", re.I)


def catalogue(s) -> list[dict]:
    index = fetch(s, ROOT)
    parts = [u.replace("&amp;", "&") for u in re.findall(r"<loc>([^<]+)</loc>", index)
             if u.startswith("https://www.bequiet.com/sitemap_products_")]
    out = []
    for part in parts:
        for u in re.findall(r"<loc>([^<]+)</loc>", fetch(s, part)):
            m = PRODUCT.match(u)
            if m and COOLER_SLUG.search(m.group(1)):
                out.append({"url": f"https://www.bequiet.com/en-eur/products/{m.group(1)}", "slug": m.group(1)})  # English whatever the visitor's country
    return out


def rank(product: dict, needy: dict[str, list[dict]]) -> int:
    return len(needy.get("cooler", []))  # the page's sku is only known once it is read


def listing_parts(cat: str, l: dict) -> list[str]:
    return [c.upper() for c in CODE.findall(f"{l['title']} {l['url']}")]


def listing_key(cat: str, l: dict) -> str | None:
    return bare_key(l["chip"], "Be Quiet", NOISE)


def _product(html: str) -> dict | None:
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        try:
            d = json.loads(m.group(1))
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("@type") == "Product":
            return d
    return None


def parse(url: str, html: str) -> list[dict]:
    product = _product(html)
    if not product or not product.get("name"):
        return []
    lines = page_lines(html)
    sockets = specs._sockets(f"{value_after(lines, r'Socket compatibility Intel') or ''} / {value_after(lines, r'Socket compatibility AMD') or ''}")
    if not sockets:
        return []
    dims = dimensions(value_after(lines, r"Overall dimensions.*\(L x W x H\).*"))
    air = '"name": "Air Coolers"' in html and len(dims) == 3
    sku = str(product.get("sku") or "").upper()
    return [{
        "cat": "cooler",
        "name": product["name"],
        "parts": [sku] if CODE.fullmatch(sku) else [],
        "key": bare_key(product["name"], "Be Quiet", NOISE) or alnum(product["name"]),
        "sockets": sockets,
        "heightMm": dims[2] if air else None,
    }]
