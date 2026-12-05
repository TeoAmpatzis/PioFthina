"""Noctua NH-U9S override gives the cooler AM4. Run from the repo root:
venv/Scripts/python scripts/checks/test_overrides_noctua.py"""
import sys

sys.path.insert(0, "scraper")
import overrides  # noqa: E402

shops = "AM2,AM2+,AM3,AM3+,AM5,FM1,FM2,FM2+,LGA1150,LGA1151,LGA1155,LGA1156,LGA1700,LGA1851,LGA2011,LGA2011-3"
ls = [{"id": "x:1", "title": "Noctua NH-U9S", "chip": "Noctua NH-U9S", "sockets": shops},
      {"id": "x:2", "title": "Noctua NH-D15", "chip": "Noctua NH-D15", "sockets": shops}]
overrides.apply("cooler", ls, lambda l: "".join(c for c in l["chip"].lower() if c.isalnum()))
ok = "AM4" in ls[0]["sockets"].split(",") and "AM4" not in ls[1]["sockets"].split(",")
print(("PASS" if ok else "FAIL") + " NH-U9S gets AM4, NH-D15 untouched")
sys.exit(0 if ok else 1)
