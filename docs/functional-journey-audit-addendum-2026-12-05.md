# Functional Journey Audit — Evidence Addendum
**Date:** 2026-12-05  
**Baseline:** `main` (commit identified in PR #115 metadata). This addendum supplements `product-experience-audit-baseline-2026-12-05.md`.

## Confirmed observations from source inspection

### FJ-01 — Booking submission is intentionally a request, not a confirmed reservation
**Evidence:** `src/lib/whatsappBooking.ts` defines `BOOKING_PREPARED_INSTRUCTION_AR` indicating management review and later confirmation. `src/lib/bookingRecord.ts` sets `status: 'pending_review'`, `paymentStatus: 'unpaid'`, and `assignmentStatus: 'unassigned'`.  
**Invariant:** UI, outbound message, customer booking card, admin status and notification must preserve these distinctions. Never label submission as “confirmed” or show a payment as completed.

### FJ-02 — Quote-required booking records deliberately use zero in a legacy numeric field
**Evidence:** `src/lib/bookingRecord.ts` sets `estimatedPrice: pricingSummary.totalPriceEgp ?? 0`, while separately setting `pricingType: fixed | quote_required` and leg-specific pricing types. The comment explicitly prevents falling back to outbound leg price when the return still needs a quote.  
**Risk:** A consumer that renders `estimatedPrice` without checking `pricingType` can display EGP 0 as though it were the actual fare. This is a high-impact semantic contract, not a request to alter data schema in this audit.  
**Acceptance:** Every customer/admin/export/message display must render a quote-required state when `pricingType === 'quote_required'`; EGP 0 must not be shown as a customer payable amount. Add regression cases for fixed outbound + quote-required return and fully quote-required trip.

### FJ-03 — Catalog cache persists a timestamp but the inspected read path has no age cutoff
**Evidence:** `src/App.tsx` defines `CatalogCache.timestamp`; `writeCatalogCache` writes `Date.now()`; `readCatalogCache` parses and validates that services and pricing rules are nonempty, but does not check timestamp age in its shown implementation. Initial state uses cached services/vehicles/pricing.  
**Risk:** A long-lived browser may initialize from outdated price or service data while offline or before Firestore refresh. The timestamp may be intended for freshness elsewhere, so this is a verified missing cutoff in the cache reader, not proof of stale-price display in all runtime states.  
**Acceptance:** Decide and document freshness policy (TTL + offline semantics); show “cached / last synchronized” state when relevant; tests cover expired cache, malformed timestamp, empty slices, online refresh and offline fallback. Avoid silently treating cached pricing as current official price.

### FJ-04 — Customer bookings subscription has a timeout that ends loading, separate from snapshot/error
**Evidence:** `src/components/CustomerBookings.tsx` sets a 4.5-second timer that calls `setLoading(false)`; snapshot success clears it, network errors set `offlineNotice`, non-network errors call `handleFirestoreError` in a try/catch.  
**Risk:** The timeout alone does not establish whether the query returned a valid empty result. The UI must distinguish “no bookings” from “loading timed out / query did not settle” and authorization failure. Review the render branches and validate with emulator-denied reads.  
**Acceptance:** Explicit state machine: loading, loaded-empty, loaded-data, offline, permission/error, timeout-with-retry. Each state has a distinct message and retry behavior.

### FJ-05 — Admin operational scope is broad and permission-sensitive
**Evidence:** `src/components/AdminDashboard.tsx` composes booking, pricing, fleet, admin users, messages, drivers, operational notifications, analytics and internal fleet panels. `firestore.rules` defines a verified-email super-admin and UID-based active admin assignments with permission lists; booking-read helpers require bookings.read or bookings.manage.  
**Risk:** A dashboard tab’s visibility is not itself authorization. Every read/write must be constrained by Firestore rules; permission-denied should not be confused with empty datasets.  
**Acceptance:** For each permission, emulator tests prove allowed and denied operations, including cross-customer booking access, role escalation, disabled admin, unverified email and driver/member scopes. UI permission gating is defense-in-depth only.

### FJ-06 — Customer notification context implements sound and live alert mechanisms, but delivery end-to-end remains unverified
**Evidence:** `src/contexts/NotificationContext.tsx` tracks authenticated user, notification snapshots, deduplication refs, audio context and latest live notification; it contains a tone-generation function.  
**Risk:** Presence of code is not evidence that browser autoplay permission, background tab behavior, notification creation, rules authorization, or push delivery works end-to-end.  
**Acceptance:** A scripted/emulator scenario creates booking → receives admin event → admin status/assignment update → customer inbox and sound/live alert; verify first interaction audio unlock, dedupe, reconnect and account switch cleanup.

### FJ-07 — Customer profile includes personal data and is explicitly noindex
**Evidence:** `src/components/CustomerProfilePage.tsx` includes profile name, phone, addresses, preferences, bookings and inbox notifications; component sets title and robots meta to `noindex, nofollow`.  
**Acceptance:** Confirm all backing collections enforce UID ownership; check that account switching clears prior profile/bookings/addresses/notifications before the next user data paints. Verify privacy and indexation behavior in production build.

## Scenario-based acceptance matrix (to be automated)

| Scenario | Input / condition | Expected contract | Regression surface |
|---|---|---|---|
| A1 | Route with configured fixed price | Display exact fare; request remains pending review | Engine, wizard review, record, customer card, outbound message |
| A2 | Unlisted route | Display quote-required, never “0 EGP” | Quote calculation, record, admin/customer views |
| A3 | Outbound fixed + return quote-required | Whole trip marked quote-required; no outbound-only total masquerading as total | Pricing summary, booking record, customer/admin |
| A4 | Capacity boundary: 3 pax/4 bags | Premium/Soueast representative as engine test expects | Wizard, category choice, disclaimer, tests |
| A5 | Capacity boundary: 4 pax/4 bags | Van effective category as engine test expects | Wizard, record, admin allocation |
| A6 | Catalog cache aged / offline | Clearly marked cached content; no unsupported fare certainty | App cache, sync tracker, price UI |
| A7 | Customer bookings permission denied | Error/retry, not empty-state success | CustomerBookings, Firestore emulator |
| A8 | Customer account switch | Old account data clears before new subscription data renders | Profile, bookings, notification context |
| A9 | Booking request submitted | Pending review, unpaid, unassigned; no false confirmation | record, customer surface, outbound message, admin |
| A10 | Admin lacks permission for operation | UI hides/disables action and Firestore rejects it | Admin dashboard + rules tests |
| A11 | Notification listener reconnects / duplicate snapshot | Exactly one visible/live event and sound per new event | NotificationContext, notification rules |
| A12 | Dialog / lightbox opened via keyboard | Focus containment, Escape, restored focus; screen reader labels | Booking modal and category gallery |

## Current decision

These findings are documentation and test-contract work only. They do not authorize changes to booking policy, prices, Firestore schema/rules, notifications, or UI. The next implementation slice should be tests around the quote-required numeric-zero contract and cache freshness, followed by explicit state handling for customer/admin data subscriptions. Any code patch should be isolated, draft, and validated by the relevant workflows before release.


## Evidence refinement after deeper test-file inspection

The first pass flagged the `estimatedPrice: 0` quote-required sentinel as a risk. **The source test suite already contains a direct regression test** titled “does not misrepresent outbound-only amount as aggregate estimate when return requires a quote,” asserting:
- outbound remains 500,
- aggregate `estimatedPrice` is 0,
- `pricingType` is `quote_required`,
- return pricing type is `quote_required`.

Therefore this is **not an uncovered record-builder defect**. The remaining question is downstream rendering/serialization: every consumer of `estimatedPrice` must branch on `pricingType`. No presentation-layer failure was confirmed in this pass; it remains a targeted audit item.

## More precise confirmed findings

### FJ-08 — Customer bookings has no explicit timeout state
**Evidence:** `CustomerBookings.tsx` starts a 4,500ms timer that only calls `setLoading(false)`. Snapshot success clears it; network error sets `offlineNotice`; other errors stop loading and are passed to `handleFirestoreError`. There is no dedicated `timedOut` state in the inspected component.  
**Impact:** after a query that neither emits nor errors in the expected interval, render logic may have to infer the situation from `loading=false`, `bookings=[]`, and `offlineNotice=false`. This can be ambiguous with a genuine empty result unless a separate snapshot-completed flag exists in render logic.  
**Acceptance:** add explicit `hasResolvedSnapshot` / `loadState` semantics (loading, success-empty, success-data, offline, permission/error, timeout) and a retry path; do not label timeout as “no bookings.” Test delayed snapshot, denied read, offline, genuine empty and retry.

### FJ-09 — Cache validation accepts missing/invalid timestamps
**Evidence:** `readCatalogCache()` parses `CatalogCache`, requires nonempty `services` and `pricingRules`, then returns the payload. It does not validate `timestamp` type/range or freshness. `writeCatalogCache()` writes `Date.now()`.  
**Impact:** old or malformed cache entries can pass the structural checks. The broader app does live Firestore sync and fallback, so stale pricing display is not proven; freshness is nevertheless not enforced at cache admission.  
**Acceptance:** reject malformed timestamp; define maximum stale age and clock-skew handling; preserve offline access with an explicit stale-data label; online stale cache must be superseded before price is treated as authoritative. Test missing timestamp, future timestamp, expired cache, fresh cache and offline-only startup.

### FJ-10 — Main app routing is state-driven rather than a dedicated route tree
**Evidence:** `App.tsx` maps pathname to `activeTab`, category slug, and standalone booking state; manually subscribes to `popstate`; route SEO behavior is coordinated in effects.  
**Impact:** this is not inherently wrong, but URL, tab state, category selection, booking modal, and SEO metadata form a coupled contract. New route additions need consistent initial-load, history-back/forward, canonical/noindex and scroll behavior.  
**Acceptance:** maintain route contract tests for direct load, internal navigation, back/forward, unknown path, category deep-link, /book and private-route robots metadata. No router migration is recommended until those tests expose an actual limitation.

## Refined implementation order

1. **Test-only first:** cache shape/freshness helper tests and customer bookings load-state tests.
2. **Small behavior patch:** explicit stale-cache policy and timeout/error/empty state separation, preserving offline functionality.
3. **Presentation audit:** trace `estimatedPrice`, `pricingType`, `outboundPrice`, `returnPrice` consumers and verify quote-required labels; avoid changing legacy storage schema.
4. **Route contract tests:** verify existing state-driven routing before considering architecture refactor.
5. **Only then** begin component/design-system modernization.

No application code has been modified by this audit addendum.
