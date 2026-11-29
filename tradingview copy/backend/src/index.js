import 'dotenv/config';
import express from 'express';
import axios from 'axios';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const TWELVEDATA_API_KEY = process.env.TWELVEDATA_API_KEY;
const TWELVE_DATA_BASE = 'https://api.twelvedata.com';
const REQUEST_TIMEOUT_MS = 15_000;

app.use(express.json());

app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

app.options('*', (_req, res) => res.sendStatus(204));

function normalizeSymbolKey(symbol) {
  if (typeof symbol !== 'string') return null;
  const s = symbol.trim();
  if (!s) return null;
  return s.includes(':') ? s.split(':')[1] : s;
}

function formatSymbolForApi(symbol) {
  if (typeof symbol !== 'string') return null;
  const s = symbol.trim().toUpperCase();
  if (!s) return null;
  return s.includes(':') ? s : `NSE:${s}`;
}

app.get('/api/market-data', async (req, res) => {
  try {
    const raw = req.query.symbols;
    if (!raw || typeof raw !== 'string') {
      return res.status(400).json({ error: 'Missing or invalid symbols query' });
    }

    const symbols = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (symbols.length === 0) {
      return res.status(400).json({ error: 'No valid symbols' });
    }

    if (!TWELVEDATA_API_KEY) {
      console.error('TWELVEDATA_API_KEY is not set');
      return res.status(503).json({ error: 'Market data service unavailable' });
    }

    const formatted = symbols.map(formatSymbolForApi).filter(Boolean);
    const uniqueFormatted = [...new Set(formatted)];
    const symbolParam = uniqueFormatted.join(',');

    const response = await axios.get(`${TWELVE_DATA_BASE}/quote`, {
      params: { symbol: symbolParam, apikey: TWELVEDATA_API_KEY },
      timeout: REQUEST_TIMEOUT_MS,
      validateStatus: () => true,
    });

    if (response.status !== 200) {
      const msg = response.data?.message || response.statusText || 'Upstream error';
      return res.status(502).json({ error: msg });
    }

    const data = response.data;
    const result = {};

    let items = [];
    if (Array.isArray(data)) {
      items = data;
    } else if (data?.data) {
      items = Array.isArray(data.data) ? data.data : [data.data];
    } else if (data?.symbol) {
      items = [data];
    } else if (data && typeof data === 'object' && !Array.isArray(data)) {
      items = Object.entries(data).map(([sym, obj]) => ({ ...obj, symbol: sym }));
    }

    for (const item of items) {
      const symbol = item?.symbol;
      const key = normalizeSymbolKey(symbol) || symbol;
      if (!key) continue;
      const close = item?.close != null ? Number(item.close) : NaN;
      const percentChange = item?.percent_change != null ? Number(item.percent_change) : NaN;
      if (!Number.isFinite(close)) continue;
      result[key] = {
        price: close,
        percentChange: Number.isFinite(percentChange) ? percentChange : 0,
      };
    }

    res.json(result);
  } catch (err) {
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return res.status(504).json({ error: 'Request timeout' });
    }
    console.error('Market data error:', err.message);
    res.status(500).json({ error: 'Failed to fetch market data' });
  }
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Market data proxy listening on port ${PORT}`);
});
