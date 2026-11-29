"""Every request must go through http_client.get / .post (retry, breaker, counters).
Run from the repo root: venv/Scripts/python scripts/checks/test_no_direct_requests.py"""
import re
import sys
from pathlib import Path

DIRECT = re.compile(r"\b(?:s|t|sess|session|requests)\.(?:get|post)\(")
files = [*Path("scraper/sources").glob("*.py"), *Path("scraper/makers").glob("*.py"), Path("scraper/shipping.py")]
bad = [f"{f}:{n}: {line.strip()}" for f in files for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1)
       if DIRECT.search(line) and not line.lstrip().startswith("#")]
print("\n".join(bad) or "no direct requests")
sys.exit(1 if bad else 0)
