/**
 * A finished update must not cost the customer their place in the page.
 *
 * The worker still installs a new build on its own, which the owner requires.
 * The reload that follows it used to drop the reader back at the top of the
 * home page: the browser restores a scroll offset as soon as the document is
 * laid out, and on a phone network the home page is still short at that moment,
 * so the offset clamps to zero. The page therefore writes the address and the
 * offset down just before it reloads, and the next document puts the reader
 * back once the page is tall enough to hold them.
 */

const SCROLL_KEY = 'aw:update-reload-scroll';
const MAX_AGE_MS = 30_000;
const DEFAULT_TIMEOUT_MS = 6_000;
const SETTLE_MS = 800;
const SETTLE_MIN_DRIFT_PX = 8;
const SETTLE_MAX_DRIFT_PX = 240;

export type ScrollStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SavedPlace {
  path: string;
  y: number;
  at: number;
}

export interface ReloadWindow {
  sessionStorage: ScrollStorage | null;
  scrollY: number;
  location: { pathname: string; search: string; reload: () => void };
}

export interface RestorePlan {
  targetY: number;
  pageHeight: () => number;
  viewportHeight: () => number;
  scrollY: () => number;
  scrollTo: (y: number) => void;
  now: () => number;
  schedule: (run: () => void, delayMs: number) => void;
  timeoutMs?: number;
  settleMs?: number;
}

/** Writes the reader's place down before a reload. Never throws. */
export function savePlaceForReload(
  storage: ScrollStorage | null,
  path: string,
  y: number,
  now: number = Date.now(),
): boolean {
  if (!storage) return false;
  try {
    const saved: SavedPlace = { path, y: Math.max(0, Math.round(y)), at: now };
    storage.setItem(SCROLL_KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads the place back once. A stale entry, another address's entry, or an
 * unreadable one is dropped instead of restored, and the entry is always
 * removed so a later ordinary reload is never taken over.
 */
export function takeSavedPlace(
  storage: ScrollStorage | null,
  path: string,
  now: number = Date.now(),
  maxAgeMs: number = MAX_AGE_MS,
): number | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(SCROLL_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    storage.removeItem(SCROLL_KEY);
  } catch {
    /* the entry is only an optimisation: carrying on is safe */
  }
  let saved: Partial<SavedPlace> | null = null;
  try {
    saved = JSON.parse(raw) as Partial<SavedPlace>;
  } catch {
    return null;
  }
  if (!saved || typeof saved !== 'object') return null;
  if (typeof saved.path !== 'string' || saved.path !== path) return null;
  if (typeof saved.at !== 'number' || !Number.isFinite(saved.at)) return null;
  if (now - saved.at > maxAgeMs) return null;
  if (typeof saved.y !== 'number' || !Number.isFinite(saved.y) || saved.y <= 0) return null;
  return saved.y;
}

/**
 * Puts the reader back once the page can hold them, then checks once more after
 * a moment: content above the reader can finish loading after the first jump.
 * The second look only nudges the page when the reader has not taken over the
 * scroll themselves.
 */
export function driveScrollRestore(plan: RestorePlan): void {
  const timeoutMs = plan.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const settleMs = plan.settleMs ?? SETTLE_MS;
  const startedAt = plan.now();

  const tick = (): void => {
    const tallEnough = plan.pageHeight() >= plan.targetY + plan.viewportHeight();
    if (!tallEnough && plan.now() - startedAt < timeoutMs) {
      plan.schedule(tick, 0);
      return;
    }
    plan.scrollTo(plan.targetY);
    if (settleMs <= 0) return;
    plan.schedule(() => {
      const drift = Math.abs(plan.scrollY() - plan.targetY);
      if (drift > SETTLE_MIN_DRIFT_PX && drift < SETTLE_MAX_DRIFT_PX) plan.scrollTo(plan.targetY);
    }, settleMs);
  };

  plan.schedule(tick, 0);
}

function browserWindow(): ReloadWindow | null {
  if (typeof window === 'undefined') return null;
  let storage: ScrollStorage | null = null;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = null;
  }
  return { sessionStorage: storage, scrollY: window.scrollY, location: window.location };
}

/** The browser side: call once as the app starts, before it renders. */
export function restorePlaceAfterReload(
  storage: ScrollStorage | null = null,
  path: string = typeof window === 'undefined' ? '/' : window.location.pathname + window.location.search,
): number | null {
  if (typeof window === 'undefined') return null;
  let store = storage;
  if (!store) {
    try {
      store = window.sessionStorage;
    } catch {
      store = null;
    }
  }
  const targetY = takeSavedPlace(store, path);
  if (targetY === null) return null;
  // Our restore knows how tall the page has to be; the browser's does not, and
  // the two would otherwise fight over the same offset.
  try {
    window.history.scrollRestoration = 'manual';
  } catch {
    /* an older browser keeps its own restoration; ours still runs after it */
  }
  driveScrollRestore({
    targetY,
    pageHeight: () => document.documentElement.scrollHeight,
    viewportHeight: () => window.innerHeight,
    scrollY: () => window.scrollY,
    scrollTo: (y) => window.scrollTo(0, y),
    now: () => Date.now(),
    schedule: (run, delayMs) => {
      if (delayMs > 0) {
        window.setTimeout(run, delayMs);
        return;
      }
      if (typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(() => run());
      } else {
        window.setTimeout(run, 16);
      }
    },
  });
  return targetY;
}

/** Reloads for a new build or a failed chunk, keeping the reader where they are. */
export function reloadKeepingPlace(target: ReloadWindow | null = browserWindow(), now: number = Date.now()): void {
  if (!target) return;
  savePlaceForReload(target.sessionStorage, target.location.pathname + target.location.search, target.scrollY, now);
  target.location.reload();
}
