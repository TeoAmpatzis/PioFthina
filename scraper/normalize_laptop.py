"""Laptop list observations and identity. No I/O; a specification no title states stays None.

Identity (docs/laptops/LAPTOPS_DESIGN.md section 4): one model = one exact configuration. The tuple is
brand + family + CPU + RAM + SSD + dedicated GPU (+ the screen size only when two titles of one tuple disagree on it).
The part number is joining evidence, never the key: a listing whose tuple is incomplete (or lacks the GPU a twin states)
joins a model only through a part number that no stated value contradicts; where two listings state different values under
one part number, the number is a family code and each tuple stands (measured 2026-12-06: Lenovo "16IAX10H"). A listing with an
incomplete tuple and no part number is `no-identity` (unknown never bridges). OS, layout and colour are specs.
"""
import html
import json
import math
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

import names
from models import LaptopListing

BRANDS = (
    "Apple", "Acer", "Asus", "Dell", "HP", "Lenovo", "MSI", "Gigabyte", "Aorus", "Samsung", "Huawei", "Honor", "Microsoft",
    "Razer", "LG", "Dynabook", "Toshiba", "Xiaomi", "Alienware", "Medion", "Fujitsu", "Chuwi", "Realme", "Infinix", "Teclast",
    "Hyundai", "Vaio", "Panasonic", "Acer Predator", "Framework", "Tuxedo", "Schenker", "Clevo", "Sager", "Gateway", "Thomson",
    "Axioo", "Hometech", "Primux", "Dream Machines", "NTT System", "Energizer", "GPD", "GEEKOM", "Tecno", "Tesla", "Maxcom", "Pixel Genius", "NinKear", "Jumper", "Blackview", "Vulcan", "Maibenben", "Mechrevo", "Colorful", "Machenike",
)
BRAND_NAMES = {b.casefold(): b for b in BRANDS}
BRAND_NAMES.update({"hewlett packard": "HP", "hewlett-packard": "HP", "microsoft surface": "Microsoft", "surface": "Microsoft",
                    "macbook": "Apple", "thinkpad": "Lenovo", "ideapad": "Lenovo", "zenbook": "Asus", "vivobook": "Asus",
                    "predator": "Acer", "nitro": "Acer", "aspire": "Acer", "swift": "Acer", "tuf": "Asus", "rog": "Asus",
                    # Product lines that titles sometimes carry without the maker ("Legion Pro 5 16IAX10 16\"")
                    "legion": "Lenovo", "thinkbook": "Lenovo", "loq": "Lenovo", "yoga": "Lenovo", "victus": "HP", "omen": "HP",
                    "omnibook": "HP", "elitebook": "HP", "probook": "HP", "inspiron": "Dell", "latitude": "Dell", "xps": "Dell",
                    "vostro": "Dell", "katana": "MSI", "vector": "MSI", "stealth": "MSI", "raider": "MSI", "cyborg": "MSI",
                    "vivobook": "Asus", "expertbook": "Asus", "proart": "Asus"})
# How the makers write their product lines, whatever capitals a shop uses; display only (the key has no case).
LINE_NAMES = {w.casefold(): w for w in (
    "ThinkPad", "ThinkBook", "IdeaPad", "Yoga", "Legion", "LOQ", "Vivobook", "Zenbook", "ExpertBook", "ProArt", "ROG", "TUF",
    "Strix", "Scar", "Zephyrus", "OMEN", "Victus", "OmniBook", "EliteBook", "ProBook", "ZBook", "Envy", "Aspire", "Nitro", "Predator",
    "Swift", "TravelMate", "MacBook", "Chromebook", "AceBook", "Slim", "Gaming", "Plus", "Premium", "Flip", "Duo", "Modern",
    "Edition", "Aura", "Rollable", "Starry", "Night", "Gen", "Ultra", "Aero", "AI", "HX", "Ti", "Super")}
REAL_BRANDS = {b.casefold() for b in BRANDS} | {"hewlett packard", "hewlett-packard"}
BRAND_PATTERN = re.compile(r"(?<![\w-])(" + "|".join(re.escape(k) for k in sorted(BRAND_NAMES, key=len, reverse=True)) + r")(?![\w-])", re.I)
PREFIX = re.compile(r"^\s*(?:laptop|notebook|lap\s*top|φορητ\w*\s*(?:υπολογιστ\w*|η/υ|pc)?|gaming\s+laptop|gaming\s+notebook)[\s:,-]+", re.I)


def _fold(text: str) -> str:
    """Lower case without accents: Greek and Latin titles compare alike."""
    text = unicodedata.normalize("NFD", text.casefold())
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


# ---- CPU, GPU, screen, memory, storage -------------------------------------------------------------------------

CPU_PATTERNS = (  # (regex on folded text, builder of the folded name)
    # "Ryzen AI 300-9 365", "Ryzen AI 9 365", "Ryzen AI 300 Series-9 465", "Ryzen AI 400 Series-445", "Ryzen AI 7 Pro-7 Pro 350": the model number decides.
    (re.compile(r"ryzen\s*ai\s*(?:pro\s*)?(?:max\+?\s*)?(?:\d{3}\s*(?:series\s*)?-?\s*)?(?:max\+?\s*)?(?:(?:ai\s*)?[3579]\s*(?:pro\s*)?-?\s*(?:[3579]\s*(?:pro\s*)?)?)?((?:hx\s*)?(?:pro\s*)?\d{3})(?![\w])(?!\s*series)"),
     lambda m: "ryzen ai " + ("max " if "max" in m.group(0) else "") + re.sub(r"\s+", " ", re.sub(r"pro\s*", "", m.group(1))).strip()),
    (re.compile(r"ryzen\s*([3579])[\s-]*(?:pro\s*-?\s*)?(?:[3579]\s+(?=\d{3}))?([a-z]?\d{2,4}[a-z]{0,3}\d?)(?![\w])(?!\s*(?:gb|tb))"), lambda m: f"ryzen {m.group(1)} {m.group(2)}"),
    (re.compile(r"(?:core\s*)?ultra\s*x?\s*([3579])[\s-]*(\d{3}[a-z]{0,2})(\s*plus)?(?![\w])"), lambda m: f"ultra {m.group(1)} {m.group(2)}" + (" plus" if m.group(3) else "")),
    (re.compile(r"(?:core\s*)?(i[3579])[\s-]*(\d{3,5}[a-z]{0,2}\d?)(?![\w])"), lambda m: f"{m.group(1)} {m.group(2)}"),
    (re.compile(r"core\s*([3579])[\s-]+(n?\d{3}[a-z]{0,2})(?![\w])"), lambda m: f"core {m.group(1)} {m.group(2)}"),
    (re.compile(r"(?<=\()\s*([3579])\s*-\s*(\d{3}[a-z]{0,2})(?![\w])"), lambda m: f"core {m.group(1)} {m.group(2)}"),  # Skroutz: "(9-270H/16GB/512GB)"
    (re.compile(r"snapdragon[\s-]*x\s*(plus|elite)?\s*((?!\d+\s*(?:gb|tb))[\w-]{0,10})"), lambda m: " ".join(x for x in ("snapdragon x", m.group(1), m.group(2)) if x)),
    (re.compile(r"(?<![\w-])(?:intel\s*)?(?:processor\s*)?([nj]\d{3,4})(?![\w])"), lambda m: m.group(1)),
    (re.compile(r"(?<![\w-])intel\s*(\d{4}[a-z])(?![\w])"), lambda m: m.group(1)),
    (re.compile(r"(?<![\w-])(?:rtx\s*spark\s*)?(n1x)(?![\w])"), lambda m: m.group(1)),
    (re.compile(r"(celeron|pentium)\s+(?:gold\s+|silver\s+)?([a-z]?\d{3,4}[a-z]?)(?![\w])"), lambda m: f"{m.group(1)} {m.group(2)}"),
    (re.compile(r"athlon\s+(?:gold\s+|silver\s+)?(\d{4}[a-z]?)(?![\w])"), lambda m: f"athlon {m.group(1)}"),
)
APPLE_CPU = (
    re.compile(r"(?<![\w-])(m[1-9])(?:[\s-]*(pro|max|ultra))?(?:\s*chip)?(?:[\s\W]+(\d{1,2})\s*\W?\s*core(?!\s*gpu))?(?![\w-])"),
    re.compile(r"(?<![\w-])(a1[0-9])(?:\s*(pro))?(?![\w-])"),
)
GPU_PATTERNS = (
    (re.compile(r"(?:nvidia\s*)?(?:geforce\s*)?(rtx|gtx)\s*(a?(?!6144\b|5120\b)\d{3,4})(?:\s*(ti|super))?(?:\s*(?:max-?q|laptop(?:\s*gpu)?))?(?:\s*\d{1,2}\s*gb)?(?:\s*gddr\d\w?)?"),
     lambda m: " ".join(x for x in (m.group(1), m.group(2), m.group(3)) if x)),
    (re.compile(r"(?:amd\s*)?radeon\s*(?:pro\s*)?(rx)\s*(\d{4}m?s?)(?:\s*xt)?(?:\s*\d{1,2}\s*gb)?"), lambda m: f"rx {m.group(2)}" + (" xt" if "xt" in m.group(0) else "")),
    (re.compile(r"(?:intel\s*)?arc\s*(a\d{3}m?|b\d{3})(?![\w])"), lambda m: f"arc {m.group(1)}"),
)
IGPU = re.compile(r"intel\s*(?:uhd|iris|arc)?\s*graphics|radeon\s*(?:graphics|\d{3}m)|\d+\s*-?\s*core\s*gpu|integrated|ενσωματωμ|adreno|uhd\s*graphics|iris\s*xe")
SCREEN = re.compile(r"(?<![\d.,x])(1[0-9](?:[.,]\d{1,2})?)\s*(?:\"|″|''|&quot;|-?inch|ιντσ|in\b)", re.I)
CAPACITY = re.compile(r"(?<![\dx-])(?<!\d[.,])(?<![.])(\d{1,4}(?:[.,]\d)?)\s*(gb|tb)(?![\w])")
STORAGE_HINT = re.compile(r"^[\s/,+-]*(?:m\.?2\s*)?(?:ssd|nvme|hdd|emmc|ufs|pcie|pci-?e|storage|αποθηκευ)", re.I)
STORAGE_BEFORE = re.compile(r"(?:ssd|nvme|hdd|emmc|ufs|m\.?2)[\s:-]*$")
RAM_HINT = re.compile(r"^[\s/,+-]*(?:ram|ddr|lpddr|sodimm|unified|memory|μνημη)", re.I)
RAM_SIZES = {4, 6, 8, 12, 16, 18, 20, 24, 32, 36, 40, 48, 56, 64, 96, 128}
OS_PATTERNS = (
    (re.compile(r"chrome\s*os|chromebook"), "ChromeOS"),
    (re.compile(r"windows|(?<![\w-])w(?:in)?\s*1[01](?![\w])|(?<![\w-])win(?![\w-])"), "Windows"),
    (re.compile(r"mac\s*os|macos"), "macOS"),
    (re.compile(r"linux|ubuntu"), "Linux"),
    (re.compile(r"free\s*dos|(?<![\w-])dos(?![\w-])|no\s*os|without\s*os|χωρις\s*λειτουργικ|χωρις\s*os|χωρις\s*windows"), "None"),
)
COLOURS = (
    "black", "white", "silver", "grey", "gray", "blue", "green", "gold", "pink", "red", "purple", "space", "midnight", "starlight",
    "sky", "natural", "titanium", "graphite", "platinum", "mist", "blush", "indigo", "eclipse", "cosmic", "arctic", "iron", "slate",
    "μαυρο", "ασημι", "γκρι", "λευκο", "μπλε", "πρασινο", "χρυσο", "ροζ", "κοκκινο",
)
COLOUR_WORD = re.compile(r"(?<![\w-])(" + "|".join(COLOURS) + r")(?![\w-])", re.I)
NOISE_WORDS = re.compile(r"(?<![\w-])(?:laptop|notebook|touch|touchscreen|ips|fhd|wuxga|wqxga|qhd|uhd|fullhd|full\s*hd|hd|wifi|bluetooth|backlit|"
                         r"keyboard|gr|us|uk|win|windows|dos|freedos|free|os|no|with|and|new|nvme|ssd|ram|ddr\d|"
                         r"home|pro|s\s*mode|office|italian|greek|ελληνικο|πληκτρολογιο)(?![\w-])", re.I)
SPEC_WORD = re.compile(r"wi-?fi|usb|hdmi|bluetooth|ddr|pcie|nvme|\d+x\d+|ghz|mhz|hz\b|lpddr|gddr|thunderbolt|\d+\.\d+$", re.I)

REFURBISHED = re.compile(r"refurb|ανακατασκευ|μεταχειρ|(?<![\w-])used(?![\w-])|renewed|ricondiz|open\s*box|stock\s*house|(?<![\w-])grade\s*[abc](?![\w-])|"
                         r"(?:^|[,\s])(?:fr|ref)\s*$|ex[-\s]?display|ex\s*demo|επισκευασμ", re.I)
ACCESSORY = re.compile(r"τσαντα|(?<![\w-])(?:bag|backpack|sleeve|case|charger|adapter|adaptor|dock|docking|stand|cooling\s*pad|battery|keyboard\s*cover|"
                       r"skin|protector|screen\s*protector|replacement|spare|hinge|palmrest|bottom\s*cover)(?![\w-])|φορτιστ|μπαταρι|ανταλλακτικ|"
                       r"καλωδιο|προστατευτικ|βαση\s+(?:για\s+)?laptop|θηκη|οθονη\s+laptop", re.I)
BUNDLE = re.compile(r"(?<![\w-])bundle(?![\w-])|\+\s*(?:mouse|ποντικι|τσαντα|bag|backpack|headset|ακουστικ)|\bμε\s+δωρο\s+τσαντα", re.I)
NOT_LAPTOP = re.compile(r"(?<![\w-])(?:tablet|ipad|galaxy\s*tab|desktop|all[-\s]?in[-\s]?one|mini\s*pc|monitor|workstation\s*tower)(?![\w-])|tablet|επιτραπεζι|οθονη\s+\d|(?<![\w-])cm[45](?![\w-])|raspberry", re.I)
DERIVED_REJECTS = {"no-identity", "identity-conflict"}
TITLE_SPECS = ("resolutionW", "panel", "osEdition", "laptopType", "layout")


# ---- stated specs the filters read (every one None when the title does not say) ---------------------------------------
# Resolution is the width in pixels of the named class: FHD / FHD+ / WUXGA 1920, QHD / 2.5K / WQXGA 2560, 2.8K / 3K 2880,
# 4K / UHD 3840. "2K" is left out (shops mean 1920 or 2560 by it); "UHD Graphics" / "UHD 600" is Intel's iGPU, not a screen.
RESOLUTIONS = (
    (re.compile(r"(?<![\w-])(?:4k|uhd(?!\s*(?:graphics|\d))|3840\s*x\s*2[14]\d\d)(?![\w-])"), 3840),
    (re.compile(r"(?<![\w-])(?:2\.8k|3k|2880\s*x\s*\d{4}|3072\s*x\s*\d{4}|wqxga\+)(?![\w-])"), 2880),
    (re.compile(r"(?<![\w-])(?:qhd\+?|wqhd|wqxga|2\.5k|2560\s*x\s*1[46]\d\d)(?![\w-])"), 2560),
    (re.compile(r"(?<![\w-])(?:fhd\+?|wuxga|full\s*hd|1920\s*x\s*1[02]\d\d)(?![\w-])"), 1920),
)
WIN_EDITIONS = (
    (re.compile(r"(?:windows|(?<![\w-])win)\s*11\s*home|(?<![\w-])w11\s*h(?:ome)?(?![\w-])|win11h"), "Windows 11 Home"),
    (re.compile(r"(?:windows|(?<![\w-])win)\s*11\s*pro|(?<![\w-])w11\s*p(?:ro)?(?![\w-])|win11p"), "Windows 11 Pro"),
    (re.compile(r"(?:windows|(?<![\w-])win)\s*11\s*s(?:\s*mode)?(?![\w-])|(?<![\w-])w11\s*s(?![\w-])"), "Windows 11 S"),
    (re.compile(r"(?:windows|(?<![\w-])win)\s*10\s*pro|(?<![\w-])w10\s*p(?:ro)?(?![\w-])"), "Windows 10 Pro"),
    (re.compile(r"(?:windows|(?<![\w-])win)\s*10\s*home|(?<![\w-])w10\s*h(?:ome)?(?![\w-])"), "Windows 10 Home"),
)
TYPE_WORKSTATION = re.compile(r"workstation|zbook|precision|thinkpad\s*p\d|proart\s*studiobook")
TYPE_2IN1 = re.compile(r"(?<![\w-])2\s*-?\s*in\s*-?\s*1(?![\w-])|x360|flip|convertible|detachable|yoga(?!\s*(?:slim|pro|air))")
TYPE_GAMING = re.compile(r"gaming|legion|nitro|(?<![\w-])rog(?![\w-])|(?<![\w-])tuf(?![\w-])|katana|victus|(?<![\w-])loq(?![\w-])|predator|alienware|(?<![\w-])omen(?![\w-])|raider|stealth|cyborg|vector|helios|zephyrus|strix|(?<![\w-])scar(?![\w-])")


def _resolution(folded: str) -> int | None:
    return next((width for pattern, width in RESOLUTIONS if pattern.search(folded)), None)


def _windows_edition(folded: str) -> str | None:
    return next((label for pattern, label in WIN_EDITIONS if pattern.search(folded)), None)


def _laptop_type(folded: str) -> str:
    """Gaming / 2in1 / Workstation / Chromebook by what the title or family names; every other laptop is a Notebook
    (derived: "none of the others", the shops' own split)."""
    if TYPE_WORKSTATION.search(folded):
        return "Workstation"
    if "chromebook" in folded:
        return "Chromebook"
    if TYPE_2IN1.search(folded):
        return "2in1"
    if TYPE_GAMING.search(folded):
        return "Gaming"
    return "Notebook"


def _canon(value: float) -> int:
    """1.0TB / 1024GB -> 1000, so the sources' spellings of one drive agree ("4.1TB" is the 4TB drive too)."""
    value = round(value)
    return {1024: 1000, 2048: 2000, 4096: 4000, 4100: 4000, 8192: 8000}.get(value, value)


def _cpu(folded: str, brand: str) -> tuple[str | None, tuple[int, int] | None]:
    for pattern, build in CPU_PATTERNS:
        m = pattern.search(folded)
        if m:
            return build(m).strip(), m.span()
    if brand == "Apple":
        for pattern in APPLE_CPU:
            m = pattern.search(folded)
            if m:
                tier = m.group(2) if m.lastindex and m.lastindex > 1 else None
                cores = m.group(3) if tier and m.lastindex and m.lastindex > 2 else None
                return " ".join(x for x in (m.group(1), tier, f"{cores}c" if cores else None) if x), m.span()
    return None, None


def _gpu(folded: str) -> tuple[str | None, tuple[int, int] | None]:
    for pattern, build in GPU_PATTERNS:
        m = pattern.search(folded)
        if m:
            return build(m).strip(), m.span()
    return None, None


RESOLUTION = re.compile(r"(?<!\d)(\d{3,4})\s*[x×]\s*(\d{3,4})(?!\d)")


def _memory(folded: str) -> tuple[int | None, int | None]:
    folded = RESOLUTION.sub(" ", folded)  # "128GB SSD 1920 x 1080": the screen is not the drive
    folded = re.sub(r"(?<![\w.-])(?<!\d,)(\d{3,4})\s*ssd", r"\1gb ssd", folded)  # "512 SSD"
    folded = re.sub(r"(?<![\w-])ssd\s*(\d{3,4})(?![\w.])", r"\1gb ssd", folded)  # "8GB SSD256"
    items = []
    for m in CAPACITY.finditer(folded):
        value = float(m.group(1).replace(",", ".")) * (1000 if m.group(2) == "tb" else 1)
        after, before = folded[m.end():m.end() + 16], folded[max(0, m.start() - 8):m.start()]
        hint = "ssd" if (m.group(2) == "tb" or STORAGE_HINT.match(after) or STORAGE_BEFORE.search(before)) else ("ram" if RAM_HINT.match(after) else None)
        items.append((value, hint))
    storage = next((i for i, (v, h) in enumerate(items) if h == "ssd"), None)
    if storage is None:
        storage = next((i for i, (v, h) in enumerate(items) if v >= 256 or (v >= 128 and h != "ram" and v not in RAM_SIZES - {128})), None)
    ram = next((i for i, (v, h) in enumerate(items) if i != storage and v in RAM_SIZES and h != "ssd"), None)
    if storage is None and ram is None and len(items) == 1 and items[0][0] == 128:
        storage = 0
    return (int(items[ram][0]) if ram is not None else None, _canon(items[storage][0]) if storage is not None else None)


def _os(folded: str, brand: str) -> str | None:
    for pattern, label in OS_PATTERNS:
        if pattern.search(folded):
            return label
    return "macOS" if brand == "Apple" else None


def _part_number(text: str) -> str | None:
    apple = re.search(r"(?<![\w-])([A-Z]{1,2}[A-Z0-9]{3,5}[A-Z]{2}/A)(?![\w-])", text)
    if apple:
        return apple.group(1)
    for token in re.findall(r"[A-Za-z0-9][A-Za-z0-9.-]{6,}[A-Za-z0-9]", text):
        key = re.sub(r"[^a-z0-9]", "", token.casefold())
        if len(key) < 8 or not re.search(r"\d", key) or not re.search(r"[a-z]", key) or SPEC_WORD.search(token):
            continue
        if re.match(r"(?:ultra|core|ryzen)\d|snapdragon", key):
            continue
        if re.fullmatch(r"\d+(?:gb|tb)\w*|\d+x\d+\w*|i[3579]\d+\w*|\d{4,}\w{0,3}|\d{1,2}-?\d{3,5}[a-z]{0,3}", key):
            continue
        return token.upper()
    return None


def _identity(title: str) -> dict:
    """Everything one title states, as a dict (not a listing: settle() re-reads the original titles)."""
    text = PREFIX.sub("", title)
    m = BRAND_PATTERN.search(text)
    brand = BRAND_NAMES[m.group(1).casefold()] if m else "Other"
    folded = _fold(html.unescape(text))
    cpu, cpu_span = _cpu(folded, brand)
    gpu, gpu_span = _gpu(folded)
    integrated = True if gpu is None and IGPU.search(folded) else None
    scrub = folded
    for span in sorted([s for s in (cpu_span, gpu_span) if s], reverse=True):
        scrub = scrub[:span[0]] + " " + scrub[span[1]:]
    ram, ssd = _memory(scrub)
    sm = SCREEN.search(folded)
    screen = float(sm.group(1).replace(",", ".")) if sm else None
    part = _part_number(re.sub(r"\([^)]*\)", " ", html.unescape(text)) if "(" in text else html.unescape(text)) or _part_number(html.unescape(text))
    # Family: the words after the maker up to the first specification.
    head = html.unescape(text)
    if m and m.start() <= 3 and m.group(1).casefold() in REAL_BRANDS:  # a maker is dropped from the family, a product line ("ThinkPad") is not
        head = head[:m.start()] + " " + head[m.end():]
    cuts = [i for i in (head.find("("), (SCREEN.search(head).start() if SCREEN.search(head) else -1)) if i >= 0]
    fhead = _fold(head)
    for span in (_cpu(fhead, brand)[1], _gpu(fhead)[1]):
        if span:
            cuts.append(span[0])
    cm = CAPACITY.search(fhead)
    if cm:
        cuts.append(cm.start())
    family_text = head[:min(cuts)] if cuts else head
    if part:
        family_text = re.sub(re.escape(part), " ", family_text, flags=re.I)
    family_text = COLOUR_WORD.sub(" ", family_text)
    tokens = [t for t in re.split(r"[\s,;|]+", family_text) if t]
    kept = [t for t in tokens if not re.fullmatch(r"1[1-8](?:[.,]\d)?\"?", t) and not NOISE_WORDS.fullmatch(_fold(t)) and not re.fullmatch(r"20\d\d", t)]
    if screen is None:  # "Katana 15", "Vivobook 16": the model number is the screen when it is a laptop size
        screen = next((float(t) for t in tokens if re.fullmatch(r"1[1-8]", t)), None)
    family = " ".join(kept).strip(" -/&:") or part  # HP "15-fd1003nqx" is the part number and the name alike
    colours = sorted({_fold(c) for c in COLOUR_WORD.findall(folded)})
    return {
        "brand": brand, "family": family, "cpu": cpu, "ramGB": ram, "ssdGB": ssd, "gpu": gpu, "gpuIntegrated": integrated,
        "screenInch": screen, "os": _os(folded, brand), "part": part, "colour": "-".join(colours) or None,
        "touch": True if re.search(r"touch|αφης", folded) else None,
        "layout": "GR" if re.search(r"(?<![\w-])gr(?![\w-])|ελληνικ\w*\s+πληκτρ|greek\s*kb|greek\s*keyboard", folded) else
                  ("US" if re.search(r"(?<![\w-])us\s*(?:kb|keyboard|layout)", folded) else
                   ("UK" if re.search(r"(?<![\w-])uk\s*(?:kb|keyboard|layout)", folded) else
                    ("INTL" if re.search(r"(?<![\w-])(?:intl|international)(?![\w-])", folded) else None))),
        "resolutionW": _resolution(folded), "panel": "OLED" if "oled" in folded else ("IPS" if re.search(r"(?<![\w-])ips(?![\w-])", folded) else None),
        "osEdition": _windows_edition(folded), "laptopType": _laptop_type(folded),
        "refreshHz": int(r.group(1)) if (r := re.search(r"(?<![\d])(60|90|120|144|165|240|360)\s*hz", folded)) else None,
    }


def rejection_reason(title: str) -> str | None:
    folded = _fold(html.unescape(title))
    if REFURBISHED.search(folded):
        return "refurbished"
    if NOT_LAPTOP.search(folded):
        return "not-laptop"
    if BUNDLE.search(folded):
        return "bundle"
    # A title that names a CPU is a machine: "με φορτιστή 65W" is the charger in the box, not an accessory.
    if ACCESSORY.search(folded) and _cpu(folded, "Other")[0] is None and not any(_memory(folded)):
        return "accessory"
    return None


def make_listing(*, source: str, native_id: str, title: str, url: str, price: float,
                 shop_count: int | None, scraped_at: str, specs: str = "", identity_title: str | None = None) -> LaptopListing | None:
    if isinstance(price, bool) or not isinstance(price, (int, float)) or not math.isfinite(price) or price <= 0:
        return None
    price = round(price, 2)
    if price <= 0:
        return None
    title = names.prepare(html.unescape(title))
    seen = names.prepare(html.unescape(identity_title)) if identity_title else title  # a shop's fuller name for the same product
    ident = _identity(seen)
    reason = rejection_reason(seen)
    if reason is None and (ident["brand"] == "Other" or not ident["family"]):
        reason = "no-identity"
    return LaptopListing(
        id=f"{source}:{native_id}", source=source, title=title, url=url, price=price, shopCount=shop_count, brand=ident["brand"],
        chip="", scrapedAt=scraped_at, family=ident["family"], screenInch=ident["screenInch"], cpu=ident["cpu"], ramGB=ident["ramGB"],
        ssdGB=ident["ssdGB"], gpu=ident["gpu"], gpuIntegrated=ident["gpuIntegrated"], os=ident["os"], layout=ident["layout"],
        touch=ident["touch"], refreshHz=ident["refreshHz"], colour=ident["colour"], partNumber=ident["part"], reject=reason,
        identityTitle=identity_title, resolutionW=ident["resolutionW"], panel=ident["panel"], osEdition=ident["osEdition"],
        laptopType=ident["laptopType"])


# ---- settle -----------------------------------------------------------------------------------------------------

def _pretty_cpu(cpu: str) -> str:
    return " ".join(t.upper() if re.search(r"\d", t) and len(t) > 1 else t.capitalize() for t in cpu.split())


def _size(value: int) -> str:
    return f"{value // 1000}TB" if value >= 1000 and value % 1000 == 0 else f"{value}GB"


def _label(brand: str, family: str | None, t: dict) -> str:
    gpu = (" " + t["gpu"].upper()) if t.get("gpu") else ""
    screen = f" {t['screenInch']:g}\"" if t.get("screenInch") else ""
    return f"{brand} {family or ''}{screen} {_pretty_cpu(t['cpu'])} {t['ramGB']}GB {_size(t['ssdGB'])}{gpu}".replace("  ", " ").strip()


# The maker's code for one chassis: "Legion Pro 5 16IAX10", "ThinkPad E14", "HP 16-bw0001nvx".
CHASSIS = {"Lenovo": re.compile(r"(?<![\w-])(1[1-8][A-Z]{3}\d{1,2}[A-Z]?)(?!\w)|\b(Think[Pp]ad [ELTXP]1[2-6][a-z]?)\b"),
           "HP": re.compile(r"(?<![\w-])(1[3-8]-[A-Za-z]{2})\d{4}[A-Za-z]{2,3}(?!\w)")}


# _part_number() also returns these, which different laptops share: the name of a processor or graphics chip, and Lenovo's
# chassis code ("16IAX10H").
NOT_A_PART = re.compile(r"celeron|pentium|athlon|series|^amd|^core[a-z]\d|^x\d[ep]\d|^xx1\d|^pro\d{4}|^r[3579]\d{4}h|hx3d$|^spark|core$|^1[1-8][a-z]{3}\d{1,2}[a-z]?$")


def _fill_screens(rows: list[dict], parsed: dict[str, dict]) -> None:
    """A listing without a screen size takes the one stated for its part number, else the one that at least two others of its
    chassis state, when none states another. The code's own number is not enough ("15" is 15.1, 15.3 or 15.6). A field only:
    names and addresses stay."""
    def part(r: dict) -> tuple[str, str] | None:
        code = names.model_key(parsed[r["id"]]["part"] or "")
        return (parsed[r["id"]]["brand"], code) if code and not NOT_A_PART.search(code) else None

    def chassis(r: dict) -> tuple[str, str] | None:
        brand = parsed[r["id"]]["brand"]
        m = CHASSIS[brand].search(r.get("identityTitle") or r["title"]) if brand in CHASSIS else None
        return (brand, m.group(m.lastindex).casefold()) if m else None

    for code_of, enough in ((chassis, 2), (part, 1)):  # the part number last: it wins
        stated: dict[tuple[str, str], list[float]] = defaultdict(list)
        for r in rows:
            if parsed[r["id"]]["screenInch"] and (code := code_of(r)):
                stated[code].append(parsed[r["id"]]["screenInch"])
        for r in rows:
            if not parsed[r["id"]]["screenInch"] and (sizes := stated.get(code_of(r))) and len(sizes) >= enough and len(set(sizes)) == 1:
                r["screenInch"] = sizes[0]


# e-shop.gr writes "VIVOBOOK 15.6 INTEL" with no inch mark; only sizes laptops come in, never before a unit.
BARE_SCREEN = re.compile(r"(?<![\d.,x])(13\.[36]|14\.5|15\.[36]|16\.1|17\.3)(?![\d.]|\s*(?:gb|tb|kg|ghz|mm))", re.I)


def _fix_sizes(rows: list[dict]) -> None:
    """Impossible memory and storage fields. Fields only, after naming: names and addresses stay."""
    for r in rows:
        text, ssd = _fold(r.get("identityTitle") or r["title"]), r["ssdGB"]
        if not r["screenInch"] and (m := BARE_SCREEN.search(text)):
            r["screenInch"] = float(m.group(1))
        if ssd and ssd < 32 and (m := re.search(r"\bssd\s*(\d)\s*tb\b", text)):  # "/16GB/SSD 1TB": the 16GB is the RAM
            r["ramGB"], r["ssdGB"] = r["ramGB"] or ssd, int(m.group(1)) * 1000


# Laptops the shops describe in different words, one by the maker's part number (read by hand): (brand, part number and the
# specs it stands for) -> the one name. The specs are asked too, so a wrong title cannot pull another laptop's page in.
ONE_LAPTOP = {(m["brand"], part, m["cpu"], m["ramGB"], m["ssdGB"], m["gpu"]): m["name"]
              for m in json.loads(Path(__file__).with_name("laptop_merges.json").read_text(encoding="utf-8")) for part in m["parts"]}
# 14" and 14.2" in one group: the size of the first shop here that states one goes in the name, whatever the listings' order.
NAMED_BY = ("skroutz", "bestprice")
# Addresses that lead to another laptop now: not given to a different one, or its visitors and history would mix.
RETIRED = {names.model_key(a.split("/")[2]) for a in json.loads(Path(__file__).with_name("category_moves.json").read_text(encoding="utf-8"))
           if a.startswith("/laptops/")}


def settle(listings: list[dict]) -> None:
    """Rebuild identities from the original titles before sharing, history and photo keys; repeat safely."""
    parsed: dict[str, dict] = {}
    live: list[dict] = []
    for row in listings:
        seen = row.get("identityTitle") or row["title"]
        parsed[row["id"]] = p = _identity(seen)
        row["chip"] = ""
        row.update({k: p[k] for k in TITLE_SPECS})  # specs the filters read: re-read from the title, so older rows gain them too
        if row.get("reject") in DERIVED_REJECTS:
            row["reject"] = None
        row["reject"] = row.get("reject") or rejection_reason(seen)
        if not row["reject"] and (p["brand"] == "Other" or not p["family"]):
            row["reject"] = "no-identity"
        if not row["reject"]:
            live.append(row)
    # A part number is evidence that listings are one laptop: rows that share one and never contradict each other on a
    # stated value (CPU, RAM, SSD, dedicated GPU) form a cluster that takes every value any of them states ("Victus
    # 15-fa2082wm" on Skroutz does not name the RTX 4050 that Shopflix does). A value that two rows state differently
    # is no contradiction to resolve: the part number is then a family code (Lenovo "16IAX10H"), and each tuple stands.
    by_part: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for row in live:
        p = parsed[row["id"]]
        if p["part"]:
            by_part[(p["brand"], names.model_key(p["part"]))].append(row)

    def complete(p: dict) -> bool:
        return bool(p["cpu"] and p["ramGB"] and p["ssdGB"])

    def fields(p: dict) -> dict:
        return {"cpu": p["cpu"], "ramGB": p["ramGB"], "ssdGB": p["ssdGB"], "gpu": p["gpu"]}

    def compatible(a: dict, b: dict) -> bool:
        return all(a[k] is None or b[k] is None or a[k] == b[k] for k in a)

    cluster_of: dict[str, tuple] = {}  # row id -> (brand, part number, cluster index)
    tuples: dict[str, dict] = {}  # row id -> the cluster's merged fields (with brand and family) when a part number completed it
    for rows in by_part.values():
        clusters: list[tuple[dict, list[dict]]] = []
        for row in sorted(rows, key=lambda r: (-sum(v is not None for v in fields(parsed[r["id"]]).values()), r["id"])):
            f = fields(parsed[row["id"]])
            for merged, members in clusters:
                if compatible(merged, f):
                    for k, v in f.items():
                        if merged[k] is None:
                            merged[k] = v
                    members.append(row)
                    break
            else:
                clusters.append((dict(f), [row]))
        for n, (merged, members) in enumerate(clusters):
            for row in members:
                own = parsed[row["id"]]
                cluster_of[row["id"]] = (own["brand"], names.model_key(own["part"]), n)
                if not complete(own) or (merged["gpu"] and not own["gpu"]):
                    tuples[row["id"]] = {**own, **merged}
    buckets: dict[tuple, list[dict]] = defaultdict(list)
    for row in live:
        p = parsed[row["id"]]
        t = tuples.get(row["id"]) or p
        if not complete(t):
            if p["part"]:  # only a part number identifies it: a model of its own, shared with the same part number
                buckets[("part", *cluster_of[row["id"]])].append(row)
            else:
                row["reject"] = "no-identity"
            continue
        gpu = t["gpu"] or ("igpu" if t["gpuIntegrated"] else "")
        buckets[(t["brand"], names.model_key(t["family"] or ""), t["cpu"], t["ramGB"], t["ssdGB"], gpu)].append(row)
    # Titles of one tuple that state different screen sizes are different laptops; a title that states none cannot be placed then.
    groups: list[tuple[str, list[dict]]] = []
    merged_groups: dict[str, list[dict]] = defaultdict(list)
    for key, rows in sorted(buckets.items(), key=lambda kv: str(kv[0])):
        if key[0] == "part":
            sample = min((parsed[r["id"]] for r in rows), key=lambda p: (len(p["family"]), p["family"], p["part"]))  # not the first row: names must not follow the listings' order
            groups.append((f"{sample['brand']} {sample['family']} {sample['part']}", rows))
            continue
        sizes = {int(parsed[r["id"]]["screenInch"]) for r in rows if parsed[r["id"]]["screenInch"]}
        subs = {s: [r for r in rows if parsed[r["id"]]["screenInch"] and int(parsed[r["id"]]["screenInch"]) == s] for s in sizes} if len(sizes) > 1 else {None: rows}
        if len(sizes) > 1:
            for r in rows:
                if not parsed[r["id"]]["screenInch"]:
                    r["reject"] = "no-identity"
        for s, sub in subs.items():
            specs = (*key[2:5], key[5].replace("igpu", ""))
            one = {name for r in sub if (name := ONE_LAPTOP.get((key[0], names.model_key(parsed[r["id"]]["part"] or ""), *specs)))}
            if one:
                merged_groups[min(one)] += sub
                continue
            t = tuples.get(sub[0]["id"]) or parsed[sub[0]["id"]]
            stated = [(NAMED_BY.index(r["source"]) if r["source"] in NAMED_BY else len(NAMED_BY), -size) for r in sub if (size := parsed[r["id"]]["screenInch"])]
            shown = -min(stated)[1] if stated else None
            groups.append((_label(key[0], min((parsed[r["id"]]["family"] or "" for r in sub), key=lambda f: (len(f), f)), {**t, "screenInch": shown}), sub))
    for name, rows in merged_groups.items():
        for r in rows:
            if not r.get("reject"):
                r["chip"] = name
    taken = RETIRED | {names.model_key(name) for name in merged_groups}
    for label, rows in sorted(groups, key=lambda g: g[0]):
        rows = [r for r in rows if not r.get("reject")]
        if not rows:
            continue
        final, suffix = label, 1
        while names.model_key(final) in taken:
            suffix += 1
            final = f"{label} #{suffix}"
        taken.add(names.model_key(final))
        # Spelled after the numbering, so a "#2" (its address and history) stays with the same laptop.
        final = names.tidy_label(final)
        final = " ".join(LINE_NAMES.get(w.casefold(), w) for w in final.split())
        for r in rows:
            r["chip"] = final
    _fill_screens(live, parsed)
    _fix_sizes(live)
