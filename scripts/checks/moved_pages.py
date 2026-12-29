"""Pages that are gone while their listings are on another page: drafts their lines for scraper/category_moves.json.

  moved_pages.py                     what this scrape moved: HEAD against public/data (the data jobs run it before their commit)
  moved_pages.py --since 2026-12-27  what every data commit since then moved (needs the git history)

It only reports, in the log and in the run's summary: a line also joins the old page's price history to the new one, so a
person reads it first. Listings that went to several pages get no line; a category ("/psu") may take their address.
shortcut: a listing one scrape misses and the next one renames is seen only by --since. Run that after a full scrape with the
code of today: on data that still has the names of older code it calls the newest lines "the opposite".
"""
import argparse
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scraper"))
import categories

KEYED = ("gpu", "cpu", "ram", "psu")  # src/lib/slug.ts: the address of these is their key's
# A laptop's name comes and goes with the shops that list it, and a name in the table is never given again (normalize_laptop.RETIRED).
READ = {"laptops": "add a line only if the shop changed the title",
        **dict.fromkeys(KEYED, "a group of products, add a line only if all it ever had went there")}


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower().replace("×", "x")).strip("-")


def pages(cat: str, listings: list[dict]) -> dict[str, set[str]]:
    """Address -> listing ids, as the site names its pages (src/lib/slug.ts modelSlug)."""
    models = defaultdict(list)
    for l in listings:
        models[categories.CATEGORIES[cat].model_key(l)].append(l)
    out = {}
    for key, rows in models.items():
        names = Counter(slug(f"{l['chip']} {l.get('media') or ''}" if cat == "storage" else l["chip"]) for l in rows)
        out[f"/{cat}/{slug(key) if cat in KEYED else min(names, key=lambda s: (-names[s], s))}"] = {l["id"] for l in rows}
    return out


def form(address: str) -> str:
    """One form for every spelling of an address (slugLookup)."""
    _, cat, *name = address.split("/")
    return address if cat in KEYED else f"/{cat}/{re.sub('[^a-z0-9]', '', ''.join(name))}"


def moved(before: dict[str, set[str]], now: dict[str, set[str]], table: dict[str, str]) -> tuple[dict[str, str], list[str]]:
    """(lines ready to read and add, notes on the pages that need a decision)."""
    alive, to = {form(a) for a in now}, {form(a): form(b) for a, b in table.items()}
    at = {i: address for address, ids in now.items() for i in ids}
    lines, notes = {}, []
    for old, ids in sorted(before.items()):
        targets = Counter(at[i] for i in ids if i in at)
        if form(old) in alive or form(old) in to or not targets:
            continue
        new, seen = next(iter(targets)), set()
        end = form(new)
        while end in to and end not in seen:
            seen.add(end)
            end = to[end]
        if len(targets) > 1:
            notes.append(f"{old} went to {len(targets)} pages: " + ", ".join(f"{a} ({n})" for a, n in targets.most_common()))
        elif end == form(old):
            notes.append(f"{old} went back to {new}: the table has the opposite line, take that out first")
        elif why := READ.get(old.split("/")[1]):
            notes.append(f"{old} went to {new}: {why}")
        else:
            lines[old] = new
    return lines, notes


def git(*args: str) -> str:
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True, encoding="utf-8", check=True).stdout


def stored(ref: str, cat: str) -> list[dict]:
    return json.loads(git("show", f"{ref}:public/data/{cat}/latest.json"))["listings"]


def since(date: str, cat: str) -> dict[str, set[str]]:
    """Every page of the category since `date`: its latest spelling, all the listings it had."""
    path = f"public/data/{cat}/latest.json"
    commits = git("log", "-1", "--format=%h", f"--until={date}", "--", path).split()
    commits += git("log", "--reverse", "--format=%h", f"--since={date}", "--", path).split()
    spelling, ids = {}, defaultdict(set)
    for commit in commits:
        for address, found in pages(cat, stored(commit, cat)).items():
            spelling[form(address)] = address
            ids[form(address)] |= found
    return {spelling[f]: found for f, found in ids.items()}


def report(lines: dict[str, str], notes: list[str]) -> None:
    if not lines and not notes:
        print("moved pages: none without a redirect")
        return
    text = "\n".join(["```", *(f' "{a}": "{b}",' for a, b in lines.items()), "```", *(f"- {n}" for n in notes)])
    title = f"{len(lines) + len(notes)} pages moved without a redirect ({len(notes)} need a decision)"
    print(f"{title}\n{text}")
    if os.environ.get("GITHUB_ACTIONS") == "true":
        print(f"::warning::{title}: lines for scraper/category_moves.json in this run's summary")
    if summary := os.environ.get("GITHUB_STEP_SUMMARY"):
        with Path(summary).open("a", encoding="utf-8") as out:
            out.write(f"\n### {title}\n\nFor `scraper/category_moves.json`, after a look:\n\n{text}\n")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--since", help="a date git understands")
    args = parser.parse_args()
    before, now = {}, {}
    for cat in categories.CATEGORIES:
        before |= since(args.since, cat) if args.since else pages(cat, stored("HEAD", cat))
        now |= pages(cat, json.loads((ROOT / f"public/data/{cat}/latest.json").read_text(encoding="utf-8"))["listings"])
    report(*moved(before, now, json.loads((ROOT / "scraper/category_moves.json").read_text(encoding="utf-8"))))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
