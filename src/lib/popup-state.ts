import {DEFAULT_POPUP_STATE, type AppEntry, type PopupState} from '@/types/extension';
import {sanitizeGoogleAccountProfiles} from '@/lib/google-accounts';
import {normalizeCustomUrl} from '@/lib/url';
import {browserApi} from '@/lib/webextension';

const localStorageKey = 'my-switcher-popup-state';
const syncKeys = ['accountIndex', 'accountCount', 'theme'];
const localKeys = ['accountProfiles', 'accountsLastLoadedAt'];

// storage.sync rejects any single item over 8192 bytes (QUOTA_BYTES_PER_ITEM,
// counted as the key plus the JSON-encoded value), and about 62 custom apps
// already reach that. The list is therefore split across numbered chunk items.
// The chunk count is written in the same set() call as the chunks and decides
// which chunks are read, so chunks left over from a longer list are ignored.
const legacyCustomAppsKey = 'customApps';
const customAppsChunkCountKey = 'customAppsChunkCount';
const customAppsChunkKeyPattern = /^customApps_(\d+)$/u;
const syncItemQuotaBytes = 8192;
const customAppsChunkBudgetBytes = syncItemQuotaBytes - 1024;

const utf8Encoder = new TextEncoder();

// True when this page could not read extension storage and keeps its state in
// window.localStorage instead. Reads and writes always use the same store, so
// a value can never be saved somewhere the next load does not look.
let useLocalStorageFallback = !browserApi;

function getCustomAppsChunkKey(index: number): string {
  return `customApps_${index}`;
}

// Upper bound of the bytes storage.sync counts for a JSON value. Chrome's
// serializer also escapes '<', U+2028 and U+2029 as six-byte \uXXXX sequences.
function measureSyncJsonBytes(value: unknown): number {
  const json = JSON.stringify(value) ?? '';
  const extraEscapedCharacters = json.match(/[<\u2028\u2029]/gu)?.length ?? 0;
  return utf8Encoder.encode(json).length + extraEscapedCharacters * 5;
}

function splitCustomAppsIntoChunks(customApps: AppEntry[]): AppEntry[][] {
  const chunks: AppEntry[][] = [];
  let currentChunk: AppEntry[] = [];
  let currentChunkBytes = 0;

  for (const app of customApps) {
    const appBytes = measureSyncJsonBytes(app);

    // +1 for the comma between array elements.
    if (currentChunk.length > 0 && currentChunkBytes + 1 + appBytes > customAppsChunkBudgetBytes) {
      chunks.push(currentChunk);
      currentChunk = [];
    }

    if (currentChunk.length === 0) {
      // Key bytes plus the surrounding "[]".
      currentChunkBytes =
        utf8Encoder.encode(getCustomAppsChunkKey(chunks.length)).length + 2 + appBytes;
      if (currentChunkBytes > customAppsChunkBudgetBytes) {
        throw new Error(`Custom app "${app.name}" is too large to save. Shorten its name or URL.`);
      }
    } else {
      currentChunkBytes += 1 + appBytes;
    }

    currentChunk.push(app);
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}

function readCustomAppsFromSync(syncedItems: Record<string, unknown>): unknown[] {
  const chunkCount = syncedItems[customAppsChunkCountKey];

  if (typeof chunkCount !== 'number' || !Number.isInteger(chunkCount) || chunkCount < 0) {
    // Saved before chunking was introduced: the whole list is a single item.
    const legacyCustomApps = syncedItems[legacyCustomAppsKey];
    return Array.isArray(legacyCustomApps) ? legacyCustomApps : [];
  }

  return Array.from({length: chunkCount}, (_value, index) => {
    const chunk = syncedItems[getCustomAppsChunkKey(index)];
    return Array.isArray(chunk) ? chunk : [];
  }).flat();
}

function describeStorageWriteError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);

  if (/MAX_WRITE_OPERATIONS/u.test(message)) {
    return new Error('Too many changes in a short time. Wait a minute and try again.');
  }

  if (/quota/iu.test(message)) {
    return new Error(
      'Browser sync storage is full (100 KB limit). Remove some custom apps and try again.',
    );
  }

  return error instanceof Error ? error : new Error(message);
}

async function writeCustomAppsToSync(
  extensionApi: NonNullable<typeof browserApi>,
  customApps: AppEntry[],
  otherSyncItems: Record<string, unknown>,
): Promise<void> {
  const chunks = splitCustomAppsIntoChunks(customApps);
  const existingKeys = Object.keys(await extensionApi.storage.sync.get(null));
  const items: Record<string, unknown> = {
    ...otherSyncItems,
    [customAppsChunkCountKey]: chunks.length,
  };

  chunks.forEach((chunk, index) => {
    items[getCustomAppsChunkKey(index)] = chunk;
  });

  await extensionApi.storage.sync.set(items);

  // Free the quota held by the pre-chunking item and by chunks past the new
  // count. They are already ignored on read, so a failure here is harmless.
  const staleKeys = existingKeys.filter((key) => {
    if (key === legacyCustomAppsKey) {
      return true;
    }

    const chunkIndex = customAppsChunkKeyPattern.exec(key)?.[1];
    return chunkIndex !== undefined && Number(chunkIndex) >= chunks.length;
  });

  if (staleKeys.length > 0) {
    try {
      await extensionApi.storage.sync.remove(staleKeys);
    } catch (error) {
      console.warn('Failed to remove stale custom app chunks from sync storage.', error);
    }
  }
}

function parseAccountCount(value: unknown): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0
    ? parsed
    : DEFAULT_POPUP_STATE.accountCount;
}

function parseAccountIndex(value: unknown, accountCount: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return DEFAULT_POPUP_STATE.accountIndex;
  }

  return Math.min(parsed, accountCount - 1);
}

export function sanitizeCustomApps(value: unknown): AppEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null) {
      return [];
    }

    const candidate = entry as Record<string, unknown>;
    const name = typeof candidate.name === 'string' ? candidate.name.trim() : '';
    const url = typeof candidate.url === 'string' ? normalizeCustomUrl(candidate.url) : null;
    if (!name || !url) {
      return [];
    }

    const iconLetter =
      typeof candidate.iconLetter === 'string' && candidate.iconLetter.trim()
        ? candidate.iconLetter.trim().charAt(0).toUpperCase()
        : name.charAt(0).toUpperCase();

    return [
      {
        name,
        url,
        iconLetter,
        isCustom: true,
      },
    ];
  });
}

function sanitizePopupState(rawState: Record<string, unknown>): PopupState {
  const accountProfiles = sanitizeGoogleAccountProfiles(rawState.accountProfiles);
  const accountCount = Math.max(parseAccountCount(rawState.accountCount), accountProfiles.length, 1);
  const accountsLastLoadedAt =
    typeof rawState.accountsLastLoadedAt === 'string' &&
    !Number.isNaN(Date.parse(rawState.accountsLastLoadedAt))
      ? new Date(rawState.accountsLastLoadedAt).toISOString()
      : null;

  return {
    accountIndex: parseAccountIndex(rawState.accountIndex, accountCount),
    accountCount,
    customApps: sanitizeCustomApps(rawState.customApps),
    accountProfiles,
    accountsLastLoadedAt,
    theme: rawState.theme === 'dark' ? 'dark' : 'light',
  };
}

function readLocalState(): Record<string, unknown> {
  const rawValue = globalThis.localStorage?.getItem(localStorageKey);
  if (!rawValue) {
    return {};
  }

  try {
    const parsed = JSON.parse(rawValue);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalState(patch: Partial<PopupState>) {
  const nextState = {
    ...readLocalState(),
    ...patch,
  };

  globalThis.localStorage?.setItem(localStorageKey, JSON.stringify(nextState));
}

export async function loadPopupState(): Promise<PopupState> {
  if (browserApi && !useLocalStorageFallback) {
    try {
      const [syncedItems, localState] = await Promise.all([
        browserApi.storage.sync.get(null),
        browserApi.storage.local.get(localKeys),
      ]);
      const syncedState = Object.fromEntries(
        Object.entries(syncedItems).filter(([key]) => syncKeys.includes(key)),
      );

      return sanitizePopupState({
        ...syncedState,
        customApps: readCustomAppsFromSync(syncedItems),
        ...localState,
      });
    } catch (error) {
      console.error('Extension sync storage read failed, falling back to local popup state.', error);
      useLocalStorageFallback = true;
    }
  }

  return sanitizePopupState(readLocalState());
}

// Throws when the change could not be saved, so callers never show state that
// the next popup load would not see.
export async function savePopupState(patch: Partial<PopupState>): Promise<void> {
  if (!browserApi || useLocalStorageFallback) {
    writeLocalState(patch);
    return;
  }

  const syncPatch = Object.fromEntries(
    Object.entries(patch).filter(([key]) => syncKeys.includes(key)),
  );
  const localPatch = Object.fromEntries(
    Object.entries(patch).filter(([key]) => localKeys.includes(key)),
  );

  try {
    if (patch.customApps) {
      await writeCustomAppsToSync(browserApi, patch.customApps, syncPatch);
    } else if (Object.keys(syncPatch).length > 0) {
      await browserApi.storage.sync.set(syncPatch);
    }

    if (Object.keys(localPatch).length > 0) {
      await browserApi.storage.local.set(localPatch);
    }
  } catch (error) {
    console.error('Extension storage write failed.', error);
    throw describeStorageWriteError(error);
  }
}

export async function openAppTab(url: string): Promise<void> {
  if (browserApi) {
    await browserApi.tabs.create({url});
    return;
  }

  globalThis.open(url, '_blank', 'noopener,noreferrer');
}
