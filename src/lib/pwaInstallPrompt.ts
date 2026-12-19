/**
 * One page, one install prompt.
 *
 * Chrome fires `beforeinstallprompt` once, and it can fire before the component
 * that wants it has mounted. On a phone the header's install entry is hidden
 * (it would crowd the brand) and the only visible one lives in the menu drawer,
 * which mounts when the menu opens. A listener registered inside that component
 * therefore misses the event, and the drawer falls back to written instructions
 * while the same page still has a real browser install prompt in hand.
 *
 * Keeping the event here, at page level and for the whole page, lets every
 * install entry read it whenever it appears.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type Listener = () => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedThisSession = false;
const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

function matchesDisplayMode(mode: string): boolean {
  try {
    return Boolean(window.matchMedia && window.matchMedia(`(display-mode: ${mode})`).matches);
  } catch {
    return false;
  }
}

/** True when the page is running from the installed icon, not a browser tab. */
export function isRunningInstalled(): boolean {
  if (installedThisSession) return true;
  if (typeof window === 'undefined') return false;
  return (
    matchesDisplayMode('standalone') ||
    matchesDisplayMode('fullscreen') ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** The browser's install event for this page load, if it has fired. */
export function getInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt;
}

export function subscribeToInstallPrompt(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Opens the browser's own install dialog. Returns true only when the customer
 * accepted it. A prompt the browser has withdrawn is dropped, so a stale event
 * can never be offered twice.
 */
export async function runInstallPrompt(): Promise<boolean> {
  const promptEvent = deferredPrompt;
  if (!promptEvent) return false;
  deferredPrompt = null;
  notify();
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice && choice.outcome === 'accepted') {
      installedThisSession = true;
      notify();
      return true;
    }
  } catch {
    // The browser refused the prompt (already installed, or the event expired).
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Without this Chrome shows its own mini-infobar and the page cannot open
    // the install dialog later.
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedThisSession = true;
    notify();
  });
}
