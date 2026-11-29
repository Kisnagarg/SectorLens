import React from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { makeDragId } from '../utils/dragDropUtils';
import type { SymbolEntry } from '../types';
import { SymbolItem } from './SymbolItem';

interface DraggableSymbolRowProps {
  sectionId: string;
  entry: SymbolEntry;
  isSelected: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onOpenNotes: () => void;
  onRemove: () => void;
  disabled?: boolean;
}

export function DraggableSymbolRow({
  sectionId,
  entry,
  isSelected,
  onSelect,
  onOpen,
  onOpenNotes,
  onRemove,
  disabled = false,
}: DraggableSymbolRowProps) {
  const id = makeDragId(sectionId, entry.id);

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    transform,
    isDragging,
  } = useDraggable({ id, data: { sectionId, symbol: entry.id }, disabled });

  const { setNodeRef: setDropRef, isOver } = useDroppable({ id, data: { sectionId, symbol: entry.id }, disabled });

  const setRef = (node: HTMLDivElement | null) => {
    setDragRef(node);
    setDropRef(node);
  };

  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
        transition: 'transform 0.2s ease',
      }
    : undefined;

  return (
    <div
      ref={setRef}
      style={style}
      className={`group flex items-center ${isDragging ? 'opacity-50' : ''} ${isOver ? 'ring-1 ring-tv-selected/50 rounded' : ''}`}
    >
      {!disabled && (
        <span
          className="flex-shrink-0 pl-1 pr-0.5 text-tv-muted cursor-grab active:cursor-grabbing touch-none"
          aria-hidden
          {...attributes}
          {...listeners}
        >
          ⋮⋮
        </span>
      )}
      <div className="flex-1 min-w-0" data-no-dnd="true">
        <SymbolItem
          symbolId={entry.id}
          note={entry.note}
          isSelected={isSelected}
          onSelect={onSelect}
          onOpen={onOpen}
          onOpenNotes={onOpenNotes}
        />
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="flex-shrink-0 text-tv-muted hover:text-red-400 text-sm px-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label={`Remove ${entry.id}`}
      >
        ×
      </button>
    </div>
  );
}
