"""Thermaltake maker: Shopify catalogue + page parse. Run from the repo root:
venv/Scripts/python scripts/checks/test_makers_thermaltake.py"""
import sys
from pathlib import Path

sys.path.insert(0, "scraper")
from makers import thermaltake as T  # noqa: E402

INDEX = """<sitemapindex><sitemap><loc>https://thermaltake.com/sitemap_agentic_discovery.xml</loc></sitemap>
<sitemap><loc>https://thermaltake.com/sitemap_products_1.xml?from=1&amp;to=2</loc></sitemap></sitemapindex>"""
PRODUCTS = """<urlset><url><loc>https://thermaltake.com/products/the-tower-300-micro-tower-chassis</loc></url>
<url><loc>https://thermaltake.com/collections/cases</loc></url></urlset>"""
asked = []


def fake_fetch(s, url):
    asked.append(url)
    return PRODUCTS if "sitemap_products_1" in url else INDEX


T.fetch = fake_fetch
cat = T.catalogue(None)
bad = 0


def check(name, got, want):
    global bad
    print(("PASS " if got == want else "FAIL ") + name, "" if got == want else f"\n  got {got}\n  want {want}")
    bad += got != want


check("catalogue lists product pages only, slug from the handle",
      cat, [{"url": "https://thermaltake.com/products/the-tower-300-micro-tower-chassis",
             "slug": "the-tower-300-micro-tower-chassis"}])
check("the sitemap index URL is un-escaped (&amp; -> &) before it is fetched",
      "https://thermaltake.com/sitemap_products_1.xml?from=1&to=2" in asked, True)
html = Path("tests/fixtures/thermaltake-tower300.html").read_text(encoding="utf-8")
item = T.parse("https://thermaltake.com/products/the-tower-300-micro-tower-chassis", html)[0]
check("Tower 300: GPU and cooler clearance", (item["key"], item["gpuMaxMm"], item["coolerMaxMm"]),
      ("thermaltakethetower300", 280.0, 210.0))
sys.exit(1 if bad else 0)
