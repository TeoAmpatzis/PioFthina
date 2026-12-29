"""One product, one page: the spellings the parsers bring together, the pairs that stay apart (scraper/keep_apart.json) and the
merge tables (scraper/model_merges.json, laptop_merges.json) with their address lines (category_moves.json). Run: python scripts/checks/test_duplicates.py"""
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scraper"))
import names  # noqa: E402
import normalize_laptop  # noqa: E402
from normalize_case import make_listing as case  # noqa: E402
from normalize_cooling import make_cooler_listing as cooler, make_fan_listing as fan  # noqa: E402
from normalize_mobo import make_listing as mobo  # noqa: E402

key = names.model_key


def chip(make, title):
    return make(source="skroutz", native_id="1", title=title, url="", price=99.0, shop_count=None, scraped_at="").chip


for make, one, other in [
    (mobo, "Asus B850M TUF GAMING PLUS WIFI", "Asus TUF Gaming B850M-Plus WiFi"),
    (mobo, "Asus X870E ROG CROSSHAIR X870E EXTREME", "Asus ROG Crosshair X870E Extreme"),
    (mobo, "MSI B760M PRO P", "MSI PRO B760M-P"),
    (mobo, "Sapphire B850M Nitro+ WiFi", "Sapphire Nitro+ B850M WiFi"),
    (fan, "Endorfy Fluctus 120 120mm PWM", "Endorfy Fluctus 120mm PWM"),
    (cooler, "Deepcool AK400 WH", "Deepcool AK400"),
    (case, "Deepcool CH260 WH Midi Tower", "Deepcool CH260 Midi Tower"),
]:
    assert key(chip(make, one)) == key(chip(make, other)), (chip(make, one), chip(make, other))
# The size stays where it is the name; two boards that only look alike stay two.
assert chip(fan, "PCCooler F 120 Case Fan 120mm") == "PCCooler F 120 120mm"
assert key(chip(mobo, "Gigabyte B550 Gaming X")) != key(chip(mobo, "Gigabyte B550 X Gaming"))

apart = json.loads((ROOT / "scraper/keep_apart.json").read_text(encoding="utf-8"))
make_of = {"mobo": mobo, "fan": fan, "cooler": cooler, "case": case}
for cat, make in make_of.items():
    for a, b in apart.get(cat, ()):
        assert names.unless_apart(cat, a, "x") == a and names.unless_apart(cat, b, "x") == b
for a, b in [("Asus H810M PRIME A WiFi", "Asus Prime H810M-A WiFi"), ("Deepcool AG400 BK", "Deepcool AG400")]:
    make = mobo if a.startswith("Asus") else cooler
    assert key(chip(make, a)) != key(chip(make, b)), a

# No chain of merge lines may join a pair of the keep-apart list.
moves = json.loads((ROOT / "scraper/category_moves.json").read_text(encoding="utf-8"))
form = lambda address: (address.split("/")[1], key("".join(address.split("/")[2:])))  # noqa: E731  "/fan", where a split page leads: ("fan", "")
model = lambda cat, name: (cat, key(name.replace("×", "x")))  # noqa: E731  as in an address: "120mm ×3" -> "120mm-x3"
to = {form(a): form(v) for a, v in moves.items()}


def end(at):
    seen = {at}
    while (at := to.get(at, at)) not in seen:
        seen.add(at)
    return at


for a in moves:
    assert end(form(a)) != form(a), f"{a} leads back to itself"
merges = json.loads((ROOT / "scraper/model_merges.json").read_text(encoding="utf-8"))
for cat, pairs in merges.items():
    for old, kept in pairs.items():
        media = " SSD" if cat == "storage" else ""
        assert end(model(cat, old)) == end(model(cat, kept + media)) == model(cat, kept + media), f"no address line for {cat}: {old} -> {kept}"
        assert key(kept + media) not in names.MERGED[cat], f"{kept} is itself merged away"
for cat, pairs in apart.items():
    for a, b in pairs:
        assert end(model(cat, a)) != end(model(cat, b)), (cat, a, b)
rows = [{"chip": "Hoco ES53 Coolway"}, {"chip": "Hoco ES54"}]
names.merge_models("headphones", rows, lambda l: key(l["chip"]))
assert [r["chip"] for r in rows] == ["Hoco Coolway Es53", "Hoco ES54"]

# Laptops: a listed part number brings its pages together, whatever the listings' order; other specs or a retired name do not.
titles = ["HP OmniBook 3 16-bw0002nvx 16\" OLED FHD+ (Ryzen 5-230/16GB/512GB SSD/W11 Home)",
          "HP OmniBook 3 16-bw0002nvx (Ryzen 5 230/16GB/512GB SSD/Radeon 760M Graphics/Windows 11)",
          "HP OmniBook 3 16-bw0002nvx 16\" (Ryzen 5 230/32GB/1TB SSD/Windows 11)",
          "Apple MacBook Air 13\" M5 24GB 1TB", "Apple MacBook Air 13.6\" M5 24GB 1TB"]


def settled(order):
    rows = [normalize_laptop.make_listing(source="skroutz", native_id=str(i), title=titles[i], url="", price=900.0, shop_count=None, scraped_at="") for i in order]
    rows = [r.to_dict() for r in rows if r]
    normalize_laptop.settle(rows)
    return {r["id"]: r["chip"] for r in rows}


first = settled(range(len(titles)))
assert first["skroutz:0"] == first["skroutz:1"] != first["skroutz:2"], first
for n in range(5):
    order = list(range(len(titles)))
    random.Random(n).shuffle(order)
    assert settled(order) == first, "a laptop's name depends on the listings' order"
assert not {key(n) for n in first.values()} & normalize_laptop.RETIRED
print("ok: duplicates")
