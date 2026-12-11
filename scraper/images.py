"""Product photos: one per model, downloaded once, stored as WebP in the images repo.

Runs in the images repo's own workflow (github.com/TeoAmpatzis/PioFthina-Images,
.github/workflows/images.yml), never inside the price scrape, with the main repo checked out:

  python <main>/scraper/images.py --data <main>/public/data --out <images repo> [--budget 3000] [--minutes 100]

- Candidates: public/data/<cat>/image_urls.json (written by main.write_image_urls from the pages
  the scrape already fetched; best first: BestPrice 500px, Shopflix 530px, Skroutz).
- Each model without a photo gets the first candidate that downloads and opens (http_client.get, with
  its own retry allowance), as img/<cat>/<id>-96.webp and -320.webp: contained in a white square.
  <id> = model_id(): the first 12 hex digits of sha1("<cat>\\0<model key>"), the same in
  src/lib/images.ts. index.json records {id: {"c": cat, "s": source, "d": date, "u": the URL it came from}}.
- blocklist.json (removal requests): a listed model is never downloaded, and its files and index
  entry are deleted on the next run. Entries: {"cat": "gpu", "model": "<model key>", "reason": ...}
  or {"id": "<id>"}.
- Order: the least covered category first (build_queue), so a new category is not starved by an older backlog.
  --minutes stops the loop cleanly before the job timeout, so the commit step always runs.
- A model whose candidates all fail is retried after RETRY_FAILED_DAYS (failed.json).
- generic_art.json (next to this file, code-owned): per category the dhash of shop logo art (Intel "inside"
  badges, Xeon/Core tiles…) that is not a photo of the product. A candidate within NEAR_BITS of one is skipped
  before anything is written, and a stored main photo that matches is removed and chosen again in the same run;
  a model with only logo art gets no photo (the site shows the category icon). New art: images.py --hash <file>.
"""

import argparse
import hashlib
import io
import json
import random
import sys
import time
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlparse

from PIL import Image, ImageOps

import http_client as http
from categories import CATEGORIES

SIZES = (96, 320)
QUALITY = 80
PAUSE = (0.3, 0.7)  # seconds between downloads (image CDNs, not the shops' pages)
RETRY_FAILED_DAYS = 7
NEAR_BITS = 6  # difference-hash bits two photos may differ by and still be one photo (padding, size, compression)
GENERIC_ART = Path(__file__).parent / "generic_art.json"  # logo art that is never a main photo (see that file)


def model_id(cat: str, key: str) -> str:
    return hashlib.sha1(f"{cat}\0{key}".encode("utf-8")).hexdigest()[:12]


def source_of(url: str) -> str:
    host = urlparse(url).netloc
    for name, part in (("bestprice", "pstatic.gr"), ("skroutz", "scdn.gr"), ("shopflix", "shopflix.gr"), ("kotsovolos", "productmarketingcloud.com")):
        if part in host:
            return name
    return "other"


def square_webp(raw: bytes, size: int) -> bytes:
    """Contained in a white square (shop photos are on white), WebP, no metadata."""
    img = Image.open(io.BytesIO(raw))
    img.load()
    img = img.convert("RGBA")
    img.thumbnail((size, size), Image.LANCZOS)
    bg = Image.new("RGB", (size, size), "white")
    bg.paste(img, ((size - img.width) // 2, (size - img.height) // 2), img)
    out = io.BytesIO()
    bg.save(out, "WEBP", quality=QUALITY, method=6)
    return out.getvalue()


def write_sizes(raw: bytes, out_dir: Path, name: str) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    files = {size: square_webp(raw, size) for size in SIZES}  # convert both before writing either
    for size, data in files.items():
        (out_dir / f"{name}-{size}.webp").write_bytes(data)


def dhash(raw: bytes) -> int:
    """64-bit difference hash of the photo flattened on white, cut to its content (near-white borders trimmed, so one
    press photo framed differently by two shops hashes alike), greyscale 9×8."""
    img = Image.open(io.BytesIO(raw))
    img.load()
    img = img.convert("RGBA")
    flat = Image.new("RGB", img.size, "white")
    flat.paste(img, (0, 0), img)
    grey = flat.convert("L")
    box = ImageOps.invert(grey).point(lambda v: 255 if v > 12 else 0).getbbox()
    if box:
        grey = grey.crop(box)
    px = list(grey.resize((9, 8), Image.LANCZOS).getdata())
    bits = 0
    for row in range(8):
        for col in range(8):
            bits = bits << 1 | (px[row * 9 + col] > px[row * 9 + col + 1])
    return bits


def near(a: int, b: int) -> bool:
    return bin(a ^ b).count("1") <= NEAR_BITS


def load_generic(path: Path) -> dict[str, list[int]]:
    """{cat: [dhash, …]} from generic_art.json; keys starting with "_" are notes."""
    return {cat: [int(e["h"], 16) for e in entries] for cat, entries in load(path, {}).items() if not cat.startswith("_")}


def is_generic(raw: bytes, cat: str, art: dict[str, list[int]]) -> bool:
    """Logo art listed for this category. Hashed as stored (the 320 px square), the form the list was taken from."""
    if not art.get(cat):
        return False
    h = dhash(square_webp(raw, 320))
    return any(near(h, g) for g in art[cat])


def load(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def dump(path: Path, data) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")


def blocked_ids(blocklist: list[dict]) -> set[str]:
    out = set()
    for e in blocklist:
        if e.get("id"):
            out.add(e["id"])
        elif e.get("cat") and e.get("model"):
            out.add(model_id(e["cat"], e["model"]))
    return out


def build_queue(data: Path, index: dict, failed: dict, blocked: set[str]) -> list:
    """Models still without a photo, the least covered category first, so a new category is never
    left waiting behind a backlog of older ones. Within a category the order is the file's."""
    retry_after = (date.today() - timedelta(days=RETRY_FAILED_DAYS)).isoformat()
    queues = []
    for cat in CATEGORIES:
        urls = load(data / cat / "image_urls.json", {})
        ids = {key: model_id(cat, key) for key in urls}
        have = sum(1 for mid in ids.values() if mid in index)
        strict = CATEGORIES[cat].photo_agree is not None
        todo = [(cat, key, ids[key], c) for key, c in urls.items()
                if (ids[key] not in index or (strict and index[ids[key]].get("u") not in c))  # strict: a stored photo must be a current candidate
                and ids[key] not in blocked and not failed.get(ids[key], "") > retry_after]
        if todo:
            queues.append((have / len(urls), todo))
    queues.sort(key=lambda q: q[0])  # stable: equal coverage keeps the registry order
    return [item for _, todo in queues for item in todo]


def orphans(data: Path, index: dict) -> list[str]:
    """Stored photos of a photo_agree category whose model has no candidate any more (its listings disagree, or it is
    gone): the category icon is better than a photo that may show another product. Nothing is removed from a category
    whose candidate file is empty or missing, so a failed scrape cannot wipe the photos."""
    out = []
    for cat, c in CATEGORIES.items():
        urls = load(data / cat / "image_urls.json", {})
        if c.photo_agree is None or not urls:
            continue
        valid = {model_id(cat, key) for key in urls}
        out += [mid for mid, e in index.items() if e["c"] == cat and mid not in valid]
    return out


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) == 4 and sys.argv[1] == "--id":  # images.py --id gpu "RTX 5060 8GB" -> its photo id
        print(model_id(sys.argv[2], sys.argv[3]))
        return 0
    if len(sys.argv) == 3 and sys.argv[1] == "--hash":  # images.py --hash <photo> -> its generic_art.json "h"
        print(format(dhash(square_webp(Path(sys.argv[2]).read_bytes(), 320)), "016x"))
        return 0
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, type=Path, help="the main repo's public/data")
    ap.add_argument("--out", required=True, type=Path, help="the images repo")
    ap.add_argument("--budget", type=int, default=3000, help="new photos per run")
    ap.add_argument("--minutes", type=float, default=0, help="stop cleanly after this long (0: no limit); keeps the job inside its timeout so the commit step always runs")
    args = ap.parse_args()
    out: Path = args.out
    index = load(out / "index.json", {})
    failed = load(out / "failed.json", {})
    blocked = blocked_ids(load(out / "blocklist.json", []))
    today = date.today().isoformat()
    s = http.session()

    # Removal requests first: delete any blocked model's files and index entry.
    for mid in sorted(blocked & set(index)):
        cat = index.pop(mid)["c"]
        for size in SIZES:
            (out / "img" / cat / f"{mid}-{size}.webp").unlink(missing_ok=True)
        print(f"removed {cat}/{mid} (blocklist)")

    for mid in orphans(args.data, index):
        cat = index.pop(mid)["c"]
        for size in SIZES:
            (out / "img" / cat / f"{mid}-{size}.webp").unlink(missing_ok=True)
        print(f"removed {cat}/{mid} (no photo agrees with the listings)")

    art = load_generic(GENERIC_ART)
    print(f"logo art: {sum(map(len, art.values()))} fingerprints ({', '.join(art) or 'none'})")
    for mid in [m for m, e in index.items() if art.get(e["c"])]:  # stored logo art: removed, chosen again below
        cat = index[mid]["c"]
        try:
            stored = (out / "img" / cat / f"{mid}-320.webp").read_bytes()
        except FileNotFoundError:
            continue
        if any(near(dhash(stored), g) for g in art[cat]):
            index.pop(mid)
            for size in SIZES:
                (out / "img" / cat / f"{mid}-{size}.webp").unlink(missing_ok=True)
            print(f"removed {cat}/{mid} (logo art, not the product)")

    todo = build_queue(args.data, index, failed, blocked)
    print(f"{len(index)} photos stored, {len(todo)} models without one, {len(blocked)} blocked; budget {args.budget}")

    done = 0
    deadline = time.monotonic() + args.minutes * 60 if args.minutes else None
    for cat, key, mid, candidates in todo[: args.budget]:
        if deadline and time.monotonic() > deadline:
            print(f"time limit ({args.minutes:g} min) reached")
            break
        for url in candidates:
            try:
                time.sleep(random.uniform(*PAUSE))
                raw = http.get(s, url).content
                if is_generic(raw, cat, art):  # all logo art -> failed.json, re-downloaded every RETRY_FAILED_DAYS (few models)
                    print(f"  {cat} {key[:40]}: logo art, skipped ({url[:70]})")
                    continue
                write_sizes(raw, out / "img" / cat, mid)
            except Exception as e:  # unreachable, not an image…: try the next candidate
                print(f"  {cat} {key[:40]}: {type(e).__name__} {str(e)[:80]} ({url[:70]})")
                continue
            index[mid] = {"c": cat, "s": source_of(url), "d": today, "u": url}
            failed.pop(mid, None)
            done += 1
            break
        else:
            failed[mid] = today
        if done and done % 200 == 0:
            dump(out / "index.json", index)  # keep progress if the job is stopped
            print(f"  {done} new photos")
    dump(out / "index.json", index)
    dump(out / "failed.json", failed)
    print(f"done: {done} new photos, {len(index)} in total, {len(failed)} models without a usable photo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
