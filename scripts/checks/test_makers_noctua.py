"""Noctua maker: a shop's name must reduce to the exact slug (variants stay apart), and a maker is "needy"
for an air cooler that has sockets but no height. Run from the repo root:
venv/Scripts/python scripts/checks/test_makers_noctua.py"""
import sys

sys.path.insert(0, "scraper")
import makers  # noqa: E402
from makers import noctua as N  # noqa: E402

bad = 0


def check(name, got, want):
    global bad
    print(("PASS " if got == want else "FAIL ") + name, "" if got == want else f"\n  got {got}\n  want {want}")
    bad += got != want


KEYS = {
    "NOCTUA NH-D15 G2 (140 MM)": "NHD15G2",
    "NOCTUA NH-D15 G2 HBC (140 MM)": "NHD15G2HBC",  # a variant stays a variant
    "NOCTUA NH-D15 G2 LBC (140 MM) CPU COOLER": "NHD15G2LBC",
    "NOCTUA NH-D15 LEGENDARY DUAL TOWER CPU COOLER": "NHD15",
    "NOCTUA NH-D12L FAN FOR SOCKET 1155/1150/1700/2011/2066": "NHD12L",
    "NOCTUA NH-L9I INTEL CPU-COOLER 92MM": "NHL9I",
    "NOCTUA NH-U12S INTEL/AMD CPU COOLER 120MM": "NHU12S",
    "NOCTUA NH-D15 CHROMAX BLACK DUAL-TOWER CPU COOLER": "NHD15CHROMAXBLACK",
    "Noctua NH-D15S": "NHD15S",  # not NH-D15: different height
    "Noctua NH-U12S DX-4677 120mm": "NHU12SDX4677",
    "Noctua NF-A14 FLX 140mm": "NFA14FLX",  # fans unchanged
}
for title, want in KEYS.items():
    check(title, N.listing_key("cooler", {"chip": title}), want)

air = {"brand": "Noctua", "type": "Air", "sockets": "AM5", "heightMm": None, "gpuMaxMm": None}
done = {**air, "heightMm": 165.0}
aio = {**air, "type": "AIO"}
needy = makers._needy(N, {"cooler": [air, done, aio]})["cooler"]
check("air cooler with sockets but no height is needy; with height or an AIO it is not", needy, [air])
sys.exit(1 if bad else 0)
