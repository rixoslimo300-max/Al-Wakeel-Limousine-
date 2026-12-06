# Firebase Staging Isolation — Safe Execution Plan

## Status
Planning branch only. No production Firebase project, credentials, Auth users, Firestore data, Cloudflare deployment, or production branch has been changed.

## Objective
Validate PR #138 (Firebase service boundaries and deferred loading) against an isolated Firebase staging project before production merge.

## Mandatory isolation controls
- Create a dedicated Firebase project in the Firebase Console; do not reuse `gen-lang-client-0549936851`.
- Use a separate Firestore database/project and separate Auth tenant/providers; never import production customer records.
- Use synthetic test identities and fictional bookings only.
- Keep production secrets and service-account JSON out of Git, logs, browser bundles, and this plan.
- Use least-privilege staging credentials and rotate/revoke them after validation.
- Explicitly authorize staging domains in Auth; do not add temporary domains to production unless separately approved.
- Set staging environment variables only in staging CI/deployment secrets.
- Verify project ID at runtime and fail closed if staging builds point at production.
- Do not deploy Firestore rules or functions to production as part of staging validation.

## Validation gates
1. Confirm staging project ID and billing/quotas are understood; prefer emulator for local integration tests.
2. Deploy the reviewed rules to staging only and inspect resulting rules.
3. Run TypeScript/lint, production build, Firebase boundary and bundle-budget scripts.
4. Run booking, notification, place-search, Auth proxy, Firestore rules and emulator integration tests.
5. In staging, exercise Google sign-in, anonymous sign-in/account linking, booking submit, inbox receipt/read state, admin authorization, and notification delivery using synthetic users.
6. Verify browser network traffic and Firebase SDK config contain staging project IDs only.
7. Verify no production writes occurred; capture test results and logs with secrets/redacted identifiers.
8. Obtain review of the evidence and only then decide whether PR #138 is mergeable.
9. Production release is a separate explicit step with rollback plan and post-deploy smoke checks.

## Acceptance criteria
- All automated tests and build checks pass.
- Auth and Firestore requests resolve only to the staging project during staging tests.
- Security rules deny unauthorized booking/admin/notification writes.
- Critical user journeys pass without regressions.
- No live customer data or production credentials used.
- Documented rollback and release owner approval.

## Limitation
GitHub repository access does not provision Firebase projects or grant Firebase Console/IAM access. Project creation, OAuth provider setup, staging secrets, and deployment must be performed by an authorized Firebase project owner or via an explicitly connected Firebase administration tool.
