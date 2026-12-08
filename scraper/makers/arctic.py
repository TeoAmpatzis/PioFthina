"""ARCTIC CPU coolers (arctic.de).

No sitemap (sitemap.xml is an HTML page): the product list pages of the CPU coolers are the catalogue,
"…/en/products/desktop-pc-cooling/cpu-air-coolers/" (+ water coolers, + workstation/server air coolers);
a product is `/en/<Name>/<part number>` ("Freezer-36/ACFRE00121A"). Its page states, as label line / value lines:
  Compatibillity | Intel: | LGA1851 | LGA1700 | AMD: | AM5 | AM4 | PI | NNPI: | 250 | 234 | TIM: …
  Dimensions: | 104 (L) x 126 (W) x 159 (H) mm        (air coolers: "Heatsink … Fin Stack")
The numbers after "NNPI" are no sockets, so only the lines between "Compatib…" and the next label are read.
Matching: the part number (in the URL, and in many shops' titles), else the name without the brand and
the shops' extra words, letters and digits only ("Freezer 36 CO" is not "Freezer 36").
"""

import re

import specs

from .common import bare_key, fetch, page_lines, value_after

NAME = "arctic"
BRANDS = {"cooler": {"Arctic"}}
BASE = "https://www.arctic.de"
LISTS = ("desktop-pc-cooling/cpu-air-coolers/", "desktop-pc-cooling/cpu-water-coolers/", "workstation-server-cooling/cpu-air-coolers/")
LINK = re.compile(r'href="(?:https?://(?:www\.)?arctic\.de)?/en/([^"#?/]+)/(AC[A-Z]{3}\d{5}[A-Z]?)"')
CODE = re.compile(r"\bAC[A-Z]{3}\d{5}[A-Z]?\b", re.I)
NOISE = re.compile(
    r"\bARCTIC\b|\bCOOLING\b|\bMULTI[\s-]*COMPATIBLE\b|\bALL[- ]IN[- ]ONE\b|\bCPU\b|\bWATER\b|\bCOOLER\b|\bTOWER\b|\bCOMPACT\b|"
    r"\bINTEL\b|\bAMD\b|\bDIRECT[\s-]*TOUCH\b|\bAC[A-Z]{3}\d{5}[A-Z]?\b", re.I)


def catalogue(s) -> list[dict]:
    out: dict[str, dict] = {}
    for path in LISTS:
        html = fetch(s, f"{BASE}/en/products/{path}")
        found = LINK.findall(html)
        codes = re.findall(r"AC[A-Z]{3}\d{5}[A-Z]?", html)
        sample = re.findall(r".{0,40}" + re.escape(codes[0]) + r".{0,10}", html)[:2] if codes else []
        print(f"  makers arctic: {path}: {len(found)} product links, {len(set(codes))} part numbers in the page, sample {sample} ({len(html) // 1000} KB)")  # a runner sees fewer links than a PC (12 of 44 on 2026-12-08)
        for name, code in found:
            out.setdefault(f"{BASE}/en/{name}/{code}", {"url": f"{BASE}/en/{name}/{code}", "slug": name, "code": code})
    return list(out.values())


def rank(product: dict, needy: dict[str, list[dict]]) -> int:
    key = bare_key(product["slug"].replace("-", " "), "Arctic", NOISE)
    return sum(1 for l in needy.get("cooler", [])
               if product["code"] in listing_parts("cooler", l) or listing_key("cooler", l) == key)


def listing_parts(cat: str, l: dict) -> list[str]:
    return [c.upper() for c in CODE.findall(f"{l['title']} {l['url']}")]


def listing_key(cat: str, l: dict) -> str | None:
    return bare_key(l["chip"], "Arctic", NOISE)


def _sockets(lines: list[str]) -> str | None:
    """The three layouts of the spec block, all "Intel … / AMD …" label lines followed by their values:
    "Compatibillity | Intel: | LGA1851 | LGA1700 | AMD: | AM5 | AM4 | PI | NNPI: | 250 | 234",
    "CPU Specifications | Intel® Socket | 1851, 1700 | AMD® Socket | AM5, AM4 | RAM Clearance",
    "Compatibility | Intel Socket: | AMD Socket: | AM5, AM4 | Ram Clearance:" (an empty list = none).
    The numbers after "NNPI" are no sockets: the block ends at the first label that isn't Intel/AMD."""
    start = next((i for i, x in enumerate(lines) if re.match(r"(?:Compatib\w*ity|CPU Specifications)$", x, re.I)), None)
    if start is None:
        return None
    mode, found = None, []
    for x in lines[start + 1:start + 30]:
        if re.match(r"Intel\b", x, re.I):
            mode = "intel"
        elif re.match(r"AMD\b", x, re.I):
            mode = "amd"
        elif re.match(r"(?:PI|NNPI|TIM|Warranty|RAM Clearance|Heatsink|Radiator|Operating|Dimensions)\b", x, re.I):
            break
        elif mode:
            for tok in re.split(r"[,|/\s]+", x):
                if mode == "intel" and re.fullmatch(r"(?:LGA)?(\d{3,4}(?:-\d)?)", tok, re.I):
                    found.append("LGA" + re.sub(r"(?i)^LGA", "", tok))
                elif mode == "amd" and re.fullmatch(r"AM\d\+?", tok, re.I):
                    found.append(tok.upper())
    return specs._sockets(" ".join(found))


def parse(url: str, html: str) -> list[dict]:
    m = re.search(r"/en/([^/]+)/(AC[A-Z]{3}\d{5}[A-Z]?)/?$", url)
    if not m:
        return []
    lines = page_lines(html)
    sockets = _sockets(lines)
    if not sockets:
        return []
    h = re.search(r"(\d+(?:\.\d+)?)\s*\(H\)", value_after(lines, r"Dimensions:?") or "")
    # Air coolers state their heatsink (a water cooler's dimensions are the radiator's).
    air = "Liquid" not in m.group(1) and any(re.fullmatch(r"Heatsink(?: Specifications)?:?|Fin Stack:?", x, re.I) for x in lines)
    return [{
        "cat": "cooler",
        "name": m.group(1).replace("-", " "),
        "parts": [m.group(2).upper()],
        "key": bare_key(m.group(1).replace("-", " "), "Arctic", NOISE),
        "sockets": sockets,
        "heightMm": float(h.group(1)) if h and air else None,
    }]
