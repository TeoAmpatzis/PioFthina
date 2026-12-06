"""Read-only probe (2026-12-06): do the candidate shops answer from this machine, and with what we need?
Run by .github/workflows/probe-sources.yml (workflow_dispatch) on a GitHub runner, direct and through WARP.
  python scripts/checks/probe_sources.py [--proxy socks5h://127.0.0.1:40000]
Prints one line per URL: HTTP status, size and the markers that tell the page carries data. Fetches 6 pages in all."""
import argparse
import json
import re
import sys
import time

from curl_cffi import requests

PROBES = [
    ("powerpc api", "https://powerpc.gr/wp-json/wc/store/v1/products?per_page=100&page=1", [r'"prices"', r'"currency_minor_unit"']),
    ("plaisio list", "https://www.plaisio.gr/list/anavathmisi-diktia/anavathmisi-pc/kartes-grafikon?page=2", [r'"price"', r"mpn"]),
    ("plaisio product", "https://www.plaisio.gr/product/anavathmisi-diktia/anavathmisi-pc/kartes-grafikon/gigabyte-vga-geforce-rtx-5070-gaming-oc-12-gb_4750527", [r"application/ld\+json", r'"mpn"']),
    ("plaisio sitemap", "https://res.plaisio.gr/raw/upload/Sitemaps/B2C-Sitemaps/sitemap_products_plaisio-webshop-gr.xml", [r"<loc>"]),
    ("kotsovolos sitemap", "https://assets.kotsovolos.gr/feeds/productSiteMap.xml", [r"<loc>"]),
    ("kotsovolos product", "https://www.kotsovolos.gr/computing/laptop-tablet-ipad/notebook-macbook-ultrabook/338038-nb-asus-g614pp-rv131w-r9-8940hx-16-5070", [r"application/ld\+json", r'"price"']),
]

ap = argparse.ArgumentParser()
ap.add_argument("--proxy")
a = ap.parse_args()
s = requests.Session(impersonate="chrome", proxies={"http": a.proxy, "https": a.proxy} if a.proxy else None, timeout=40)
bad = 0
for name, url, markers in PROBES:
    try:
        r = s.get(url)
        body = r.text
        found = {m: bool(re.search(m, body)) for m in markers}
        print(f"{name:20} HTTP {r.status_code} {len(body):>9} bytes  cf-mitigated={r.headers.get('cf-mitigated')}  {json.dumps(found)}", flush=True)
        bad += r.status_code != 200
    except Exception as e:  # a probe reports, it never fails the run
        print(f"{name:20} ERROR {type(e).__name__}: {str(e)[:120]}", flush=True)
        bad += 1
    time.sleep(3)
print(f"{len(PROBES) - bad}/{len(PROBES)} answered 200")
