import type { AppData, Watchlist } from './types';
import { STORAGE_KEY, migrateWatchlist, hasLegacySymbolFormat } from './types';

const defaultData: AppData = {
  watchlists: [],
};

function migrateWatchlists(rawWatchlists: unknown): Watchlist[] {
  if (!Array.isArray(rawWatchlists)) return [];
  return rawWatchlists
    .map((w) => migrateWatchlist(w))
    .filter((w): w is Watchlist => w !== null);
}

export async function getStoredData(): Promise<AppData> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const data = result[STORAGE_KEY];
    if (!data) return defaultData;

    const rawWatchlists = data.watchlists;
    const watchlists = migrateWatchlists(rawWatchlists);

    const out: AppData = {
      watchlists,
      activeListId:
        typeof data.activeListId === 'string'
          ? data.activeListId
          : typeof (data as { activeWatchlistId?: string }).activeWatchlistId === 'string'
            ? (data as { activeWatchlistId: string }).activeWatchlistId
            : undefined,
    };

    if (hasLegacySymbolFormat(rawWatchlists)) {
      await setStoredData(out);
    }

    return out;
  } catch {
    return defaultData;
  }
}

export async function setStoredData(data: AppData): Promise<void> {
  const payload = {
    watchlists: data.watchlists,
    activeListId: data.activeListId ?? undefined,
  };
  await chrome.storage.local.set({ [STORAGE_KEY]: payload });
}

/** Persist full watchlists (including note per symbol) to chrome.storage.local. */
export async function saveWatchlists(watchlists: Watchlist[]): Promise<void> {
  const data = await getStoredData();
  await setStoredData({ ...data, watchlists });
}

export async function setActiveListId(id: string | null): Promise<void> {
  const data = await getStoredData();
  await setStoredData({ ...data, activeListId: id ?? undefined });
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultWatchlist(): Watchlist {
  return {
    id: generateId(),
    name: 'Watchlist',
    sections: [{ id: generateId(), name: 'Default', symbols: [] }],
  };
}
