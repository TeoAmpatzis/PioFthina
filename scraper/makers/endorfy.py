"""ENDORFY CPU coolers and cases (endorfy.com, Shopify).

Cases (Arx, Signum, Regnum, Ventum, Armis): "Maximum graphics card (GPU) length [mm] | 350" and
"Maximum CPU cooler height [mm] | 179"; sku "EY2A011". Only those two are read (the maker's fan and radiator
lists replace the shops' ones).

Catalogue: https://endorfy.com/sitemap.xml -> `sitemap_products_N.xml`, one `/en-en/products/<slug>` page (English: the language follows the visitor) per
variant ("fera-5", "fera-5-argb", "fortis-5-dual-fan"). The page has a Product JSON-LD with the part
number ("sku": "EY3A005") and a spec list of label line / value line:
  Height (including fan) [mm] | 155
  AMD CPU compatibility | AM5 | yes | AM4 | yes | … | STRX4 | no …   Intel CPU compatibility | LGA1851 | yes …
Water coolers have no such height; only the sockets are kept for them.
Matching: the part number in the shop's title ("FERA 5 (EY3A005)"), else the name without the brand.
"""

import json
import re

import specs

from categories import CATEGORIES

from .common import alnum, bare_key, fetch, model_key, page_lines, value_after

NAME = "endorfy"
BRANDS = {"cooler": {"Endorfy"}, "case": {"Endorfy"}}
ROOT = "https://endorfy.com/sitemap.xml"
PRODUCT = re.compile(r"https://endorfy\.com/products/([a-z0-9-]+)$", re.I)
COOLER_SLUG = re.compile(r"^(?:fera|fortis|spartan|navis)(?:-|$)")
CASE_SLUG = re.compile(r"^(?:arx|signum|regnum|ventum|armis|aquarius|fishtank)(?:-|$)")
CODE = re.compile(r"\bEY\d[A-Z]\d{3}\b", re.I)
NOISE = re.compile(r"\bCPU\s+COOLER\b|\bAIO\b|\bEY\d[A-Z]\d{3}\b", re.I)
SOCKET = re.compile(r"^(AM\d|FM\d|sTR\w*|STRX\d|LGA\s?(?:\d{3,4}(?:-\d)?|115X))\b(\s*\(\+\))?", re.I)


def catalogue(s) -> list[dict]:
    index = fetch(s, ROOT)
    parts = [u.replace("&amp;", "&") for u in re.findall(r"<loc>([^<]+)</loc>", index)
             if u.startswith("https://endorfy.com/sitemap_products_")]
    out = []
    for part in parts:
        for u in re.findall(r"<loc>([^<]+)</loc>", fetch(s, part)):
            m = PRODUCT.match(u)
            if m and (COOLER_SLUG.search(m.group(1)) or CASE_SLUG.search(m.group(1))):
                out.append({"url": f"https://endorfy.com/en-en/products/{m.group(1)}", "slug": m.group(1)})  # English whatever the visitor's country
    return out


def rank(product: dict, needy: dict[str, list[dict]]) -> int:
    # The page's sku is only known once it is read: a page is worth reading while its kind has unmeasured listings.
    return len(needy.get("case" if CASE_SLUG.search(product["slug"]) else "cooler", []))


def listing_parts(cat: str, l: dict) -> list[str]:
    return [c.upper() for c in CODE.findall(f"{l['title']} {l['url']}")]


def listing_key(cat: str, l: dict) -> str | None:
    if cat == "case":
        return CATEGORIES["case"].model_key(l)  # as the shops' cases are grouped (colours dropped)
    return bare_key(l["chip"], "Endorfy", NOISE)


def _case(product: dict, lines: list[str]) -> list[dict]:
    gpu = value_after(lines, r"Maximum graphics card \(GPU\) length \[mm\]")
    cooler = value_after(lines, r"Maximum CPU cooler height \[mm\]")
    key = model_key("case", f"Endorfy {product['name']}")
    if not gpu or not re.fullmatch(r"\d+(?:\.\d+)?", gpu) or not key:
        return []
    sku = str(product.get("sku") or "").upper()
    return [{
        "cat": "case",
        "name": product["name"],
        "parts": [sku] if CODE.fullmatch(sku) else [],
        "key": key,
        "gpuMaxMm": float(gpu),
        "coolerMaxMm": float(cooler) if cooler and re.fullmatch(r"\d+(?:\.\d+)?", cooler) else None,
    }]


def _sockets(lines: list[str]) -> str | None:
    """Every socket line followed by "yes" between the two compatibility headings and "Package contents"."""
    found = []
    start = next((i for i, x in enumerate(lines) if re.fullmatch(r"AMD CPU compatibility", x, re.I)), None)
    if start is None:
        return None
    for i in range(start, len(lines) - 1):
        if re.fullmatch(r"Package contents", lines[i], re.I):
            break
        m = SOCKET.match(lines[i])
        if m and re.fullmatch(r"yes\*?", lines[i + 1], re.I):
            name = re.sub(r"\s", "", m.group(1)).upper()
            found += ["LGA1150", "LGA1151", "LGA1155", "LGA1156"] if name.endswith("115X") else [name + ("+" if m.group(2) else "")]
    return specs._sockets(" ".join(found))


def parse(url: str, html: str) -> list[dict]:
    product = None
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        try:
            d = json.loads(m.group(1))
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("@type") == "Product":
            product = d
            break
    if not product or not product.get("name"):
        return []
    lines = page_lines(html)
    if CASE_SLUG.search(url.rsplit("/", 1)[-1]):
        return _case(product, lines)
    sockets = _sockets(lines)
    if not sockets:
        return []
    height = next((float(lines[i + 1]) for i, x in enumerate(lines[:-1])
                   if re.fullmatch(r"Height \(including fan\) \[mm\]", x, re.I) and re.fullmatch(r"\d+(?:\.\d+)?", lines[i + 1])), None)
    sku = str(product.get("sku") or "").upper()
    return [{
        "cat": "cooler",
        "name": product["name"],
        "parts": [sku] if CODE.fullmatch(sku) else [],
        "key": bare_key(product["name"], "Endorfy", NOISE) or alnum(product["name"]),
        "sockets": sockets,
        "heightMm": height,
    }]
