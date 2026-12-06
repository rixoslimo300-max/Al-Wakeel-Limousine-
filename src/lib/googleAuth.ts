import { getRedirectResult, linkWithPopup, signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from './firebaseAuth';

// Use Firebase's canonical authDomain (firebaseapp.com) and popup OAuth.
// This avoids maintaining a same-origin OAuth proxy and host-specific callback URIs
// on Cloudflare Pages, which are easy to misconfigure and can break sign-in.
export function usesFirstPartyAuthRedirect(): boolean {
  return false;
}

// Retained for any existing consumers; no redirect flow is initiated by this module.
export const authRedirectResult = getRedirectResult(auth).then(
  (result) => ({ result, error: null as unknown }),
  (error: unknown) => ({ result: null, error })
);

export async function startGoogleLogin(linkAnonymous = true): Promise<void> {
  const currentUser = auth.currentUser;
  if (linkAnonymous && currentUser?.isAnonymous) {
    await linkWithPopup(currentUser, googleProvider);
  } else {
    await signInWithPopup(auth, googleProvider);
  }
}

export async function startGoogleAccountLink(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.isAnonymous) {
    throw new Error('An active anonymous session is required to link Google.');
  }
  await linkWithPopup(user, googleProvider);
}

export async function switchToExistingGoogleAccount(): Promise<void> {
  await signInWithPopup(auth, googleProvider);
}
