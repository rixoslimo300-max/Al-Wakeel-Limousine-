# CRIT-09 (design only): ID-token verification and the in-memory rate limit

This batch changes only the two authorization gaps in `workers/booking-reminders/worker.js`:
`handleAdminPushTest` now needs booking access before it flushes a booking's
queue, and the preview wildcard origin no longer reaches admin or booking-write
paths. The two weaknesses below are recorded here as proposals. No code changed
for them.

## 1. ID-token verification fetches the JWK set on every request

`verifyFirebaseIdToken` fetches
`https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`
for each call, with no cache. That is one extra round trip per admin request and
one dependency on Google's availability inside a request that also writes
Firestore.

Proposed design:

- Cache the JWK set at isolate level in a module-level variable with the
  `Cache-Control: max-age` Google returns (currently about an hour), plus a
  hard floor so a missing header cannot make the cache unbounded.
- On a `kid` miss, refetch once before failing, so a rotated key is picked up
  without waiting for expiry.
- Keep the existing claim validation (`validateFirebaseIdTokenClaims`) and the
  `RS256`/`kid` checks exactly as they are; only the key source becomes cached.
- If the refetch fails and a cached key exists, verify against the cached key
  and log the degradation; if no key exists, keep returning 401.

Effort: one function, one test with a stubbed fetch counting calls across two
verifications.

## 2. The rate limit lives in isolate memory

`adminPushTestHits` and the booking IP limiter are `Map`s in the Worker isolate.
They reset on every cold start, do not span colos, and a caller can spread load
across isolates. They slow an accident, not an attacker.

Proposed design, in order of preference:

1. **Cloudflare Rate Limiting binding** (`[[unsafe.bindings]]` / `ratelimits` in
   `wrangler.toml`): per-key counters enforced by the platform, no state to
   maintain. Suitable for the per-IP booking limit; the admin endpoint can key
   on `uid`.
2. **A Durable Object per key** with a sliding window: exact, works across
   colos, costs a DO request per call. Better for the admin endpoint, which has
   few callers and where exactness matters more than cost.
3. Keep the in-memory map as a first cheap filter in front of either.

Either choice needs a `wrangler.toml` change and a deploy, so it belongs to a
batch that is allowed to deploy.
