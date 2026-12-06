"""Offline tests of the two shops read directly (scraper/sources/plaisio.py, powerpc.py), on small recorded shapes.
Run from the repo root: venv/Scripts/python scripts/checks/test_direct_shops.py"""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scraper"))
from categories import CATEGORIES  # noqa: E402
from sources import plaisio, powerpc  # noqa: E402

PRODUCT = {"id": "4439635", "key": "4439635", "url": "https://www.plaisio.gr//msi-vga-geforce-rtx-3050-ventus-2x-xs-oc-8-gb_4439635",
           "slug": "msi-vga-geforce-rtx-3050-ventus-2x-xs-oc-8-gb_4439635", "image_url": "https://res.plaisio.gr/Shared/Product/Images/4439635.jpg",
           "obtainability": ["online", "stores"], "productHidePrice": False, "primaryCategoryPath": "/anavathmisi-diktia/anavathmisi-pc/kartes-grafikon",
           "mpn": "GEFORCE RTX 3050 VENTUS 2X XS 8G OC", "name": "MSI VGA GeForce RTX 3050 VENTUS 2X XS OC 8 GB", "price": 479,
           "description": "a \"quoted\" text, with } braces {"}


def page(*products: dict, total: int = 12) -> str:
    """The shape of a list page: the RSC payload cut into chunks, JSON string escapes included."""
    body = "junk," + ",".join(json.dumps(p, separators=(",", ":")) for p in products) + f',"total_num_results":{total},more'
    half = len(body) // 2
    chunks = [body[:half], body[half:]]
    return "".join(f'<script>self.__next_f.push([1,{json.dumps(c)}])</script>' for c in chunks)


class Plaisio(unittest.TestCase):
    def test_products_are_read_whole_across_chunks(self):
        got = plaisio.products(plaisio.payload(page(PRODUCT, {**PRODUCT, "id": "5", "key": "5", "price": 10})))
        self.assertEqual(set(got), {"4439635", "5"})
        self.assertEqual(got["4439635"]["price"], 479)

    def test_listing_url_price_and_photo(self):
        cat = CATEGORIES["gpu"]
        l = plaisio.listing_of(PRODUCT, cat, "2026-12-06T00:00:00Z")
        self.assertEqual((l.id, l.source, l.price), ("plaisio:4439635", "plaisio", 479.0))
        self.assertEqual(l.url, "https://www.plaisio.gr/product/anavathmisi-diktia/anavathmisi-pc/kartes-grafikon/msi-vga-geforce-rtx-3050-ventus-2x-xs-oc-8-gb_4439635")
        self.assertTrue(l.image.endswith("4439635.jpg"))

    def test_only_orderable_priced_products(self):
        cat = CATEGORIES["gpu"]
        self.assertIsNone(plaisio.listing_of({**PRODUCT, "obtainability": ["stores"]}, cat, "x"))
        self.assertIsNone(plaisio.listing_of({**PRODUCT, "obtainability": None}, cat, "x"))
        self.assertIsNone(plaisio.listing_of({**PRODUCT, "price": 0}, cat, "x"))
        self.assertIsNone(plaisio.listing_of({**PRODUCT, "productHidePrice": True}, cat, "x"))

    def test_board_title_keeps_its_name_and_reads_socket_and_memory_from_the_bracket(self):
        p = {**PRODUCT, "name": "Gigabyte Motherboard B650 EAGLE (B650/AM5/DDR5)"}
        l = plaisio.listing_of(p, CATEGORIES["mobo"], "x")
        self.assertEqual((l.chip, l.chipset, l.socket, l.memory), ("Gigabyte B650 EAGLE", "B650", "AM5", "DDR5"))


WOO = {"id": 77, "name": "SILICON POWER SSD A55 256GB, 2.5&#8243;, SATA III, 460-450MB/s, 7mm", "permalink": "https://powerpc.gr/product/x/",
       "prices": {"price": "8225", "currency_minor_unit": 2}, "is_in_stock": True, "is_purchasable": True,
       "categories": [{"slug": "ssd-diskoi"}], "images": [{"src": "https://powerpc.gr/wp-content/uploads/a.jpg"}]}


class PowerPC(unittest.TestCase):
    def test_price_uses_the_minor_unit(self):
        self.assertEqual(powerpc.price_of({"price": "2421", "currency_minor_unit": 2}), 24.21)
        self.assertEqual(powerpc.price_of({"price": "2421", "currency_minor_unit": 0}), 2421.0)
        self.assertIsNone(powerpc.price_of({}))

    def test_category_slice_and_unavailable_or_used_stock(self):
        cat = CATEGORIES["storage"]
        rows = [WOO, {**WOO, "id": 78, "is_in_stock": False}, {**WOO, "id": 79, "name": "DELL used SSD 256GB Grade A"},
                {**WOO, "id": 80, "categories": [{"slug": "othones"}]}]
        got = powerpc.parse(rows, cat, "2026-12-06T00:00:00Z")
        self.assertEqual([l.id for l in got], ["powerpc:77"])
        self.assertEqual(got[0].price, 82.25)

    def test_mouse_slice_drops_keyboards_and_sets(self):
        cat = CATEGORIES["mouse"]
        mice = [{**WOO, "id": i, "categories": [{"slug": "pliktrologia-pontikia"}], "name": n}
                for i, n in enumerate(["POWERTECH ενσύρματο ποντίκι PT-1467, οπτικό, έως 1600DPI, μαύρο", "POWERTECH πληκτρολόγιο PT-1069, ενσύρματο",
                                       "POWERTECH set ποντίκι & πληκτρολόγιο PT-1060, ασύρματο, 1600DPI, μαύρο"])]
        self.assertEqual([l.id for l in powerpc.parse(mice, cat, "x")], ["powerpc:0"])


if __name__ == "__main__":
    unittest.main()
