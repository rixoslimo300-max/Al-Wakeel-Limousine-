/**
 * Deploy updates must never interrupt someone filling in the booking form.
 *
 * The service worker still fetches and installs a new build as soon as one is
 * live, but the page is only reloaded at a moment the app says is safe: no form
 * open, no typed booking, and the customer is on the home screen (or has just
 * been sent to the confirmation). Until then the update simply waits.
 *
 * A safe moment is also a still one. A reload that lands while a thumb is
 * moving reads as the site snatching the page away, so the reload waits for the
 * scroll to stop, and it writes the reader's place down first so the new
 * document opens where the old one was (see src/lib/scrollRestore.ts).
 */
import { savePlaceForReload, type ScrollStorage } from './scrollRestore';

type UpdateHold = () => boolean;

const SCROLL_QUIET_MS = 700;

let isHeld: UpdateHold = () => false;
let pendingUpdate = false;
let lastScrollAt = 0;
let watchingScroll = false;

function sessionStorageOrNull(): ScrollStorage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function watchScroll(): void {
  if (watchingScroll || typeof window === 'undefined') return;
  watchingScroll = true;
  window.addEventListener('scroll', () => { lastScrollAt = Date.now(); }, { passive: true });
}

/**
 * How long to hold the reload back so it does not land on a moving page.
 * Zero means the page is still and the reload can happen now.
 */
export function updateReloadDelay(
  now: number,
  lastScroll: number,
  quietMs: number = SCROLL_QUIET_MS,
): number {
  if (lastScroll <= 0) return 0;
  const waited = now - lastScroll;
  return waited < quietMs ? quietMs - waited : 0;
}

/** The app tells us when reloading would cost the customer something. */
export function setUpdateHold(hold: UpdateHold): void {
  isHeld = hold;
  applyUpdateIfSafe();
}

/** A new build is installed and waiting for a safe moment. */
export function markUpdateReady(): void {
  pendingUpdate = true;
  applyUpdateIfSafe();
}

export function applyUpdateIfSafe(): void {
  if (!pendingUpdate || isHeld()) return;
  watchScroll();
  const delay = updateReloadDelay(Date.now(), lastScrollAt);
  if (delay > 0) {
    window.setTimeout(applyUpdateIfSafe, delay);
    return;
  }
  pendingUpdate = false;
  savePlaceForReload(sessionStorageOrNull(), window.location.pathname + window.location.search, window.scrollY);
  window.location.reload();
}

export function hasPendingUpdate(): boolean {
  return pendingUpdate;
}
