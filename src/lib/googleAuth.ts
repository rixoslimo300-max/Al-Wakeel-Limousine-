import { getRedirectResult, linkWithPopup, linkWithRedirect, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { auth, googleProvider } from './firebase';

const FIRST_PARTY_AUTH_HOSTS = new Set([
  'al-wakeel-limousine.pages.dev',
  'ai-development.al-wakeel-limousine.pages.dev'
]);

export function usesFirstPartyAuthRedirect(): boolean {
  return typeof window !== 'undefined' && FIRST_PARTY_AUTH_HOSTS.has(window.location.hostname);
}

// Resolve the redirect result once, before any UI-specific handler tries to inspect it.
// Errors are returned as data so the app can display a recoverable, user-facing message.
export const authRedirectResult = getRedirectResult(auth).then(
  (result) => ({ result, error: null as unknown }),
  (error: unknown) => ({ result: null, error })
);

export async function startGoogleLogin(linkAnonymous = true): Promise<void> {
  if (usesFirstPartyAuthRedirect()) {
    if (linkAnonymous && auth.currentUser?.isAnonymous) {
      await linkWithRedirect(auth.currentUser, googleProvider);
    } else {
      await signInWithRedirect(auth, googleProvider);
    }
    return;
  }

  // Unstable Cloudflare preview hosts use the default Firebase auth domain.
  // Keep popup auth there until that exact preview hostname is configured as a first-party auth domain.
  if (linkAnonymous && auth.currentUser?.isAnonymous) {
    await linkWithPopup(auth.currentUser, googleProvider);
  } else {
    await signInWithPopup(auth, googleProvider);
  }
}

export async function startGoogleAccountLink(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.isAnonymous) {
    throw new Error('An active anonymous session is required to link Google.');
  }

  if (usesFirstPartyAuthRedirect()) {
    await linkWithRedirect(user, googleProvider);
  } else {
    await linkWithPopup(user, googleProvider);
  }
}

export async function switchToExistingGoogleAccount(): Promise<void> {
  if (usesFirstPartyAuthRedirect()) {
    await signInWithRedirect(auth, googleProvider);
  } else {
    await signInWithPopup(auth, googleProvider);
  }
}
