"""Headphone normalization and identity, on titles observed on the five sources (2026-11-13/14) plus labelled
boundary cases. No network. A spec no title states must stay None."""
import copy
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scraper"))
import names
import normalize_headphones as nh

AT = "2026-11-14T00:00:00Z"


def row(title, source="bestprice", native_id="1", specs="", price=50.0):
    listing = nh.make_listing(source=source, native_id=native_id, title=title, url="https://example.invalid/" + native_id,
                              price=price, shop_count=3, scraped_at=AT, specs=specs)
    return listing


def identity(title):
    brand, model, colour, _ = nh._identity(title)
    return brand, model, colour


def settled(*items):
    """items: (source, title[, specs[, price]]) -> settled dict rows, in order."""
    rows = []
    for i, item in enumerate(items):
        source, title, *rest = item
        rows.append(row(title, source=source, native_id=str(i), specs=rest[0] if rest else "",
                        price=rest[1] if len(rest) > 1 else 50.0).to_dict())
    nh.settle(rows)
    return rows


class IdentityTests(unittest.TestCase):
    CASES = (  # (title, brand, model, colour)
        ("Marshall Major V Bluetooth / 3.5mm με 100 ώρες Λειτουργίας Καφέ", "Marshall", "Major V", "brown"),
        ("Sony WH-1000XM5 με Μαλακή Θήκη Bluetooth / 3.5mm με 30 ώρες Λειτουργίας Μαύρα", "Sony", "WH-1000XM5", "black"),
        ("Anker Soundcore Space One Pro Bluetooth / USB-C με 60 ώρες Λειτουργίας", "Soundcore", "Space One Pro", None),
        ("Nothing Headphone (a) Bluetooth / 3.5mm με 75 ώρες Λειτουργίας", "Nothing", "Headphone (a)", None),
        ("Edifier W830NB Hybrid Bluetooth / USB-C με 94 ώρες Λειτουργίας", "Edifier", "W830NB", None),
        ("Edifier W830NB Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Cancelling Λευκά", "Edifier", "W830NB", "white"),
        ("Sony WH-CH720N Bluetooth / 3.5mm με 35 ώρες Λειτουργίας Ροζ", "Sony", "WH-CH720N", "pink"),
        ("HyperX Cloud Earbuds II In Ear Κόκκινο", "HyperX", "Cloud Earbuds II", "red"),
        ("HyperX Cloud II Core Ασύρματο Over Ear", "HyperX", "Cloud II Core", None),
        ("Logitech Pro X3 Lightspeed Ασύρματο Over Ear Ματζέντα", "Logitech", "Pro X3 Lightspeed", "magenta"),
        ("Sennheiser SC-30-USB-ML Headset Call Center", "Sennheiser", "SC-30-USB-ML", None),
        ("Jabra Jabra Evolve 65 SE UC Ασύρματα", "Jabra", "Evolve 65 SE UC", None),
        ("Plantronics Voyager 5200 UC Ασύρματα", "Poly", "Voyager 5200 UC", None),
        ("Apple EarPods Earbuds Handsfree με Βύσμα 3.5mm Λευκό", "Apple", "EarPods 3.5mm", "white"),
        ("Apple EarPods MTJY3 Handsfree Ακουστικά με Βύσμα USB-C Λευκό", "Apple", "EarPods USB-C", "white"),
        ("Apple EarPods Handsfree Earbud USB-C White (2023)", "Apple", "EarPods USB-C", "white"),
        ("Apple EarPods (2024) Earbuds Handsfree Ακουστικά με Βύσμα Lightning Λευκό", "Apple", "EarPods Lightning", "white"),
        ("Apple AirPods 4 Earbud Λευκά", "Apple", "AirPods 4", "white"),
        ("Apple AirPods 4 with Active Noise Cancellation Earbud Λευκά", "Apple", "AirPods 4 ANC", "white"),
        ("V-MODA M200 Ενσύρματα Ακουστικά Studio Over Ear με Noise Cancelling Μαύρα", "V-MODA", "M200", "black"),
        ("V-Moda M-200 ANC Bluetooth / 3.5mm με 20 ώρες Λειτουργίας Μαύρα", "V-MODA", "M-200 ANC", "black"),
        ("V-Moda M-200 ANC Ενσύρματα Over Ear Studio Ακουστικά Μαύρο", "V-MODA", "M-200 ANC", "black"),
        ("Apple AirPods 4 (2024) Ακουστικά Bluetooth Earbud Ανθεκτικά στο Νερό", "Apple", "AirPods 4", None),
        ("Earfun Air Pro 4+ In-ear", "Earfun", "Air Pro 4 Plus", None),
        ("Ακουστικά bluetooth MINGGE 910 4.1 ακουστικά bluetooth για το Samsung Iphone 7 Plus Αθλητικά", "Mingge", "910 4.1", None),
        ("Logitech PlayGear Mod For Sony PSP Gaming Headset Over Ear Black", "Logitech", "PlayGear Mod For Sony PSP", "black"),
        ("Sony WH-CH520 Ασύρματα Bluetooth Ακουστικά On Ear Μαύρα", "Sony", "WH-CH520", "black"),
        ("Allocacoc Ακουστικά Ψείρες In Ear Earbeans Nano Μωβ", "Allocacoc", "Earbeans Nano", "purple"),
        ("4SMARTS TWS HEADSET SKYBUDS AIR WHITE", "4Smarts", "SKYBUDS AIR", "white"),
        ("ESPERANZA EH200K EARPHONES WITH MICROPHONE AND VOLUME CONTROL EH200K BLACK", "Esperanza", "EH200K", "black"),
        ("Headset H111 Logitech 981-000593", "Logitech", "H111", None),
        ("Remax RB-S8 Neckband Bluetooth Sports Ακουστικά με Μικρόφωνο Μαύρο BT", "Remax", "RB-S8", "black"),
    )

    def test_observed_titles(self):
        for title, brand, model, colour in self.CASES:
            with self.subTest(title=title):
                self.assertEqual(identity(title), (brand, model, colour))

    def test_same_product_from_two_sources_has_one_model_key(self):
        pairs = (
            ("Sony WH-CH520 Bluetooth με 50 ώρες Λειτουργίας Μαύρα", "Sony WH-CH520 Ασύρματα Bluetooth Ακουστικά On Ear Μαύρα"),
            ("Edifier W830NB Hybrid Bluetooth / USB-C με 94 ώρες Λειτουργίας", "Edifier W830NB Ασύρματα Bluetooth Ακουστικά Over Ear Λευκά"),
            ("Logitech G321 Lightspeed Ασύρματο Over Ear Λευκό", "Logitech G321 Lightspeed Ασύρματο Gaming Headset Over Ear White"),
            ("Sharkoon Shark Zone H10 Over Ear Κίτρινο", "Sharkoon Zone H10 Black"),  # Skroutz writes "Shark", BestPrice does not
        )
        for a, b in pairs:
            with self.subTest(a=a):
                self.assertEqual([names.model_key(identity(t)[1]) for t in (a, b)][0], names.model_key(identity(b)[1]))
                self.assertEqual(identity(a)[0], identity(b)[0])

    def test_features_that_make_another_product_stay_in_the_name(self):
        self.assertNotEqual(identity("Apple AirPods 4 Earbud Λευκά")[1], identity("Apple AirPods 4 with Active Noise Cancellation Earbud Λευκά")[1])
        self.assertNotEqual(identity("Apple EarPods Handsfree Earbud USB-C White")[1], identity("Apple EarPods Handsfree Earbud Lightning White")[1])

    def test_a_title_with_only_type_words_has_no_identity(self):
        for title in ("Fiio In Ear Διάφανα", "Xiaomi Earphones In-ear Handsfree Ακουστικά με Βύσμα USB-C", "Samsung Usb-c Hands-free Earphones Black"):
            with self.subTest(title=title):
                listing = row(title)
                self.assertEqual(listing.reject, "no-identity")


class SpecTests(unittest.TestCase):
    def test_unknown_stays_unknown(self):
        listing = row("Sony MDR-EX15LP In Ear")
        for field in ("bluetooth", "anc", "microphone", "batteryHours", "driverMm", "waterResistance", "multipoint", "foldable"):
            with self.subTest(field=field):
                self.assertIsNone(getattr(listing, field))

    def test_stated_specs(self):
        listing = row("JBL Tune 780NC Bluetooth / 3.5mm με 76 ώρες Λειτουργίας Μαύρα", specs="Over Ear, Active Noise Cancellation, Quick Charge")
        self.assertEqual((listing.formFactor, listing.connection, listing.bluetooth, listing.anc, listing.batteryHours),
                         ("over-ear", "both", True, True, 76))
        self.assertIsNone(listing.trueWireless)

    def test_a_wired_pair_has_anc_only_when_its_title_says_so(self):  # BestPrice writes "Noise Cancelling" on wired pairs too
        for title, anc in (("Beyerdynamic DT 770 M 80 Ohm Ενσύρματα Ακουστικά Studio Over Ear με Noise Cancelling Μαύρα", None),
                           ("Koss UR 20 Ενσύρματα Ακουστικά DJ Over Ear με Noise Canceling Μαύρα", None),
                           ("A4TECH FH150U HEADPHONES WITH MICROPHONE USB NOISE CANCELLING BLACK", None),
                           ("Motorola Escape 500 ANC Ενσύρματα Ακουστικά Over Ear με Noise Canceling Μαύρα", True),
                           ("Audio Technica ATH-ANC9 Ενσύρματα Ακουστικά Over Ear με Noise Canceling Μαύρα", True),
                           ("Bose QuietComfort 25 Ενσύρματα Ακουστικά με Active Noise Cancelling", True),
                           ("Sony WH-1000XM5 Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Cancelling Μαύρα", True),
                           ("Kokoon Relax Ενσύρματα & Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Canceling Μαύρα", True)):
            with self.subTest(title=title):
                self.assertEqual(row(title).anc, anc)

    def test_wired_is_never_true_wireless(self):
        listing = row("JBL Tune 500 3.5mm", specs="On Ear")
        self.assertEqual(listing.connection, "wired")
        self.assertIs(listing.trueWireless, False)

    def test_earbuds_are_true_wireless_and_in_ear(self):
        listing = row("Samsung Galaxy Buds3 Silver")
        self.assertEqual(listing.formFactor, "in-ear")
        self.assertIs(listing.trueWireless, True)


class RejectTests(unittest.TestCase):
    def test_not_headphones_and_accessories(self):
        cases = (
            ("Maxell DIGITAL SOUNDBAR TV SPEAKER MXSP-SB3000", "not-headphones"),
            ("Replacement Ear Pads for Sony WH-1000XM5", "accessory"),
            ("JBL Tune 500 Μεταχειρισμένα", "used"),
            ("ΑΝΤΑΛΛΑΚΤΙΚΟ ΚΑΛΩΔΙΟ ΑΚΟΥΣΤΙΚΩΝ AIAIAI C01", "accessory"),
            ("WHITE SHARK HEADSET CABLE 3,5MM X 2F.3PIN - 3,5MM M.4PIN 0,2M WS-354P-2X35", "accessory"),
            ("Ακουστικά bluetooth για το Samsung Iphone 7 Plus Αθλητικά", "no-identity"),  # names the phone only
            ("NEDIS HPWD1100BK WIRED HEADPHONES, ON-EAR, FOLDABLE, 1.2 M ROUND CABLE, BLACK", None),
            ("SONORA HPTV-100 ΕΝΣΥΡΜΑΤΑ ON-EAR ΣΤΕΡΕΟΦΩΝΙΚΑ ΑΚΟΥΣΤΙΚΑ ΤΗΛΕΟΡΑΣΗΣ ΜΕ ΚΑΛΩΔΙΟ ΜΗΚΟΥΣ 6M", None),
        )
        for title, reason in cases:
            with self.subTest(title=title):
                self.assertEqual(row(title).reject, reason)

    def test_no_price_floor(self):  # owner 2026-12-05: every price is collected
        self.assertIsNone(row("JBL Tune 310C Handsfree In-Ear USB-C Black", price=9.99).reject)
        self.assertIsNone(row("JBL Tune 310C Handsfree In-Ear USB-C Black", price=0.5).reject)

    def test_bad_prices_are_dropped(self):
        for price in (0, -1, float("nan"), float("inf"), True):
            with self.subTest(price=price):
                self.assertIsNone(row("JBL Tune 500 3.5mm", price=price))


class SettleTests(unittest.TestCase):
    def test_sources_share_one_model_name_and_colours_are_variants(self):
        rows = settled(
            ("skroutz", "Sony WH-CH520 Bluetooth με 50 ώρες Λειτουργίας Μαύρα"),
            ("bestprice", "Sony WH-CH520 Ασύρματα Bluetooth Ακουστικά On Ear Λευκά"),
            ("eshop", "SONY WH-CH520 ON-EAR HEADPHONES BLUE"),
        )
        self.assertEqual({r["chip"] for r in rows}, {"Sony WH-CH520"})
        self.assertEqual([r["colour"] for r in rows], ["black", "white", "blue"])

    def test_settle_is_idempotent(self):
        rows = settled(("skroutz", "Edifier W830NB Hybrid Bluetooth / USB-C με 94 ώρες Λειτουργίας"),
                       ("bestprice", "Edifier W830NB Ασύρματα Bluetooth Ακουστικά Over Ear Λευκά"),
                       ("snif", "Ακουστικά για παιδιά iFrogz ΤΙΓΡΗ Με προστασία έντασης"))
        before = copy.deepcopy(rows)
        nh.settle(rows)
        self.assertEqual(rows, before)

    def test_a_part_number_with_two_names_is_an_identity_conflict(self):
        rows = settled(("skroutz", "Logitech Zone Vibe 100 981-001213 Black"), ("bestprice", "Logitech Zone Vibe 125 981-001213 Black"))
        self.assertEqual({r["reject"] for r in rows}, {"identity-conflict"})

    def test_a_both_ways_title_joins_the_wireless_one_but_wired_against_wireless_still_splits(self):
        rows = settled(("skroutz", "Hoco W33 Bluetooth / 3.5mm με 10 ώρες Λειτουργίας"), ("bestprice", "Hoco W33 Ασύρματα Bluetooth Ακουστικά Over Ear Μαύρα"))
        self.assertEqual({r["reject"] for r in rows}, {None})
        self.assertEqual(len({r["chip"] for r in rows}), 1)
        rows = settled(("bestprice", "Acme Zed Ενσύρματα Ακουστικά Over Ear Μαύρα"), ("shopflix", "Acme Zed Ασύρματα Bluetooth Ακουστικά Over Ear Μαύρα"))
        self.assertEqual(len({r["chip"] for r in rows}), 2)

    def test_a_bt_prefix_in_a_model_code_is_part_of_the_name(self):
        rows = settled(("bestprice", "Crystal Audio BT-02 Ενσύρματα & Ασύρματα Bluetooth Ακουστικά On Ear Μαύρα"))
        self.assertEqual(rows[0]["chip"], "Crystal Audio BT-02")

    def test_the_row_follows_the_brand_list_not_the_brand_it_was_first_stored_with(self):
        rows = settled(("bestprice", "GJBY CA-025 Ασύρματα Bluetooth Ακουστικά On Ear Ροζ"))
        rows[0]["brand"] = "Other"
        nh.settle(rows)
        self.assertEqual((rows[0]["brand"], rows[0]["chip"]), ("GJBY", "GJBY CA-025"))

    def test_one_name_with_stated_forms_splits_and_bare_title_joins_in_ear(self):
        rows = settled(("bestprice", "4Smarts Skybuds Bluetooth Earbud Black"),
                       ("bestprice", "4Smarts Skybuds Bluetooth Ακουστικά Over Ear Μαύρα"),
                       ("skroutz", "4Smarts Skybuds"))
        chips = [r["chip"] for r in rows]
        self.assertEqual(chips[0], chips[2])
        self.assertNotEqual(chips[0], chips[1])

    def test_tws_word_states_in_ear_but_a_longer_word_does_not(self):  # was a backspace byte, never matched
        self.assertEqual(nh._stated_form({"title": "Aula F101 TWS Black"}), "in-ear")
        self.assertIsNone(nh._stated_form({"title": "Foo TWSX Skybuds"}))


class ChargingPlugTests(unittest.TestCase):  # C8, 2026-12-27
    def test_the_plug_of_a_wireless_line_is_for_charging(self):
        def connection(title):
            return nh.make_listing(source="skroutz", native_id="1", title=title, url="https://example.invalid/1", price=100.0, shop_count=1,
                                   scraped_at="2026-12-27T00:00:00Z").connection
        for title in ("Apple AirPods Pro 2 (Lightning) In-ear Λευκά", "Jabra Evolve2 7 Buds - USB-C MS", "Jabra Evolve2 Buds USB-A MS Μαύρα", "Shokz OpenRun USB-C Blue"):
            self.assertEqual(connection(title), "wireless", title)
        self.assertEqual(connection("Moondrop Nice Buds In Ear 3.5mm"), "wired")
        self.assertEqual(connection("Apple EarPods Lightning"), "wired")


class ShopCategoryWordingTests(unittest.TestCase):  # C8, 2026-12-28
    def test_both_words_lose_to_a_wired_listing_unless_a_radio_is_named(self):
        rows = settled(("shopflix", "AKG K72 Ασύρματα/Ενσύρματα Over Ear Ακουστικά Μαύρο"), ("skroutz", "AKG K72 3.5mm Μαύρα"),
                       ("shopflix", "JBL Tune 500 Ασύρματα/Ενσύρματα On Ear Ακουστικά Bluetooth"), ("skroutz", "JBL Tune 500 3.5mm"))
        self.assertEqual([r["connection"] for r in rows], ["wired", "wired", "both", "wired"])
        self.assertEqual(rows[0]["chip"], rows[1]["chip"])


class LostMakerTests(unittest.TestCase):  # C7: a word of the title taken for the maker put different products on one page
    def test_the_real_maker_wins_over_a_word_like_one(self):
        for title, want in (
                ("KEF Mu7 Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Cancelling Μαύρα", ("KEF", "Mu7")),
                ("Loewe Leo Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Cancelling Ασημί", ("Loewe", "Leo")),
                ("Forcell F-Audio Pulse Air In-ear / Earbud", ("Forcell", "F-Audio Pulse Air")),
                ("Gewa HP Four 3.5mm / 6.3mm Καφέ", ("Alpha Audio", "HP Four")),
                ("Noise Buds N1 Pro Ακουστικά Bluetooth In Ear Beige", ("Noise", "Buds N1 Pro")),
                ("Noise TWS55 Ακουστικά Bluetooth In Ear Black", ("Noise", "TWS55"))):
            self.assertEqual(identity(title)[:2], want, title)

    def test_a_noise_cancelling_title_without_a_known_maker_stays_on_the_site(self):
        rows = settled(("bestprice", "L550 Ασύρματα Bluetooth Παιδικά Ακουστικά Over Ear με Noise Canceling Λευκά"),
                       ("shopflix", "Bluetooth Handsfree In-ear με Noise Cancellation & Θήκη Φόρτισης Λευκό"),
                       ("skroutz", "Noise Cancelling Bluetooth με 75 ώρες Λειτουργίας Ασημί"))
        self.assertEqual([(r["chip"], r["reject"]) for r in rows], [("L550", None), ("Noise Cancellation", None), ("", "no-identity")])

    def test_the_black_and_red_p15_keeps_its_own_page(self):  # owner 2026-12-29
        rows = settled(*(("bestprice", t) for t in ("P15 Ενσύρματα & Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Canceling Μαύρα",
                                                    "P15 Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Canceling Lime",
                                                    "P15 Ασύρματα Bluetooth Ακουστικά On Ear με Noise Cancelling Μαύρα Χρυσά",
                                                    "P15 Ασύρματα Bluetooth Ακουστικά Over Ear με Noise Cancelling Μαύρα Κόκκινα")))
        self.assertEqual([r["chip"] for r in rows], ["P15 Over-Ear", "P15 Over-Ear", "P15 On-Ear", "Noise P15 Cancelling Over-Ear"])

    def test_different_products_get_different_pages(self):
        rows = settled(("bestprice", "Dyson OnTrac CNC Ασύρματα Bluetooth Ακουστικά On Ear με Noise Cancelling Ασημί"),
                       ("bestprice", "WEOFLY Nova Ασύρματα Bluetooth Ακουστικά On Ear με Noise Cancelling Μπεζ"),
                       ("eshop", "OTL - HELLO KITTY TWS EARPODS"), ("eshop", "OTL - SUPERMAN TWS EARPODS"))
        self.assertEqual(len({r["chip"] for r in rows}), 4)


if __name__ == "__main__":
    unittest.main()
