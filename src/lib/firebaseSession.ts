/**
 * Firebase Auth costs a module download before it can answer anything, and a
 * first-time visitor has no session for it to restore. Ask the browser whether
 * a session was ever persisted here instead of paying for the SDK on every page.
 *
 * The default persistence in firebase/auth is indexedDBLocalPersistence, which
 * keeps its state in the `firebaseLocalStorageDb` database. The check never
 * touches the network and never reads a token, it only answers "could there be
 * a signed-in user on this device".
 */
export const ACCOUNT_NEEDED_EVENT = 'aw:account-needed';

export async function hasPersistedAuthSession(): Promise<boolean> {
  try {
    if (typeof indexedDB === 'undefined') return true;
    const factory = indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string }>>;
    };
    // Without the databases() API the answer cannot be established cheaply, so
    // keep the old eager behaviour rather than risk hiding an existing session.
    if (typeof factory.databases !== 'function') return true;
    const names = await factory.databases();
    return names.some((database) => database?.name === 'firebaseLocalStorageDb');
  } catch {
    return true;
  }
}

/** Paths that cannot render without knowing who the user is. */
export function routeNeedsAccount(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  return /^\/(?:my-bookings|admin|profile)(?:\/|$)/.test(path);
}

/**
 * Tell the notification provider that something now needs the account SDK, for
 * flows that start after the first paint (booking, push opt-in, sign-in).
 */
export function requestAccountSession(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(ACCOUNT_NEEDED_EVENT));
}
