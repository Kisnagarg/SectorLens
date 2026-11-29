// Pro Watchlist Companion - Service Worker (Manifest v3)
// No background logic required for storage-only extension.
// Storage is handled in the popup via chrome.storage.local.

chrome.runtime.onInstalled.addListener(() => {
  console.log('Pro Watchlist Companion installed');
});
