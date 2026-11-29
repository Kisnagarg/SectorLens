# Market Data Proxy

Express proxy for Twelve Data API. The Chrome extension never calls Twelve Data directly; the API key stays on the server.

## Setup

```bash
cd backend
cp .env.example .env
# Edit .env and set TWELVEDATA_API_KEY=your_key_here
npm install
```

## Run

```bash
npm run dev   # development with watch
# or
npm start     # production
```

Server listens on `PORT` (default 3001).

## Endpoint

- **GET** `/api/market-data?symbols=RELIANCE,TCS,INFY`
  - Converts to NSE:RELIANCE etc. and calls Twelve Data quote API.
  - Returns `{ "RELIANCE": { "price": number, "percentChange": number }, ... }`.

## Extension

Build the extension with the proxy URL:

```bash
VITE_MARKET_DATA_API_URL=http://localhost:3001 npm run build
```

For production, use your deployed backend URL and add it to `manifest.json` under `host_permissions`.
