import type { Watchlist, WatchlistSection } from '../types';

/**
 * Drag-and-drop ID encoding for cross-section symbol moves.
 * Format: "sectionId::symbol" so the same symbol in different sections has a unique id.
 */

export const DRAG_ID_SEP = '::';

export function makeDragId(sectionId: string, symbol: string): string {
  return `${sectionId}${DRAG_ID_SEP}${symbol}`;
}

export function parseDragId(id: string): { sectionId: string; symbol: string } | null {
  const idx = id.indexOf(DRAG_ID_SEP);
  if (idx === -1) return null;
  return {
    sectionId: id.slice(0, idx),
    symbol: id.slice(idx + DRAG_ID_SEP.length),
  };
}

export function isSectionDroppableId(id: string, sectionIds: string[]): boolean {
  return sectionIds.includes(id);
}

export interface SectionContainingResult {
  section: WatchlistSection;
  sectionIndex: number;
  symbolIndex: number;
}

/**
 * Find the section and index that contain the given symbol within a watchlist.
 * Uses dragId (sectionId::symbol) for stable lookup.
 */
export function findSectionContaining(
  dragId: string,
  watchlist: Watchlist
): SectionContainingResult | null;

/**
 * Find the section and index that contain the given symbol across watchlists.
 * Returns the first match.
 */
export function findSectionContaining(
  dragId: string,
  watchlists: Watchlist[]
): SectionContainingResult | null;

export function findSectionContaining(
  dragId: string,
  watchlistOrList: Watchlist | Watchlist[]
): SectionContainingResult | null {
  const watchlists = Array.isArray(watchlistOrList) ? watchlistOrList : [watchlistOrList];
  const parsed = parseDragId(dragId);
  if (!parsed) return null;
  const { sectionId, symbol: symbolId } = parsed;
  for (const watchlist of watchlists) {
    const sectionIndex = watchlist.sections.findIndex((s) => s.id === sectionId);
    if (sectionIndex === -1) continue;
    const section = watchlist.sections[sectionIndex];
    const symbolIndex = section.symbols.findIndex((s) => s.id === symbolId);
    if (symbolIndex === -1) continue;
    return { section, sectionIndex, symbolIndex };
  }
  return null;
}
