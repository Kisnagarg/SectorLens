/** A symbol entry in a section (id = ticker/symbol string). */
export interface SymbolEntry {
  id: string;
  note?: string;
}

export interface WatchlistSection {
  id: string;
  name: string;
  symbols: SymbolEntry[];
}

export interface Watchlist {
  id: string;
  name: string;
  sections: WatchlistSection[];
}

export interface AppData {
  watchlists: Watchlist[];
  activeListId?: string | null;
}

export const TRADINGVIEW_CHART_URL = 'https://www.tradingview.com/chart/?symbol=NSE:';
export const STORAGE_KEY = 'pro_watchlist_data';

/**
 * Normalize a raw symbol from storage (string or partial object) to SymbolEntry.
 * - If string → convert to object with id, note: ''.
 * - If note missing → ''.
 * Stored tags are stripped during migration; notes are preserved.
 */
export function toSymbolEntry(raw: string | SymbolEntry | Record<string, unknown>): SymbolEntry {
  if (typeof raw === 'string') {
    return {
      id: raw.trim() || 'SYMBOL',
      note: '',
    };
  }
  if (raw && typeof raw === 'object' && typeof (raw as SymbolEntry).id === 'string') {
    const o = raw as SymbolEntry & { tags?: unknown };
    return {
      id: o.id.trim() || 'SYMBOL',
      note: typeof o.note === 'string' ? o.note : '',
    };
  }
  return { id: 'SYMBOL', note: '' };
}

/** Migrate section.symbols (string[] or mixed) to SymbolEntry[]. Drops tags; keeps notes. No mutation. */
export function migrateSectionSymbols(rawSymbols: unknown): SymbolEntry[] {
  if (!Array.isArray(rawSymbols)) return [];
  return rawSymbols.map((s) => {
    const entry = toSymbolEntry(s as string | SymbolEntry);
    const note = typeof entry.note === 'string' ? entry.note : '';
    return { id: entry.id, note };
  });
}

/** Migrate a single watchlist from raw storage shape. */
export function migrateWatchlist(raw: unknown): Watchlist | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === 'string' ? o.id : '';
  const name = typeof o.name === 'string' ? o.name : 'Watchlist';
  const rawSections = Array.isArray(o.sections) ? o.sections : [];
  const sections: WatchlistSection[] = rawSections
    .map((s: unknown) => {
      if (!s || typeof s !== 'object') return null;
      const sec = s as Record<string, unknown>;
      const sid = typeof sec.id === 'string' ? sec.id : '';
      const sname = typeof sec.name === 'string' ? sec.name : 'Section';
      const symbols = migrateSectionSymbols(sec.symbols);
      return { id: sid, name: sname, symbols };
    })
    .filter((s): s is WatchlistSection => s !== null);
  return { id, name, sections };
}

/** Return true if raw watchlists contain any section with string symbols (old format). */
export function hasLegacySymbolFormat(rawWatchlists: unknown): boolean {
  if (!Array.isArray(rawWatchlists)) return false;
  for (const w of rawWatchlists) {
    if (!w || typeof w !== 'object') continue;
    const sections = (w as Record<string, unknown>).sections;
    if (!Array.isArray(sections)) continue;
    for (const sec of sections) {
      if (!sec || typeof sec !== 'object') continue;
      const symbols = (sec as Record<string, unknown>).symbols;
      if (!Array.isArray(symbols)) continue;
      if (symbols.some((s: unknown) => typeof s === 'string')) return true;
    }
  }
  return false;
}
