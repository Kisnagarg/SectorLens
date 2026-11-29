import rawSymbols from './nseSymbols.json';

export interface NseSymbol {
  symbol: string;
  name: string;
}

/** Master list loaded once from bundled JSON. ~2000 entries. */
export const NSE_SYMBOLS: NseSymbol[] = rawSymbols as NseSymbol[];

/** O(1) lookup set for validating whether a symbol exists in the NSE master list. */
const _symbolSet = new Set<string>(NSE_SYMBOLS.map((s) => s.symbol.toUpperCase()));

export function isValidNseSymbol(symbol: string): boolean {
  return _symbolSet.has(symbol.toUpperCase());
}

/**
 * Search NSE symbols. Returns up to `limit` results.
 * Symbol startsWith matches come first, then name includes matches.
 */
export function searchNseSymbols(query: string, limit = 10): NseSymbol[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const symbolStartsWith: NseSymbol[] = [];
  const symbolIncludes: NseSymbol[] = [];
  const nameMatches: NseSymbol[] = [];

  for (const item of NSE_SYMBOLS) {
    const symLower = item.symbol.toLowerCase();
    const nameLower = item.name.toLowerCase();

    if (symLower.startsWith(q)) {
      symbolStartsWith.push(item);
    } else if (symLower.includes(q)) {
      symbolIncludes.push(item);
    } else if (nameLower.includes(q)) {
      nameMatches.push(item);
    }

    if (symbolStartsWith.length >= limit) break;
  }

  const results = [...symbolStartsWith, ...symbolIncludes, ...nameMatches];
  return results.slice(0, limit);
}
