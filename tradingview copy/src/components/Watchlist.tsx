import React, { useCallback, useMemo } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import type { Watchlist as WatchlistType, WatchlistSection, SymbolEntry } from '../types';
import {
  parseDragId,
  findSectionContaining,
  isSectionDroppableId,
} from '../utils/dragDropUtils';
import { Section } from './Section';

export interface WatchlistProps {
  watchlist: WatchlistType;
  searchQuery: string;
  selectedSymbolId: string | null;
  onSelectSymbol: (symbolId: string) => void;
  onOpenSymbol: (symbolId: string) => void;
  onOpenNotes: (entry: SymbolEntry, sectionId: string) => void;
  onRemoveSymbol: (sectionId: string, symbolId: string) => void;
  onAddSymbol: (sectionId: string) => void;
  onRenameSection: (sectionId: string, name: string) => void;
  onReorderSymbols?: (updatedWatchlist: WatchlistType) => void;
  stockRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
}

export function Watchlist({
  watchlist,
  searchQuery,
  selectedSymbolId,
  onSelectSymbol,
  onOpenSymbol,
  onOpenNotes,
  onRemoveSymbol,
  onAddSymbol,
  onRenameSection,
  onReorderSymbols,
  stockRefs,
}: WatchlistProps) {
  const sectionIds = useMemo(
    () => watchlist.sections.map((s) => s.id),
    [watchlist.sections]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor)
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;

      if (over == null) return;
      if (typeof active.id !== 'string' || typeof over.id !== 'string') return;
      if (active.id === over.id) return;
      if (!onReorderSymbols) return;

      const fromResult = findSectionContaining(active.id, watchlist);
      if (!fromResult) return;
      const { section: fromSection, sectionIndex: fromSectionIndex, symbolIndex: fromIndex } = fromResult;
      const entry = fromSection.symbols[fromIndex];
      const fromSectionId = fromSection.id;

      let toSectionId: string;
      let toIndex: number;

      if (isSectionDroppableId(over.id, sectionIds)) {
        toSectionId = over.id;
        const toSection = watchlist.sections.find((s) => s.id === toSectionId);
        toIndex = toSection ? toSection.symbols.length : 0;
      } else {
        const to = parseDragId(over.id);
        if (!to) return;
        toSectionId = to.sectionId;
        const toSection = watchlist.sections.find((s) => s.id === toSectionId);
        if (!toSection) return;
        const idx = toSection.symbols.findIndex((s) => s.id === to.symbol);
        toIndex = idx >= 0 ? idx : toSection.symbols.length;
      }

      const isSameSection = fromSectionId === toSectionId;
      if (isSameSection && fromIndex === toIndex) return;

      let newSections: WatchlistType['sections'];

      if (isSameSection) {
        const reordered = arrayMove(fromSection.symbols, fromIndex, toIndex);
        newSections = watchlist.sections.map((sec, i) =>
          i === fromSectionIndex ? { ...sec, symbols: reordered } : { ...sec }
        );
      } else {
        const fromSymbols = fromSection.symbols.filter((_, i) => i !== fromIndex);
        const toSection = watchlist.sections.find((s) => s.id === toSectionId);
        if (!toSection) return;
        const toSymbols = [...toSection.symbols];
        toSymbols.splice(toIndex, 0, entry);
        newSections = watchlist.sections.map((sec) => {
          if (sec.id === fromSectionId) {
            return { ...sec, symbols: fromSymbols };
          }
          if (sec.id === toSectionId) {
            return { ...sec, symbols: toSymbols };
          }
          return { ...sec };
        });
      }

      onReorderSymbols({ ...watchlist, sections: newSections });
    },
    [watchlist, sectionIds, onReorderSymbols]
  );

  const isDragDisabled = searchQuery.trim().length > 0;

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex-1 overflow-y-auto scroll-smooth-inner py-2">
        {watchlist.sections.map((section: WatchlistSection) => (
          <Section
            key={section.id}
            section={section}
            listId={watchlist.id}
            searchQuery={searchQuery}
            selectedSymbolId={selectedSymbolId}
            onSelectSymbol={onSelectSymbol}
            onOpenSymbol={onOpenSymbol}
            onOpenNotes={onOpenNotes}
            onRemoveSymbol={onRemoveSymbol}
            onAddSymbol={onAddSymbol}
            onRenameSection={onRenameSection}
            dragDisabled={isDragDisabled}
            stockRefs={stockRefs}
          />
        ))}
      </div>
    </DndContext>
  );
}
