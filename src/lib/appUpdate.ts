/**
 * Deploy updates must never interrupt someone filling in the booking form.
 *
 * The service worker still fetches and installs a new build as soon as one is
 * live, but the page is only reloaded at a moment the app says is safe: no form
 * open, no typed booking, and the customer is on the home screen (or has just
 * been sent to the confirmation). Until then the update simply waits.
 */
type UpdateHold = () => boolean;

let isHeld: UpdateHold = () => false;
let pendingUpdate = false;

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
  pendingUpdate = false;
  window.location.reload();
}

export function hasPendingUpdate(): boolean {
  return pendingUpdate;
}
