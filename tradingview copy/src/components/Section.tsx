import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { WatchlistSection as SectionType, SymbolEntry } from '../types';
import { DraggableSymbolRow } from './DraggableSymbolRow';

interface SectionProps {
  section: SectionType;
  listId: string;
  searchQuery: string;
  selectedSymbolId: string | null;
  onSelectSymbol: (symbolId: string) => void;
  onOpenSymbol: (symbolId: string) => void;
  onOpenNotes: (entry: SymbolEntry, sectionId: string) => void;
  onRemoveSymbol: (sectionId: string, symbolId: string) => void;
  onAddSymbol: (sectionId: string) => void;
  onRenameSection: (sectionId: string, name: string) => void;
  dragDisabled?: boolean;
  stockRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
}

export function Section({
  section,
  listId,
  searchQuery,
  selectedSymbolId,
  onSelectSymbol,
  onOpenSymbol,
  onOpenNotes,
  onRemoveSymbol,
  onAddSymbol,
  onRenameSection,
  dragDisabled = false,
  stockRefs,
}: SectionProps) {
  const { setNodeRef, isOver } = useDroppable({ id: section.id });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const q = searchQuery.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      q ? section.symbols.filter((s) => s.id.toLowerCase().includes(q)) : section.symbols,
    [section.symbols, q]
  );

  const startEdit = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setEditing(true);
    setDraft(section.name);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [section.name]);

  const commit = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      setEditing(false);
      if (trimmed && trimmed !== section.name) {
        onRenameSection(section.id, trimmed);
      }
      setDraft('');
    },
    [section.id, section.name, onRenameSection]
  );

  const cancel = useCallback(() => {
    setEditing(false);
    setDraft('');
  }, []);

  useEffect(() => {
    if (!editing) return;
    const input = inputRef.current;
    if (!input) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit(draft);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing, draft, commit, cancel]);

  return (
    <div className="mb-3">
      <div className="flex items-center justify-between px-2 py-1 gap-1">
        {editing ? (
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commit(draft)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit(draft);
              if (e.key === 'Escape') cancel();
            }}
            className="flex-1 min-w-0 text-xs font-medium uppercase tracking-wide rounded bg-tv-bg border border-tv-selected text-tv-text px-1.5 py-0.5 outline-none"
            aria-label="Section name"
          />
        ) : (
          <>
            <span className="text-xs font-medium text-tv-muted uppercase tracking-wide truncate">
              {section.name}
            </span>
            <button
              type="button"
              onClick={startEdit}
              className="flex-shrink-0 text-tv-muted hover:text-tv-text p-0.5 rounded"
              aria-label={`Rename ${section.name}`}
              title="Rename section"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => onAddSymbol(section.id)}
          className="text-tv-muted hover:text-tv-text text-xs rounded px-1"
          aria-label={`Add symbol to ${section.name}`}
        >
          + Add
        </button>
      </div>
      <div
        ref={setNodeRef}
        className={`space-y-0 rounded min-h-[2px] ${isOver ? 'bg-tv-active/30' : ''}`}
      >
        {filtered.map((entry) => (
          <div
            key={`${section.id}-${entry.id}`}
            ref={(el) => {
              if (el) stockRefs.current.set(entry.id, el);
            }}
          >
            <DraggableSymbolRow
              sectionId={section.id}
              entry={entry}
              isSelected={selectedSymbolId === entry.id}
              onSelect={() => onSelectSymbol(entry.id)}
              onOpen={() => onOpenSymbol(entry.id)}
              onOpenNotes={() => onOpenNotes(entry, section.id)}
              onRemove={() => onRemoveSymbol(section.id, entry.id)}
              disabled={dragDisabled}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
