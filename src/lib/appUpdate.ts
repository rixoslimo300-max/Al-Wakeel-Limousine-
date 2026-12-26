/**
 * A deploy must never take the page away from someone who is reading it.
 *
 * The worker still installs a new build as soon as one is live, but nothing is
 * swapped while the page is on screen: the app keeps the build it opened with
 * until it has been out of sight for a while, or until the next open. That is
 * the whole rule, and it is the one the previous attempt got wrong — waiting
 * for "a still moment" is not a quiet moment, it is what reading looks like, so
 * a deploy reloaded the reader back to the top of the home page mid-scroll.
 *
 * A swap is only ever started while the document is hidden (or at the instant
 * the app is resumed after a long absence, which reads as a fresh open). The
 * waiting worker is asked to step aside first so the reload opens the new
 * build, and the reader's place is written down before the reload so the new
 * document can put them back (see src/lib/scrollRestore.ts).
 *
 * Every reload is logged with its reason (src/lib/reloadLog.ts).
 */
import { logReload, noteUpdate, type ReloadReason } from './reloadLog';

export type { ReloadReason } from './reloadLog';
import { reloadKeepingPlace } from './scrollRestore';

/** How long the app must stay out of sight before a ready build is swapped in. */
export const HIDDEN_BEFORE_SWAP_MS = 5 * 60 * 1000;

/** Time given to the waiting worker to activate before the reload is issued. */
export const ACTIVATE_GRACE_MS = 300;

export interface UpdateDecision {
  pending: boolean;
  held: boolean;
  hiddenForMs: number;
}

/**
 * The one rule: a ready update is applied only once the app has been out of
 * sight for long enough that nobody is reading it.
 */
export function shouldApplyUpdate(
  decision: UpdateDecision,
  thresholdMs: number = HIDDEN_BEFORE_SWAP_MS,
): boolean {
  if (!decision.pending) return false;
  if (decision.held) return false;
  return decision.hiddenForMs >= thresholdMs;
}

export interface UpdateEnv {
  now: () => number;
  hidden: () => boolean;
  held: () => boolean;
  reload: (reason: ReloadReason) => void;
  activateWaiting: () => void;
  schedule: (run: () => void, delayMs: number) => unknown;
  cancel: (handle: unknown) => void;
  log: (reason: ReloadReason, detail: Record<string, unknown>) => void;
  note: (message: string, detail: Record<string, unknown>) => void;
  thresholdMs?: number;
}

export interface UpdateController {
  /** A new build finished installing and is waiting for a quiet moment. */
  markReady(): void;
  /** The app says whether reloading right now would cost the visitor something. */
  setHold(hold: () => boolean): void;
  onHidden(): void;
  onVisible(): void;
  evaluate(): void;
  isPending(): boolean;
}

export function createUpdateController(env: UpdateEnv): UpdateController {
  const threshold = env.thresholdMs ?? HIDDEN_BEFORE_SWAP_MS;
  let pending = false;
  let hold: () => boolean = env.held;
  let hiddenSince: number | null = null;
  let timer: unknown = null;
  let swapping = false;

  const clearTimer = (): void => {
    if (timer === null) return;
    env.cancel(timer);
    timer = null;
  };

  const hiddenForMs = (): number => (hiddenSince === null ? 0 : Math.max(0, env.now() - hiddenSince));

  const swap = (reason: ReloadReason): void => {
    if (swapping) return;
    swapping = true;
    pending = false;
    const away = hiddenForMs();
    clearTimer();
    env.log(reason, { hiddenForMs: Math.round(away), hidden: env.hidden() });
    env.activateWaiting();
    // The reload waits a beat so the waiting worker can finish activating and
    // the new document opens the build that was just installed.
    env.schedule(() => env.reload(reason), ACTIVATE_GRACE_MS);
  };

  const evaluate = (): void => {
    if (!pending || swapping) return;
    const away = hiddenForMs();
    const isHeld = hold();
    if (shouldApplyUpdate({ pending, held: isHeld, hiddenForMs: away }, threshold)) {
      swap(env.hidden() ? 'update-hidden' : 'update-return');
      return;
    }
    if (env.hidden()) {
      // An open booking or other protected task must never create a zero-delay
      // timer loop after the normal wait has elapsed. setHold() re-evaluates
      // immediately when that task is released.
      clearTimer();
      if (isHeld) return;
      // Still away from the page: come back exactly when the app has been out
      // of sight long enough, not before.
      timer = env.schedule(() => {
        timer = null;
        evaluate();
      }, Math.max(0, threshold - away));
    }
  };

  return {
    markReady() {
      if (pending || swapping) return;
      pending = true;
      env.note('update ready', { hidden: env.hidden(), hiddenForMs: Math.round(hiddenForMs()) });
      evaluate();
    },
    setHold(next) {
      hold = next;
      evaluate();
    },
    onHidden() {
      if (hiddenSince === null) hiddenSince = env.now();
      evaluate();
    },
    onVisible() {
      const away = hiddenForMs();
      if (pending && !swapping && shouldApplyUpdate({ pending, held: hold(), hiddenForMs: away }, threshold)) {
        // The app was away long enough to count as a fresh open, and the swap
        // never ran while the page was in the background (a frozen timer, a device
        // that suspended the page). Do it now, at the moment of opening.
        swap('update-return');
      }
      hiddenSince = null;
      clearTimer();
    },
    evaluate,
    isPending() {
      return pending;
    },
  };
}

let controller: UpdateController | null = null;
let waitingRegistration: ServiceWorkerRegistration | null = null;

function browserHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

function browserController(): UpdateController {
  if (controller) return controller;
  controller = createUpdateController({
    now: () => Date.now(),
    hidden: browserHidden,
    held: () => false,
    reload: () => {
      reloadKeepingPlace();
    },
    activateWaiting: () => {
      const waiting = waitingRegistration?.waiting;
      if (!waiting) return;
      try {
        waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch {
        /* the reload still activates it: a navigation releases the old worker */
      }
    },
    schedule: (run, delayMs) => {
      if (typeof window === 'undefined') return null;
      return window.setTimeout(run, delayMs);
    },
    cancel: (handle) => {
      if (typeof window === 'undefined' || handle === null) return;
      window.clearTimeout(handle as number);
    },
    log: logReload,
    note: noteUpdate,
  });
  return controller;
}

/** The worker that may be holding a finished build, as registered by main.tsx. */
export function setUpdatingRegistration(registration: ServiceWorkerRegistration | null): void {
  waitingRegistration = registration;
}

/** A new build is installed and waiting for a moment nobody is reading. */
export function markUpdateReady(): void {
  browserController().markReady();
}

/** The app tells us when reloading would cost the customer something. */
export function setUpdateHold(hold: () => boolean): void {
  browserController().setHold(hold);
}

/** Call from the document's visibilitychange listener. */
export function noteAppHidden(): void {
  browserController().onHidden();
}

/** Call from the document's visibilitychange listener. */
export function noteAppVisible(): void {
  browserController().onVisible();
}

export function hasPendingUpdate(): boolean {
  return browserController().isPending();
}
