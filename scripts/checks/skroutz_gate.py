"""Decide whether a scheduled scrape should run (the gate job of scrape.yml, scrape-shops.yml and scrape-peripherals.yml).

The workflow wakes every 2 hours, but a run only goes ahead when the oldest of its sources' published data is older than
FRESH_HOURS (normally three real scrapes a day) and the last real run did not fail less than COOLDOWN_HOURS ago
(Cloudflare blocks are not hammered). A failed run is therefore retried within hours, not a whole day later,
so the site's Skroutz data stays under its 24 h "outdated" mark. A manual run always goes ahead.

Usage in a workflow: python scripts/checks/skroutz_gate.py --workflow scrape-shops.yml --sources bestprice,eshop,shopflix --probe gpu
(reads GITHUB_EVENT_NAME, GITHUB_REPOSITORY, GH_TOKEN)
and writes run=true|false to $GITHUB_OUTPUT. The decision itself is `decide`, tested offline.
"""
import argparse
import json
import os
import subprocess
import urllib.request
from datetime import datetime, timedelta, timezone

FRESH_HOURS = 5  # younger published data: nothing to do (GitHub starts a wake-up up to ~2.5 h late, a run takes ~1 h: about 8 h worst case)
COOLDOWN_HOURS = 3  # after a failed run, wait this long before trying again


def _parse(text: str | None) -> datetime | None:
    try:
        return datetime.fromisoformat((text or "").replace("Z", "+00:00"))
    except ValueError:
        return None


def decide(event: str, data_updated_at: str | None, last_conclusion: str | None, last_ended_at: str | None,
           now: datetime, fresh_hours: float = FRESH_HOURS) -> tuple[bool, str]:
    if event != "schedule":
        return True, "manual run"
    ended = _parse(last_ended_at)
    if last_conclusion == "failure" and ended and now - ended < timedelta(hours=COOLDOWN_HOURS):
        return False, f"cooldown: the last run failed at {last_ended_at}"
    updated = _parse(data_updated_at)
    if updated and now - updated < timedelta(hours=fresh_hours):
        return False, f"fresh: data is from {data_updated_at}"
    return True, "data is old or its age is unknown"


def oldest_read(srcs: dict, sources: list[str]) -> str | None:
    """The oldest update time among the sources that were read this time. A source that failed (ok false, it keeps the
    old time) or returned nothing, or that is missing, is skipped, or one dead source would make every wake-up scrape.
    None when no source qualifies, which runs the scrape."""
    times = [m.get("updatedAt") for s in sources if (m := srcs.get(s)) and m.get("ok") is True and m.get("count") and m.get("updatedAt")]
    return min(times) if times else None


def _published_time(repo: str, sources: list[str], probe: str) -> str | None:
    """main's oldest read time of `sources` in the `probe` category (one run writes every category, so one stands for all)."""
    url = f"https://raw.githubusercontent.com/{repo}/main/public/data/{probe}/latest.json"
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            return oldest_read(json.load(r).get("sources", {}), sources)
    except Exception:  # unreachable or malformed: treat as unknown, which runs the scrape
        return None


def _last_real_run(repo: str, workflow: str) -> tuple[str | None, str | None]:
    """Conclusion and end time of the last completed run that really ran (a skipped gate run counts as success, so it
    is not used to decide freshness, only failures matter here)."""
    out = subprocess.run(
        ["gh", "run", "list", "--repo", repo, "--workflow", workflow, "--status", "completed", "--limit", "1",
         "--json", "conclusion,updatedAt", "--jq", '.[0] | "\\(.conclusion) \\(.updatedAt)"'],
        capture_output=True, text=True,
    ).stdout.strip()
    parts = out.split(" ", 1)
    return (parts[0], parts[1]) if len(parts) == 2 and parts[0] != "null" else (None, None)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--workflow", default="scrape.yml")
    ap.add_argument("--sources", default="skroutz", help="comma-separated; the gate looks at the oldest")
    ap.add_argument("--probe", default="gpu", help="category whose latest.json carries the times")
    ap.add_argument("--fresh-hours", type=float, default=FRESH_HOURS)
    a = ap.parse_args()
    repo = os.environ["GITHUB_REPOSITORY"]
    event = os.environ.get("GITHUB_EVENT_NAME", "")
    conclusion, ended = _last_real_run(repo, a.workflow)
    run, why = decide(event, _published_time(repo, a.sources.split(","), a.probe), conclusion, ended,
                      datetime.now(timezone.utc), a.fresh_hours)
    print(f"gate: run={str(run).lower()} ({why})")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"run={str(run).lower()}\n")
