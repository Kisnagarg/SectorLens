import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppData, Watchlist, WatchlistSection, SymbolEntry } from './types';
import { getStoredData, saveWatchlists, setActiveListId as persistActiveListId, generateId, createDefaultWatchlist } from './storage';
import { initMockDataIfEmpty } from './mockData';
import { useKeyboardNav, type ItemRef } from './hooks/useKeyboardNav';
import { openStock } from './utils/openStock';
import { SearchBar } from './components/SearchBar';
import { WatchlistTabs } from './components/WatchlistTabs';
import { Watchlist } from './components/Watchlist';
import { AddWatchlistModal } from './components/AddWatchlistModal';
import { AddSectionModal } from './components/AddSectionModal';
import { ConfirmModal } from './components/ConfirmModal';
import { Toast } from './components/Toast';
import { NotesDrawer } from './components/NotesDrawer';
import {
  exportWatchlists,
  parseImportFile,
  normalizeImportedWatchlist,
  mergeWatchlists,
  ImportConfirmModal,
} from './components/ImportExportModal';

export function App() {
  const [data, setData] = useState<AppData>({ watchlists: [] });
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showAddWatchlist, setShowAddWatchlist] = useState(false);
  const [showAddSection, setShowAddSection] = useState(false);
  const [confirmDeleteWatchlistId, setConfirmDeleteWatchlistId] = useState<string | null>(null);
  const [confirmClearWatchlist, setConfirmClearWatchlist] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  /** Notes drawer context: top-level only, independent of watchlists so updates don't reset it. */
  const [activeNoteContext, setActiveNoteContext] = useState<{
    watchlistId: string;
    sectionId: string;
    symbolId: string;
  } | null>(null);
  const [importPending, setImportPending] = useState<Watchlist[] | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stockRefs = useRef(new Map<string, HTMLDivElement>());
  const dataRef = useRef(data);
  dataRef.current = data;

  const closeNotesDrawer = useCallback(() => {
    setActiveNoteContext(null);
  }, []);

  const activeList = useMemo(
    () => data.watchlists.find((w) => w.id === activeListId) ?? data.watchlists[0] ?? null,
    [data.watchlists, activeListId]
  );

  const [addToSectionId, setAddToSectionId] = useState<string | null>(null);
  const defaultSectionId = addToSectionId ?? activeList?.sections?.[0]?.id ?? null;

  const flatItems = useMemo((): ItemRef[] => {
    if (!activeList) return [];
    const q = searchQuery.trim().toLowerCase();
    const items: ItemRef[] = [];
    for (const sec of activeList.sections) {
      const entries = q ? sec.symbols.filter((s) => s.id.toLowerCase().includes(q)) : sec.symbols;
      for (const entry of entries) {
        items.push({ symbol: entry.id, sectionId: sec.id, listId: activeList.id });
      }
    }
    return items;
  }, [activeList, searchQuery]);

  const selectedSymbolId = useMemo(() => {
    const item = flatItems[selectedIndex];
    return item?.symbol ?? null;
  }, [flatItems, selectedIndex]);

  const notesDrawerEntry = useMemo((): SymbolEntry | null => {
    if (!activeNoteContext) return null;
    const { watchlistId, sectionId, symbolId } = activeNoteContext;
    const w = data.watchlists.find((x) => x.id === watchlistId);
    const sec = w?.sections.find((x) => x.id === sectionId);
    const sym = sec?.symbols.find((x) => x.id === symbolId);
    return sym ?? null;
  }, [activeNoteContext, data.watchlists]);

  const openSymbol = useCallback((symbol: string) => {
    openStock(symbol);
  }, []);

  useKeyboardNav(flatItems, selectedIndex, setSelectedIndex, openSymbol, searchInputRef);

  useEffect(() => {
    if (flatItems.length === 0) setSelectedIndex(0);
    else if (selectedIndex >= flatItems.length) setSelectedIndex(flatItems.length - 1);
  }, [flatItems.length, selectedIndex]);

  useEffect(() => {
    if (!selectedSymbolId) return;
    const el = stockRefs.current.get(selectedSymbolId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedSymbolId]);

  useEffect(() => {
    let cancelled = false;
    initMockDataIfEmpty().then(() =>
      getStoredData().then((d) => {
        if (cancelled) return;
        setData(d);
        if (d.watchlists.length > 0) {
          const valid =
            d.activeListId != null && d.watchlists.some((w) => w.id === d.activeListId);
          setActiveListId(valid ? d.activeListId! : d.watchlists[0].id);
        } else {
          setActiveListId(null);
        }
      })
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (data.watchlists.length > 0 && activeListId == null) {
      setActiveListId(data.watchlists[0].id);
    }
  }, [data.watchlists, activeListId]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const persistWatchlists = useCallback((watchlists: Watchlist[]) => {
    setData((d) => ({ ...d, watchlists }));
    saveWatchlists(watchlists);
  }, []);

  const handleRenameWatchlist = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const next = data.watchlists.map((w) =>
        w.id === id ? { ...w, name: trimmed } : w
      );
      persistWatchlists(next);
    },
    [data.watchlists, persistWatchlists]
  );

  const handleRenameSection = useCallback(
    (sectionId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed || !activeList) return;
      const next = data.watchlists.map((w) => {
        if (w.id !== activeList.id) return w;
        return {
          ...w,
          sections: w.sections.map((s) =>
            s.id === sectionId ? { ...s, name: trimmed } : s
          ),
        };
      });
      persistWatchlists(next);
    },
    [activeList, data.watchlists, persistWatchlists]
  );

  const handleSymbolNote = useCallback(
    async (
      activeWatchlistId: string,
      activeSectionId: string,
      activeSymbolId: string,
      newNote: string
    ) => {
      const prev = dataRef.current.watchlists;
      const note = typeof newNote === 'string' ? newNote : '';
      const next = prev.map((w) =>
        w.id === activeWatchlistId
          ? {
              ...w,
              sections: w.sections.map((s) =>
                s.id === activeSectionId
                  ? {
                      ...s,
                      symbols: s.symbols.map((sym) =>
                        sym.id === activeSymbolId ? { ...sym, note } : sym
                      ),
                    }
                  : s
              ),
            }
          : w
      );
      setData((d) => ({ ...d, watchlists: next }));
      await saveWatchlists(next);
    },
    []
  );

  const handleAddWatchlist = useCallback(
    (name: string) => {
      const wl: Watchlist = {
        id: generateId(),
        name: name.trim(),
        sections: [{ id: generateId(), name: 'Default', symbols: [] }],
      };
      persistWatchlists([...data.watchlists, wl]);
      setActiveListId(wl.id);
      setShowAddWatchlist(false);
    },
    [data.watchlists, persistWatchlists]
  );

  const handleAddSection = useCallback(
    (name: string) => {
      if (!activeList) return;
      const section: WatchlistSection = { id: generateId(), name: name.trim(), symbols: [] };
      const next = data.watchlists.map((w) =>
        w.id === activeList.id ? { ...w, sections: [...w.sections, section] } : w
      );
      persistWatchlists(next);
      setShowAddSection(false);
    },
    [activeList, data.watchlists, persistWatchlists]
  );

  /** Set of uppercase symbol ids in the target section for duplicate prevention. */
  const existingSymbolsInSection = useMemo(() => {
    if (!activeList || !defaultSectionId) return new Set<string>();
    const sec = activeList.sections.find((s) => s.id === defaultSectionId);
    if (!sec) return new Set<string>();
    return new Set(sec.symbols.map((s) => s.id.toUpperCase()));
  }, [activeList, defaultSectionId]);

  const handleAddSymbol = useCallback(
    (sectionId: string, symbol: string) => {
      if (!activeList) return;
      const upper = symbol.toUpperCase();
      const sec = activeList.sections.find((s) => s.id === sectionId);
      if (sec?.symbols.some((s) => s.id.toUpperCase() === upper)) return;
      setAddToSectionId(null);
      const entry: SymbolEntry = { id: symbol, note: '' };
      const next = data.watchlists.map((w) => {
        if (w.id !== activeList.id) return w;
        return {
          ...w,
          sections: w.sections.map((s) =>
            s.id === sectionId ? { ...s, symbols: [...s.symbols, entry] } : s
          ),
        };
      });
      persistWatchlists(next);
    },
    [activeList, data.watchlists, persistWatchlists]
  );

  const handleDeleteWatchlist = useCallback((id: string) => {
    setConfirmDeleteWatchlistId(id);
  }, []);

  const handleConfirmDeleteWatchlist = useCallback(() => {
    if (!confirmDeleteWatchlistId) return;
    const list = data.watchlists.filter((w) => w.id !== confirmDeleteWatchlistId);
    let next: Watchlist[];
    let nextActiveId: string | null = null;
    if (list.length === 0) {
      const defaultWl = createDefaultWatchlist();
      next = [defaultWl];
      nextActiveId = defaultWl.id;
    } else {
      next = list;
      const idx = data.watchlists.findIndex((w) => w.id === confirmDeleteWatchlistId);
      const nextIdx = Math.min(idx, list.length - 1);
      nextActiveId = list[nextIdx]?.id ?? list[0].id;
    }
    persistWatchlists(next);
    setActiveListId(nextActiveId);
    setSelectedIndex(0);
    setConfirmDeleteWatchlistId(null);
  }, [confirmDeleteWatchlistId, data.watchlists, persistWatchlists]);

  const handleClearWatchlist = useCallback(() => setConfirmClearWatchlist(true), []);

  const handleConfirmClearWatchlist = useCallback(() => {
    if (!activeList) return;
    const next = data.watchlists.map((w) =>
      w.id === activeList.id
        ? { ...w, sections: w.sections.map((s) => ({ ...s, symbols: [] })) }
        : w
    );
    persistWatchlists(next);
    setConfirmClearWatchlist(false);
    setSelectedIndex(0);
  }, [activeList, data.watchlists, persistWatchlists]);

  const handleReorderSymbols = useCallback(
    (updatedWatchlist: Watchlist) => {
      if (!activeList) return;
      const next = data.watchlists.map((w) =>
        w.id === activeList.id ? updatedWatchlist : w
      );
      persistWatchlists(next);
    },
    [activeList, data.watchlists, persistWatchlists]
  );

  const handleRemoveSymbol = useCallback(
    (sectionId: string, symbolId: string) => {
      const next = data.watchlists.map((w) => ({
        ...w,
        sections: w.sections.map((s) =>
          s.id === sectionId ? { ...s, symbols: s.symbols.filter((x) => x.id !== symbolId) } : s
        ),
      }));
      persistWatchlists(next);
    },
    [data.watchlists, persistWatchlists]
  );

  const handleExport = useCallback(() => {
    exportWatchlists(data.watchlists);
  }, [data.watchlists]);

  const handleImportClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleImportFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const list = parseImportFile(text);
        if (!list || list.length === 0) {
          setToastMessage('Invalid or empty file');
          if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
          toastTimeoutRef.current = setTimeout(() => {
            setToastMessage(null);
            toastTimeoutRef.current = null;
          }, 2500);
          return;
        }
        const normalized = list
          .map((w) => normalizeImportedWatchlist(w))
          .filter((w): w is Watchlist => w !== null);
        if (normalized.length === 0) {
          setToastMessage('No valid watchlists in file');
          if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
          toastTimeoutRef.current = setTimeout(() => {
            setToastMessage(null);
            toastTimeoutRef.current = null;
          }, 2500);
          return;
        }
        setImportPending(normalized);
      };
      reader.onerror = () => {
        setToastMessage('Failed to read file');
        if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = setTimeout(() => {
          setToastMessage(null);
          toastTimeoutRef.current = null;
        }, 2500);
      };
      reader.readAsText(file);
    },
    []
  );

  const handleImportReplace = useCallback(() => {
    if (!importPending) return;
    persistWatchlists(importPending);
    setImportPending(null);
    setToastMessage('Watchlists replaced');
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 2500);
  }, [importPending, persistWatchlists]);

  const handleImportMerge = useCallback(() => {
    if (!importPending) return;
    const merged = mergeWatchlists(data.watchlists, importPending);
    persistWatchlists(merged);
    setImportPending(null);
    setToastMessage('Watchlists merged');
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 2500);
  }, [importPending, data.watchlists, persistWatchlists]);

  if (!activeList && data.watchlists.length === 0) {
    return (
      <div className="w-[380px] min-h-[400px] bg-tv-bg text-tv-text flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-tv-muted text-sm mb-3">No watchlists yet</p>
          <button
            type="button"
            onClick={() => setShowAddWatchlist(true)}
            className="px-3 py-2 bg-tv-selected text-white rounded text-sm hover:opacity-90"
          >
            Create watchlist
          </button>
        </div>
        {showAddWatchlist && (
          <AddWatchlistModal onAdd={handleAddWatchlist} onClose={() => setShowAddWatchlist(false)} />
        )}
      </div>
    );
  }

  return (
    <div className="w-[380px] max-h-[560px] flex flex-col bg-tv-bg text-tv-text font-sans">
      <WatchlistTabs
        watchlists={data.watchlists}
        activeId={activeListId}
        onSelect={(id) => {
          setActiveListId(id);
          setSelectedIndex(0);
          persistActiveListId(id);
        }}
        onAdd={() => setShowAddWatchlist(true)}
        onDelete={handleDeleteWatchlist}
        onRename={handleRenameWatchlist}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFile}
        className="hidden"
        aria-hidden
      />
      <SearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        defaultSectionId={defaultSectionId}
        existingSymbols={existingSymbolsInSection}
        onAddSymbol={handleAddSymbol}
        inputRef={searchInputRef}
        isSearchFocused={isSearchFocused}
        onSearchFocusChange={setIsSearchFocused}
      />
      <div className="flex items-center justify-between px-2 py-1 border-b border-tv-border">
        <span className="text-xs text-tv-muted">Sections & symbols</span>
        <div className="flex items-center gap-1">
          {activeList && (
            <button
              type="button"
              onClick={handleClearWatchlist}
              className="text-tv-muted hover:text-tv-text text-xs"
            >
              Clear All
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddSection(true)}
            className="text-tv-muted hover:text-tv-text text-xs"
          >
            + Section
          </button>
        </div>
      </div>
      {activeList && (
        <Watchlist
          watchlist={activeList}
          searchQuery={searchQuery}
          selectedSymbolId={selectedSymbolId}
          onSelectSymbol={(s) => {
            const idx = flatItems.findIndex((i) => i?.symbol === s);
            if (idx >= 0) setSelectedIndex(idx);
          }}
          onOpenSymbol={openSymbol}
          onOpenNotes={(entry, sectionId) => {
            setActiveNoteContext({
              watchlistId: activeList.id,
              sectionId,
              symbolId: entry.id,
            });
          }}
          onRemoveSymbol={handleRemoveSymbol}
          onAddSymbol={(sectionId) => {
            setAddToSectionId(sectionId);
            searchInputRef.current?.focus();
          }}
          onRenameSection={handleRenameSection}
          onReorderSymbols={handleReorderSymbols}
          stockRefs={stockRefs}
        />
      )}
      <div className="flex items-center justify-between gap-2 px-2 py-1.5 border-t border-tv-border text-xs text-tv-muted flex-wrap">
        <span className="truncate">↑↓ Move · Enter Open · Search or paste</span>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="text-tv-muted hover:text-tv-text transition-colors"
          >
            Export
          </button>
          <button
            type="button"
            onClick={handleImportClick}
            className="text-tv-muted hover:text-tv-text transition-colors"
          >
            Import
          </button>
          <button
            type="button"
            onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('watchlists.html') })}
            className="text-tv-muted hover:text-tv-text transition-colors whitespace-nowrap"
          >
            Open Lists
          </button>
        </div>
      </div>

      {toastMessage && <Toast message={toastMessage} />}

      {activeNoteContext && (
        <NotesDrawer
          context={activeNoteContext}
          entry={notesDrawerEntry}
          onSave={handleSymbolNote}
          onClose={closeNotesDrawer}
        />
      )}

      {importPending && (
        <ImportConfirmModal
          importedCount={importPending.length}
          onReplace={handleImportReplace}
          onMerge={handleImportMerge}
          onCancel={() => setImportPending(null)}
        />
      )}

      {showAddWatchlist && (
        <AddWatchlistModal onAdd={handleAddWatchlist} onClose={() => setShowAddWatchlist(false)} />
      )}
      {showAddSection && (
        <AddSectionModal onAdd={handleAddSection} onClose={() => setShowAddSection(false)} />
      )}
      {confirmDeleteWatchlistId && (
        <ConfirmModal
          title="Delete watchlist"
          message="Are you sure you want to delete this watchlist?"
          confirmLabel="Delete"
          variant="danger"
          onConfirm={handleConfirmDeleteWatchlist}
          onCancel={() => setConfirmDeleteWatchlistId(null)}
        />
      )}
      {confirmClearWatchlist && (
        <ConfirmModal
          title="Clear watchlist"
          message="Clear all symbols from this watchlist?"
          confirmLabel="Clear All"
          variant="danger"
          onConfirm={handleConfirmClearWatchlist}
          onCancel={() => setConfirmClearWatchlist(false)}
        />
      )}
    </div>
  );
}
