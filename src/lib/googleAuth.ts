import { FirebaseError } from 'firebase/app';
import type { User } from 'firebase/auth';
import {
  getRedirectResult,
  linkWithPopup,
  linkWithRedirect,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  GoogleAuthProvider,
} from 'firebase/auth';
import { auth, googleProvider } from './firebaseAuth';
import {
  detectInAppBrowser,
  inAppBrowserMessage,
  shouldRetryWithRedirect,
} from './authBrowser';

// Whether Firebase has finished restoring the persisted session. Set once, at
// module load, so a click can decide synchronously whether this is a guest to
// link or a signed-out visitor to sign in. Awaiting it inside the click would
// spend the user activation that Safari requires for the popup.
let authStateSettled = false;
void auth.authStateReady().then(
  () => { authStateSettled = true; },
  () => { authStateSettled = true; }
);

// An embedded browser (WhatsApp, Facebook, Instagram, an app webview) cannot
// complete Google's OAuth flow at all. Say so plainly instead of letting
// Firebase surface auth/internal-error.
export class InAppBrowserAuthError extends Error {
  readonly code = 'auth/in-app-browser';
  constructor(message: string) {
    super(message);
    this.name = 'InAppBrowserAuthError';
  }
}

const REDIRECT_PENDING_KEY = 'aw-auth-redirect-pending';

function redirectAlreadyPending(): boolean {
  try {
    return window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

function markRedirectPending(): void {
  try {
    window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
  } catch {
    /* storage unavailable */
  }
}

function clearRedirectPending(): void {
  try {
    window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
  } catch {
    /* storage unavailable */
  }
}

// A reload in the middle of a booking throws the form away, so a redirect is
// never started while one is open (BookingModal raises this flag).
function bookingFormOpen(): boolean {
  try {
    return window.sessionStorage.getItem('aw-form-open') === '1';
  } catch {
    return false;
  }
}

function guardInAppBrowser(): void {
  if (typeof navigator === 'undefined') return;
  const detected = detectInAppBrowser(navigator.userAgent);
  if (detected.inApp) throw new InAppBrowserAuthError(inAppBrowserMessage(detected.label));
}

export class GoogleAuthNotReadyError extends Error {
  readonly code = 'auth/not-ready';
  constructor() {
    super('جارٍ تجهيز تسجيل الدخول. حاول مرة أخرى بعد لحظة.');
    this.name = 'GoogleAuthNotReadyError';
  }
}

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
    const popupCode = typeof (error as { code?: unknown })?.code === 'string' ? String((error as { code?: string }).code) : '';
    if (shouldRetryWithRedirect(popupCode) && !bookingFormOpen() && !redirectAlreadyPending()) {
      // Keep the guest session's bookings attached by linking through a
      // redirect instead of starting a separate sign-in.
      markRedirectPending();
      await linkWithRedirect(anonymousUser, googleProvider);
      return;
    }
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
  if (linkAnonymous && !authStateSettled && !currentUser) {
    // The persisted guest session may not be restored yet. Signing in now would
    // create a fresh account and orphan the bookings this guest already made, so
    // refuse instead and let the next tap take the synchronous popup path.
    await auth.authStateReady();
    throw new GoogleAuthNotReadyError();
  }
  guardInAppBrowser();
  if (linkAnonymous && currentUser?.isAnonymous) {
    await linkAnonymousGoogleAccount(currentUser);
    return;
  }
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    const code = typeof (error as { code?: unknown })?.code === 'string' ? String((error as { code?: string }).code) : '';
    if (!shouldRetryWithRedirect(code) || bookingFormOpen() || redirectAlreadyPending()) throw error;
    // A blocked or broken popup is the common mobile failure; the redirect
    // flow survives it and returns to this same page.
    markRedirectPending();
    await signInWithRedirect(auth, googleProvider);
  }
}

/**
 * Completes a redirect sign-in when the browser comes back from Google.
 * A no-op when no redirect is pending, so it is safe to call on every load.
 */
export async function completeGoogleRedirect(): Promise<void> {
  if (!redirectAlreadyPending()) return;
  try {
    const result = await getRedirectResult(auth);
    if (!result) return;
  } catch (error) {
    const code = typeof (error as { code?: unknown })?.code === 'string' ? String((error as { code?: string }).code) : '';
    if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
      const credential = error instanceof FirebaseError ? GoogleAuthProvider.credentialFromError(error) : null;
      if (credential) {
        await signInWithCredential(auth, credential);
        return;
      }
    }
    console.warn('[Google Auth] redirect sign-in did not complete:', { code: code || 'unknown', error });
  } finally {
    clearRedirectPending();
  }
}

export async function startGoogleAccountLink(): Promise<void> {
  guardInAppBrowser();
  const currentUser = auth.currentUser;
  if (!authStateSettled || !currentUser) {
    // Same guard as above: never start a link before the persisted session is
    // known, because an unrestored guest looks identical to a signed-out visitor.
    await auth.authStateReady();
    throw new GoogleAuthNotReadyError();
  }
  if (!currentUser.isAnonymous) {
    throw new Error('An active anonymous session is required to link Google.');
  }
  await linkAnonymousGoogleAccount(currentUser);
}

export async function switchToExistingGoogleAccount(): Promise<void> {
  guardInAppBrowser();
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    const code = typeof (error as { code?: unknown })?.code === 'string' ? String((error as { code?: string }).code) : '';
    if (!shouldRetryWithRedirect(code) || bookingFormOpen() || redirectAlreadyPending()) throw error;
    markRedirectPending();
    await signInWithRedirect(auth, googleProvider);
  }
}
