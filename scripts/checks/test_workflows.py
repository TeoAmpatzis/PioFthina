"""The rules of the data workflows, read from the YAML text (the project has no YAML library).
Run from the repo root: venv/Scripts/python scripts/checks/test_workflows.py"""
import re
import sys
from pathlib import Path

ROOT = Path.cwd()
SHOPS = ["bestprice", "eshop", "kotsovolos", "plaisio", "powerpc", "shopflix"]
ACTION = "uses: ./.github/actions/commit-data"
results = []


def expect(name, cond, detail=""):
    results.append(bool(cond))
    print(("PASS " if cond else "FAIL ") + name + (f"  ({detail})" if detail else ""))


def read(path: str) -> str:
    p = ROOT / path
    return p.read_text(encoding="utf-8") if p.exists() else ""


def job(workflow: str, name: str) -> str:
    """The text of one job: from its own line to the next job or the end of the file."""
    jobs = workflow.split("\njobs:\n", 1)[-1]
    m = re.search(rf"^  {name}:\n(.*?)(?=^  \w[\w-]*:\n|\Z)", jobs, re.S | re.M)
    return m.group(1) if m else ""


def command(job_text: str) -> str:
    m = re.search(r"scraper/main\.py[^\n]*", job_text)
    return m.group(0) if m else ""


shops = read(".github/workflows/scrape-shops.yml")
prices, specs = job(shops, "prices"), job(shops, "specs")
prices_cmd, specs_cmd = command(prices), command(specs)

expect("scrape-shops has a prices job and a specs job", prices and specs)
expect("no other job scrapes", shops.count("scraper/main.py") == 2, f"{shops.count('scraper/main.py')} commands")
expect("prices fetches no spec page", "--specs-budget 0" in prices_cmd and "--makers-budget 0" in prices_cmd
       and "--specs-only" not in prices_cmd, prices_cmd)
expect("specs fetches no list page", "--specs-only" in specs_cmd, specs_cmd)
for label, cmd in (("prices", prices_cmd), ("specs", specs_cmd)):
    expect(f"{label} names the six shops and not Skroutz", sorted(re.findall(r"--only (\w+)", cmd)) == SHOPS, cmd)
expect("specs runs only after prices succeeded", re.search(r"^    needs: prices$", specs, re.M))
for label, text in (("prices", prices), ("specs", specs)):
    expect(f"{label} starts from the latest main", "ref: main" in text)
    expect(f"{label} has its own time limit", re.search(r"^    timeout-minutes: \d+$", text, re.M))
    expect(f"{label} commits through the shared action", ACTION in text)
    expect(f"{label} passes the owner's manual choices", "allow_shrink: ${{ inputs.allow_history_shrink }}" in text
           and "drop_tag: ${{ inputs.allow_data_drop }}" in text)
JOBQ = r"^    concurrency:\n      group: scrape\n      cancel-in-progress: false\n      queue: max$"
expect("the scraping jobs share one queue and the gate stays outside it", len(re.findall(JOBQ, shops, re.M)) == 2
       and "concurrency" not in job(shops, "gate") and not re.search(r"^concurrency:", shops, re.M))
expect("the commit step is no longer copied into the workflow", "git pull --rebase" not in shops)

per = read(".github/workflows/scrape-peripherals.yml")
per_prices, per_specs = job(per, "prices"), job(per, "specs")
per_cmds = (command(per_prices), command(per_specs))
expect("scrape-peripherals has the same two jobs and no other scraper command", per_prices and per_specs and per.count("scraper/main.py") == 2)
expect("peripherals name the six shops and not Skroutz", all(sorted(re.findall(r"--only (\w+)", c)) == SHOPS for c in per_cmds), per_cmds)
expect("peripherals prices fetch no spec page, specs no list page", "--specs-budget 0" in per_cmds[0] and "--specs-only" in per_cmds[1] and "--specs-only" not in per_cmds[0])
expect("peripherals share the queue and the commit action", len(re.findall(JOBQ, per, re.M)) == 2 and not re.search(r"^concurrency:", per, re.M) and per.count(ACTION) == 2)
expect("peripherals need prices, start from main, have time limits", re.search(r"^    needs: prices$", per_specs, re.M) and "ref: main" in per_prices and "ref: main" in per_specs and len(re.findall(r"^    timeout-minutes: \d+$", per, re.M)) == 2)
in_peripherals = {c for cmd in per_cmds for c in re.findall(r"--category (\w+)", cmd)}
skipped_in_shops = {c for cmd in (prices_cmd, specs_cmd) for c in re.findall(r"--skip-category (\w+)", cmd)}
expect("scrape-shops skips exactly the categories scrape-peripherals takes", in_peripherals == skipped_in_shops and len(in_peripherals) == 5, f"{in_peripherals} / {skipped_in_shops}")
expect("both peripherals commands list the same categories", all(set(re.findall(r"--category (\w+)", c)) == in_peripherals for c in per_cmds))
main_peripherals = set(re.findall(r"\w+", re.search(r"PERIPHERALS = \{([^}]*)\}", read("scraper/main.py")).group(1)))
expect("main.PERIPHERALS (run order) matches the peripherals workflow", main_peripherals == in_peripherals, f"{main_peripherals} / {in_peripherals}")

action = read(".github/actions/commit-data/action.yml")
for line in (
    'git config user.email "189219701+TeoAmpatzis@users.noreply.github.com"',
    'git config merge.history.driver "python scraper/merge_history.py driver %O %A %B %P"',
    "git pull --rebase -X theirs origin main",
    "python scraper/merge_history.py check origin/main $ALLOW_SHRINK",
    "git push origin HEAD:main",
):
    expect(f"the action keeps: {line[:48]}", line in action)
MOVED = 'python scripts/checks/moved_pages.py || echo "::warning::moved_pages.py failed"\n'  # a failed report must not stop the data
expect("both commit steps report the pages that moved, before the commit",
       all(0 <= text.find(MOVED) < text.find("git add public/data") for text in (action, read(".github/workflows/scrape.yml"))))
expect("the action reports the data commit", action.count('echo "data_commit=$(git rev-parse HEAD)" >> "$GITHUB_OUTPUT"') == 2)
expect("no co-author line in data commits", "Co-Authored-By" not in action)

# Shipping has its own run (2026-12-06, owner: every run under 30 minutes): the list jobs apply cached totals and fetch none.
ship = read(".github/workflows/shipping.yml")
ship_cmd = command(ship)
expect("the list jobs fetch no shipping page", all("--no-shipping" in c for c in (prices_cmd, per_cmds[0])), (prices_cmd, per_cmds[0]))
expect("shipping.yml only refreshes shipping: BestPrice, then Skroutz's totals", ship.count("scraper/main.py") == 2 and ship.count("--shipping-only") >= 2
       and "--shipping-only" in ship_cmd and re.findall(r"scraper/main\.py[^\n]*?--only (\w+)", ship) == ["bestprice", "skroutz"], ship_cmd)
expect("shipping.yml uses WARP, the shared queue and the commit action", "SCRAPER_PROXY: socks5h://127.0.0.1:40000" in ship and ACTION in ship
       and re.search(r"^concurrency:\n  group: scrape\n  cancel-in-progress: false\n  queue: max$", ship, re.M))
expect("shipping.yml starts from the latest main and has a time limit", "ref: main" in ship and re.search(r"^    timeout-minutes: \d+$", ship, re.M))
expect("shipping.yml runs on a schedule", re.search(r"^    - cron: ", ship, re.M))

# Freshness gate (2026-12-06): each data workflow wakes every 2 h at an odd minute and runs only when its data is older than 5 h.
for name in ("scrape", "scrape-shops", "scrape-peripherals"):
    wf = read(f".github/workflows/{name}.yml")
    expect(f"{name} has a gate and its scraping job waits for it", f"skroutz_gate.py --workflow {name}.yml" in wf
           and "needs.gate.outputs.run == 'true'" in wf)
    expect(f"{name} wakes every 2 h at an odd minute", re.search(r'cron: "\d*[13579] [\d-]+/2 \* \* \*"', wf))

print(f"\n{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
