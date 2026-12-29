"""Laptop normalization and identity, on titles observed on Skroutz, BestPrice and e-shop.gr (2026-12-06). No network.
A spec no title states must stay None; unknown never bridges."""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scraper"))
import normalize_laptop as nl

AT = "2026-12-06T00:00:00Z"


def row(title, source="bestprice", native_id="1", price=700.0):
    return nl.make_listing(source=source, native_id=native_id, title=title, url="https://example.invalid/" + native_id,
                           price=price, shop_count=3, scraped_at=AT)


def settled(*items):
    rows = [row(t, source=s, native_id=str(i)).to_dict() for i, (s, t) in enumerate(items)]
    nl.settle(rows)
    return rows


class ParseTests(unittest.TestCase):
    def test_skroutz_tuple(self):
        r = row('MSI Thin 15 B12VE 15.6" (i5-12450H/16GB/1TB)', "skroutz")
        self.assertEqual((r.brand, r.cpu, r.ramGB, r.ssdGB, r.screenInch), ("MSI", "i5 12450h", 16, 1000, 15.6))
        self.assertIsNone(r.gpu)
        self.assertIsNone(r.reject)

    def test_bestprice_tuple_with_gpu_and_os(self):
        r = row("Gigabyte Gaming A16 3VHK3EEC93SH (Ryzen 7 260/16GB/512GB SSD/GeForce RTX 5060 8GB/Windows 11)")
        self.assertEqual((r.cpu, r.ramGB, r.ssdGB, r.gpu, r.os), ("ryzen 7 260", 16, 512, "rtx 5060", "Windows"))
        self.assertEqual(r.partNumber, "3VHK3EEC93SH")

    def test_integrated_graphics_is_not_a_gpu(self):
        r = row("Lenovo V15 G6 AMN (Ryzen 3 30/16GB/512GB SSD/Radeon Graphics 610M/FreeDos)")
        self.assertIsNone(r.gpu)
        self.assertTrue(r.gpuIntegrated)
        self.assertEqual(r.os, "None")

    def test_apple(self):
        a = row('Apple MacBook Air 15.3" (M5/16GB/512GB) Midnight', "skroutz")
        b = row('Apple MacBook Air 15" 2026 (M5 Chip 10-Core/16GB/512GB SSD/10-Core GPU)')
        self.assertEqual((a.cpu, a.ramGB, a.ssdGB, a.os), ("m5", 16, 512, "macOS"))
        self.assertEqual((b.cpu, b.ramGB, b.ssdGB), ("m5", 16, 512))
        self.assertEqual(a.family, b.family)

    def test_ryzen_ai_spellings_agree(self):
        a = row('Acer Nitro V 16 AI ANV16 16" (Ryzen AI 300-9 365/16GB/1TB)', "skroutz")
        b = row("Acer Nitro V AI ANV16 (Ryzen AI 9 365/16GB/1TB SSD/GeForce RTX 5050 8GB/Windows 11)")
        self.assertEqual(a.cpu, b.cpu)
        self.assertEqual(a.family, b.family)  # the screen-sized 16 is not part of the family

    def test_missing_ram_stays_none(self):
        r = row('Dell Pro 15 Essential PV15255 15.6" (Ryzen 5-7520U/512GB)', "skroutz")
        self.assertIsNone(r.ramGB)
        self.assertEqual(r.ssdGB, 512)

    def test_eshop_prose(self):
        r = row('LAPTOP ASUS M1607KA-MB154W 16" WUXGA IPS RYZEN AI 5 330 16GB 512GB SSD NVME PCIE 4.0 WIN 11 HOME', "eshop")
        self.assertEqual((r.brand, r.cpu, r.ramGB, r.ssdGB, r.partNumber), ("Asus", "ryzen ai 330", 16, 512, "M1607KA-MB154W"))

    def test_rejects(self):
        for title, reason in (
            ('Asus Vivobook 15 15.6" (Core i5-1334U/8GB/256GB) Refurbished', "refurbished"),
            ("Τσάντα Laptop Lenovo 15.6 Μαύρη", "accessory"),
            ('Apple iPad Air 11" (M2/8GB/128GB)', "not-laptop"),
            ("Unknownbrand X1 (i5-1334U/8GB/256GB)", "no-identity"),
        ):
            with self.subTest(title=title):
                self.assertEqual(row(title).reject, reason)


class SettleTests(unittest.TestCase):
    def test_sources_join_on_the_tuple(self):
        rows = settled(("skroutz", 'Acer Nitro V 16 AI ANV16 16" (Ryzen AI 300-9 365/16GB/1TB)'),
                       ("bestprice", "Acer Nitro V AI ANV16 (Ryzen AI 9 365/16GB/1TB SSD/Windows 11)"))
        self.assertEqual(rows[0]["chip"], rows[1]["chip"])
        self.assertTrue(rows[0]["chip"])

    def test_different_ram_is_another_model(self):
        rows = settled(("skroutz", 'Asus Vivobook 14 14" (i5-1334U/12GB/256GB)'), ("bestprice", "Asus Vivobook 14 (Core i5-1334U/16GB/256GB SSD/Windows 11)"))
        self.assertNotEqual(rows[0]["chip"], rows[1]["chip"])

    def test_incomplete_tuple_without_part_number_never_bridges(self):
        rows = settled(("skroutz", 'Asus Vivobook 15 15.6" (Ryzen 5-125)'), ("bestprice", "Asus Vivobook 15 (Ryzen 5 125/16GB/512GB SSD/Windows 11)"))
        self.assertEqual(rows[0]["reject"], "no-identity")
        self.assertTrue(rows[1]["chip"])

    def test_part_number_completes_an_incomplete_title(self):
        rows = settled(("skroutz", 'Asus Vivobook 16 X1652XA-MB027W 16" (Ryzen 7-7840HS)'),
                       ("bestprice", "Asus Vivobook 16 X1652XA-MB027W (Ryzen 7 7840HS/8GB/512GB SSD/Windows 11)"))
        self.assertIsNone(rows[0]["reject"])
        self.assertEqual(rows[0]["chip"], rows[1]["chip"])

    def test_part_number_with_contradicting_values_is_a_family_code(self):
        rows = settled(("skroutz", "Asus Vivobook 16 X1652XA-MB027W (Ryzen 7-7840HS/8GB/512GB)"),
                       ("bestprice", "Asus Vivobook 16 X1652XA-MB027W (Ryzen 7 7840HS/16GB/1TB SSD/Windows 11)"))
        self.assertTrue(all(r["chip"] and not r["reject"] for r in rows))
        self.assertNotEqual(rows[0]["chip"], rows[1]["chip"])  # each tuple stands

    def test_part_number_supplies_the_gpu_a_title_leaves_out(self):
        rows = settled(("skroutz", 'HP Victus 15-fa2082wm 15.6" (i5-13420H/16GB/512GB)'),
                       ("shopflix", 'HP Victus 15-fa2082wm Laptop 15.6" IPS FHD 144Hz i5-13420H / 16GB / 512GB SSD / GeForce RTX 4050 / W11 Home'))
        self.assertEqual(rows[0]["chip"], rows[1]["chip"])
        self.assertIn("RTX 4050", rows[0]["chip"])

    def test_cpu_spellings_seen_in_the_trial(self):
        for title, cpu in (
            ('HP 250 G8 (i5-1135G7/8GB/256GB SSD/Iris Xe Graphics/FHD/Windows 10)', 'i5 1135g7'),
            ('Dell Pro Max 16 MC16255 16" (Ryzen AI PRO 300 Series-5 340/16GB/256GB)', 'ryzen ai 340'),
            ('Lenovo ThinkPad E14 Gen 8 (AMD) 14" (Ryzen 5-5 430/16GB/512GB)', 'ryzen 5 430'),
            ('Lenovo Legion 7 15ASH11 15.3" (Ryzen AI Max 300 Series-Max+ 392/64GB/1TB)', 'ryzen ai max 392'),
            ('Maxcom Office mBook 14 (J4125/8GB/256GB SSD/UHD Graphics 600/Windows 10)', 'j4125'),
        ):
            self.assertEqual(row(title).cpu, cpu, title)

    def test_comma_lists_and_ssd_number_titles(self):
        r = row('LAPTOP LENOVO THINKPAD L14 G7 14 WUXGA IPS,ULTRA5-325,32GB,1TB ,WIN11 PRO')
        self.assertEqual((r.cpu, r.ramGB, r.ssdGB), ('ultra 5 325', 32, 1000))
        r = row('Lenovo ThinkBook 15 Gen3 FullHD Ryzen3-5300 8GB SSD256 WPRO MineralGrey')
        self.assertEqual((r.ramGB, r.ssdGB), (8, 256))

    def test_ref_suffix_is_refurbished(self):
        self.assertEqual(row('Asus TUF Gaming F15 15.6" (i5-10300H/ 8GB/ 512GB SSD/ GeForce GTX 1650/ FHD/ W10 Home) (US Keyboard) REF').reject, 'refurbished')

    def test_skroutz_product_name_completes_a_short_card_title(self):
        short = 'Asus Vivobook S16 16" (Core 7-350)'
        full = 'Asus Vivobook S16 S5652MA-TK267 16" FHD+ 144Hz (Core 7-350/8GB/512GB SSD/No OS) (US Keyboard)'
        kw = dict(source="skroutz", native_id="1", url="https://www.skroutz.gr/s/1", price=705.0, shop_count=None, scraped_at="2026-12-06T00:00:00+00:00")
        def settle_one(**extra):
            d = nl.make_listing(title=short, **kw, **extra).to_dict()
            nl.settle([d])
            return d
        self.assertEqual(settle_one()["reject"], "no-identity")
        r = settle_one(identity_title=full)
        self.assertIsNone(r["reject"])
        self.assertEqual((r["ramGB"], r["ssdGB"], r["os"]), (8, 512, "None"))

    def test_more_trial_spellings(self):
        self.assertEqual(row('Lenovo ThinkPad P14s Gen 6 (Ryzen AI 9 HX Pro 370/64GB/1TB SSD/Radeon 890M/Windows 11)').cpu, 'ryzen ai hx 370')
        self.assertEqual(row('Lenovo ThinkPad E14 Gen 8 AMD 14" IPS FHD+ Ryzen AI 400 Series-AI 7 445/32GB/1TB SSD/W11 Pro').cpu, 'ryzen ai 445')
        self.assertEqual(row('Apple MacBook Pro 16" (2021) 16.2" 120Hz (M1-Max 10-core/32GB/1TB SSD) Space Gray').cpu, 'm1 max 10c')
        r = row('LAPTOP HP ELITEBOOK G1Q A37A4ET 14'' 2.2K TOUCH SNAPDRAGON X ELITE 16GB 1TB WIN11P')
        self.assertEqual((r.ramGB, r.ssdGB), (16, 1000))
        self.assertEqual(row('Dell Pro DC15250 15.6" FHD i7-1355U/40GB/1TB SSD/W11 Home').ramGB, 40)
        self.assertEqual(row('Pixel Genius Lite 14" Intel Celeron N3350, 6GB Ram,512 SSD').ssdGB, 512)

    def test_product_line_without_the_maker_and_screen_from_the_model_number(self):
        r = row('Legion Pro 5 16IAX10 16" (Ultra 7-255HX/32GB/1TB)')
        self.assertEqual(r.brand, 'Lenovo')
        a = settled(('bestprice', 'MSI Katana 15 HX C14WFOK-034XPLY (i7 14650HX/16GB/512GB SSD/GeForce RTX 5060 8GB/FreeDos)'),
                    ('bestprice', 'MSI Katana 17 HX C14WFOK-035XPLY (i7 14650HX/16GB/512GB SSD/GeForce RTX 5060 8GB/FreeDos)'))
        self.assertTrue(all(not x['reject'] for x in a))
        self.assertNotEqual(a[0]['chip'], a[1]['chip'])

    def test_series_only_titles_never_join(self):
        rows = settled(("skroutz", 'HP Omnibook 5 16" (Ryzen AI 400 Series/16GB/512GB)'),
                       ("shopflix", 'HP Omnibook 5 16" IPS Ryzen AI 400 Series/16GB/512GB SSD/W11 Home'),
                       ("skroutz", 'Lenovo ThinkPad X1 Carbon Gen 13 14" (Ultra 7/32GB/1TB)'),
                       ("shopflix", 'Lenovo ThinkPad X1 Carbon Gen 13 14" Ultra 7/32GB/1TB SSD/W11 Pro'))
        self.assertTrue(all(r["reject"] == "no-identity" for r in rows))

    def test_incomplete_rows_of_a_family_code_do_not_bridge_two_configurations(self):
        rows = settled(("shopflix", 'Lenovo Legion Pro 7 16IAX10H 16" Ultra 9-275HX/32GB/1TB SSD/GeForce RTX 5080/W11 Home'),
                       ("shopflix", 'Lenovo Legion Pro 7 16IAX10H 16" Ultra 9-275HX/64GB/1TB SSD/GeForce RTX 5080/W11 Home'),
                       ("skroutz", 'Lenovo Legion Pro 7 16IAX10H 16" (Ultra 9-275HX/1TB)'),
                       ("eshop", 'LAPTOP LENOVO LEGION 7 PRO 16IAX10H 16 WQXGA OLED,ULTRA9-275HX,64GB,1TB ,RTX 5090 24GB,WIN11H'))
        chips = {r["chip"] for r in rows if not r["reject"]}
        self.assertGreaterEqual(len(chips), 3)  # 32 GB / 5080, 64 GB / 5080 and 64 GB / 5090 stay apart

    def test_ryzen_ai_spellings_of_the_shops_agree(self):
        spellings = ("LAPTOP ASUS VIVOBOOK 16 M1607GA-MB004W 16'' WUXGA AMD RYZEN AI 7 445 16GB 512GB W11 HOME GR",
                     'Asus Vivobook 16 M1607GA-MB004W 16" IPS FHD+ Ryzen AI 400 Series-445/16GB/512GB SSD/W11 Home GR Keyboard',
                     'Asus Vivobook 16 M1607GA-MB004W 16" (Ryzen AI 7-445/16GB/512GB)')
        self.assertEqual(len({row(t).cpu for t in spellings}), 1)

    def test_macbook_pro_core_counts_are_separate_models(self):
        a = row('Apple MacBook Pro 14.2" M5 Pro-15-Core/24GB/1TB SSD/16-Core GPU Space Black')
        b = row('Apple MacBook Pro 14.2" M5 Pro-18-Core/24GB/1TB SSD/20-Core GPU Space Black')
        self.assertNotEqual(a.cpu, b.cpu)
        self.assertEqual(row('Apple MacBook Air 13.6" M4 Chip 10-Core/16GB/256GB SSD/8-Core GPU').cpu, "m4")

    def test_charger_in_the_box_is_not_an_accessory(self):
        self.assertIsNone(row('Lenovo ThinkPad T16 Gen 4 16" IPS FHD+ Ryzen AI 7 Pro-7 Pro 350/32GB/1TB SSD/W11 Pro με Φορτιστή 65W US Keyboard').reject)

    def test_screen_sizes_split_a_tuple(self):
        rows = settled(("skroutz", 'Apple MacBook Air 13.6" (M4/16GB/256GB)'), ("bestprice", 'Apple MacBook Air 15.3" (M4 Chip/16GB/256GB SSD)'),
                       ("shopflix", "Apple MacBook Air (M4/16GB/256GB)"))
        self.assertNotEqual(rows[0]["chip"], rows[1]["chip"])
        self.assertEqual(rows[2]["reject"], "no-identity")

    def test_idempotent(self):
        items = (("skroutz", 'MSI Thin 15 B12VE 15.6" (i5-12450H/16GB/1TB)'), ("bestprice", "MSI Thin 15 B12VE (Core i5 12450H/16GB/1TB SSD/Windows 11)"))
        rows = settled(*items)
        before = [dict(r) for r in rows]
        nl.settle(rows)
        self.assertEqual(rows, before)


class SpecTests(unittest.TestCase):
    """What the filters read; real titles of 2026-12-07. A title that does not state a spec leaves it None."""

    def test_resolution_panel_type(self):
        r = row('Asus Pro Art P16 H7606WP-SR229X 16" OLED UHD Ryzen AI 300 Series-9 HX 370/64GB/2TB SSD/Ge Force RTX 5070/W11 Pro Nano Black International English Keyboard')
        self.assertEqual((r.resolutionW, r.panel, r.osEdition, r.layout, r.laptopType), (3840, "OLED", "Windows 11 Pro", "INTL", "Notebook"))
        self.assertEqual(row("LAPTOP DELL XPS 14 DA14260 14.0 2.8K TOUCH,ULTRA X7 358H,32GB,1TB ,WIN11 PRO").resolutionW, 2880)
        r = row('Acer Aspire Go 15 AG15-21P-R5YG 15.6" IPS FHD (Ryzen 3/8GB/128GB SSD/W11 S) (US Keyboard)', "skroutz")
        self.assertEqual((r.resolutionW, r.panel, r.osEdition, r.layout), (1920, "IPS", "Windows 11 S", "US"))

    def test_intel_igpu_is_not_a_4k_screen(self):
        self.assertIsNone(row("Acer Chromebook CB315-3H-C2C3 (N4000/4GB/32GB Flash/UHD 600/Chrome OS)").resolutionW)
        self.assertIsNone(row('Acer Aspire 3 15.6" (i5-1235U/16GB/512GB SSD/Intel UHD Graphics/W11 Home)').resolutionW)

    def test_laptop_types(self):
        self.assertEqual(row('Dell Precision 3590 15.6" FHD (Ultra 7-165H/16GB/512GB SSD/RTX 500 Ada/W11 Pro) Grey (GR Keyboard)').laptopType, "Workstation")
        self.assertEqual(row("Asus Chromebook Flip CM14 CM1402FM2A-DS84FT-S (MediaTek 520/8GB/64GB Flash/Mali-G57 MC2/ChromeOS)").laptopType, "Chromebook")
        self.assertEqual(row('MSI Thin 15 B12VE 15.6" (i5-12450H/16GB/1TB)').laptopType, "Notebook")
        self.assertEqual(row('Lenovo Legion 5 15IRX10 15.6" (i7-14650HX/16GB/1TB SSD/RTX 5060/No OS)').laptopType, "Gaming")

    def test_blackwell_core_count_is_not_a_gpu(self):
        r = row("Asus ProArt P14 H7407BA-SM080X 14\" OLED Touchscreen 120Hz RTX Spark N1X-N1X/32GB/1.0TB SSD/Blackwell RTX 6144/")
        self.assertIsNone(r.gpu)

    def test_specs_survive_settle(self):
        rows = settled(("skroutz", 'Acer Aspire Go 15 AG15-21P-R5YG 15.6" IPS FHD (Ryzen 3/8GB/128GB SSD/W11 S) (US Keyboard)'))
        self.assertEqual((rows[0]["resolutionW"], rows[0]["panel"], rows[0]["osEdition"]), (1920, "IPS", "Windows 11 S"))


class LabelTests(unittest.TestCase):  # 2026-12-27
    def test_a_missing_screen_size_comes_from_the_same_chassis(self):
        def sizes(*titles):
            return [r["screenInch"] for r in settled(*(("skroutz", t) for t in titles))]
        legion = 'Lenovo Legion 5 15IRX10 {}(i7 13645HX/{}GB/512GB SSD/GeForce RTX 5060/FreeDos)'
        self.assertEqual(sizes(legion.format("", 24), legion.format('15.1" ', 16), legion.format('15.1" ', 32)), [15.1, 15.1, 15.1])
        self.assertEqual(sizes(legion.format("", 24), legion.format('15.1" ', 16)), [None, 15.1])  # one shop's word is not enough
        self.assertEqual(sizes(legion.format("", 24), legion.format('15.1" ', 16), legion.format('15.6" ', 32)), [None, 15.1, 15.6])
        self.assertEqual(sizes("Acer Nitro V15 Core 7 240H/16GB/RTX5050", 'Acer Nitro V18 18.5" Core 7 240H/16GB/RTX5050', 'Acer Nitro V18 18.5" Core 7 240H/32GB/RTX5050')[0], None)

    def test_a_missing_screen_size_comes_from_the_same_part_number(self):  # 2026-12-29
        def sizes(*titles):
            return [r["screenInch"] for r in settled(*(("skroutz", t) for t in titles))]
        bare, stated = "Asus TUF A18 FA808UM-S9058 (Ryzen 7-260/16GB/512GB SSD/RTX 5060/FreeDos)", 'Asus TUF A18 FA808UM-S9058 {}" (Ryzen 7-260/16GB/512GB/RTX 5060)'
        self.assertEqual(sizes(bare, stated.format(18)), [18, 18])  # one shop's word is enough: it is the same laptop
        self.assertEqual(sizes(bare, stated.format(18), stated.format(16))[0], None)
        # A field only: the name, so the address, stays without it.
        self.assertEqual([(r["screenInch"], '18"' in r["chip"]) for r in settled(("skroutz", bare), ("skroutz", stated.format(18).replace("/16GB", "/32GB")))],
                         [(18, False), (18, True)])
        # A processor's name or a chassis code is no part number: other laptops have it too.
        for one, other in [("Microsoft Surface 7 Copilot+ Touch (Snapdragon X Plus X1P-64-100/16GB/512GB SSD)", 'Microsoft Surface Copilot+ 13" Touch (Snapdragon X Plus X1P-64-100/16GB/512GB SSD)'),
                           ("Asus Zenbook A16 (Snapdragon X2 Elite X2E-88-100/16GB/512GB SSD)", 'Asus Zenbook A14 14" (Snapdragon X2 Elite X2E-88-100/16GB/1TB SSD)'),
                           ("Lenovo Legion Pro 5 16IAX10H (Ultra 7 255HX/16GB/1TB/RTX 5070)", 'Lenovo Legion Pro 5 16IAX10H 16" (Ultra 7 255HX/32GB/1TB/RTX 5070)')]:
            self.assertEqual(sizes(one, other)[0], None, one)

    def test_names_keep_the_makers_capitals(self):
        rows = settled(("skroutz", 'ASUS PROART P16 16" (Ryzen AI 9 HX 370/64GB/2TB/RTX 5070 Ti)'), ("eshop", 'LENOVO THINKBOOK G9 16" ULTRA 5 325 16GB 512GB SSD'))
        self.assertEqual([r["chip"] for r in rows], ['Asus ProArt P16 16" Ryzen AI HX 370 64GB 2TB RTX 5070 Ti',
                                                     'Lenovo ThinkBook G9 16" Ultra 5 325 16GB 512GB'])

    def test_a_screen_resolution_is_not_a_capacity(self):  # C4
        r = settled(("eshop", 'Energizer EnergyBook 15.6" Intel 6500Y 4GB / 128GB SSD 1920 x 1080 IPS Windows 11'))[0]
        self.assertEqual((r["ramGB"], r["ssdGB"]), (4, 128))
        self.assertEqual(r["chip"], 'Energizer EnergyBook 15.6" 6500Y 4GB 128GB')

    def test_ram_written_before_the_ssd_word_is_not_the_drive(self):
        r = settled(("eshop", 'Laptop GPD Win Mini GPD07-WMini884016001B Ryzen 7 8840U/7" FHD/16GB/SSD 1TB/Win 11'))[0]
        self.assertEqual((r["ramGB"], r["ssdGB"]), (16, 1000))

    def test_4_1tb_is_the_4tb_drive(self):
        r = settled(("skroutz", 'Lenovo ThinkPad T16g Gen 3 16" (Ultra 9-285HX/64GB/4.1TB SSD)'))[0]
        self.assertEqual((r["ssdGB"], r["chip"]), (4000, 'Lenovo ThinkPad T16g Gen 3 16" Ultra 9 285HX 64GB 4TB'))

    def test_a_bare_decimal_screen_size_fills_the_field(self):  # B5: the name stays as it was
        r = settled(("eshop", 'LAPTOP ASUS VIVOBOOK 15.6 INTEL CORE 3 304 8GB 256GB WIN 11 HOME'))[0]
        self.assertEqual(r["screenInch"], 15.6)
        self.assertNotIn('15.6', r["chip"])


if __name__ == "__main__":
    unittest.main()
