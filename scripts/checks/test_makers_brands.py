"""Be Quiet, Endorfy and Arctic makers: page parse (fixtures are the real pages' spec lines), the part
numbers and names a shop's listing is matched by. Run from the repo root:
venv/Scripts/python scripts/checks/test_makers_brands.py"""
import sys
from pathlib import Path

sys.path.insert(0, "scraper")
from makers import arctic as A, bequiet as B, corsair as CO, endorfy as E  # noqa: E402

bad = 0


def check(name, got, want):
    global bad
    print(("PASS " if got == want else "FAIL ") + name, "" if got == want else f"\n  got {got}\n  want {want}")
    bad += got != want


def page(name):
    return Path("tests/fixtures", name).read_text(encoding="utf-8")


def one(items):
    return {k: items[0][k] for k in ("name", "parts", "key", "heightMm")} | {"sockets": items[0]["sockets"]}


# --- Be Quiet: Intel list + AMD list, dimensions L x W x H of an air cooler
r = one(B.parse("https://www.bequiet.com/en-eur/products/dark-rock-pro-6", page("bequiet-darkrockpro6.html")))
check("Be Quiet Dark Rock Pro 6: sku, key, height", (r["parts"], r["key"], r["heightMm"]), (["BK048"], "DARKROCKPRO6", 169.0))
check("Be Quiet sockets: Intel list and AMD list (1851 brings 1700, AM4 brings AM5)", r["sockets"],
      "AM4,AM5,LGA1150,LGA1151,LGA1155,LGA1200,LGA1700,LGA1851")

# --- Endorfy: "yes"/"no" per socket, "YES*" counts as yes, LGA115X = 1150/1151/1155/1156
r = one(E.parse("https://endorfy.com/en-en/products/fortis-5", page("endorfy-fortis5.html")))
check("Endorfy Fortis 5: sku, key, height", (r["parts"], r["key"], r["heightMm"]), (["EY3A008"], "FORTIS5", 159.0))
check("Endorfy: YES* is a yes (LGA1700), NO is not (sTRX4, LGA775)", [s in r["sockets"].split(",") for s in ("LGA1700", "sTRX4", "LGA775", "LGA1156", "AM5")],
      [True, False, False, True, True])
r = one(E.parse("https://endorfy.com/en-en/products/navis-f240", page("endorfy-navis-f240.html")))
check("Endorfy Navis F240 (water): sockets, no height, key without 'AIO'", (r["parts"], r["key"], r["heightMm"], "AM5" in r["sockets"]), (["EY3B001"], "NAVISF240", None, True))

# --- Arctic: three layouts of the spec block
r = one(A.parse("https://www.arctic.de/en/Freezer-36/ACFRE00121A", page("arctic-freezer36.html")))
check("Arctic Freezer 36 (Intel: / AMD: lists; the numbers after NNPI are no sockets)", (r["parts"], r["key"], r["heightMm"], r["sockets"]),
      (["ACFRE00121A"], "FREEZER36", 159.0, "AM4,AM5,LGA1700,LGA1851"))
r = one(A.parse("https://www.arctic.de/en/Freezer-36-S/ACFRE00194A", page("arctic-freezer36s.html")))
check("Arctic Freezer 36 S (bare numbers '1851, 1700')", (r["key"], r["heightMm"], r["sockets"]), ("FREEZER36S", 156.0, "AM4,AM5,LGA1700,LGA1851"))
r = one(A.parse("https://www.arctic.de/en/Alpine-23/ACALP00035A", page("arctic-alpine23.html")))
check("Arctic Alpine 23 (AMD only: an empty Intel list is none)", (r["key"], r["sockets"]), ("ALPINE23", "AM4,AM5"))

r = one(A.parse("https://www.arctic.de/en/Liquid-Freezer-III-Pro-360/ACFRE00180A", page("arctic-liquidfreezer3pro360.html")))
check("Arctic Liquid Freezer III Pro 360 (water: sockets, no height, the radiator is not the cooler)", (r["parts"], r["heightMm"], r["sockets"]),
      (["ACFRE00180A"], None, "AM4,AM5,LGA1700,LGA1851"))

# --- cases: only the card length and the cooler height are read; two card lengths -> the larger (cage removed, as the shops state it)
r = B.parse("https://www.bequiet.com/en-eur/products/dark-base-pro-901-black", page("bequiet-darkbasepro901.html"))[0]
check("Be Quiet Dark Base Pro 901: cage installed 350 / removed 495 -> 495, cooler 190, sku BGW50, key without colour",
      (r["cat"], r["gpuMaxMm"], r["coolerMaxMm"], r["parts"], r["key"]), ("case", 495.0, 190.0, ["BGW50"], "bequietdarkbasepro901"))
check("Be Quiet accessory pages (side panels) are no case pages", [bool(B.CASE_SLUG.search(s)) for s in ("window-side-panel-pure-base-501", "pure-base-501-airflow-black", "silent-base-802")],
      [False, True, True])
check("a Be Quiet case page carries no fan, radiator or socket fields (they would replace the shops' values)",
      sorted(r), ["cat", "coolerMaxMm", "gpuMaxMm", "key", "name", "parts"])
r = B.parse("https://www.bequiet.com/en-eur/products/pure-base-501-airflow-black", page("bequiet-purebase501airflow.html"))[0]
check("Be Quiet Pure Base 501 Airflow: 368 / 178, sku BG074", (r["gpuMaxMm"], r["coolerMaxMm"], r["parts"], r["key"]), (368.0, 178.0, ["BG074"], "bequietpurebase501airflow"))
r = E.parse("https://endorfy.com/en-en/products/arx-500-argb", page("endorfy-arx500argb.html"))[0]
check("Endorfy Arx 500 ARGB: GPU 350, cooler 179, sku EY2A011, ARGB dropped from the key",
      (r["cat"], r["gpuMaxMm"], r["coolerMaxMm"], r["parts"], r["key"]), ("case", 350.0, 179.0, ["EY2A011"], "endorfyarx500"))
check("a case page with no card length is no item (nothing half-measured)",
      B.parse("https://www.bequiet.com/en-eur/products/pure-base-501-airflow-black",
              page("bequiet-purebase501airflow.html").replace("(mm)", "")), [])

# --- matching: part numbers first, else the name without brand and shop words
def l(chip, title=None, url=""):
    return {"chip": chip, "title": title or chip, "url": url}


check("Be Quiet code in an e-shop title", B.listing_parts("cooler", l("x", "BE QUIET CPU AIR COOLER PURE ROCK 3 LX BK040 190W")), ["BK040"])
check("Be Quiet name without codes, wattage and shop words",
      B.listing_key("cooler", l("Be Quiet LIGHT LOOP 360MM PROCESSOR ALL-IN-ONE")), "LIGHTLOOP360MM")
check("the maker's own spelling finds the same product", B.listing_key("cooler", l("be quiet! Dark Rock Pro 6")), "DARKROCKPRO6")
check("Be Quiet case codes BGW75 / BG039 / BGW39 in e-shop and Shopflix titles",
      [B.listing_parts("case", l("x", t)) for t in ("Be Quiet PURE BASE 501 AIRFLOW BGW75", "Be Quiet Silent Base 802 BG039", "Be Quiet SILENT BASE 802 BGW39")],
      [["BGW75"], ["BG039"], ["BGW39"]])
check("a case listing is keyed as the shops group cases (colour and code words are part of the name, so no false match)",
      B.listing_key("case", {"chip": "Be Quiet Pure Base 501 Airflow", "title": "x", "url": ""}), "bequietpurebase501airflow")
check("Endorfy code in brackets", E.listing_parts("cooler", l("x", "ENDORFY FERA 5 (EY3A005)")), ["EY3A005"])
check("Endorfy: the dual-fan version stays apart from Fera 5", (E.listing_key("cooler", l("Endorfy FERA 5 DUAL FAN EY3A006")), E.listing_key("cooler", l("Endorfy FERA 5 (EY3A007)"))),
      ("FERA5DUALFAN", "FERA5"))
check("Arctic code in a title or URL", A.listing_parts("cooler", l("x", "Arctic Freezer 36 ACFRE00123A", "https://shopflix.gr/p/x")), ["ACFRE00123A"])
check("Arctic shop name = page name (CO stays apart)", (A.listing_key("cooler", l("Arctic FREEZER 36 CO MULTI COMPATIBLE TOWER")), A.listing_key("cooler", l("Arctic FREEZER 36-S - DIRECT TOUCH"))),
      ("FREEZER36CO", "FREEZER36S"))
# --- Corsair: a card length / cooler height may come without a unit (4000D "360"), fan airflow never does
check("Corsair _max: '360' and '165mm' and '175 mm' are lengths, a bare number is no airflow, text is none",
      [CO._max(x, "mm") for x in ("360", "165mm", "175 mm", "N/A", None)] + [CO._max("16", "CFM")], [360.0, 165.0, 175.0, None, None, None])
sys.exit(1 if bad else 0)
