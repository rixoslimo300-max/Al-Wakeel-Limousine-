# Phase 3 — Catalog reliability and mobile booking journeys

## Pricing authority boundary

- The localStorage catalog and Firestore's IndexedDB cache remain available for continuity and for the admin's existing catalog view.
- A cached pricing rule is not proof that an operator-edited fare is current. Customer-facing pricing components therefore receive the configured Firestore rules only after an `onSnapshot` callback confirms `metadata.fromCache === false`.
- While a server snapshot is pending, unavailable, or the browser is offline, customer-facing pricing uses the existing approved in-code fallback. The UI explains that the latest operating prices could not be verified.
- When the server confirms an empty or unusable structured pricing catalog, the approved in-code fallback remains active.
- No maximum cache age is invented. A time-based expiry requires an explicit business decision; this implementation uses source authority rather than an arbitrary TTL.
- On reconnection, cached values remain non-authoritative until Firestore emits a server-confirmed snapshot.

## Preserved behavior and boundaries

- No tariffs, capacity limits, vehicle assignment rules, booking status values, Firestore schema, or Firestore security rules are changed.
- Admin catalog state continues to receive the existing stored rules; customer-facing components use the authority-gated pricing set.
- Transfer and daily-rental submissions still persist through the existing booking code paths.
- Browser E2E tests run only against local Firebase Auth and Firestore emulators. They mock the WhatsApp handoff and never create live bookings or send real messages.

## Mobile browser coverage

The Playwright suite uses a 390 × 844 mobile viewport and checks:
- transfer wizard progression from route details through passenger/vehicle selection to customer review;
- consent and successful booking persistence through the existing UI path against the Firestore emulator;
- daily-rental form completion and successful persistence through the emulator;
- the final review and document/dialog width to catch horizontal overflow.

The test environment uses the project's existing Firestore rules and named database. Production Firebase endpoints and WhatsApp destinations are not used.

## Remaining business-policy decision

The separate Premium Mini Van passenger-capacity conflict remains unchanged. The product-scope document says four passengers are eligible, while the tested runtime matrix currently routes that case differently. This phase does not guess which commercial rule should prevail.
