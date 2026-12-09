# Firebase Google Authentication on Cloudflare Pages

## Current production configuration

- Cloudflare Pages project: `al-wakeel-limousine`
- Stable production origin: `https://al-wakeel-limousine.pages.dev`
- Firebase project: `gen-lang-client-0549936851`
- Firebase Auth domain in app config: `gen-lang-client-0549936851.firebaseapp.com`
- Client flow: Firebase `signInWithPopup` / `linkWithPopup` using the canonical Firebase authDomain (not a same-origin redirect proxy).

## Required Firebase Console configuration

Firebase Console → Authentication → Settings → Authorized domains must include the exact app hostname:

- `al-wakeel-limousine.pages.dev`

Keep the project's default Firebase auth domain as well:

- `gen-lang-client-0549936851.firebaseapp.com`

The production Pages project is `al-wakeel-limousine`; do not substitute `wakeel-limousine.pages.dev` as the canonical origin.

Google provider must be enabled in Firebase Authentication → Sign-in method. Its configured OAuth web client must be the one managed/selected by Firebase for this project and retain the Firebase callback:

- `https://gen-lang-client-0549936851.firebaseapp.com/__/auth/handler`

Do not add Pages callback URIs for the current popup/canonical-authDomain flow unless switching deliberately to a first-party redirect architecture.

## Account and booking behavior

- Firebase persisted auth state is awaited with `auth.authStateReady()` before choosing between guest linking and a fresh Google sign-in. This prevents startup timing from misclassifying a restored anonymous session.
- Anonymous users are linked to Google with `linkWithPopup`, preserving the same Firebase UID and booking ownership.
- If the Google credential already belongs to another Firebase account, linking can fail with a credential-in-use error; do not silently migrate bookings.
- Preview/local hosts may require their own authorized-domain entry if Firebase rejects them.

## Validation

1. Confirm the production hostname is listed under Authorized domains.
2. Confirm Google provider is enabled and OAuth client configuration is valid.
3. On production, verify sign-in completes and `auth.currentUser.isAnonymous` becomes false.
4. For anonymous linking, verify UID remains unchanged and existing booking records remain visible.
5. Capture exact Firebase `error.code` and message for any failure; never replace it with a generic diagnostic during investigation.
