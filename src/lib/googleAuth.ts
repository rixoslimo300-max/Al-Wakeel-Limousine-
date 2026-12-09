import { FirebaseError } from 'firebase/app';
import {
  getRedirectResult,
  linkWithPopup,
  signInWithCredential,
  signInWithPopup,
  GoogleAuthProvider,
} from 'firebase/auth';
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

/**
 * Anonymous-to-Google upgrade can fail when that Google credential already belongs
 * to a permanent Firebase user. In that case, authenticate the existing account
 * with the credential returned by Firebase instead of surfacing
 * auth/credential-already-in-use to the customer.
 *
 * This authenticates the existing UID; it intentionally does not attempt an
 * unsafe client-side merge of Firestore records owned by the anonymous UID.
 */
async function linkAnonymousGoogleAccount(): Promise<void> {
  // Wait until Firebase restores persisted state before deciding whether this
  // is a guest upgrade or a fresh sign-in. Otherwise a persisted anonymous
  // session can briefly look like signed-out state during app startup.
  await auth.authStateReady();
  const anonymousUser = auth.currentUser;
  if (!anonymousUser?.isAnonymous) {
    throw new Error('An active anonymous session is required to link Google.');
  }

  try {
    await linkWithPopup(anonymousUser, googleProvider);
  } catch (error) {
    if (
      !(error instanceof FirebaseError) ||
      error.code !== 'auth/credential-already-in-use'
    ) {
      throw error;
    }

    const credential = GoogleAuthProvider.credentialFromError(error);
    if (!credential) throw error;

    await signInWithCredential(auth, credential);
  }
}

export async function startGoogleLogin(linkAnonymous = true): Promise<void> {
  // Prevent a startup race where currentUser is still null while Firebase is
  // restoring the previous guest/permanent session from local persistence.
  await auth.authStateReady();
  const currentUser = auth.currentUser;
  if (linkAnonymous && currentUser?.isAnonymous) {
    await linkAnonymousGoogleAccount();
  } else {
    await signInWithPopup(auth, googleProvider);
  }
}

export async function startGoogleAccountLink(): Promise<void> {
  await linkAnonymousGoogleAccount();
}

export async function switchToExistingGoogleAccount(): Promise<void> {
  await auth.authStateReady();
  await signInWithPopup(auth, googleProvider);
}
