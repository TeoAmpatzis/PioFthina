"""Logo art is never a main photo (scraper/generic_art.json): skipped on download, removed when stored. No network."""
import io
import json
import random
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scraper"))
import images


def blocks(seed: int, size=(120, 90)) -> Image.Image:
    """A picture-like image: 12×9 random dark-to-mid blocks (never near-white, so trimming keeps it whole)."""
    rnd = random.Random(seed)
    img = Image.new("RGB", size)
    bw, bh = size[0] // 12, size[1] // 9
    for x in range(12):
        for y in range(9):
            v = rnd.randint(0, 200)
            img.paste((v, rnd.randint(0, 200), 255 - v), (x * bw, y * bh, (x + 1) * bw, (y + 1) * bh))
    return img


def png(img: Image.Image) -> bytes:
    out = io.BytesIO()
    img.save(out, "PNG")
    return out.getvalue()


def padded(img: Image.Image, scale: float = 1.0) -> Image.Image:
    """The same picture smaller or larger, on a wider white canvas (another shop's framing of it)."""
    w, h = int(img.width * scale), int(img.height * scale)
    canvas = Image.new("RGB", (w + 160, h + 60), "white")
    canvas.paste(img.resize((w, h)), (80, 30))
    return canvas


LOGO = blocks(1)  # stands in for a logo tile
TILE = "https://bbpcdn.pstatic.gr/tile.webp"  # the logo tile, framed by another shop
PHOTO = "https://b.scdn.gr/photo.jpg"  # a real photo of the product
TILE2 = "https://cdn.shopflix.gr/tile2.webp"  # the logo tile again, larger


def ref_hash(img: Image.Image) -> str:
    return format(images.dhash(images.square_webp(png(img), 320)), "016x")


class HashTests(unittest.TestCase):
    def test_list_file_loads_and_every_entry_is_a_hash(self):
        art = images.load_generic(images.GENERIC_ART)
        self.assertEqual({cat: len(h) for cat, h in art.items()}, {"cpu": 19, "storage": 5})

    def test_each_category_uses_only_its_own_entries(self):
        art = {"storage": [int(ref_hash(LOGO), 16)]}
        self.assertTrue(images.is_generic(png(padded(LOGO)), "storage", art))
        self.assertFalse(images.is_generic(png(padded(LOGO)), "cpu", art))

    def test_padded_and_rescaled_logo_matches_its_reference(self):
        art = {"cpu": [int(ref_hash(LOGO), 16)]}
        for img in (padded(LOGO), padded(LOGO, 1.7), LOGO):
            self.assertTrue(images.is_generic(png(img), "cpu", art))

    def test_another_picture_and_another_category_do_not_match(self):
        art = {"cpu": [int(ref_hash(LOGO), 16)]}
        self.assertFalse(images.is_generic(png(blocks(4)), "cpu", art))
        self.assertFalse(images.is_generic(png(padded(LOGO)), "case", art))

    def test_hash_helper_prints_the_hash_of_a_file(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "x.png"
            p.write_bytes(png(LOGO))
            out = io.StringIO()
            out.reconfigure = lambda **_: None  # main() sets UTF-8 on the real stdout
            with patch.object(sys, "argv", ["images.py", "--hash", str(p)]), patch.object(sys, "stdout", out):
                self.assertEqual(images.main(), 0)
            self.assertEqual(out.getvalue().strip(), ref_hash(LOGO))


class JobTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data, self.out = Path(self.tmp.name) / "data", Path(self.tmp.name) / "out"
        self.out.mkdir()
        self.art = self.out / "art.json"
        self.art.write_text(json.dumps({"cpu": [{"h": ref_hash(LOGO), "label": "test"}]}), encoding="utf-8")
        self.served = {TILE: png(padded(LOGO)), TILE2: png(padded(LOGO, 1.5)), PHOTO: png(blocks(4))}

    def tearDown(self):
        self.tmp.cleanup()

    def stage(self, cat: str, key: str, urls: list[str]) -> str:
        (self.data / cat).mkdir(parents=True, exist_ok=True)
        (self.data / cat / "image_urls.json").write_text(json.dumps({key: urls}), encoding="utf-8")
        return images.model_id(cat, key)

    def run_job(self, budget: int = 10) -> Mock:
        get = Mock(side_effect=lambda s, url: SimpleNamespace(content=self.served[url]))
        with patch.object(images.http, "session", return_value=Mock()), patch.object(images.http, "get", get), \
                patch.object(images.time, "sleep"), patch.object(images, "GENERIC_ART", self.art), \
                patch.object(sys, "argv", ["images.py", "--data", str(self.data), "--out", str(self.out), "--budget", str(budget)]):
            self.assertEqual(images.main(), 0)
        return get

    def index(self) -> dict:
        return json.loads((self.out / "index.json").read_text(encoding="utf-8"))

    def failed(self) -> dict:
        return json.loads((self.out / "failed.json").read_text(encoding="utf-8"))

    def test_a_logo_candidate_is_skipped_for_the_next_one(self):
        mid = self.stage("cpu", "Xeon w5-2455X", [TILE, PHOTO])
        self.run_job()
        self.assertEqual(self.index()[mid]["u"], PHOTO)

    def test_only_logo_art_leaves_no_photo_and_no_files(self):
        mid = self.stage("cpu", "Xeon w5-2455X", [TILE, TILE2])
        self.run_job()
        self.assertNotIn(mid, self.index())
        self.assertIn(mid, self.failed())
        self.assertEqual(list((self.out / "img").rglob(f"{mid}-*")) if (self.out / "img").exists() else [], [])

    def test_a_stored_logo_photo_is_removed_and_chosen_again(self):
        mid = self.stage("cpu", "Xeon w5-2455X", [TILE, PHOTO])
        images.write_sizes(png(LOGO), self.out / "img" / "cpu", mid)
        (self.out / "index.json").write_text(json.dumps({mid: {"c": "cpu", "s": "bestprice", "d": "2026-12-01", "u": TILE}}), encoding="utf-8")
        self.run_job()
        self.assertEqual(self.index()[mid]["u"], PHOTO)

    def test_a_cpu_fingerprint_leaves_other_categories_alone(self):
        mid = self.stage("case", "lianlio11dynamic", [TILE, PHOTO])
        self.run_job()
        self.assertEqual(self.index()[mid]["u"], TILE)

    def test_a_stored_photo_of_another_category_is_kept(self):
        mid = self.stage("case", "lianlio11dynamic", [TILE])
        images.write_sizes(png(LOGO), self.out / "img" / "case", mid)
        (self.out / "index.json").write_text(json.dumps({mid: {"c": "case", "s": "bestprice", "d": "2026-12-01", "u": TILE}}), encoding="utf-8")
        self.assertEqual(self.run_job().call_count, 0)
        self.assertIn(mid, self.index())

    def test_an_empty_list_changes_nothing(self):
        self.art.write_text("{}", encoding="utf-8")
        mid = self.stage("cpu", "Xeon w5-2455X", [TILE, PHOTO])
        self.run_job()
        self.assertEqual(self.index()[mid]["u"], TILE)


if __name__ == "__main__":
    unittest.main()
