"""Unit tests for scraper/normalize_psu.py ATX 3.x reading, with real titles and URLs from public/data
(2026-10-10; v2 Phase 2). The two "is not a version" strings are made up to test the pattern.
Run from the repo root: venv/Scripts/python scripts/checks/test_normalize_psu.py"""
import sys

sys.path.insert(0, "scraper")
import normalize_psu  # noqa: E402

ok = bad = 0


def expect(name, got, want):
    global ok, bad
    if got == want:
        ok += 1
        print("PASS", name)
    else:
        bad += 1
        print("FAIL", name, "\n   got ", got, "\n   want", want)


def psu(source, title, url):
    l = normalize_psu.make_listing(source=source, native_id="1", title=title, url=url, price=100.0,
                                   shop_count=None, scraped_at="2026-10-10T00:00:00+00:00")
    return (l.chip, l.formFactor, l.atx3) if l else None


expect("BestPrice: 'atch-3-1' in the URL (its Form Factor field)",
       psu("bestprice", "Sharkoon Rebel P20 Gen2 1000W",
           "https://www.bestprice.gr/item/2164461300/sharkoon-rebel-p20-gen2-1000w-trofodotiko-ypologisti-atch-3-1.html"),
       ("1000W", "ATX", True))
expect("BestPrice: 'atx-3-0' in the URL",
       psu("bestprice", "Chieftec Vega M White 1000W",
           "https://www.bestprice.gr/item/2162784994/chieftec-vega-m-white-1000w-trofodotiko-ypologisti-atx-3-0-80-plus-gold.html"),
       ("1000W Gold", "ATX", True))
expect("BestPrice: plain 'atx-eps' says nothing about the version (None, not False)",
       psu("bestprice", "Chieftec BDF-1000C 1000W",
           "https://www.bestprice.gr/item/2155218182/chieftec-bdf-1000c-1000w-trofodotiko-ypologisti-atx-eps-80-plus-bronze.html"),
       ("1000W Bronze", "ATX", None))
expect("e-shop title 'ATX 3.1'",
       psu("eshop", "ENERMAX REVOLUTION III 1000W 80 PLUS GOLD FULL MODULAR ATX 3.1",
           "https://www.e-shop.gr/psu-enermax-revolution-iii-1000w-80-plus-gold-full-modular-atx-31-p-PER.645602"),
       ("1000W Gold", "ATX", True))
expect("Shopflix title 'ATX3.1' (no space)",
       psu("shopflix", "Lian Li RS1000G ATX3.1 1000W Λευκό",
           "https://shopflix.gr/p/SF-201482182/lian-li-rs1000g-atx3-1-1000w-leuko-trophodotiko-upologiste-full-modular-80-plus-gold"),
       ("1000W Gold", "ATX", True))
expect("a wattage after 'ATX ' is not a version ('ATX 300W')",
       normalize_psu.ATX3.search("Inter-Tech Argus ATX 300W") is None, True)
expect("'ATX 3 1000W' is not a version either", normalize_psu.ATX3.search("Some PSU ATX 3 1000W") is None, True)
expect("SFX with ATX 3.1 keeps its form factor",
       psu("bestprice", "Deepcool PS750G White 750W",
           "https://www.bestprice.gr/item/2163428668/deepcool-ps750g-white-750w-trofodotiko-ypologisti-sfx-atch-3-1-80-plus-gold.html"),
       ("750W Gold", "SFX", True))

expect("a title that opens with 'POWER SUPPLY' is dropped (no maker)", psu("snif", "POWER SUPPLY PC FOR DELL GX620 SFF 275W", "https://x/1"), None)
expect("bare 'Power Supply 700W' is dropped", psu("shopflix", "Power Supply 700W", "https://x/2"), None)
expect("Power On is the maker, not Power", normalize_psu.vendor_of("Power On PS-450 450W Full Modular"), "Power On")

# Size (2026-12-27): the maker's series, then a title/URL token, then the Skroutz spec line, then ATX.
def form(title, specs="", url="https://x/p.html"):
    return normalize_psu.form_of(title, url, specs)


expect("a size glued to a number (LC300SFX)", form("LC-Power LC300SFX 300W Full Wired"), "SFX")
expect("Corsair SF850 with no size in the title", form("Corsair SF850 850W Λευκό"), "SFX")
expect("Lian Li SP850 with no size", form("Lian Li SP850 rev. 2.0 850W Μαύρο"), "SFX")
expect("Lian Li EG is ATX although Skroutz says ATX / SFX",
       form("Lian Li EG1200 1200W Full Modular", "Τύπος:ATX / SFX"), "ATX")
expect("the maker's series beats a wrong shop title", form("Lian Li Edge 850W Fully Modular SFX"), "ATX")
expect("an unknown series still follows the spec line", form("Deepcool PS750G 750W", "Τύπος:ATX / SFX"), "SFX")
expect("Rebel P20 has ATX and SFX lines: not guessed", form("Sharkoon Rebel P20 1000W"), "ATX")

# Maker says ATX where a Skroutz card says ATX / SFX; siblings keep following the spec line.
for title in ("1STPLAYER 750W Full Wired 80 Plus Gold (PS-750AR)", "1STPLAYER PS-750AR 750W",
              "1STPLAYER ACK 850W Full Modular 80 Plus Gold", "1stPlayer Ack Gold 850W",
              "LC-Power LC700SI rev. 2.31 700W Full Wired 80 Plus Standard",
              "Adata XPG PYLON 750W Full Wired 80 Plus Bronze",
              "Fractal Design Anode 650W Semi Modular 80 Plus Bronze"):
    expect("maker says ATX: " + title, form(title, "Τύπος:ATX / SFX"), "ATX")
for title in ("1STPLAYER ACK 850W Full Wired 80 Plus Bronze", "1STPLAYER ACK 750W Full Modular 80 Plus Gold",
              "Adata XPG Pylon II 750W", "Fractal Design Ion SFX 650W Gold"):
    expect("not caught by a sibling's rule: " + title, form(title, "Τύπος:ATX / SFX"), "SFX")

# Two supplies sold together are no 1600W supply; a "+" of the 80 PLUS badge or the name is not a second one.
for title, want in (("QOLTEC SET PCI-E SMART 1600W + ATX SILENTLINE 350W POWER SUPPLY", False), ("NJOY Alpha+ 1000W Μαύρο", True),
                    ("LIAN LI EDGE 1000W WHITE 80+ GOLD (WITH USB HUB), FULLY MODULAR ATX", True), ("Montech Titan PLA 1000W 1000W 80+ Platinum", True)):
    expect("one supply: " + title, normalize_psu.make_listing(source="eshop", native_id="1", title=title, url="https://www.e-shop.gr/x", price=99.0,
                                                               shop_count=None, scraped_at="") is not None, want)

print(f"\n{ok} passed, {bad} failed")
sys.exit(1 if bad else 0)
