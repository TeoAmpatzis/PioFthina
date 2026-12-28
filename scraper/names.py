"""Shared helpers for categories whose model *is* the product (cases, fans, coolers):
vendor splitting, colour/noise removal and the grouping key.

Both sites write "<vendor> <model name> <descriptors...>"; each normalizer cuts the
descriptors with its own regex, then `clean_name` strips colours and other words that
only one site includes, so "Arctic Liquid Freezer III Pro 360 Black" (BestPrice) and
"Arctic Liquid Freezer III Pro 360 A-RGB" (Skroutz) reduce to the same name.
"""

import json
import re
from pathlib import Path

VENDORS = [
    "Lian Li", "be quiet!", "Fractal Design", "Cooler Master", "Corsair", "NZXT", "Phanteks", "Thermaltake",
    "Cougar", "Kolink", "Montech", "Deepcool", "Asus", "MSI", "Gigabyte", "Antec", "SilverStone", "Jonsbo",
    "HYTE", "Sharkoon", "Aerocool", "Gamemax", "1stPlayer", "Darkflash", "Thermalright", "Xigmatek", "Zalman",
    "Arctic", "Endorfy", "Chieftec", "Inter-Tech", "Raijintek", "Enermax", "Gamdias", "Alcatroz", "ProGaming",
    "Mars Gaming", "Monarch Gear", "Redragon", "Xilence", "LC-Power", "Akyga", "Spacer", "Tacens", "Nox",
    "Lancool", "Sama", "Apnx", "Ocypus", "Azza", "Genesis", "Rebeltec", "Powertech", "Supercase",
    "Noctua", "ID-Cooling", "Scythe", "Alphacool", "EKWB", "EK", "Cryorig", "PCCooler", "Gelid", "Akasa",
    "Noiseblocker", "Upsiren", "Valkyrie", "Coolermaster", "White Shark", "Pro Gamersware",
    "Power Train",  # no model names in its case titles, so those get dropped (empty name)
]
VENDOR_ALIASES = {
    "bequiet": "be quiet!", "be quiet": "be quiet!", "coolermaster": "Cooler Master", "cm": "Cooler Master",
    "fsp/fortron": "FSP", "fsp fortron": "FSP", "natec genesis": "Genesis", "id cooling": "ID-Cooling",
    "ek-quantum": "EKWB", "ek": "EKWB", "deep cool": "Deepcool", "lian-li": "Lian Li",
}

# Makers known only here: not in VENDORS, whose names mice and headphones look for anywhere in a title ("HyperX Fury").
MORE_VENDORS = [
    "Aqua Computer", "Geometric Future", "Golden Tiger", "FS Holding", "XYZ Gear", "In Win", "Thermal Grizzly", "Origin Storage",
    "Innovation IT", "Aria Trade", "Super Flower", "Keep Out", "Power On", "1stCOOL", "AGI", "AlphaGear", "Alpenfoehn", "Abkoncore",
    "Armaggeddon", "Bitspower", "CoreParts", "DeTech", "Evercool", "Fury", "Gembird", "GlacialTech", "GoldKey", "iBox", "Krux",
    "LogiLink", "Makki", "Mecharite", "Natec", "nJoy", "PrimoChill", "QNAP", "Qoltec", "Sades", "Savio", "Sbox", "Spire", "Supermicro",
    "TooQ", "Tryx", "Vevor",
]
# Makers a shop broke, shortened or misspelled, at the start of a title. Each was read off real titles (2026-12-27) and is
# proved by a part number or by the same product written in full by another shop; an unprovable name is not guessed.
_FIXES = [(re.compile(rf"^(?:{pattern})", re.I), maker) for pattern, maker in (
    (r"good(?:\s*ram\b|(?=\s?(?:GR|IRDM|\d))|\b)", "Goodram"), (r"afo\b", "Afox"), (r"core\s+parts\b|major(?=\s+(?:MM[A-Z]{2}\d|DDR))", "CoreParts"),
    (r"innovation(?:\s*IT)?\b", "Innovation IT"), (r"pat\s+says\s+now(?=\s+(?:viper|pv\d))", "Patriot"), (r"(?=SP\d{3}GB[A-Z])", "Silicon Power"),
    (r"g\s?skill\b", "G.Skill"), (r"(kingston|corsair|crucial|samsung)(?=\d+GB)", r"\1"), (r"2\s+power\b", "2-Power"), (r"king\s+spec\b", "KingSpec"),
    (r"lite\s+on\b", "Lite-On"), (r"(HDD\s+|SSD\s+)?westner\s+digital\b", r"\1Western Digital"), (r"(?=exos\b)", "Seagate"),
    (r"game\s+max\b", "Gamemax"), (r"keep-out\b", "Keep Out"), (r"sea\s+sonic\b", "Seasonic"), (r"thermatake\b", "Thermaltake"),
    # "Supercase Force FO28XD" = "FORCE 500W … (FO28XD)"; "Supercase Force FP-600W" = "FP-600".
    (r"super\s+case\b|force\b|(?=FP-?[56]00\b)", "Supercase"), (r"fortron\b", "FSP"),
    (r"darflash\b", "Darkflash"), (r"armagg(?:edon\b|\.)", "Armaggeddon"), (r"rackmount\s+case\s+\d+U\s+silverstone\b", "SilverStone"),
    (r"monarch(?!\s+gear)\b", "Monarch Gear"), (r"fractal(?!\s+design)\b", "Fractal Design"), (r"pro\s+gaming\b", "ProGaming"),
    (r"nocta\b", "Noctua"), (r"alpenf(?:oe|ö|o)hn\b", "Alpenfoehn"), (r"SM(?=\s+SNK-)", "Supermicro"), (r"lc\s+power\b", "LC-Power"),
    (r"cooler\s?master\s+master(?=\s+master)", "Cooler Master"),
)]


def fix_maker(title: str) -> str:
    """The title with a broken maker at its start written the way the maker writes it."""
    for pattern, maker in _FIXES:
        fixed, hit = pattern.subn(lambda m: m.expand(maker) + " ", title, count=1)
        if hit:
            return re.sub(r"\s+", " ", fixed)
    return title


# One spelling per maker for the maker field, whichever shop or category wrote it. Only capitals and spacing differ, so
# no product key or address changes ("Coolermaster" is left out: a monitor's address is built from it).
_SPELLINGS = {re.sub(r"[^a-z0-9]", "", v.lower()): v for v in (
    "ADATA", "AGI", "Armaggeddon", "ASRock", "be quiet!", "BitFenix", "Ezdiy-Fab", "Force", "Gamdias", "HAVN", "Keep Out",
    "Makki", "nJoy", "OWC", "Power On", "Qoltec", "Redragon", "Supercase", "Supermicro", "TooQ", "TRYX",
)}
_SPELLINGS["acerpredator"] = "Acer"  # a product line of the maker, not a maker of its own


def canonical_maker(brand: str) -> str:
    return _SPELLINGS.get(re.sub(r"[^a-z0-9]", "", brand.lower()), brand)


# BestPrice often has marketing colour names; Skroutz keeps the colour only in the slug.
COLORS = [
    "Black", "White", "Grey", "Gray", "Silver", "Pink", "Blue", "Red", "Green", "Snow", "Mint", "Beige",
    "Brown", "Wood", "Gold", "Purple", "Yellow", "Orange", "Turquoise", "Racing Green", "Matcha Green",
    "Matcha Plum", "Hydrangea Blue", "Bumblebee", "Bumble Pink", "Bubble Pink", "Peach Fuzz", "Mocha Mousse",
    "Future Dusk", "Gravel Sand", "Limestone", "Mint Strawberry", "Arctic White", "Glacier White", "Frost",
    "Walnut", "Chalk", "Cobalt", "Satin Aluminum", "Metallic", "Charcoal",
    "Μαύρο", "Λευκό", "Λευκή", "Μαύρη", "Γκρι", "Ασημί", "Ροζ", "Μπλε", "Κόκκινο", "Πράσινο", "Χρώμα",
    # e-shop.gr writes Greek in capitals without accents.
    "ΜΑΥΡΟ", "ΛΕΥΚΟ", "ΜΑΥΡΗ", "ΛΕΥΚΗ", "ΑΣΗΜΙ", "ΚΟΚΚΙΝΟ", "ΠΡΑΣΙΝΟ", "ΧΡΩΜΑ",
]


# Greek capitals typed for Latin ones in model names ("Antec ΑΧ61", "120ΜΜ", mobo "Χ870", "WiFi ΙΙ", "(ΜΤΧ)"): a
# token of only such letters (+ Latin capitals/digits) is converted when it has a digit or Latin letter, or is a
# roman numeral / size code (Greek words like "ΜΕ" or "ΜΑΥΡΟ" stay Greek).
LOOKALIKE = str.maketrans("ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ", "ABEZHIKMNOPTYX")
LOOKALIKE_TOKEN = re.compile(r"(?<![\w-])[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧA-Z0-9-]*[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ][ΑΒΕΖΗΙΚΜΝΟΡΤΥΧA-Z0-9-]*(?![\w-])")
# A word mixing Latin and Greek letters is a typo ("Uni Ιnfinity", "NZXT F120 Duο"): its Greek look-alikes
# (capital or small) become Latin when nothing Greek is left after that; otherwise it stays as it is
# ("Towerμε" is two words glued, see GLUED).
LOOKALIKE_SMALL = str.maketrans("ΑΒΕΖΗΙΚΜΝΟΡΤΥΧοιακντυρχ", "ABEZHIKMNOPTYXoiakvtupx")
GREEK = re.compile(r"[\u0370-\u03ff\u1f00-\u1fff]")
MIXED_WORD = re.compile(r"(?<![\w-])(?=[\w-]*[A-Za-z])(?=[\w-]*[\u0370-\u03ff])[\w-]+")
ROMAN_GREEK = re.compile(r"(?<![\w-])(?=[Ιι]*Ι)[Ιι]{2,3}(?![\w-])")  # "Hydroshift Ιι" = II
# A Latin letter glued to a Greek word: "Midi Towerμε Πλαϊνό" (Shopflix).
GLUED = re.compile(r"(?<=[A-Za-z])(?=[\u0370-\u03ff\u1f00-\u1fff]{2})")


def latin(title: str, mixed: bool = True) -> str:
    """Greek look-alike capitals in Latin-looking tokens -> Latin. Shared by the board, case, fan and cooler
    normalizers (moved from normalize_mobo in Q6). mixed=False runs only the capitals pass (boards: the
    mixed-word pass would move one board, "Asus Τuf B650E-PLUS", to another model; left for a board batch)."""
    def fix(m: re.Match) -> str:
        tok = m.group()
        is_latin = re.search(r"[A-Z0-9]", tok) or re.fullmatch(r"Ι+|[ΜΑΙ]ΤΧ", tok)
        return tok.translate(LOOKALIKE) if is_latin else tok

    def fix_mixed(m: re.Match) -> str:
        word = m.group().translate(LOOKALIKE_SMALL)
        return m.group() if GREEK.search(word) else word

    title = LOOKALIKE_TOKEN.sub(fix, title)
    if not mixed:
        return title
    title = MIXED_WORD.sub(fix_mixed, title)
    return ROMAN_GREEK.sub(lambda m: "I" * len(m.group()), title)


def prepare(title: str) -> str:
    """Case / fan / cooler titles before parsing: whitespace collapsed, look-alike capitals made Latin and a
    Latin word glued to a Greek one split ("Towerμε" -> "Tower με")."""
    return GLUED.sub(" ", latin(re.sub(r"\s+", " ", title).strip()))


def noise_regex(extra: list[str]) -> re.Pattern:
    words = sorted((re.escape(w) for w in COLORS + extra), key=len, reverse=True)
    return re.compile(r"(?<![\w-])(?:" + "|".join(words) + r")(?![\w-])", re.I)


def split_vendor(title: str) -> tuple[str, str]:
    """("Lian Li", "O11 Vision ...") — known vendors (multi-word too) first, else the first word."""
    low = title.lower()
    vendor, rest = None, ""
    for alias, v in VENDOR_ALIASES.items():
        if low.startswith(alias + " "):
            vendor, rest = v, title[len(alias) + 1:]
            break
    if vendor is None:
        for v in VENDORS + MORE_VENDORS:
            if low.startswith(v.lower() + " "):
                vendor, rest = v, title[len(v) + 1:]
                break
    if vendor is None:
        vendor, _, rest = title.partition(" ")
    word = vendor.rstrip("!")
    if rest.lower().startswith(word.lower() + " "):  # "Darkflash Darkflash FT418 Pro", "BeQuiet Be Quiet Light Wings"
        rest = rest[len(word) + 1:]
    return vendor, rest


def maker_of(title: str) -> str:
    """The maker field: the corrected spelling. The model's name keeps the title's own words, so its address, history
    and photo stay where they are."""
    return split_vendor(fix_maker(title))[0]


def clean_name(name: str, noise: re.Pattern) -> str:
    name = re.sub(r"\(\s*\)", " ", noise.sub(" ", name))  # "(WHITE)" -> "( )" -> gone
    return re.sub(r"\s+", " ", name).strip(" -,/&+")


def model_key(chip: str) -> str:
    """Grouping key: letters and digits only, so "MC-PMAX" == "MCPMAX" and "NZXT" == "Nzxt".
    Same as `productKey` in src/lib/categories.tsx."""
    return re.sub(r"[^a-z0-9]", "", chip.lower())


# Names that look like one product but are not proven to be one (scraper/keep_apart.json): [name, name] pairs per category.
APART = {cat: frozenset(model_key(n) for pair in pairs for n in pair) for cat, pairs in
         json.loads(Path(__file__).with_name("keep_apart.json").read_text(encoding="utf-8")).items()}


# One product under two names no parser rule can bring together (scraper/model_merges.json, read by hand): name -> the kept name.
# The kept name is fixed there, so the page's address does not change with the listings.
MERGED = {cat: {model_key(old): kept for old, kept in pairs.items()} for cat, pairs in
          json.loads(Path(__file__).with_name("model_merges.json").read_text(encoding="utf-8")).items()}


def merge_models(cat: str, listings: list[dict], key_of) -> None:
    """Gives the listings of a merged model the kept name; before anything is stored or shared under a model key."""
    for l in listings:
        if kept := MERGED.get(cat, {}).get(key_of(l)):
            l["chip"] = kept


def unless_apart(cat: str, chip: str, tidied: str) -> str:
    """The tidied name, or the name as it was when tidying it could join two products of keep_apart.json."""
    return chip if model_key(chip) in APART.get(cat, ()) else tidied


# A shop's short colour, left out of a name like the full word ("AG620 BK" = "AG620"); not inside a code ("CH.BK.S").
_SHORT_COLOUR = re.compile(r"(?<![\w.-])(?:BK|WH)(?![\w.-])", re.I)


def drop_short_colour(name: str) -> str:
    return " ".join(_SHORT_COLOUR.sub(" ", name).split())


# Greek words that say nothing about the product once the title around them is cut.
_FILLER = re.compile(r"(?:με|και|για|τα|επεξεργαστή)", re.I)


# A connection word the filters already state. "Ασύρματη" is left out: "Ασύρματη Φόρτιση" names a feature.
_CONNECTION = re.compile(r"σ[υύ]νδεσ[ηή]|ασ[υύ]ρματ(?:ος|ο|α)|ενσ[υύ]ρματ(?:ος|η|ο|α)", re.I)
# Greek written straight after a model number ("2024Ασυρματα").
_GLUED_GREEK = re.compile(r"(?<=[0-9A-Za-z])(?=[Ͱ-Ͽἀ-῿]{4,}$)")


def _only_capitals(old: str, new: str) -> bool:
    """`new` is `old` with other capitals (so the page address stays), and no short word ("HPE", "SFF") or maker
    written in capitals ("HAVN") loses them."""
    return old.lower() == new.lower() and all(
        o == n or (len(o) > 3 and o not in _SPELLINGS.values()) for o, n in zip(old.split(), new.split()))


def unify_capitals(listings: list[dict], key) -> None:
    """An all-capitals name takes the most used mixed-case spelling among the listings with its `key`; a key that
    keeps capitals never matches, so its history stays put."""
    seen: dict[str, dict[str, int]] = {}
    for l in listings:
        chip = l.get("chip")
        if chip and chip != chip.upper():
            counts = seen.setdefault(key(l), {})
            counts[chip] = counts.get(chip, 0) + 1
    for l in listings:
        chip = l.get("chip")
        if chip and chip == chip.upper():
            fits = {c: n for c, n in seen.get(key(l), {}).items() if _only_capitals(chip, c)}
            if fits:
                l["chip"] = min(fits, key=lambda c: (-fits[c], c))


def tidy_label(chip: str) -> str:
    """A name without empty brackets and the Greek connecting words left before a Latin word or number ("Genius 25307 με Wired").
    Words that describe the product stay ("Μοβ", "Κάλυμμα", "7 Πλήκτρα"); the key (letters and digits) never changes."""
    kept: list[str] = []
    words = " ".join(_GLUED_GREEK.sub(" ", w) for w in re.sub(r"\(\s*[,/.]?\s*\)", " ", chip).split()).split()
    for word in reversed([w for w in words if not _CONNECTION.fullmatch(w)]):
        if re.search(r"\w", word) and not (_FILLER.fullmatch(word) and not (kept and GREEK.search(kept[-1]))) or word in ("&", "+"):
            kept.append(word)
    return " ".join(reversed(kept)) or chip


# First words that are descriptors, not vendors ("Case Fan 120mm", "PC CASE MICRO-ATX ...").
NOT_VENDORS = {"pc", "case", "pwm", "fan", "cpu", "argb", "rgb", "led", "mini", "midi", "mid", "full", "micro", "atx",
               "itx", "tower", "gaming", "game", "cooler", "for"}
# A size ("120mm", "12cm", "9,2cm") or a part number ("DK352", "GC-625-PRO") is no vendor; "1stPlayer" is.
JUNK_VENDOR = re.compile(r"^\d+(?:[.,]\d+)?\s*(?:mm|cm)|^[A-Za-z]{1,3}-?\d{3,}", re.I)


def valid_vendor(vendor: str) -> bool:
    return (bool(re.search(r"[A-Za-z]", vendor)) and vendor.lower() not in NOT_VENDORS
            and not JUNK_VENDOR.match(vendor))
