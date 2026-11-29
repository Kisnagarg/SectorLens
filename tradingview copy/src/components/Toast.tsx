import React from 'react';

interface ToastProps {
  message: string;
}

export function Toast({ message }: ToastProps) {
  return (
    <div
      className="fixed bottom-14 left-2 right-2 z-50 rounded bg-tv-card border border-tv-border px-3 py-2 text-sm text-tv-text shadow-lg animate-in fade-in duration-200"
      role="status"
      aria-live="polite"
    >
      {message}
    </div>
  );
}
