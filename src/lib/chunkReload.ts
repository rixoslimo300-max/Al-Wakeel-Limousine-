// A stale tab can request lazy chunks that were removed by a newer deployment.
import { logReload } from './reloadLog';
import { reloadKeepingPlace } from './scrollRestore';

const RELOAD_MARK_KEY = 'aw:stale-chunk-reload-at';
const RELOAD_GUARD_MS = 60_000;

const STALE_CHUNK_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
];

type ReloadMarkStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? '');
  return STALE_CHUNK_PATTERNS.some((pattern) => pattern.test(message));
}

function sessionStorageOrNull(): ReloadMarkStorage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** Reloads at most once per guard window, keeping the reader's place. */
export function reloadOnceForStaleChunk(
  storage: ReloadMarkStorage | null = sessionStorageOrNull(),
  now: number = Date.now(),
  reload: () => void = () => {
    logReload('stale-chunk');
    reloadKeepingPlace();
  },
): boolean {
  if (!storage) return false;
  try {
    const last = Number(storage.getItem(RELOAD_MARK_KEY) || 0);
    if (Number.isFinite(last) && now - last < RELOAD_GUARD_MS) return false;
    storage.setItem(RELOAD_MARK_KEY, String(now));
  } catch {
    return false;
  }
  reload();
  return true;
}
