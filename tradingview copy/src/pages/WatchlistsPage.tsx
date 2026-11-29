import React, { useCallback, useEffect, useState } from 'react';
import type { Watchlist } from '../types';
import { getStoredData, saveWatchlists, setActiveListId, createDefaultWatchlist } from '../storage';
import { ConfirmModal } from '../components/ConfirmModal';

function getSymbolCount(watchlist: Watchlist): number {
  return watchlist.sections.reduce((sum, sec) => sum + sec.symbols.length, 0);
}

export function WatchlistsPage() {
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await getStoredData();
    setWatchlists(data.watchlists ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleClose = useCallback(() => {
    window.close();
  }, []);

  const handleSelect = useCallback(async (wl: Watchlist) => {
    await setActiveListId(wl.id);
    setMessage(`"${wl.name}" selected. Open the extension popup to view.`);
    setTimeout(() => setMessage(null), 3000);
  }, []);

  const handleDelete = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteId(id);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteId) return;
    const next = watchlists.filter((w) => w.id !== deleteId);
    if (next.length === 0) {
      const defaultWl = createDefaultWatchlist();
      await saveWatchlists([defaultWl]);
      await setActiveListId(defaultWl.id);
      setWatchlists([defaultWl]);
    } else {
      await saveWatchlists(next);
      const current = await getStoredData();
      const stillValid = current.activeListId && next.some((w) => w.id === current.activeListId);
      if (!stillValid) await setActiveListId(next[0].id);
      setWatchlists(next);
    }
    setDeleteId(null);
  }, [deleteId, watchlists]);

  return (
    <div className="min-h-screen bg-tv-bg text-tv-text font-sans">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-tv-border bg-tv-card px-4 py-3">
        <h1 className="text-lg font-semibold text-tv-text">Watchlists</h1>
        <button
          type="button"
          onClick={handleClose}
          className="rounded p-1.5 text-tv-muted transition-colors hover:bg-tv-hover hover:text-tv-text"
          aria-label="Close"
        >
          ×
        </button>
      </header>

      <main className="p-4">
        {watchlists.length === 0 ? (
          <p className="py-8 text-center text-tv-muted">No watchlists yet. Create one in the extension popup.</p>
        ) : (
          <ul className="space-y-2">
            {watchlists.map((wl) => (
              <li key={wl.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(wl)}
                  className="flex w-full items-center justify-between rounded-lg border border-tv-border bg-tv-card px-4 py-3 text-left transition-colors hover:bg-tv-hover"
                >
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-tv-text">{wl.name}</span>
                    <span className="text-xs text-tv-muted">
                      {getSymbolCount(wl)} symbol{getSymbolCount(wl) !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, wl.id)}
                    className="ml-2 flex-shrink-0 rounded p-1.5 text-tv-muted transition-colors hover:bg-red-500/20 hover:text-red-400"
                    aria-label={`Delete ${wl.name}`}
                  >
                    ×
                  </button>
                </button>
              </li>
            ))}
          </ul>
        )}

        {message && (
          <p className="mt-4 rounded bg-tv-card px-3 py-2 text-sm text-tv-text border border-tv-border">
            {message}
          </p>
        )}
      </main>

      {deleteId && (
        <ConfirmModal
          title="Delete watchlist"
          message="Are you sure you want to delete this watchlist?"
          confirmLabel="Delete"
          variant="danger"
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}
