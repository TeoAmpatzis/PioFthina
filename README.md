# PioFthina

<p align="center">
  <strong>Greek PC-parts price comparison, with a PC builder that checks that the parts fit together.</strong>
</p>

<p align="center">
  <a href="https://gpu-prices-gr.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-gpu--prices--gr.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo"></a>
  <img src="https://img.shields.io/badge/Version-0.9.0-ff6a3d?style=for-the-badge" alt="Version 0.9.0">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-6366f1?style=for-the-badge" alt="License"></a>
</p>

<p align="center">
  <img src="docs/assets/v4/01-home.jpg" width="860" alt="PioFthina home: tell us your budget, we find the PC">
</p>

## Overview

PioFthina collects prices from **Skroutz, BestPrice, Shopflix, Snif and e-shop.gr**, ranks every offer by what you really pay (price plus shipping), and keeps the price history. You can browse 13 categories, or tell the site your use and budget and get up to three complete PCs whose parts fit together.

There is no database. Python workers on GitHub Actions scrape and normalise the shops several times a day and commit static JSON; a React single-page app on Vercel reads it.

## What it does

- **Prices from 5 shops** for 9 PC-part categories (CPU, motherboard, RAM, graphics card, storage, PSU, case, CPU cooler, case fans) and 4 peripherals (monitors, mice, headphones, mousepads). Each model shows every shop's offer, shipping included, and its price history.
- **Guide** (`/guide`): a few questions (whole PC or one part, use, resolution, budget) and it answers with up to three PCs, or the best parts for the amount you give.
- **PC Builder** (`/builder`): build part by part, with a guided walk or a part list. Parts that will not fit are hidden, the power draw is added up, and the review groups the parts by shop. A build can be shared by link or copied as text.
- **Compatibility engine**: deterministic rules for sockets, memory type, clearances (GPU length, cooler height, radiators), PSU power and connectors, storage slots. Parts without verified measurements show "Fit not verified" instead of a guess.
- **Deals** (`/deals`): the models whose price dropped the most, in numbered pages.
- **My list** and **Compare**: save parts, and put models side by side.
- **Greek and English**, light and dark theme, built for phones from 360 px up.

<p align="center">
  <img src="docs/assets/v4/03-builder.jpg" width="430" alt="PC Builder">
  <img src="docs/assets/v4/02-catalogue.jpg" width="430" alt="Category page">
</p>
<p align="center">
  <img src="docs/assets/v4/05-guide.jpg" width="430" alt="Guide">
  <img src="docs/assets/v4/04-deals.jpg" width="430" alt="Deals">
</p>

## Architecture

```mermaid
flowchart LR
    S["Skroutz · BestPrice · Shopflix · Snif · e-shop.gr"] --> P["Python scrapers (GitHub Actions)"]
    P --> J["public/data: static JSON, price history"]
    J --> V["Vite build, Vercel CDN"]
    V --> A["React + TypeScript SPA"]
    A --> E["Compatibility engine (Web Worker)"]
```

## Tech stack

React 18, TypeScript, Vite, Tailwind CSS, Lucide. Python (curl_cffi, selectolax) for the scrapers. Vitest and Playwright for the tests. GitHub Actions and Vercel for CI and hosting.

## Run it locally

```bash
git clone https://github.com/TeoAmpatzis/PioFthina.git
cd PioFthina
npm install
npm run dev        # http://localhost:5173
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

## Project structure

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

## License and notice

Code is under the [PolyForm Noncommercial 1.0.0](LICENSE) license: free for personal use, education and research; commercial use needs written permission. The name *PioFthina*, its logo and marks may not be used without authorization.

Product names, logos, prices and retailer marks (Skroutz, BestPrice, Shopflix, Snif, e-shop.gr) belong to their owners. PioFthina is independent and is not affiliated with or endorsed by any shop or hardware maker.

<p align="center"><sub>© 2026 Teo Ampatzis</sub></p>
