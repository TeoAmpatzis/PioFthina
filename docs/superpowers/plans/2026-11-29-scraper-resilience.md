# Scraper Resilience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every scraper request goes through one careful path (retry, per-scope circuit breaker, per-source pace), maker catalogues retry and Thermaltake works again, stale sources show red sooner, and a WARP route for the shop workflows is tried behind a switch.

**Architecture:** `scraper/http_client.py` already has `get()` (blocked-response retry, run-wide retry allowance, per-host breaker) and a session wrapper that retries "no answer". We add `post()`, a breaker `scope`, a `waits` override and a `CircuitOpen` error, then move every direct `s.get`/`s.post` in sources, shipping and makers onto it, and lock that with a test. Everything else is small edits on top.

**Tech Stack:** Python 3.12 (`curl_cffi`, `selectolax`), plain `print`-style test scripts in `scripts/checks/`, Node `node:test` for `freshness.mjs`, GitHub Actions YAML.

**Spec:** `docs/superpowers/specs/2026-11-29-scraper-resilience-design.md`

## Global Constraints
- No commit or push without the owner's explicit "yes". Where a step says "Commit", **ask first**; never push.
- Commit messages carry no `Co-Authored-By` line and no mention of an AI (project rule; it overrides any default attribution).
- Run Python with `venv/Scripts/python` from the repo root; tests are `venv/Scripts/python scripts/checks/test_*.py`.
- Keep each file's line endings (`scraper/main.py` and `CLAUDE.md` are CRLF; check with `git diff` that no whole file flipped).
- No new dependencies. Actions stay pinned to commit SHAs.
- Do not push `public/data` from a local run.

## Review Focus
- A BestPrice **shipping** failure must not open the breaker for BestPrice **list** pages (same host). Pinned by the `scope` test in Task 1.
- A tripped host must fail fast with `CircuitOpen`, not wait out 20/60/120 s again. Task 1.
- `asus.catalogue` used `status_code != 200` to stop at the last sitemap; with `http.get` raising on 404 that loop must still end cleanly. Task 2.
- Shopflix JS chunks that 404 must not abort the Algolia key search. Task 2.
- BestPrice shipping at a slower pace must still fit the 90-minute `prices` job. Task 3 (measured in Task 7).
- Thermaltake sitemap URLs contain `&amp;`; fetching them un-decoded returns an error. Task 4.

## Corrections to the spec (found while planning)
- **Dead overrides:** the 140 `pgHz` entries are *not* dead. Checked against `public/data/monitor/latest.json`: 97 still match; the `on 0 listings` lines appear because each workflow only holds its own sources' listings. Only 43 ids are currently delisted (may come back). **No override changes in this plan.**
- **Maker catalogue fallback:** already how it works (a failed catalogue returns early and `apply` still reads the cache file). The fix is retry/backoff for the catalogue fetch, which Task 2 gets by using `http.get`.
- **"No answer" retry** already lives once, in the session wrapper; it stays there.

---

### Task 1: `http_client` — `post`, breaker `scope`, `waits`, `CircuitOpen`, connection failures count

**Files:**
- Modify: `scraper/http_client.py` (`_fetch`, `get`, new `post`, new `CircuitOpen`, `polite_sleep`)
- Test: `scripts/checks/test_http_stats.py` (append before the final `print`)

**Interfaces:**
- Produces:
  - `class CircuitOpen(RuntimeError)`
  - `get(s, url, scope: str | None = None, waits: tuple[float, ...] | None = None, **kwargs) -> Response`
  - `post(s, url, scope: str | None = None, waits: tuple[float, ...] | None = None, **kwargs) -> Response`
  - `polite_sleep(lo: float = 1.2, hi: float = 2.5) -> None`
  - breaker key = `scope` if given, else the URL's host.

- [ ] **Step 1: Write the failing tests** — append to `scripts/checks/test_http_stats.py`, just above the line `print(f"\n{ok} passed, {bad} failed")`:

```python
# --- get / post / breaker -------------------------------------------------------------------
http.RETRY_WAITS = (0.0, 0.0, 0.0)
http.CONNECT_WAITS = (0.0, 0.0)
s2 = http.session()

r = http.post(s2, base + "/ok", data={"pg": "2"})
expect("post goes through the same path and returns the body", (r.status_code, r.text), (200, "ok"))

http._failed_in_a_row.clear()
for _ in range(2):
    try:
        http.get(s2, base + "/403")
    except Exception:
        pass
try:
    http.get(s2, base + "/ok")
    got = "no error"
except http.CircuitOpen:
    got = "CircuitOpen"
expect("two blocked requests open the host breaker; the next request fails at once", got, "CircuitOpen")

http._failed_in_a_row.clear()
for _ in range(2):
    try:
        http.get(s2, base + "/403", scope="shipping")
    except Exception:
        pass
expect("a scope keeps its failures away from the plain host",
       http.get(s2, base + "/ok").text, "ok")

http._failed_in_a_row.clear()
calls = {"n": 0}
for _ in range(2):  # connection-level failure (nobody listens), after the session's own retries
    try:
        http.get(s2, "http://127.0.0.1:1/x", timeout=2)
    except http.CircuitOpen:
        calls["n"] = -1
    except Exception:
        calls["n"] += 1
expect("two connection failures in a row also open that host's breaker",
       (calls["n"], http._failed_in_a_row.get("127.0.0.1:1")), (2, 2))

http._failed_in_a_row.clear()
used = []
orig = http.time.sleep
http.time.sleep = lambda x: used.append(x)
http.RETRY_WAITS = (20.0, 60.0, 120.0)
http._retry_waited = 0.0
try:
    http.get(s2, base + "/403", waits=(1.0, 2.0))
except Exception:
    pass
http.time.sleep = orig
http.RETRY_WAITS = (0.0, 0.0, 0.0)
expect("`waits` replaces the default 20/60/120 s", used, [1.0, 2.0])
http._failed_in_a_row.clear()
```

- [ ] **Step 2: Run to verify it fails**

Run: `venv/Scripts/python scripts/checks/test_http_stats.py`
Expected: crash with `AttributeError: module 'http_client' has no attribute 'post'`.

- [ ] **Step 3: Implement** in `scraper/http_client.py`.

Replace `_fetch` (currently lines ~78–86) with:

```python
class CircuitOpen(RuntimeError):
    """The breaker for this host (or scope) is open: stop asking it for the rest of the run."""


def _fetch(s: requests.Session, method: str, url: str, **kwargs) -> requests.Response:
    """s.get / s.post, with one reconnect of the proxy tunnel and a second try when the tunnel itself failed."""
    call = getattr(s, method)
    try:
        return call(url, **kwargs)
    except Exception as e:
        if not _is_proxy_error(e) or not reconnect_proxy():
            raise
    return call(url, **kwargs)
```

Replace the whole `get` function (from `def get(` through its final `raise RuntimeError("Cloudflare challenge")`) with:

```python
def _request(method: str, s: requests.Session, url: str, scope: str | None, waits: tuple[float, ...] | None,
             **kwargs) -> requests.Response:
    key = scope or urlsplit(url).netloc
    waits = RETRY_WAITS if waits is None else waits
    with _breaker_lock:
        if _failed_in_a_row.get(key, 0) >= BREAKER_FAILURES:
            raise CircuitOpen(f"circuit open for {key}: {BREAKER_FAILURES} requests in a row failed")
    for attempt in range(len(waits) + 1):
        try:
            r = _fetch(s, method, url, **kwargs)
        except Exception:
            with _breaker_lock:  # no answer even after the session's own retries
                _failed_in_a_row[key] = _failed_in_a_row.get(key, 0) + 1
            raise
        why = _block(r)
        if why is None:
            with _breaker_lock:
                _failed_in_a_row[key] = 0
            r.raise_for_status()
            return r
        detail = f"{why} cf-mitigated={r.headers.get('cf-mitigated', '-')} server={r.headers.get('server', '-')}"
        if attempt == len(waits) or not _reserve_wait(waits[attempt]):
            print(f"  blocked: {detail} {url[:90]} — giving up (retry wait used: {_retry_waited:.0f}s)")
            break
        print(f"  blocked: {detail} {url[:90]} — retry {attempt + 1} in {waits[attempt]:.0f}s")
        s.cookies.clear()
        time.sleep(waits[attempt])
    with _breaker_lock:  # the retries ran out: one more failure in a row for this key
        _failed_in_a_row[key] = _failed_in_a_row.get(key, 0) + 1
    if r.status_code >= 400:
        r.raise_for_status()
    raise RuntimeError("Cloudflare challenge")


def get(s: requests.Session, url: str, scope: str | None = None, waits: tuple[float, ...] | None = None,
        **kwargs) -> requests.Response:
    """GET that waits and retries a blocked response (403/429/5xx, Cloudflare challenge).

    Cookies are cleared before a retry. Raises like `raise_for_status` (RuntimeError for a challenge page)
    once the retries or the run's retry allowance run out. `scope` names the circuit breaker (default: the
    host) so one kind of request can fail without silencing the host's other requests; `waits` replaces
    the default 20/60/120 s retry waits. An open breaker raises `CircuitOpen` at once."""
    return _request("get", s, url, scope, waits, **kwargs)


def post(s: requests.Session, url: str, scope: str | None = None, waits: tuple[float, ...] | None = None,
         **kwargs) -> requests.Response:
    """POST with the same retry and breaker rules as `get`."""
    return _request("post", s, url, scope, waits, **kwargs)
```

Replace `polite_sleep`:

```python
def polite_sleep(lo: float = 1.2, hi: float = 2.5) -> None:
    time.sleep(random.uniform(lo, hi))
```

Also update the module docstring's last sentence to "…so every request goes through `get` / `post`, which wait and retry them." (comment only).

- [ ] **Step 4: Run to verify it passes**

Run: `venv/Scripts/python scripts/checks/test_http_stats.py`
Expected: all lines `PASS`, last line `N passed, 0 failed`. (The earlier tests still pass: they use the session directly.)

- [ ] **Step 5: Commit** — ask the owner first. `git add scraper/http_client.py scripts/checks/test_http_stats.py` then `git commit -m "feat(scraper): http.post, breaker scopes, per-call retry waits, connection failures trip the breaker"`

---

### Task 2: Move every direct request onto `http.get` / `http.post` + guard test

**Files:**
- Modify: `scraper/sources/bestprice.py:71,90`, `scraper/sources/eshop.py:108`, `scraper/sources/snif.py:76`, `scraper/sources/shopflix.py:42,44,66`, `scraper/makers/common.py:38`, `scraper/makers/asus.py:30`
- Create: `scripts/checks/test_no_direct_requests.py`

**Interfaces:**
- Consumes: `http.get`, `http.post` from Task 1.
- Produces: a test that fails when any file in `scraper/sources/`, `scraper/makers/`, `scraper/shipping.py` calls `s.get(` / `s.post(` / `requests.get(` directly.

- [ ] **Step 1: Write the failing guard test** `scripts/checks/test_no_direct_requests.py`:

```python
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
```

- [ ] **Step 2: Run to verify it fails**

Run: `venv/Scripts/python scripts/checks/test_no_direct_requests.py`
Expected: exit 1, listing the lines in bestprice, eshop, snif, shopflix, common, asus and `shipping.py:69` (fixed in Task 3).

- [ ] **Step 3: Implement**, one edit per site:

`sources/bestprice.py`
```python
    r = http.get(s, category)          # was: r = s.get(category)
...
        r = http.post(                 # was: r = s.post(
            s, category,
            multipart=mp,
            headers={"X-GID": gid, "X-PAGINATION": "true", "X-BP-PAGE": "1", "Referer": category},
        )
```
(`r.raise_for_status()` lines may stay; they are harmless.)

`sources/eshop.py` line 108:
```python
            r = http.get(s, f"{BASE}/{path}?offset={page * PAGE_SIZE}&table={table[0] if table else 'PER'}&category={q}")
```

`sources/snif.py` line 76:
```python
            r = http.get(s, f"{BASE}/category/{cid}/" + (f"?page={page}" if page > 1 else ""))
```

`sources/shopflix.py`:
```python
    html = http.get(s, BASE + category_path).text
    for chunk in sorted(set(re.findall(r'(/_next/static/chunks/[^"]+\.js)', html))):
        try:
            js = http.get(s, BASE + chunk).text
        except Exception:  # a chunk that is gone is skipped, as before
            continue
...
        r = http.post(s, url, headers=headers, json=body)
```

`makers/common.py` `fetch`:
```python
def fetch(s, url: str) -> str:
    """A catalogue file (sitemap), with the shared retry/backoff; an HTTP error still raises, so
    makers.collect logs "catalogue failed" instead of an empty catalogue."""
    return http.get(s, url, timeout=60).text
```
and add `import http_client as http` at the top of `common.py` (check how `makers/__init__.py` imports it and use the same form).

`makers/asus.py` `catalogue`:
```python
    for i, sitemap in enumerate(SITEMAPS):
        try:
            r = http.get(s, sitemap, timeout=60)
        except Exception:
            if i == 0:
                raise  # the first sitemap must load, else the catalogue is wrong, not just short
            break  # the numbered sitemaps end somewhere
```
(add the `http` import the same way; remove the old `r.status_code` check.)

- [ ] **Step 4: Run guard + imports**

Run: `venv/Scripts/python scripts/checks/test_no_direct_requests.py` → only `shipping.py:69` remains (Task 3).
Run: `venv/Scripts/python -c "import sys; sys.path.insert(0,'scraper'); import sources.bestprice, sources.eshop, sources.snif, sources.shopflix, makers.common, makers.asus; print('ok')"` → `ok`.

- [ ] **Step 5: Commit** — ask first. Message: `refactor(scraper): sources and makers request through http.get/post`. Files: the 6 modified + the new test. (The guard turns green after Task 3; commit Tasks 2+3 together if the owner prefers a green tree.)

---

### Task 3: Shipping — own breaker scope, per-source pace, one-line failures

**Files:**
- Modify: `scraper/shipping.py` (`bestprice_offer`, `_refresh`, new `PAUSE`)
- Test: `scripts/checks/test_shipping_refresh.py` (create)

**Interfaces:**
- Consumes: `http.get(..., scope, waits)`, `http.CircuitOpen`, `http.polite_sleep(lo, hi)`.
- Produces: `shipping.PAUSE = {"skroutz": (1.2, 2.5), "bestprice": (3.0, 5.0)}`; `_refresh` stops on `CircuitOpen` and no longer keeps its own failure counter.

- [ ] **Step 1: Write the failing test** `scripts/checks/test_shipping_refresh.py`:

```python
"""shipping._refresh: stops when the breaker opens, one log line per failure, not a traceback.
Run from the repo root: venv/Scripts/python scripts/checks/test_shipping_refresh.py"""
import io
import sys
from contextlib import redirect_stdout

sys.path.insert(0, "scraper")
import http_client as http  # noqa: E402
import shipping  # noqa: E402

sleeps = []
http.time.sleep = lambda x: sleeps.append(x)
todo = [{"id": f"bestprice:{i}", "url": f"https://x/{i}", "price": 10.0} for i in range(5)]
seen = []


def fetch(s, url):
    seen.append(url)
    if len(seen) <= 2:
        raise RuntimeError("HTTP 403")
    if len(seen) == 3:
        raise http.CircuitOpen("open")
    return {"price": 10.0, "shipping": 1.0, "total": 11.0, "merchant": "m"}


shipping.FETCHERS["bestprice"] = fetch
cache = {}
buf = io.StringIO()
with redirect_stdout(buf):
    done = shipping._refresh("bestprice", todo, cache)
out = buf.getvalue()
ok = done == 0 and len(seen) == 3 and "Traceback" not in out and "circuit open" in out.lower()
print("PASS" if ok else f"FAIL done={done} seen={len(seen)} out={out!r}")
lo, hi = shipping.PAUSE["bestprice"]
ok2 = all(lo <= x <= hi for x in sleeps) and lo >= 3.0
print("PASS pace" if ok2 else f"FAIL pace {sleeps} {shipping.PAUSE}")
sys.exit(0 if ok and ok2 else 1)
```

- [ ] **Step 2: Run to verify it fails**

Run: `venv/Scripts/python scripts/checks/test_shipping_refresh.py`
Expected: `AttributeError: module 'shipping' has no attribute 'PAUSE'`.

- [ ] **Step 3: Implement** in `scraper/shipping.py`.

Near `BUDGET`:
```python
# Seconds between two item pages of a source. BestPrice's item pages passed at 5-8 s in the specs job and got
# 403 after ~20 pages at 1.2-2.5 s here (2026-11-29 runs); 3-5 s is the starting guess, tuned by the trial run.
PAUSE = {"skroutz": (1.2, 2.5), "bestprice": (3.0, 5.0)}
SHIPPING_WAITS = (15.0, 45.0)  # shorter than the default: a failed item page must not eat the run's retry allowance
```
`bestprice_offer`:
```python
def bestprice_offer(s, url: str) -> dict | None:
    r = http.get(s, url, scope="bestprice-shipping", waits=SHIPPING_WAITS)
    hash_m = ...
```
(delete the `r = s.get(url)` and `r.raise_for_status()` lines; keep the rest.)

`_refresh`:
```python
def _refresh(source: str, todo: list[dict], cache: dict) -> int:
    s = http.session()
    done = 0
    for i, l in enumerate(todo):
        if i:
            http.polite_sleep(*PAUSE[source])
        try:
            offer = FETCHERS[source](s, l["url"])
        except http.CircuitOpen as e:  # the source is down: the rest waits for the next run
            print(f"  shipping {source}: {e}, stopping")
            break
        except Exception as e:
            print(f"  shipping {source}: {type(e).__name__}: {str(e)[:100]} ({l['url'][:70]})")
            continue
        cache[l["id"]] = {**(offer or {"total": None}), "listingPrice": l["price"], "checked": now_iso()}
        done += 1
    return done
```
Remove the now-unused `import traceback` if nothing else uses it.

- [ ] **Step 4: Run tests**

Run: `venv/Scripts/python scripts/checks/test_shipping_refresh.py` → two `PASS`.
Run: `venv/Scripts/python scripts/checks/test_no_direct_requests.py` → `no direct requests`.
Run: `venv/Scripts/python scripts/checks/test_http_stats.py` → 0 failed.

- [ ] **Step 5: Commit** — ask first. `fix(scraper): BestPrice shipping on its own breaker scope, slower pace, one log line per failure`.

---

### Task 4: Thermaltake catalogue for the Shopify site

**Files:**
- Modify: `scraper/makers/thermaltake.py` (docstring header lines 1–13, `SITEMAP`, `PRODUCT`, `catalogue`; `VERSION` stays 2 — the page parser works unchanged)
- Create: `tests/fixtures/thermaltake-tower300.html`, `scripts/checks/test_makers_thermaltake.py`

**Interfaces:**
- Consumes: `fetch(s, url) -> str` from `makers/common` (Task 2).
- Produces: `thermaltake.catalogue(s) -> [{"url", "slug"}]` over `https://thermaltake.com/products/<slug>`.
- Checked on 2026-11-29: the existing `parse` already reads the Shopify pages (Tower 300 → `gpuMaxMm` 280, `coolerMaxMm` 210, fan mounts, included fans; ToughLiquid 360 → sockets). Only the catalogue is stale.

- [ ] **Step 1: Make the fixture** (trimmed live page: heading + spec table):

```bash
venv/Scripts/python - <<'EOF'
import sys, re; sys.path.insert(0, "scraper")
import http_client as http
from selectolax.parser import HTMLParser
h = http.session().get("https://thermaltake.com/products/the-tower-300-micro-tower-chassis").text
t = HTMLParser(h)
tables = [n.html for n in t.css("table") if "Clearance" in n.text()]
open("tests/fixtures/thermaltake-tower300.html", "w", encoding="utf-8").write(
    f"<html><body><h1>{t.css_first('h1').text(strip=True)}</h1>{''.join(tables)}</body></html>")
print(len(tables), "table(s) saved")
EOF
```
Expected: `1 table(s) saved` (if 2+, fine).

- [ ] **Step 2: Write the failing test** `scripts/checks/test_makers_thermaltake.py`:

```python
"""Thermaltake maker: Shopify catalogue + page parse. Run from the repo root:
venv/Scripts/python scripts/checks/test_makers_thermaltake.py"""
import sys
from pathlib import Path

sys.path.insert(0, "scraper")
from makers import thermaltake as T  # noqa: E402

INDEX = """<sitemapindex><sitemap><loc>https://thermaltake.com/sitemap_agentic_discovery.xml</loc></sitemap>
<sitemap><loc>https://thermaltake.com/sitemap_products_1.xml?from=1&amp;to=2</loc></sitemap></sitemapindex>"""
PRODUCTS = """<urlset><url><loc>https://thermaltake.com/products/the-tower-300-micro-tower-chassis</loc></url>
<url><loc>https://thermaltake.com/collections/cases</loc></url></urlset>"""
asked = []


def fake_fetch(s, url):
    asked.append(url)
    return PRODUCTS if "sitemap_products_1" in url else INDEX


T.fetch = fake_fetch
cat = T.catalogue(None)
bad = 0


def check(name, got, want):
    global bad
    print(("PASS " if got == want else "FAIL ") + name, "" if got == want else f"\n  got {got}\n  want {want}")
    bad += got != want


check("catalogue lists product pages only, slug from the handle",
      cat, [{"url": "https://thermaltake.com/products/the-tower-300-micro-tower-chassis",
             "slug": "the-tower-300-micro-tower-chassis"}])
check("the sitemap index URL is un-escaped (&amp; -> &) before it is fetched",
      "https://thermaltake.com/sitemap_products_1.xml?from=1&to=2" in asked, True)
html = Path("tests/fixtures/thermaltake-tower300.html").read_text(encoding="utf-8")
item = T.parse("https://thermaltake.com/products/the-tower-300-micro-tower-chassis", html)[0]
check("Tower 300: GPU and cooler clearance", (item["key"], item["gpuMaxMm"], item["coolerMaxMm"]),
      ("thermaltakethetower300", 280.0, 210.0))
sys.exit(1 if bad else 0)
```

- [ ] **Step 3: Run to verify it fails**

Run: `venv/Scripts/python scripts/checks/test_makers_thermaltake.py`
Expected: FAIL on the catalogue checks (old regex matches nothing; the old SITEMAP is requested).

- [ ] **Step 4: Implement** in `scraper/makers/thermaltake.py`:

```python
SITEMAP = "https://thermaltake.com/sitemap.xml"  # Shopify: an index of sitemap_products_N.xml (moved from Magento 2026-11)
PRODUCT = re.compile(r"https://thermaltake\.com/products/([a-z0-9-]+)$", re.I)


def catalogue(s) -> list[dict]:
    index = fetch(s, SITEMAP)
    parts = [u.replace("&amp;", "&") for u in re.findall(r"<loc>([^<]+)</loc>", index) if "sitemap_products_" in u]
    out = []
    for part in parts:
        out += [{"url": u, "slug": m.group(1)} for u in re.findall(r"<loc>([^<]+)</loc>", fetch(s, part))
                if (m := PRODUCT.match(u))]
    return out
```
Update the module docstring's first lines to say "(thermaltake.com, Shopify)" and the catalogue line to the new index; keep the row-table description.

- [ ] **Step 5: Run tests**

Run: `venv/Scripts/python scripts/checks/test_makers_thermaltake.py` → 3 `PASS`.
Live smoke (read-only): `venv/Scripts/python -c "import sys; sys.path.insert(0,'scraper'); import http_client as h; from makers import thermaltake as T; c=T.catalogue(h.session()); print(len(c), c[0])"` → a count in the thousands.

- [ ] **Step 6: Update backlog + commit** — in `docs/v2-backlog.md` item 21, append "Catalogue rewritten 2026-11-29 (page parser unchanged); first real fetch pending." Ask the owner, then commit `fix(scraper): Thermaltake catalogue for the Shopify site`.

---

### Task 5: Per-source freshness limits

**Files:**
- Modify: `scripts/checks/freshness.mjs`
- Create: `scripts/checks/freshness.test.mjs`
- Modify: `.github/workflows/ci.yml:45` (run the new test next to the js-budget one)

**Interfaces:**
- Produces: `stale(manifest, now, limits = LIMITS)` where `LIMITS = { skroutz: 30, default: 14 }` (hours); `MAX_HOURS` env still overrides **all** limits when set.

- [ ] **Step 1: Write the failing test** `scripts/checks/freshness.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stale } from './freshness.mjs';

const now = Date.parse('2026-11-29T20:00:00Z');
const at = (h) => new Date(now - h * 36e5).toISOString();
const manifest = { cats: { gpu: { sources: {
  skroutz: { updatedAt: at(20) }, eshop: { updatedAt: at(20) }, bestprice: { updatedAt: at(5) } } } } };

test('skroutz may be 30 h old, the 6-hourly shops only 14 h', () => {
  assert.deepEqual(stale(manifest, now), [['gpu', 'eshop', 20]]);
});
test('MAX_HOURS style override applies to every source', () => {
  assert.deepEqual(stale(manifest, now, { default: 4, skroutz: 4 }).map((x) => x[1]).sort(), ['bestprice', 'eshop', 'skroutz']);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `node --test scripts/checks/freshness.test.mjs`
Expected: first test FAILS (old code uses one 30 h limit → `[]`).

- [ ] **Step 3: Implement** in `scripts/checks/freshness.mjs`. Replace the `MAX_HOURS` constant and `stale`:

```js
// Skroutz runs about twice a day (30 h); the other sources every 6 h, so a day-part missed is already stale (14 h).
const OVERRIDE = Number(process.env.MAX_HOURS) || null;
export const LIMITS = OVERRIDE ? { default: OVERRIDE, skroutz: OVERRIDE } : { skroutz: 30, default: 14 };

/** The stale sources of a manifest: [category, source, age in hours]. */
export function stale(manifest, now, limits = LIMITS) {
  const out = [];
  for (const [cat, c] of Object.entries(manifest.cats ?? {}))
    for (const [source, s] of Object.entries(c.sources ?? {})) {
      const age = (now - Date.parse(s.updatedAt)) / 36e5;
      if (!(age <= (limits[source] ?? limits.default))) out.push([cat, source, Math.round(age)]);
    }
  return out;
}
```
In the `main` block replace `(limit ${MAX_HOURS} h)` with `(limit ${LIMITS[source] ?? LIMITS.default} h)` and the success line's `${MAX_HOURS}` with `its limit`. Update the header comment's `MAX_HOURS` line accordingly.

In `.github/workflows/ci.yml` line 45 change to:
`- run: node --test scripts/checks/js-budget.test.mjs scripts/checks/freshness.test.mjs && node scripts/checks/js-budget.mjs`

- [ ] **Step 4: Run tests**

Run: `node --test scripts/checks/freshness.test.mjs scripts/checks/js-budget.test.mjs` → all pass.
Run: `node scripts/checks/freshness.mjs` (live, read-only). Expected today: **exits 1 listing `eshop` sources** (they really are stale: this is the intended new signal).

- [ ] **Step 5: Commit** — ask first. `feat(checks): freshness limit 20 h for the shop sources, 30 h for Skroutz`.

---

### Task 6: WARP trial behind `SHOPS_WARP` (off by default)

**Files:**
- Modify: `.github/workflows/scrape-shops.yml` (job `prices`), `.github/workflows/scrape-peripherals.yml` (job `prices`)

**Interfaces:**
- Consumes: the repository variable `SHOPS_WARP` (Settings → Variables). Unset or not `1` = today's behaviour.

- [ ] **Step 1: Read the exact WARP block** in `.github/workflows/scrape.yml` lines 75–90 and the way it passes `SCRAPER_PROXY` to the scrape step (grep `SCRAPER_PROXY` there).

Run: `sed -n 70,100p .github/workflows/scrape.yml; grep -n SCRAPER_PROXY .github/workflows/scrape.yml`

- [ ] **Step 2: Copy that step into both workflows' `prices` job**, before the scrape step, adding `if: vars.SHOPS_WARP == '1'` to the step, and add to the scrape step (the one running `python -u scraper/main.py --only bestprice …`):

```yaml
        env:
          SCRAPER_PROXY: ${{ vars.SHOPS_WARP == '1' && 'socks5h://127.0.0.1:40000' || '' }}
```
Use the exact proxy address from `scrape.yml` if it differs. (`http_client.session()` treats an empty string as unset.)

- [ ] **Step 3: Validate the YAML**

Run: `venv/Scripts/python -c "import yaml,sys; [yaml.safe_load(open(f)) for f in ('.github/workflows/scrape-shops.yml','.github/workflows/scrape-peripherals.yml')]; print('ok')"` (install PyYAML into a temp env only if missing; otherwise `gh workflow view` after the push in Task 7).
Expected: `ok`.

- [ ] **Step 4: Commit** — ask first. `ci(scrape): optional Cloudflare WARP route for the shop workflows (SHOPS_WARP=1, off)`.

---

### Task 7: Verify offline, then live trials (needs the owner's push approval)

**Files:** none (runs and a short results note appended to `docs/PROJECT-STATE.md` under the scraper section).

- [ ] **Step 1: Offline suite**

Run: `for f in scripts/checks/test_*.py; do venv/Scripts/python $f > /dev/null && echo "ok $f" || echo "FAIL $f"; done`
Expected: no `FAIL` lines.
Run: `npm run check` → passes (no TS touched; confirms nothing else broke).

- [ ] **Step 2: Ask the owner:** "OK to push the branch and dispatch `scrape-shops`?" Wait for a clear yes. Never push `public/data`.

- [ ] **Step 3: Run A — WARP off.** `gh workflow run scrape-shops.yml` on the branch; when done:
`gh run view <id> --log | sed 's/^[^\t]*\t[^\t]*\t//' | grep -E "shipping bestprice|blocked:|circuit open|catalogue failed|\[timing\] requests without|scrape failed"`
Record: shipping refreshed N/60 per category, blocked count, total run minutes (must be < 90), Thermaltake `products, … worth fetching`, e-shop outcome (still down: expect `circuit open` after two categories, not nine).

- [ ] **Step 4: Run B — WARP on.** Owner sets repository variable `SHOPS_WARP=1`; dispatch again; record the same numbers.

- [ ] **Step 5: Decide with the numbers.** Pace: if shipping still hits the breaker at 3–5 s, raise `PAUSE["bestprice"]` toward (5.0, 8.0) and re-run, keeping the run under 90 min. WARP: keep `SHOPS_WARP=1` only if blocked+errors clearly fall and no shop starts failing; otherwise leave the variable unset. Write the measured numbers in `docs/PROJECT-STATE.md` (Greek, per that file's convention), ask, commit.

- [ ] **Step 6: Advisor.** Call the `advisor` tool (Opus-class reviewer) with the diff summary and the two runs' numbers before declaring done.

---

## Self-review
- **Spec coverage:** §1 → Tasks 1–2 (+ guard test); §2 → Tasks 1, 3 (pace, scope breaker, fast trip); §3 makers → Tasks 2, 4 (fallback and overrides corrected above); §4 → Task 5; §5 → Task 6 + 7. e-shop outage out of scope (Task 7 only confirms it is cheap and loud).
- **Placeholders:** none; Task 6 Step 1 reads the exact block it copies.
- **Types:** `CircuitOpen`, `get/post(s, url, scope, waits, **kw)`, `polite_sleep(lo, hi)`, `PAUSE`, `SHIPPING_WAITS` are used with the same names in Tasks 1–3 and 7.
