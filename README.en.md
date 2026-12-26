<p align="center">
  <a href="https://piofthina.gr">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/brand/wordmark-on-dark.png">
      <img src="public/brand/wordmark-on-light.png" width="380" alt="PioFthina">
    </picture>
  </a>
</p>

<h3 align="center">Greek PC-parts price comparison, with a PC builder that checks that the parts fit together.</h3>

<p align="center">
  <a href="README.md">🇬🇷 Ελληνικά</a> · 🇬🇧 English
</p>

<p align="center">
  <a href="https://piofthina.gr"><img src="https://img.shields.io/badge/Live%20site-piofthina.gr-10b981?style=flat-square&logo=cloudflare&logoColor=white" alt="Live site"></a>
  <a href="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/ci.yml"><img src="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/freshness.yml"><img src="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/freshness.yml/badge.svg" alt="Data freshness"></a>
  <a href="https://github.com/TeoAmpatzis/PioFthina/commits/main"><img src="https://img.shields.io/github/last-commit/TeoAmpatzis/PioFthina?style=flat-square&color=ff6a3d" alt="Last commit"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial-6366f1?style=flat-square" alt="License"></a>
</p>

<p align="center">
  <img src="docs/assets/readme/home-en.jpg" width="880" alt="PioFthina home: tell us your budget, we find the PC">
</p>

## Overview

PioFthina collects prices from **Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio and PowerPC.gr** (plus Kotsovolos for laptops), ranks every offer by what you really pay (price plus shipping), and keeps the price history. You can browse the categories, or tell the site your use and budget and get up to three complete PCs whose parts fit together.

There is no database. Python workers on GitHub Actions scrape and normalise the shops several times a day and commit static JSON; a React single-page app on Cloudflare Workers (static files only) reads it.

## What it does

- **Prices from many shops** for 9 PC-part categories (CPU, motherboard, RAM, graphics card, storage, PSU, case, CPU cooler, case fans), 4 peripherals (monitors, mice, headphones, mousepads), and laptops. Each model shows every shop's offer, shipping included, and its price history.
- **Guide** (`/guide`): a few questions (whole PC or one part, use, resolution, budget) and it answers with up to three PCs, or the best parts for the amount you give.
- **PC Builder** (`/builder`): build part by part, with a guided walk or a part list. Parts that will not fit are hidden, the power draw is added up, and the review groups the parts by shop. A build can be shared by link or copied as text.
- **Compatibility engine**: deterministic rules for sockets, memory type, clearances (GPU length, cooler height, radiators), PSU power and connectors, storage slots. Parts without verified measurements show "Fit not verified" instead of a guess.
- **Deals** (`/deals`): only real drops, meaning prices at least 7% below the usual price of the last 30 days. Discounts that shops state get their own badge and do not count as a deal.
- **My list** and **Compare**: save parts, and put models side by side.
- **Greek and English**, light and dark theme, built for phones from 360 px up.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/readme/catalogue-en.jpg" alt="Category page with filters"><br><sub><b>Categories</b>: filters, price histogram, sorting</sub></td>
    <td width="50%"><img src="docs/assets/readme/builder-en.jpg" alt="PC Builder"><br><sub><b>PC Builder</b>: parts that fit together</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/readme/deals-en.jpg" alt="Deals"><br><sub><b>Deals</b>: only real price drops</sub></td>
    <td width="50%"><img src="docs/assets/readme/product-en.jpg" alt="Product page with price history"><br><sub><b>Product page</b>: price history and the usual 30-day price</sub></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    S["Skroutz · BestPrice · Shopflix · e-shop.gr · Plaisio · PowerPC.gr"] --> P["Python scrapers (GitHub Actions)"]
    P --> J["public/data: static JSON, price history"]
    J --> V["Vite build, Cloudflare CDN"]
    V --> A["React + TypeScript SPA"]
    A --> E["Compatibility engine (Web Worker)"]
```

## Tech stack

React 18, TypeScript, Vite, Tailwind CSS, Lucide. Python (curl_cffi, selectolax) for the scrapers. Vitest and Playwright for the tests. GitHub Actions for CI and deploys, Cloudflare Workers for hosting.

<details>
<summary><b>Run it locally</b></summary>

```bash
git clone https://github.com/TeoAmpatzis/PioFthina.git
cd PioFthina
npm install
npm run dev        # http://localhost:5174
npm test           # unit tests (Vitest)
npm run build
```

The scrapers are optional (Python 3.12):

```bash
python -m venv venv
venv/Scripts/activate        # Unix: source venv/bin/activate
pip install -r scraper/requirements.txt
python scraper/main.py --category gpu
```

</details>

<details>
<summary><b>Project structure</b></summary>

```text
.github/workflows/   scrapers, history, CI, data freshness
docs/                project state, notes, screenshots
public/data/         static JSON: prices, models, history
scraper/             Python scrapers and normalisers
src/components/      pages: catalogue, product, builder, guide, deals, my list
src/engine/          compatibility rules and spec tables
src/lib/             data loading, filtering, price logic
src/shell/           header, menus, home, language
tests/               unit, compatibility and e2e tests
```

</details>

## License and notice

Code is under the [PolyForm Noncommercial 1.0.0](LICENSE) license: free for personal use, education and research; commercial use requires the written permission of the creator. The name *PioFthina*, its logo and marks may not be used without authorization.

Product names, logos, prices and retailer marks (Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr, Kotsovolos) belong to their respective holders. PioFthina is independent and is not affiliated with or endorsed by any shop or hardware maker. Prices and data are collected from publicly accessible third-party pages, are indicative and are provided without guarantee; the final price and the terms of purchase are determined by the shop.

<p align="center"><sub>© 2026 Θεόδωρος Αμπατζής (Theodoros Ampatzis)</sub></p>
