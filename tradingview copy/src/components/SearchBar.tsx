import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NseSymbol } from '../data/nseData';
import { searchNseSymbols } from '../data/nseData';

const MAX_RESULTS = 10;

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  defaultSectionId: string | null;
  existingSymbols: Set<string>;
  onAddSymbol: (sectionId: string, symbol: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  isSearchFocused: boolean;
  onSearchFocusChange: (focused: boolean) => void;
}

export function SearchBar({
  value: query,
  onChange: setQuery,
  defaultSectionId,
  existingSymbols,
  onAddSymbol,
  inputRef,
  isSearchFocused,
  onSearchFocusChange,
}: SearchBarProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const results = useMemo(
    () => searchNseSymbols(query, MAX_RESULTS),
    [query]
  );

  const showDropdown = isSearchFocused && query.trim().length > 0;
  const hasResults = results.length > 0;

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const selectAndAdd = useCallback(
    (item: NseSymbol) => {
      if (!defaultSectionId) return;
      if (existingSymbols.has(item.symbol.toUpperCase())) return;
      onAddSymbol(defaultSectionId, item.symbol);
      setQuery('');
      setSelectedIndex(0);
      onSearchFocusChange(false);
      inputRef.current?.blur();
    },
    [defaultSectionId, existingSymbols, onAddSymbol, inputRef, onSearchFocusChange, setQuery]
  );

  useEffect(() => {
    if (!showDropdown || !hasResults) return;

    const handleKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((i) => (i < results.length - 1 ? i + 1 : 0));
          return;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((i) => (i > 0 ? i - 1 : results.length - 1));
          return;
        case 'Enter':
          e.preventDefault();
          if (results[selectedIndex]) selectAndAdd(results[selectedIndex]);
          return;
        case 'Escape':
          e.preventDefault();
          setQuery('');
          onSearchFocusChange(false);
          inputRef.current?.blur();
          return;
        default:
          return;
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showDropdown, hasResults, results, selectedIndex, selectAndAdd, inputRef, setQuery, onSearchFocusChange]);

  return (
    <div className="relative px-2 py-1.5">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => onSearchFocusChange(true)}
        onBlur={() => {
          setTimeout(() => onSearchFocusChange(false), 150);
        }}
        placeholder="Search NSE stocks (e.g. RELIANCE, TCS, Infosys)…"
        className="w-full rounded bg-tv-card border border-tv-border px-2.5 py-1.5 text-sm text-tv-text placeholder-tv-muted outline-none focus:border-tv-selected transition-colors"
        aria-label="Search NSE stocks"
        aria-expanded={showDropdown && hasResults}
        aria-autocomplete="list"
        role="combobox"
        autoComplete="off"
      />
      {showDropdown && (
        <div
          ref={dropdownRef}
          className="absolute left-2 right-2 top-full z-10 mt-0.5 max-h-[280px] overflow-y-auto rounded border border-tv-border bg-tv-card py-1 shadow-lg scroll-smooth-inner"
          role="listbox"
        >
          {hasResults ? (
            results.map((item, i) => {
              const isDuplicate = existingSymbols.has(item.symbol.toUpperCase());
              const selected = i === selectedIndex;
              return (
                <button
                  key={item.symbol}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectAndAdd(item);
                  }}
                  disabled={isDuplicate}
                  className={`w-full px-2.5 py-2 text-left text-sm transition-colors ${
                    isDuplicate
                      ? 'opacity-40 cursor-not-allowed'
                      : selected
                        ? 'bg-tv-active'
                        : 'bg-transparent hover:bg-tv-hover'
                  }`}
                >
                  <span className="font-medium text-tv-text">{item.symbol}</span>
                  <span className="ml-2 text-tv-muted truncate">{item.name}</span>
                  {isDuplicate && (
                    <span className="ml-1 text-xs text-tv-muted">(added)</span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="px-2.5 py-3 text-sm text-tv-muted text-center">
              No NSE stock found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
