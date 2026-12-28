"""PSU title + URL slug (+ Skroutz spec line) -> wattage / efficiency / modularity / form factor.

Like RAM, models are specs across vendors ("850W Gold" ATX), so the site answers
"cheapest 850W Gold PSU". Titles without a wattage are dropped.

BestPrice: "Corsair RM850x 2024 850W Τροφοδοτικό Υπολογιστή ATX 3.1 80 PLUS Gold" (no modularity).
Skroutz:   "Corsair SF750 750W Full Modular 80 Plus Platinum", specs "Τύπος:ATX / SFX, ...";
family cards omit the wattage from the title but the slug has it ("...-850W-Mayro-Trofodotiko-...").
"""

import re

from models import PsuListing

# No leading \b: the wattage can be glued to a model prefix ("Aorus P850W").
# e-shop.gr also writes "1000WATT", "650 WATT" and "650W12CM".
WATTS = re.compile(r"(?<![\d.])(\d{3,4})\s*(?:WATTS?|W)(?![A-Za-z])", re.I)
# A tier named without "80 PLUS" ("SMART BM3 BRONZE 850W", "ION GOLD 3", "…, TITANIUM").
BARE_TIER = re.compile(r"\b(Titanium|Platinum|Gold|Silver|Bronze)\b", re.I)
SLUG_WATTS = re.compile(r"-(\d{3,4})W-", re.I)
# 80 PLUS and Cybenetics tiers are folded into one scale; "Standard"/"White" = base 80 PLUS.
EFFICIENCY = re.compile(r"\b(?:80\s*\+|80\s*Plus|Cybenetics)\s*(Titanium|Platinum|Gold|Silver|Bronze|Diamond|Standard|White)?", re.I)
MODULAR = [
    (re.compile(r"\bFull[\s-]*Modular\b", re.I), "Full"),
    (re.compile(r"\bSemi[\s-]*Modular\b", re.I), "Semi"),
    (re.compile(r"\b(Full[\s-]*Wired|Non[\s-]*Modular)\b", re.I), "Non"),
]
# No \b: it misses a token glued to a number ("LC300SFX").
FORM = [
    (re.compile(r"(?<![A-Za-z])SFX(-L)?(?![A-Za-z])", re.I), "SFX"),
    (re.compile(r"(?<![A-Za-z])TFX(?![A-Za-z])", re.I), "TFX"),
    (re.compile(r"(?<![A-Za-z])Flex(?![A-Za-z])", re.I), "Flex"),
]
# Series whose size the maker states; beats what a shop writes. Checked 2026-12-27: Lian Li, FSP, 1stPlayer and
# LC-Power on the maker's page; Corsair, Seasonic, Asus, XPG and Fractal from a search limited to the maker's domain
# (snippets only; the Corsair, Seasonic and Asus pages refused the browser).
MAKER_FORM = [
    (re.compile(r"\bCorsair SF(750|850|1000)(?![\dL])", re.I), "SFX"),
    (re.compile(r"\bLian Li SP ?\d{3,4}", re.I), "SFX"),
    (re.compile(r"\bLian Li (Edge\b|EG ?\d{4})", re.I), "ATX"),
    (re.compile(r"\bSeasonic Focus S[GP]X\b", re.I), "SFX"),
    (re.compile(r"\bROG Loki\b", re.I), "SFX"),
    (re.compile(r"\bDagger Pro\b", re.I), "SFX"),
    (re.compile(r"\b1stPlayer\b.*\bPS-750AR\b", re.I), "ATX"),
    (re.compile(r"\b1stPlayer ACK\b(?=.*\b850W\b)(?=.*\bGold\b)", re.I), "ATX"),
    (re.compile(r"\bLC-Power LC700SI\b", re.I), "ATX"),
    (re.compile(r"\bXPG Pylon 750W\b", re.I), "ATX"),
    (re.compile(r"\bFractal Design Anode 650W\b", re.I), "ATX"),
]


def form_of(title: str, url: str, specs: str) -> str:
    def token(text):
        return next((v for pattern, v in FORM if pattern.search(text)), None)
    maker = next((v for pattern, v in MAKER_FORM if pattern.search(title)), None)
    return maker or token(f"{title} {url.replace('-', ' ')}") or token(specs) or "ATX"


# ATX 3.x with its minor version ("ATX 3.1", "ATX3.0", URL "atx 3 0" / BestPrice's "atch 3 1"); the
# version digit is required so "ATX 300W" never matches.
ATX3 = re.compile(r"\bAT(?:X|CH)\s?3[.\s]\d\b", re.I)
EXCLUDE = re.compile(r"καλώδι|\bcable|extension|adapter|αντάπτορ|tester|bracket|βάση|sleeved|^Power\s+Supply\b", re.I)  # last: bare "Power Supply …" names no maker (HP/Dell replacement units, "Power Supply 700W")
# Two supplies in one box ("SET PCI-E SMART 1600W + ATX SILENTLINE 350W"): neither wattage is the product's.
TWO_SUPPLIES = re.compile(r"\d{3,4}\s*W(?:ATTS?)?\s*\+[^+]*?(?<!\d)\d{3,4}\s*W(?:ATTS?)?(?![A-Za-z])", re.I)
MIN_WATTS, MAX_WATTS = 150, 3000

VENDORS = [
    "be quiet!", "Corsair", "Seasonic", "Cooler Master", "Thermaltake", "MSI", "Asus", "Gigabyte", "NZXT",
    "Lian Li", "Fractal Design", "FSP Fortron", "FSP", "Super Flower", "SilverStone", "Montech", "Deepcool",
    "Chieftec", "Enermax", "Cougar", "Sharkoon", "Xilence", "Aerocool", "Endorfy", "Kolink", "LC-Power",
    "Mars Gaming", "Turbo-X", "White Shark", "Thermalright", "Adata", "XPG", "Powertech", "Gamemax",
    "1stPlayer", "Antec", "EVGA", "Phanteks", "Arctic", "Inter-Tech", "Zalman", "Nox", "Tacens", "Akyga", "Power On", "1stCOOL",
]
VENDOR_ALIASES = {
    "bequiet": "be quiet!", "be quiet": "be quiet!", "fsp fortron": "FSP", "fsp/fortron": "FSP",
    "coolermaster": "Cooler Master", "cm": "Cooler Master", "asrock": "ASRock", "pccooler": "PCCooler",
}


def vendor_of(title: str) -> str:
    low = title.lower()
    for alias, v in VENDOR_ALIASES.items():
        if low.startswith(alias + " "):
            return v
    for v in VENDORS:
        if low.startswith(v.lower() + " "):
            return v
    first = title.split(" ", 1)[0]
    return first if re.match(r"[A-Za-z]", first) else "Other"


def make_listing(
    *, source: str, native_id: str, title: str, url: str, price: float,
    shop_count: int | None, scraped_at: str, specs: str = "",
) -> PsuListing | None:
    title = re.sub(r"\s+", " ", title).strip()
    if EXCLUDE.search(title) or TWO_SUPPLIES.search(title) or price <= 0:
        return None
    w = WATTS.search(title) or SLUG_WATTS.search(url)
    if not w or not MIN_WATTS <= int(w.group(1)) <= MAX_WATTS:
        return None
    watts = int(w.group(1))

    text = f"{title} {url.replace('-', ' ')} {specs}"
    eff_m = EFFICIENCY.search(text)
    bare_m = BARE_TIER.search(title)
    if eff_m and eff_m.group(1):
        tier = eff_m.group(1).capitalize()
    elif bare_m:  # "80+ RATING … GOLD", or no "80 PLUS" at all
        tier = bare_m.group(1).capitalize()
    else:
        tier = "Standard" if eff_m else None
    efficiency = "Standard" if tier == "White" else tier  # None = no certification
    modular = next((v for pattern, v in MODULAR if pattern.search(text)), None)
    form = form_of(title, url, specs)
    # "ATX 3.1" / "ATX3.0" in a title, "…-atx-3-0-…" / "…-atch-3-1-…" in a BestPrice URL (its own Form
    # Factor field). Plain "ATX" says nothing about the version: None, never False.
    atx3 = True if ATX3.search(text) else None

    # BestPrice appends the category name ("Τροφοδοτικό Υπολογιστή ATX 3.1 80 PLUS Gold").
    title = re.sub(r"\s*Τροφοδοτικό Υπολογιστή.*$", "", title, flags=re.I)
    return PsuListing(
        id=f"{source}:{native_id}",
        source=source,
        title=title,
        url=url,
        price=round(price, 2),
        shopCount=shop_count,
        brand=vendor_of(title),
        chip=f"{watts}W" + (f" {efficiency}" if efficiency else ""),
        watts=watts,
        efficiency=efficiency,
        modular=modular,
        formFactor=form,
        scrapedAt=scraped_at,
        atx3=atx3,
    )
