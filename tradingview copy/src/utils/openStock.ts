const TRADINGVIEW_CHART_URL = 'https://www.tradingview.com/chart/?symbol=';

/** Always opens as NSE:SYMBOL on TradingView. Strips any existing exchange prefix. */
export function openStock(symbol: string): void {
  const raw = symbol.includes(':') ? symbol.split(':').pop()! : symbol;
  const url = `${TRADINGVIEW_CHART_URL}${encodeURIComponent(`NSE:${raw}`)}`;
  chrome.tabs.create({ url });
}
