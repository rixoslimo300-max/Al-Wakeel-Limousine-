# Publishing the site

There is exactly one path that publishes the customer site:
`.github/workflows/deploy-site-pages.yml`.

- It runs on every push to `main`, builds `dist/`, and uploads it with
  `wrangler pages deploy --project-name al-wakeel-limousine`.
- The Cloudflare Pages Git integration is off. If it is ever switched back on,
  disable this workflow first, or a single push will publish twice.
- The other workflows deploy Workers only (`deploy-booking-worker.yml`,
  `deploy-place-search-worker.yml`, `deploy-place-search-preview.yml`); none of
  them can publish the site.
- Firestore rules have their own workflow (`deploy-firestore-rules.yml`).

## What a publishing build refuses to ship

`scripts/verify-critical-build-env.mjs` runs at the end of `npm run build`. On
the publishing workflow it is strict (`REQUIRE_PRODUCTION_ENV=1`) and fails the
build when the bundle is missing a value the live site depends on. The list is
`CRITICAL_BUILD_VALUES` in `config/security-policy.mjs`:

- the Web Push VAPID key (inlined from `VITE_FIREBASE_VAPID_KEY`),
- the booking worker endpoint,
- the public site origin.

Add a new critical value to that list rather than to the script.

## Security headers

`public/_headers` is generated: edit `CONTENT_SECURITY_POLICY` in
`config/security-policy.mjs` and run `npm run headers:generate`. `npm run build`
regenerates it first, and `npm run test:security-policy` fails when the committed
file and the config disagree. Adding an allowed source is a one-line change in
the config; the CSP must never be edited by hand.

## After the deploy

The `Post-deploy critical paths` job runs `e2e/live-smoke.mjs` against
the live site. It only reads: it opens the Google sign-in popup far enough to
prove Google answers (it never signs in), checks the console for CSP violations
and `auth/internal-error`, checks the real response headers, that the served bundle inlines the Web Push
key, that the messaging worker loads the app's Firebase version, and opens the
Google popup far enough to prove Google answers. It creates no booking, no
customer record, no anonymous account and no device registration. A failure leaves the deployment in place and turns the check red, so a
broken deploy is visible immediately.

Flows that need a real account (a signed-in session, enabling notifications for
a user, the admin pricing tab) are not covered by that job yet; they need a test
account and are tracked as remaining work.
