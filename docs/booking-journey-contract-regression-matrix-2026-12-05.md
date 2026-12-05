# Booking Journey Contract & Regression Matrix
**Baseline:** `main` as inspected on 2026-12-05  
**Purpose:** Convert source behavior into explicit product invariants and acceptance cases before redesign or refactoring.

## Non-negotiable invariants

1. **Service category is customer-facing; concrete fleet assignment is operational.** The UI may show representative guidance only when clearly framed as indicative. It must not promise a specific model or plate.
2. **Capacity wins over preference.** An incompatible preferred category cannot override approved capacity; the allocation result and user-facing explanation must agree.
3. **Unknown price is not zero.** `null`/quote-required must remain visibly “price review/quote required.” A legacy `estimatedPrice: 0` field in the persisted record must never be interpreted as a free ride when `pricingType === 'quote_required'`.
4. **Return legs are independent.** Route, category choice (when enabled), quote and price are calculated for the return leg separately; aggregate total is present only if all required legs have fixed prices.
5. **Request is not confirmation.** Persisted state starts `pending_review`; no customer-facing surface may imply confirmed, assigned or paid until the corresponding authorized state transition occurs.
6. **No online prepayment.** Booking payment state begins `unpaid`; UI must not suggest card payment has been taken.
7. **No destructive history.** Booking deletion is disallowed in rules; terminal lifecycle is represented through status/audit records.
8. **Tenant isolation.** A customer can read their own booking/profile/inbox, not another customer's records; account switch must clear previous state immediately.
9. **Operational transitions are guarded.** Starting `in_progress` requires assignment to driver and vehicle; terminal states release resources and write audit evidence.
10. **Catalog data is dynamic.** Firestore live values may augment defaults; cached data is a fallback, never a reason to silently fabricate a price or availability.

## Core scenario matrix

| Scenario | Input / action | Expected contract | Regression assertion |
|---|---|---|---|
| B01 | Sedan-eligible route, 1–3 passengers and <=3 bags | Comfort Sedan may be offered if route price exists | Same category and amount in review, record, WhatsApp |
| B02 | 3 passengers + 4 bags | Premium SUV eligible; explicit exception | Never force Mini Van solely because bag count is 4 |
| B03 | 4 passengers + 1–3 bags | SUV/S07 representative eligibility | Capacity and displayed category agree |
| B04 | 3 passengers + 5 bags | Mini Van path | Explain category shift; no sedan/SUV claim |
| B05 | 4 passengers + 4 bags | Full-size Van escalation | No unsafe smaller category; clear capacity explanation |
| B06 | >10 passengers or >10 bags | Special arrangement / administrative review | No automatic confirmed assignment or fabricated vehicle |
| B07 | Customer preference incompatible with capacity | Capacity overrides preference | Validation error/alternative category is explicit |
| B08 | Route has no fixed price for selected category | Quote required | Price shown as “requires review”; never EGP 0 as customer-facing fare |
| B09 | Outbound fixed, return quote-only | Aggregate total unknown | Do not display outbound fare as round-trip total |
| B10 | Return leg uses different category | Return capacity/pricing independently evaluated | Return category/price in review and persisted payload match |
| B11 | Invalid/expired pickup date/time | Validation blocks progression/submission | Error tied to field and announced accessibly |
| B12 | User edits passengers after reaching review | Allocation, category, pricing, return calculations recompute | No stale review summary; return-to-step behavior preserved |
| B13 | Reload modal with session draft | Valid fields and wizard step restore | Sanitized counts; stale invalid step reset; no cross-user draft leakage |
| B14 | Submit with persistence failure | Clear failure state and retry path | Never claim booking registered if Firestore write failed |
| B15 | Firestore persisted, WhatsApp launch blocked | Explain registered request and give explicit fallback | Do not duplicate booking on retry |
| B16 | Successful request | Pending review + unpaid + unassigned | Customer and admin see same state semantics |
| B17 | Customer cancels eligible pending request | Owner-only cancellation if unassigned and status allows | Unauthorized or assigned cancellation rejected |
| B18 | Admin tries to start trip without driver/vehicle | Block transition | No resource status mutation |
| B19 | Admin completes/cancels trip | Release assigned driver/vehicle and append audit | Atomicity/idempotency verified; no double release |
| B20 | Customer signs out / switches account | Prior booking/profile state cleared before next load | No transient previous-account data visible |
| B21 | Customer query permission denied | Error state distinct from empty bookings | UI must not say “no bookings” on access failure |
| B22 | Catalog offline with cache | Fallback may be used with explicit stale/offline context | No false “live price” or silently authoritative availability |
| B23 | Catalog cache is old but structurally valid | Existing cache loader accepts nonempty services/pricing | Add defined freshness/invalidations; test cache-age boundary |
| B24 | Admin role inactive/unverified/permission missing | Privileged surface/actions denied | UI gates and Firestore rules independently enforce access |
| B25 | Notification write accepted | Inbox record exists; push delivery is separately observable | Never equate database write with device display/FCM delivery |

## Source-grounded observations

### A. Cache freshness is not encoded in the read acceptance predicate
`App.tsx` stores a timestamp with catalog data, but `readCatalogCache()` validates that services and pricing rules are nonempty and returns the payload; it does not reject by age. Live listeners subsequently update the catalog. This is not automatically a defect—offline-first may be intentional—but the product must define:
- freshness thresholds by slice (especially pricing);
- stale-but-usable vs stale-and-blocked behavior;
- visible state when cached pricing is used;
- invalidation on admin price change and version/schema migration.
**Priority P1** because a stale fare can erode trust even when technically valid.

### B. “Unknown price” has a legacy zero sentinel in the record
`buildTransferBookingRecord()` sets `estimatedPrice: totalPriceEgp ?? 0`, while separately storing `pricingType: 'quote_required'` and per-leg null/quote fields. The canonical semantic is preserved by the extra fields, but any consumer that reads only `estimatedPrice` could show a zero fare.
**Priority P0 data-contract guard:** all UI/report/export consumers must branch on pricingType, and tests should assert zero is never rendered as the quote amount.

### C. Status and notification are multiple delivery layers
Admin lifecycle code updates booking status and creates a customer inbox item inside a Firestore transaction. That proves the in-app notification record path, not by itself that FCM was accepted by a provider or displayed on a device. The app has push queue/token/worker infrastructure and must trace the exact event-to-delivery chain before success copy claims device delivery.
**Priority P1 observability:** expose separate states (transaction committed, queued, provider accepted, device display/receipt where supported), avoid optimistic conflation.

### D. UI and rules are both authorization boundaries
Admin dashboard derives permissions from active, email-verified admin profile and granular permissions; Firestore rules independently check permission helpers. Acceptance must test direct unauthorized reads/writes against emulator rules, not merely hidden buttons.

### E. Modal and deep-link are stateful surfaces
The wizard stores form/step in session storage and accepts several preselection inputs from route/quick bar. Tests need combinations, not isolated field tests: open from direct /book, category CTA, destination CTA, quick bar, edit-from-review, close/reopen, popstate and account switch.

## State vocabulary proposal (for copy consistency; implementation only after approval)

- `draft`: browser-only unsent form.
- `pending_review`: request successfully persisted; not confirmed.
- `quote_required`: amount not fixed; quote awaits operator review.
- `quote_provided`: operator submitted quote; customer decision still pending where workflow says so.
- `pending_customer_approval`: explicit customer acceptance required.
- `confirmed`: only after authorized confirmation action (verify current status enum and transition policy before introducing).
- `in_progress`: operational trip started after complete assignment.
- `completed` / `cancelled`: terminal, audited; no hard delete.

Do not add or rename status values until reviewing the full TypeScript union, transition matrix and Firestore rules together.

## Automated test layers

1. **Pure unit tests:** allocation matrix, quote resolution, return-leg aggregation, input/date/time validation, serialization semantics.
2. **Contract tests:** pricing summary ↔ canonical booking record ↔ WhatsApp content; null/quote sentinel safety.
3. **Firestore emulator:** owner isolation, admin permissions, allowed status transitions, assignment requirements, audit immutability, no hard delete.
4. **Component tests:** field errors, wizard progression, modal keyboard/focus, stale review invalidation, pending vs confirmed copy.
5. **Integration tests:** persistence succeeded/failed, popup blocked, WhatsApp unavailable, notification record created, push provider failure and retry.
6. **Visual/accessibility:** RTL + LTR phone fields, zoom 200%, keyboard-only, screen-reader labels, reduced motion, 360/390/430 widths, tablet/desktop.

## Definition of done for redesign

- No change in approved capacity/pricing semantics unless explicitly reviewed.
- All B01–B25 pass or have documented accepted exceptions.
- Every loading, empty, offline, stale, permission-denied and failure state has a unique truthful message and action.
- Accessibility test evidence and responsive screenshots attached to the PR.
- CI green on exact head commit; code review and owner approval; no auto-merge/deploy.
