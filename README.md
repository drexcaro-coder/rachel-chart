# RACHEL CHART

Your own TradingView-style charting platform. It runs in any browser on PC, Mac, Android and iPhone, and installs as an app (PWA).

![RACHEL CHART](docs/desktop.png)

## What's inside

- **Markets:** live crypto from 7 exchanges (Binance, Bybit, OKX, Coinbase, Kraken, Bitget, Gate): thousands of spot pairs and perpetuals. Live **gold, silver and oil perpetuals** (type `XAUUSD`, `GOLD`, `XAGUSD`). Stocks, ETFs, indices, forex, futures and bonds from Yahoo Finance, including US, Europe, Asia and Saudi stocks like `2222.SR`. TradingView tickers such as `NASDAQ:AAPL`, `FX:EURUSD`, `OANDA:XAUUSD`, `COMEX:GC1!`, `TVC:DXY` and `SPX` are recognised.
- **Chart types (18):** Bars, Candles, Hollow candles, Volume candles, Line, Line with markers, Step line, Area, HLC area, Baseline, Columns, High-low, Heikin Ashi, Renko, Line break, Kagi, Point & figure, Range.
- **Indicators:** 147 built-in studies plus 44 candlestick patterns. They cover moving averages, oscillators, volume, volatility, Bill Williams, pivots, auto Fib, Zig Zag, VWAP with bands, volume profiles (VRVP, session, fixed and anchored), seasonality, compare, ratio, spread, correlation and more. Every input, color, line style and level can be changed. Add unlimited copies, save templates and set your own defaults.
- **Drawing tools (90):** trend tools, every Fibonacci and Gann tool, pitchforks, harmonic patterns (XABCD, Cypher, ABCD, H&S, 3 drives), Elliott waves, cycles, long/short position with risk/reward, forecasting, ranges, shapes, brushes, text, notes, callouts, tables, icons and emojis. There's no limit. Magnet, stay-in-drawing mode, lock, hide, clone, undo/redo, object tree, and default styles per tool are included.
- **Workspace:** unlimited tabs. Layouts of 1–16 charts with symbol, interval, crosshair and time sync. Saved layouts, Bar Replay, go-to-date, range buttons, log/percent/indexed/inverted scales, and snapshots.
- **Panels:** watchlists with sections, live details, price alerts and drawing alerts, a hotlist of top movers, an economic calendar, the object tree and a data window.
- **Customisation:** 13 themes plus your own saved themes. You can recolor every part of the interface and chart (candles, wicks, borders, background, grid, crosshair, scales, watermark) and pick from 35 fonts. Themes can be exported and imported.
- **3D intro:** the RACHEL CHART logo is forged in 3D, in the style of the MEHX DELTA CHART intro. It has five chapters, plays by itself in about 17 seconds, and follows your scroll, swipe or arrow keys. SKIP, ENTER or the Enter key opens the chart. Settings → App sets how often it plays and the logo's two colors. A simpler intro plays where the browser has no WebGL2 or asks for less motion.

## Put it online (recommended: Cloudflare, same as MEHX)

Hosting it gives you a link that opens on every device, makes it installable, and turns on RACHEL's own data proxy for stocks, forex, indices and the economic calendar.

1. Create a new GitHub repository, e.g. `rachel-chart`, and upload everything in this folder (or let Claude push it).
2. Open Cloudflare dashboard → **Workers & Pages → Create → Import a repository**. Pick `rachel-chart`.
3. Build settings: **Build command:** leave empty (the app is already built in `public/`). **Deploy command:** `npx wrangler deploy`. Then click **Deploy**.
4. Open `https://rachel-chart.<your-subdomain>.workers.dev`. Each push to GitHub redeploys it.

Alternative from a terminal: `npx wrangler deploy` in this folder.

## Install it as an app

- **Android (Chrome/Edge):** open the link, tap ⋮ → *Install app*. The app's own **Install** button works too.
- **iPhone/iPad (Safari):** Share → *Add to Home Screen*.
- **Windows/Mac (Chrome/Edge):** click the install icon in the address bar, or use the **Install** button at the top right.

Your tabs, drawings, alerts and settings are saved on each device. Use *Settings → App → Export backup* to move them to another device.

## Try it before deploying

Open `public/index.html` in Chrome or Edge. Crypto and gold stream live right away. Stocks and forex use your MEHX worker's proxy (already set under *Settings → Data*). Installing needs the hosted version.

## Data notes

- Crypto and the gold, silver and oil perpetuals are live (WebSocket streaming).
- Yahoo data (stocks, indices, forex, futures) refreshes every few seconds. It can lag where the exchange itself delays data. A green dot in the chart legend means live and an amber dot means delayed.
- TradingView's licensed feeds (for example OANDA spot gold or CME real-time) aren't freely available. RACHEL maps those tickers to the closest free live source: `XAUUSD` → OKX gold perpetual.
- Alerts run while RACHEL is open on a device, including in the background. Browser notifications show when allowed.

## Project layout

```
src/            source modules (core, data feeds, indicators, engine, drawings, UI, intro …)
build/build.mjs bundles src/ into public/index.html (one self-contained file)
public/         the deployable app: index.html, sw.js, manifest, icons
assets/         icon sources and the intro's title font (Rajdhani, SIL Open Font License)
worker.js       Cloudflare Worker: serves public/ and the /api routes
api.js          /api/proxy (allow-listed market data only) and /api/health
tests/          unit tests, real exchange payload fixtures, browser tests
```

Commands: `npm run build` · `npm test` · `npm run test:browser` (needs Playwright) · `npm run deploy`.

Not financial advice.
