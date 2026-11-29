import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SymbolEntry } from '../types';

const NOTE_PREVIEW_LEN = 50;
const BACKDROP_CLOSE_MS = 200;

export interface NoteContext {
  watchlistId: string;
  sectionId: string;
  symbolId: string;
}

export interface NotesDrawerProps {
  context: NoteContext;
  entry: SymbolEntry | null;
  onSave: (
    watchlistId: string,
    sectionId: string,
    symbolId: string,
    note: string
  ) => void | Promise<void>;
  onClose: () => void;
}

export function NotesDrawer({
  context,
  entry,
  onSave,
  onClose,
}: NotesDrawerProps) {
  const { watchlistId, sectionId, symbolId } = context;
  const [note, setNote] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const savedRef = useRef(false);
  const openedAtRef = useRef<number>(Date.now());

  const initialNote = entry?.note ?? '';
  const hasChanges = note !== initialNote;

  const persist = useCallback(() => {
    if (savedRef.current) return;
    savedRef.current = true;
    onSave(watchlistId, sectionId, symbolId, note.trim());
  }, [watchlistId, sectionId, symbolId, note, onSave]);

  useEffect(() => {
    setNote(entry?.note ?? '');
    savedRef.current = false;
  }, [symbolId, entry?.note]);

  useEffect(() => {
    if (!symbolId) return;
    const onBlur = () => {
      if (hasChanges) persist();
    };
    const el = textareaRef.current;
    el?.addEventListener('blur', onBlur);
    return () => el?.removeEventListener('blur', onBlur);
  }, [symbolId, hasChanges, persist]);

  const handleClose = useCallback(() => {
    if (hasChanges) persist();
    onClose();
  }, [hasChanges, persist, onClose]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target !== e.currentTarget) return;
      if (Date.now() - openedAtRef.current < BACKDROP_CLOSE_MS) return;
      handleClose();
    },
    [handleClose]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  if (!watchlistId || !sectionId || !symbolId) return null;

  const displaySymbolId = entry?.id ?? symbolId;

  const drawer = (
    <div
      className="fixed inset-0 flex justify-end bg-black/50"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Note"
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        height: '100%',
        zIndex: 9999,
      }}
    >
      <div
        className="w-[320px] max-w-full h-full bg-tv-card border-l border-tv-border shadow-xl flex flex-col animate-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-3 py-2 border-b border-tv-border">
          <h3 className="text-sm font-semibold text-tv-text truncate" title={displaySymbolId}>
            {displaySymbolId}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-tv-muted hover:text-tv-text rounded transition-colors"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <div>
            <label className="block text-xs font-medium text-tv-muted uppercase tracking-wide mb-1">
              Note
            </label>
            <textarea
              ref={textareaRef}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => hasChanges && persist()}
              placeholder="Add a note…"
              rows={4}
              className="w-full rounded bg-tv-bg border border-tv-border px-2.5 py-2 text-sm text-tv-text placeholder-tv-muted outline-none focus:border-tv-selected resize-y min-h-[80px]"
              aria-label="Note"
            />
          </div>
        </div>
        <div className="p-3 border-t border-tv-border">
          <button
            type="button"
            onClick={() => {
              persist();
              handleClose();
            }}
            className="w-full py-2 text-sm font-medium text-white bg-tv-selected rounded hover:opacity-90 transition-opacity"
          >
            Save & close
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(drawer, document.body);
}

export function notePreview(note: string | undefined): string {
  if (note == null || typeof note !== 'string' || !note.trim()) return '';
  const t = note.trim();
  if (t.length <= NOTE_PREVIEW_LEN) return t;
  return t.slice(0, NOTE_PREVIEW_LEN) + '…';
}
