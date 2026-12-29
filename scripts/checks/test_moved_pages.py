"""Run from the repo root: venv/Scripts/python scripts/checks/test_moved_pages.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from moved_pages import moved, pages


class MovedPagesTests(unittest.TestCase):
    def test_a_renamed_page_gets_a_line(self):
        self.assertEqual(moved({"/mouse/a": {"1", "2"}}, {"/mouse/b": {"1", "2", "3"}}, {}), ({"/mouse/a": "/mouse/b"}, []))

    def test_no_line_when_none_is_needed(self):
        for name, before, now, table in (
                ("still there", {"/mouse/a": {"1"}}, {"/mouse/a": {"2"}, "/mouse/b": {"1"}}, {}),
                ("another spelling", {"/mouse/a-b": {"1"}}, {"/mouse/ab": {"1"}}, {}),
                ("no longer sold", {"/mouse/a": {"1"}}, {"/mouse/b": {"2"}}, {}),
                ("has one", {"/mouse/a": {"1"}}, {"/mouse/b": {"1"}}, {"/mouse/a": "/mouse/c"})):
            with self.subTest(name):
                self.assertEqual(moved(before, now, table), ({}, []))

    def test_a_split_or_a_way_back_is_for_a_person(self):
        lines, notes = moved({"/mouse/a": {"1", "2"}}, {"/mouse/b": {"1"}, "/mouse/c": {"2"}}, {})
        self.assertEqual((lines, len(notes)), ({}, 1))
        lines, notes = moved({"/mouse/b": {"1"}}, {"/mouse/a": {"1"}}, {"/mouse/a": "/mouse/b"})  # a line would make a loop
        self.assertEqual((lines, len(notes)), ({}, 1))
        lines, notes = moved({"/laptops/a": {"1"}, "/psu/650w-bronze-sfx": {"2"}}, {"/laptops/b": {"1"}, "/psu/650w-bronze-atx": {"2"}}, {})
        self.assertEqual((lines, len(notes)), ({}, 2))

    def test_addresses_as_the_site_writes_them(self):
        def row(i, chip, **more):
            return {"id": str(i), "chip": chip, **more}
        self.assertEqual(pages("mouse", [row(1, "Razer Viper V3"), row(2, "Razer ViperV3"), row(3, "Razer ViperV3")]),
                         {"/mouse/razer-viperv3": {"1", "2", "3"}})  # the spelling most listings have
        self.assertEqual(list(pages("mouse", [row(1, "ViperV3"), row(2, "Viper V3")])), ["/mouse/viper-v3"])  # a tie: the first in the alphabet
        self.assertEqual(list(pages("storage", [row(1, "WD Red 4TB", media="HDD")])), ["/storage/wd-red-4tb-hdd"])


if __name__ == "__main__":
    unittest.main()
