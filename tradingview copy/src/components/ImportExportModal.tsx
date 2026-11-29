import React from 'react';
import type { Watchlist } from '../types';
import { generateId } from '../storage';

/** Export watchlists as JSON and trigger download. */
export function exportWatchlists(watchlists: Watchlist[]): void {
  const payload = { watchlists };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const name = `watchlists_backup_${Date.now()}.json`;
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Validate and parse imported JSON. Returns watchlists or null if invalid. */
export function parseImportFile(json: string): Watchlist[] | null {
  try {
    const data = JSON.parse(json) as unknown;
    if (!data || typeof data !== 'object') return null;
    const list = (data as { watchlists?: unknown }).watchlists;
    if (!Array.isArray(list)) return null;
    return list;
  } catch {
    return null;
  }
}

/** Normalize imported watchlist to our Watchlist type (symbols as SymbolEntry[]). */
export function normalizeImportedWatchlist(raw: unknown): Watchlist | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === 'string' ? o.id : generateId();
  const name = typeof o.name === 'string' ? o.name.trim() || 'Watchlist' : 'Watchlist';
  const rawSections = Array.isArray(o.sections) ? o.sections : [];
  const sections = rawSections
    .map((s: unknown) => {
      if (!s || typeof s !== 'object') return null;
      const sec = s as Record<string, unknown>;
      const sid = typeof sec.id === 'string' ? sec.id : generateId();
      const sname = typeof sec.name === 'string' ? sec.name.trim() || 'Section' : 'Section';
      const rawSymbols = Array.isArray(sec.symbols) ? sec.symbols : [];
      const symbols = rawSymbols.map((sym: unknown) => {
        if (typeof sym === 'string') return { id: sym.trim() || 'SYMBOL' };
        if (sym && typeof sym === 'object' && typeof (sym as { id?: string }).id === 'string') {
          const e = sym as { id: string; note?: string };
          return {
            id: e.id.trim() || 'SYMBOL',
            note: typeof e.note === 'string' ? e.note : undefined,
          };
        }
        return { id: 'SYMBOL' };
      });
      return { id: sid, name: sname, symbols };
    })
    .filter((s): s is Watchlist['sections'][0] => s !== null);
  return { id, name, sections };
}

/** Merge imported list into existing; generate new IDs to avoid collisions. */
export function mergeWatchlists(existing: Watchlist[], imported: Watchlist[]): Watchlist[] {
  const existingIds = new Set(existing.map((w) => w.id));
  const sectionIds = new Set(existing.flatMap((w) => w.sections.map((s) => s.id)));
  const result: Watchlist[] = [...existing];
  for (const w of imported) {
    let wid = w.id;
    while (existingIds.has(wid)) wid = generateId();
    existingIds.add(wid);
    const newSections = w.sections.map((sec) => {
      let sid = sec.id;
      while (sectionIds.has(sid)) sid = generateId();
      sectionIds.add(sid);
      return { ...sec, id: sid };
    });
    result.push({ ...w, id: wid, sections: newSections });
  }
  return result;
}

export interface ImportConfirmModalProps {
  importedCount: number;
  onReplace: () => void;
  onMerge: () => void;
  onCancel: () => void;
}

export function ImportConfirmModal({
  importedCount,
  onReplace,
  onMerge,
  onCancel,
}: ImportConfirmModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <div
        className="w-full max-w-sm rounded-lg border border-tv-border bg-tv-card p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="import-title" className="text-sm font-semibold text-tv-text">
          Import watchlists
        </h2>
        <p className="mt-2 text-sm text-tv-muted">
          {importedCount} watchlist{importedCount !== 1 ? 's' : ''} loaded. How do you want to import?
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onReplace}
            className="w-full rounded px-3 py-2 text-sm font-medium text-white bg-tv-selected hover:opacity-90 transition-opacity"
          >
            Replace existing
          </button>
          <button
            type="button"
            onClick={onMerge}
            className="w-full rounded px-3 py-2 text-sm font-medium text-tv-text bg-tv-hover hover:bg-tv-border transition-colors"
          >
            Merge with existing
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded px-3 py-2 text-sm text-tv-muted hover:text-tv-text transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
