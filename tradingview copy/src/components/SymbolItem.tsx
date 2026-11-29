import React from 'react';
import { notePreview } from './NotesDrawer';

export interface SymbolItemProps {
  symbolId: string;
  note: string | undefined;
  isSelected: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onOpenNotes: () => void;
}

export function SymbolItem({
  symbolId,
  note,
  isSelected,
  onSelect,
  onOpen,
  onOpenNotes,
}: SymbolItemProps) {
  const preview = notePreview(note);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect()}
      onDoubleClick={() => onOpen()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
      }}
      className={`
        flex items-center justify-between gap-1 px-2 py-1.5 cursor-pointer text-sm rounded transition-colors scroll-smooth-inner
        ${isSelected ? 'item-selected' : 'item-hover'}
      `}
      data-symbol={symbolId}
    >
      <span className="font-medium text-tv-text truncate flex-1 min-w-0">{symbolId}</span>
      <div className="flex items-center gap-1 flex-shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onOpenNotes();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
          }}
          draggable={false}
          data-no-dnd="true"
          className="relative p-1 text-tv-muted hover:text-tv-text rounded transition-colors pointer-events-auto"
          style={{ pointerEvents: 'auto' }}
          aria-label={note ? 'Edit note' : 'Add note'}
          title={preview || (note ? 'Has note' : 'Add note')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
          {note && note.trim() && (
            <span
              className="absolute top-0 right-0 w-1.5 h-1.5 rounded-full bg-tv-selected"
              aria-hidden
            />
          )}
        </button>
      </div>
    </div>
  );
}
