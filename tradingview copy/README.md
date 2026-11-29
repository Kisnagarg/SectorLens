# Pro Watchlist Companion

A production-ready Chrome extension (Manifest v3) that works alongside TradingView. It does **not** modify, scrape, or bypass TradingView; it only opens TradingView chart URLs in a new tab.

## Tech stack

- Manifest v3, React, Vite, TypeScript, Tailwind CSS, Fuse.js (fuzzy search), Chrome Storage API
- No remote scripts, no eval, no CDN scripts; everything bundled locally (Chrome Web Store compliant)

## Features

- **Smart symbol search**: Local symbol DB (Indian + US), Fuse.js fuzzy search, typo-tolerant (e.g. "r" → RELIANCE). Max 8 results, ↑/↓ and Enter to add.
- **Unlimited watchlists** with sections; add/remove symbols; persist via `chrome.storage.local`.
- **Keyboard**: ↑/↓ move selection, Enter on symbol opens TradingView; Enter in search adds selected stock. Smooth scroll to selection.
- **Open in TradingView**: `https://www.tradingview.com/chart/?symbol=NSE:RELIANCE` via `chrome.tabs.create()`.
- **UI**: Dark theme (#131722, #1E222D, #1C2B4A active row), Inter/system font, right-sidebar style.

## Build

```bash
npm install
npm run build
```

Load the `dist` folder in Chrome: **Extensions** → **Load unpacked** → select `dist`.

## Development

```bash
npm run dev
```

Then load `dist` in Chrome; the watch list will rebuild on file changes.

## Data

Stored in Chrome Storage (local). Structure:

```json
{
  "watchlists": [
    {
      "id": "...",
      "name": "Watchlist name",
      "sections": [
        { "id": "...", "name": "Section name", "symbols": ["AAPL", "MSFT"] }
      ]
    }
  ],
  "tags": { "AAPL": ["tech", "dividend"] }
}
```

On first run, example watchlists (Tech & Growth, Index & ETF) are created if empty.
