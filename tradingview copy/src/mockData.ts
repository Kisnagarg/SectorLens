import type { AppData, SymbolEntry } from './types';
import { STORAGE_KEY } from './types';

function sym(id: string, note?: string): SymbolEntry {
  const s: SymbolEntry = { id };
  if (note !== undefined) s.note = note;
  return s;
}

export const mockData: AppData = {
  watchlists: [
    {
      id: 'wl-1',
      name: 'Nifty 50',
      sections: [
        {
          id: 'sec-1',
          name: 'Large Cap',
          symbols: [
            sym('RELIANCE'),
            sym('TCS'),
            sym('HDFCBANK'),
            sym('INFY'),
            sym('ICICIBANK'),
          ],
        },
        {
          id: 'sec-2',
          name: 'Banking',
          symbols: [sym('SBIN'), sym('KOTAKBANK'), sym('AXISBANK'), sym('INDUSINDBK')],
        },
      ],
    },
    {
      id: 'wl-2',
      name: 'Pharma & IT',
      sections: [
        { id: 'sec-3', name: 'Pharma', symbols: [sym('SUNPHARMA'), sym('CIPLA'), sym('DRREDDY')] },
        { id: 'sec-4', name: 'IT', symbols: [sym('WIPRO'), sym('HCLTECH'), sym('TECHM')] },
      ],
    },
  ],
};

export async function initMockDataIfEmpty(): Promise<void> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  if (!result[STORAGE_KEY]?.watchlists?.length) {
    await chrome.storage.local.set({ [STORAGE_KEY]: mockData });
  }
}
