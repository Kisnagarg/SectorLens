import React from 'react';

interface AddSymbolModalProps {
  sectionId: string;
  sectionName: string;
  onAdd: (sectionId: string, symbol: string) => void;
  onClose: () => void;
}

export function AddSymbolModal({ sectionId, sectionName, onAdd, onClose }: AddSymbolModalProps) {
  const [symbol, setSymbol] = React.useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = symbol.trim().toUpperCase();
    if (s) {
      onAdd(sectionId, s);
      setSymbol('');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Add symbol"
    >
      <div
        className="bg-tv-card border border-tv-border rounded-lg p-4 w-full max-w-xs shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-sm font-semibold text-tv-text mb-2">Add symbol to {sectionName}</h3>
        <form onSubmit={submit}>
          <input
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            placeholder="e.g. AAPL"
            className="w-full rounded bg-tv-bg border border-tv-border px-3 py-2 text-sm text-tv-text placeholder-tv-muted outline-none focus:border-tv-selected mb-3"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-sm text-tv-muted hover:text-tv-text rounded"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-sm bg-tv-selected text-white rounded hover:opacity-90"
            >
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
