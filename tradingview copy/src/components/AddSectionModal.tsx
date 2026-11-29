import React from 'react';

interface AddSectionModalProps {
  onAdd: (name: string) => void;
  onClose: () => void;
}

export function AddSectionModal({ onAdd, onClose }: AddSectionModalProps) {
  const [name, setName] = React.useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n) {
      onAdd(n);
      setName('');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Add section"
    >
      <div
        className="bg-tv-card border border-tv-border rounded-lg p-4 w-full max-w-xs shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-sm font-semibold text-tv-text mb-2">New section</h3>
        <form onSubmit={submit}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Section name"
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
