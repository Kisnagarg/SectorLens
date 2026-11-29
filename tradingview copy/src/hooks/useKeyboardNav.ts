import { useCallback, useEffect } from 'react';

export type ItemRef = { symbol: string; sectionId: string; listId: string } | null;

export function useKeyboardNav(
  flatItems: ItemRef[],
  selectedIndex: number,
  onSelect: (index: number) => void,
  onOpen: (symbol: string) => void,
  searchInputRef?: React.RefObject<HTMLInputElement | null>
) {
  const count = flatItems.length;

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (searchInputRef?.current && document.activeElement === searchInputRef.current) return;
      if (count === 0) return;
      switch (e.key) {
        case 'ArrowDown': {
          e.preventDefault();
          const next = selectedIndex < count - 1 ? selectedIndex + 1 : 0;
          onSelect(next);
          return;
        }
        case 'ArrowUp': {
          e.preventDefault();
          const prev = selectedIndex > 0 ? selectedIndex - 1 : count - 1;
          onSelect(prev);
          return;
        }
        case 'Enter': {
          e.preventDefault();
          const item = flatItems[selectedIndex];
          if (item?.symbol) onOpen(item.symbol);
          return;
        }
        default:
          return;
      }
    },
    [count, selectedIndex, onSelect, onOpen, flatItems, searchInputRef]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
}
