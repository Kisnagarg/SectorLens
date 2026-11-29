import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Watchlist } from '../types';

interface WatchlistTabsProps {
  watchlists: Watchlist[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
}

export function WatchlistTabs({
  watchlists,
  activeId,
  onSelect,
  onAdd,
  onDelete,
  onRename,
}: WatchlistTabsProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = useCallback((e: React.MouseEvent, wl: Watchlist) => {
    e.stopPropagation();
    setEditingId(wl.id);
    setDraft(wl.name);
  }, []);

  useEffect(() => {
    if (editingId !== null) {
      const t = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(t);
    }
  }, [editingId]);

  const commit = useCallback(
    (id: string) => {
      const name = draft.trim();
      setEditingId(null);
      if (name && name !== watchlists.find((w) => w.id === id)?.name) {
        onRename(id, name);
      }
      setDraft('');
    },
    [draft, watchlists, onRename]
  );

  const cancel = useCallback(() => {
    setEditingId(null);
    setDraft('');
  }, []);

  useEffect(() => {
    if (editingId === null) return;
    const input = inputRef.current;
    if (!input) return;
    const onBlur = () => commit(editingId);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit(editingId);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    };
    input.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      input.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [editingId, commit, cancel]);

  return (
    <div className="flex items-center gap-1 border-b border-tv-border bg-tv-bg px-2 py-1.5 min-h-[40px]">
      <div className="flex flex-1 overflow-x-auto scroll-smooth-inner gap-0.5">
        {watchlists.map((wl) => (
          <div
            key={wl.id}
            className={`group flex items-center gap-0.5 rounded ${activeId === wl.id ? 'bg-tv-selected' : ''}`}
          >
            {editingId === wl.id ? (
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => commit(wl.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commit(wl.id);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    cancel();
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="px-2 py-0.5 text-sm rounded-l bg-tv-bg text-tv-text border border-tv-selected outline-none min-w-[80px]"
                aria-label="Rename watchlist"
              />
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSelect(wl.id)}
                  className={`
                    px-2.5 py-1 text-sm font-medium whitespace-nowrap transition-colors rounded-l
                    ${activeId === wl.id ? 'text-white' : 'text-tv-muted hover:text-tv-text hover:bg-tv-hover'}
                  `}
                >
                  {wl.name}
                </button>
                <button
                  type="button"
                  onClick={(e) => startEdit(e, wl)}
                  className={`
                    p-0.5 transition-colors rounded
                    ${activeId === wl.id ? 'text-white/80 hover:bg-white/20 hover:text-white' : 'text-tv-muted hover:text-tv-text hover:bg-tv-hover'}
                  `}
                  aria-label={`Rename ${wl.name}`}
                  title="Rename watchlist"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(wl.id);
              }}
              className={`
                p-1 rounded-r transition-colors
                ${activeId === wl.id ? 'text-white/80 hover:bg-white/20 hover:text-white' : 'text-tv-muted hover:text-tv-text hover:bg-tv-hover'}
              `}
              aria-label={`Delete ${wl.name}`}
              title="Delete watchlist"
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="flex-shrink-0 text-tv-muted hover:text-tv-text p-1 rounded"
        aria-label="Add watchlist"
        title="Add watchlist"
      >
        +
      </button>
    </div>
  );
}
