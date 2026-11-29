# NSE Sector Lens 📊

A Chrome Extension (Manifest V3) that displays the **Sector** and **Subsector** of any NSE stock you're viewing on TradingView — loaded entirely from a local CSV file with no backend.

---

## Folder Structure

```
sector/
├── manifest.json              ← Extension config (Manifest V3)
├── content.js                 ← Main content script
├── styles.css                 ← Floating panel styles
├── nse_sector_subsector.csv   ← Your local CSV (2084 symbols)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## How to Load in Chrome (Unpacked)

1. Open Chrome and go to `chrome://extensions/`
2. Toggle **Developer mode** ON (top-right corner)
3. Click **Load unpacked**
4. Select the `sector/` folder (this folder)
5. The extension is now installed ✅

---

## How It Works

| Step | What happens |
|------|-------------|
| 1 | Extension loads `nse_sector_subsector.csv` from inside the extension package (no server needed) |
| 2 | Parses all 2084 symbols into a fast in-memory lookup object |
| 3 | Reads the stock symbol from the TradingView URL (`?symbol=NSE:RELIANCE`) |
| 4 | Looks up the symbol and shows Sector + Subsector in a floating panel |
| 5 | Watches for symbol changes via URL interception + MutationObserver + polling |

---

## UI Features

- 🌑 **Dark glassmorphism** floating panel (top-right corner)
- 🎨 **Color-coded accent bar** per sector (Finance=Blue, IT=Purple, Energy=Orange, etc.)
- ✕ **Close button** to hide the panel
- 📊 **Toggle button** (bottom-right) to bring it back
- ⚡ Updates automatically when you switch to a different stock

---

## Updating the CSV

If you want to update the stock list:

1. Edit `nse_sector_subsector.csv` — keep the same format:
   ```
   NSE: Symbol,Subsector,Sector
   RELIANCE,Refineries,Crude Oil
   TCS,IT Services,IT
   ```
2. Go to `chrome://extensions/` → click the **↺ refresh** icon on NSE Sector Lens
3. Reload TradingView

---

## Sector Color Codes

| Sector | Color |
|--------|-------|
| Finance / Banks | 🔵 Blue |
| IT | 🟣 Purple |
| Energy / Crude Oil | 🟠 Orange |
| FMCG | 🟢 Green |
| Chemicals | 🩵 Cyan |
| Healthcare / Pharma | 🩷 Pink |
| Capital Goods | 🪸 Indigo |
| Defence | 🟢 Forest Green |
| Metals | ⚫ Slate |
| All others | ⚫ Default dark |
