/**
 * Why this document reloaded, on the record.
 *
 * A reload the app starts on its own must never be a mystery: the owner reads
 * the site on a phone and a page that jumps back to the top gives him nothing
 * to report. Every self-inflicted reload writes one line to the console and one
 * entry to `window.__awReloads`, so the next report ("it jumped again") can be
 * traced to a named cause instead of guessed at.
 *
 * Nothing here is shown to a visitor.
 */

export type ReloadReason =
  | 'update-hidden'
  | 'update-return'
  | 'stale-chunk'
  | 'booking-chunk';

export interface ReloadEntry {
  reason: ReloadReason;
  at: number;
  [key: string]: unknown;
}

interface ReloadWindow {
  __awReloads?: ReloadEntry[];
}

/** Records a reload the app is about to perform. Never throws. */
export function logReload(reason: ReloadReason, detail: Record<string, unknown> = {}): void {
  const entry: ReloadEntry = { reason, at: Date.now(), ...detail };
  if (typeof window !== 'undefined') {
    try {
      const carrier = window as unknown as ReloadWindow;
      if (!Array.isArray(carrier.__awReloads)) carrier.__awReloads = [];
      carrier.__awReloads.push(entry);
    } catch {
      /* diagnostics are best effort */
    }
  }
  try {
    console.info(`[AW] reload: ${reason}`, detail);
  } catch {
    /* a locked-down console must not break the page */
  }
}

/** Records a decision that did not reload anything yet. Never throws. */
export function noteUpdate(message: string, detail: Record<string, unknown> = {}): void {
  try {
    console.info(`[AW] ${message}`, detail);
  } catch {
    /* diagnostics are best effort */
  }
}
