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
// A phone on a slow network can take a while to lay the page out far enough to
// hold the reader's place; the old six seconds gave up in the middle of it.
const DEFAULT_TIMEOUT_MS = 20_000;
const SETTLE_MS = 800;
const SETTLE_MIN_DRIFT_PX = 8;
const SETTLE_MAX_DRIFT_PX = 240;
// Content above the reader keeps arriving after the first jump (a lazy section,
// an image that was not reserved). These looks put the reader back each time,
// and stop for good the moment the reader scrolls somewhere themselves.
const REASSERT_MS = [250, 750, 1_500];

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
 * Puts the reader back once the page can hold them, then keeps putting them
 * back for a moment: content above the reader can finish loading after the
 * first jump and shove the page around. Every look is skipped once the reader
 * has taken over the scroll themselves, so this never fights a thumb.
 */
export function driveScrollRestore(plan: RestorePlan): void {
  const timeoutMs = plan.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const startedAt = plan.now();
  let placed = false;
  let readerTookOver = false;

  const reassert = (): void => {
    if (readerTookOver || !placed) return;
    const drift = Math.abs(plan.scrollY() - plan.targetY);
    if (drift > SETTLE_MAX_DRIFT_PX) {
      // The reader has scrolled somewhere else on purpose: leave them there.
      readerTookOver = true;
      return;
    }
    if (drift > SETTLE_MIN_DRIFT_PX) plan.scrollTo(plan.targetY);
  };

  const tick = (): void => {
    const tallEnough = plan.pageHeight() >= plan.targetY + plan.viewportHeight();
    if (!tallEnough && plan.now() - startedAt < timeoutMs) {
      plan.schedule(tick, 0);
      return;
    }
    plan.scrollTo(plan.targetY);
    placed = true;
    for (const delay of REASSERT_MS) plan.schedule(reassert, delay);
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
