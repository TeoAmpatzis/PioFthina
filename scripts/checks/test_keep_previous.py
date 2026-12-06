"""Unit test for main.keep_previous: a failed source keeps its previous listings for MAX_KEEP_HOURS after its last
good scrape, then loses them; an unknown last-good time keeps them. Run from the repo root: python scripts/checks/test_keep_previous.py"""
import sys

sys.path.insert(0, "scraper")
import main  # noqa: E402

OLD = [{"id": "snif:1"}]
NOW = "2026-12-07T08:30:00+00:00"
cases = [
    ("1 h old", "2026-12-07T07:30:00+00:00", OLD),
    ("exactly 48 h", "2026-12-05T08:30:00+00:00", OLD),
    ("48 h and a minute", "2026-12-05T08:29:00+00:00", []),
    ("days old", "2026-12-01T00:00:00+00:00", []),
    ("never scraped", None, OLD),
    ("unreadable time", "yesterday", OLD),
]
bad = 0
for name, last_ok, want in cases:
    got = main.keep_previous(OLD, last_ok, NOW)
    if got != want:
        bad += 1
        print(f"FAIL {name}: {got} != {want}")
print(f"{len(cases) - bad}/{len(cases)} ok")
sys.exit(1 if bad else 0)
