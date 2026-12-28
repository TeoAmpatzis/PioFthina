"""plaisio.gr: a retailer; its list pages (`/list/<category path>?page=N`, 12 products a page) are rendered by Next.js
and carry the whole product objects in the `self.__next_f.push` payload (RSC): name, price (VAT included), mpn,
brand, image, `obtainability` (["online", "stores"] = can be ordered online). Price only: no shipping, no spec pages.
The objects are read whole with a JSON decoder, never with a regex on single fields. A page that yields fewer objects
than the page's own `total_num_results` implies, and a product-less first page, are logged and counted as a failed
read by the caller (an empty list raises), so a layout change is not mistaken for an empty category.
"""

import json
import math
import re

import http_client as http
import normalize_cooling
import normalize_mouse
from categories import Category
from normalize import now_iso

BASE = "https://www.plaisio.gr"
PAGE_SIZE = 12
MAX_PAGES = 80
CHUNK = re.compile(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)')
PRODUCT = re.compile(r'\{"id":"(\d+)",(?:"key":"\d+",)?"url":"https://www\.plaisio\.gr/')
TOTAL = re.compile(r'"total_num_results":(\d+)')
_decoder = json.JSONDecoder()


def payload(html: str) -> str:
    """The page's RSC payload as one string."""
    return "".join(json.loads('"' + c + '"') for c in CHUNK.findall(html))


def products(data: str) -> dict[str, dict]:
    """Every whole product object of a payload, by id."""
    out: dict[str, dict] = {}
    for m in PRODUCT.finditer(data):
        try:
            obj, _ = _decoder.raw_decode(data, m.start())
        except ValueError:
            continue
        out[obj["id"]] = obj
    return out


PARENS = re.compile(r"\s*\(([^()]*)\)\s*$")


def split_title(cat: Category, title: str) -> tuple[str, str]:
    """(title, specs) for the shared normalizer. Boards read "Gigabyte Motherboard B650 EAGLE (B650/AM5/DDR5)": the
    word "Motherboard" would cut the name (BestPrice's spec tail) and the bracket is chipset/socket/memory, so it moves to specs."""
    if cat.name != "mobo":
        return title, ""
    m = PARENS.search(title)
    head = re.sub(r"\s+Motherboard\b", " ", PARENS.sub("", title))
    spec = m.group(1) if m else ""
    ddr = re.search(r"DDR([45])", spec)
    sock = re.search(r"/(\d{3,4})/", spec)
    return re.sub(r"\s+", " ", head).strip(), " ".join(filter(None, [f"Τύπος Μνήμης: DDR{ddr.group(1)}" if ddr else "", f"LGA{sock.group(1)}" if sock else "", spec.replace("/", " ")]))


# Case fans and coolers, and mice and mouse pads, reach both categories of their pair: the title decides which one.
COOLER_WORD = re.compile(r"\b(?:cooler(?!\s*master)|liquid|hydro|water|aio)\b", re.I)
PAD_WORD = re.compile(r"mouse\s*pad|mousepad|mat\s*pad|desk\s*mat", re.I)
FAN_WORD = re.compile(r"\bfans?\b|\bwings\b", re.I)
# The type right after the maker ("Fazn Fan 120mm", "Lian Li UNI FAN TL - LCD FLEX"): a fan even when it names no model or size.
FAN_FIRST = re.compile(r"^\S+\s+(?:Li\s+UNI\s+)?(?:Case\s+)?Fan\b", re.I)
MOUSE_WORD = re.compile(r"\bmouse\b|\bwireless\b(?!\s+charg)", re.I)  # "Razer Naga V3 Pro Wireless"


def elsewhere(cat: str, title: str) -> bool:
    """Whether the title is clearly the other category's product (for a PSU: a case sold with one).
    A title that does not say stays in both."""
    if cat == "fan":
        return bool(COOLER_WORD.search(title))
    if cat == "cooler":  # a bare size is not enough ("Peerless Assassin 120" is a cooler): the title must say fan
        return bool(FAN_WORD.search(title)) and not COOLER_WORD.search(title) and (FAN_FIRST.search(title) is not None or normalize_cooling.make_fan_listing(
            source="plaisio", native_id="", title=title, url="", price=1.0, shop_count=None, scraped_at="") is not None)
    if cat == "mouse":
        return bool(PAD_WORD.search(title))
    if cat == "mousepad":
        return bool(MOUSE_WORD.search(title)) and not PAD_WORD.search(title) and normalize_mouse.rejection_reason(title) is None
    return cat == "psu" and bool(re.search(r"\btower\b", title, re.I))


def listing_of(p: dict, cat: Category, scraped_at: str):
    """One product object -> a listing, or None (hidden price, not orderable online, no title)."""
    price = p.get("price")
    if not isinstance(price, (int, float)) or price <= 0 or p.get("productHidePrice"):
        return None
    if "online" not in (p.get("obtainability") or []):
        return None
    title = re.sub(r"\s+", " ", p.get("name") or p.get("productName") or "").strip()
    if not title or not p.get("slug") or elsewhere(cat.name, title):
        return None
    url = f"{BASE}/product{p.get('primaryCategoryPath', '')}/{p['slug']}"
    title, specs = split_title(cat, title)
    listing = cat.make_listing(source="plaisio", native_id=p["id"], title=title, url=url, price=float(price),
                               shop_count=None, scraped_at=scraped_at, specs=specs)
    if listing and p.get("image_url"):
        listing.image = p["image_url"]
    return listing


def fetch(cat: Category) -> list:
    if not cat.plaisio_paths:
        return []
    s = http.session()
    scraped_at = now_iso()
    seen: dict = {}
    for path in cat.plaisio_paths:
        ids: set[str] = set()
        total = None
        for page in range(1, MAX_PAGES + 1):
            if page > 1 or ids:
                http.polite_sleep()
            r = http.get(s, f"{BASE}/list/{path}?page={page}")
            r.raise_for_status()
            http.dump(f"plaisio_{cat.name}_{path.split('/')[-1]}_p{page}.html", r.text)
            data = payload(r.text)
            found = products(data)
            if total is None:
                m = TOTAL.search(data)
                total = int(m.group(1)) if m else None
            new = set(found) - ids
            ids |= set(found)
            for pid in new:
                listing = listing_of(found[pid], cat, scraped_at)
                if listing:
                    seen.setdefault(listing.id, listing)
            print(f"  plaisio {cat.name} {path.split('/')[-1]} page {page}: {len(found)} products, {len(new)} new, total {total}")
            if not new or (total is not None and page >= math.ceil(total / PAGE_SIZE)):
                break
        if not ids:
            raise RuntimeError(f"plaisio {path}: no product objects found (layout changed?)")
        if total and len(ids) < total * 0.9:
            raise RuntimeError(f"plaisio {path}: read {len(ids)} of {total} products")
    return list(seen.values())
