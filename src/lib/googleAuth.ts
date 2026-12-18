import { FirebaseError } from 'firebase/app';
import type { User } from 'firebase/auth';
import {
  linkWithPopup,
  signInWithCredential,
  signInWithPopup,
  GoogleAuthProvider,
} from 'firebase/auth';
import { auth, googleProvider } from './firebaseAuth';

// Use Firebase's canonical authDomain (firebaseapp.com) and popup OAuth.
// This avoids maintaining a same-origin OAuth proxy and host-specific callback URIs
// on Cloudflare Pages, which are easy to misconfigure and can break sign-in.

/**
 * Anonymous-to-Google upgrade can fail when that Google credential already belongs
 * to a permanent Firebase user. In that case, authenticate the existing account
 * with the credential returned by Firebase instead of surfacing
 * auth/credential-already-in-use to the customer.
 *
 * This authenticates the existing UID; it intentionally does not attempt an
 * unsafe client-side merge of Firestore records owned by the anonymous UID.
 */
async function linkAnonymousGoogleAccount(
  anonymousUser: User | null = auth.currentUser
): Promise<void> {
  if (!anonymousUser?.isAnonymous) {
    throw new Error('An active anonymous session is required to link Google.');
  }

  // The popup call is the first await on this path on purpose. Safari on iOS
  // only opens a popup while the click's user activation is still live, and an
  // await before it drops that activation.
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
  // Open the popup synchronously inside the click. Awaiting authStateReady()
  // first (as this did) spends the user activation, and Safari on iOS then
  // blocks the popup, which left iPhone customers unable to sign in at all.
  const currentUser = auth.currentUser;
  if (linkAnonymous && currentUser?.isAnonymous) {
    await linkAnonymousGoogleAccount(currentUser);
    return;
  }
  await signInWithPopup(auth, googleProvider);
}

export async function startGoogleAccountLink(): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser?.isAnonymous) {
    await auth.authStateReady();
    throw new Error('An active anonymous session is required to link Google.');
  }
  await linkAnonymousGoogleAccount(currentUser);
}

export async function switchToExistingGoogleAccount(): Promise<void> {
  await signInWithPopup(auth, googleProvider);
}
