# Firebase Google Authentication on Cloudflare Pages

The application now uses a same-origin Firebase Auth helper proxy and redirect-based Google authentication on the production, development, and dedicated PR test hostnames:

- Production: `al-wakeel-limousine.pages.dev`
- Development: `ai-development.al-wakeel-limousine.pages.dev`
- Dedicated PR test host: `fix-google-auth-redirect-pwa.al-wakeel-limousine.pages.dev`

## Required one-time console configuration

These settings are external to this repository and must be completed before testing the redirect flow on any of the listed hostnames.

1. In Firebase Console → Authentication → Settings → Authorized domains, add:
   - `al-wakeel-limousine.pages.dev`
   - `ai-development.al-wakeel-limousine.pages.dev`
   - `fix-google-auth-redirect-pwa.al-wakeel-limousine.pages.dev`
2. In the Google OAuth 2.0 Web client used by this Firebase project, preserve the existing Firebase callback URI and add all three:
   - `https://al-wakeel-limousine.pages.dev/__/auth/handler`
   - `https://ai-development.al-wakeel-limousine.pages.dev/__/auth/handler`
   - `https://fix-google-auth-redirect-pwa.al-wakeel-limousine.pages.dev/__/auth/handler`
3. Do not remove the existing `https://gen-lang-client-0549936851.firebaseapp.com/__/auth/handler` URI.

## Why the Pages Function is required

Firebase redirect authentication on a non-Firebase host can fail in browsers that partition or block third-party storage. The Pages Function at `/__/auth/*` transparently proxies the Firebase helper endpoints on the app's own origin. It forwards request methods, query strings, headers and request bodies; it is not an HTTP redirect.

## Account and booking behavior

- Anonymous users are linked to Google with `linkWithRedirect`, preserving the same Firebase UID and therefore the existing Firestore booking ownership.
- If the Google credential already belongs to another Firebase account, linking is not possible. The user must explicitly choose whether to switch to the existing account. That switch does not silently migrate or delete bookings owned by the anonymous UID.
- The popup flow remains available on unstable Cloudflare preview hostnames and local development, where the host-specific OAuth callback has not been configured.

## Validation

After the console configuration is complete, test the PR preview hostname first. It uses the same production Firebase project, so do not create a dummy booking; verify the redirect and UID continuity with a guest session that has no production bookings. Then test the stable development hostname after its code branch has received the reviewed change:
1. Create a guest booking.
2. Choose Google account linking.
3. Complete the Google flow and return to the same hostname.
4. Confirm the user is no longer anonymous and retains the same UID.
5. Confirm the booking remains visible under that account.
6. Test the existing-account conflict path and verify the guest booking remains owned by the guest UID unless a separately designed migration is approved.
7. Repeat on production only after the development test succeeds.
