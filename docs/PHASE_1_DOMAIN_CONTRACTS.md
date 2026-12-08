# Phase 1 — Domain contracts and source-of-truth inventory

Status: baseline contract (documentation only; no runtime behavior changed).

Base revision reviewed: `e43959f13a49ce64d2bfb78324455a38ef1763de`.

## Architectural boundary

The target remains three layers:

1. **Presentation** — React pages, forms, admin panels, and view state. Components may collect input and render domain results; they must not independently decide booking eligibility, prices, assignment eligibility, or lifecycle transitions.
2. **Domain** — deterministic business rules and typed commands/results: booking validation, capacity allocation, route pricing, lifecycle transitions, and notification intent.
3. **Data / infrastructure** — Firestore, Firebase Auth/FCM, Cloudflare Workers, cache, and external geocoding/routing providers.

This document records the current authority and migration constraints. It does not claim that all current code already conforms.

## Current authority map

| Domain concept | Current source / owner | Contract and known limitation |
| --- | --- | --- |
| Shared persisted entity shapes | `src/types.ts` | Compile-time interfaces only; they do not validate Firestore documents at runtime. |
| Booking record construction | `src/lib/bookingRecord.ts` | Canonical builder for transfer booking payloads. Daily-rental creation still has a separate path and must be reconciled in the booking-engine phase. |
| Category keys, eligibility and representative allocation | `src/lib/bookingEngine.ts` | Current domain authority for category metadata and passenger/luggage allocation. Avoid reimplementing its matrix in UI components or Firestore clients. |
| Route and daily package fallback prices | `src/lib/bookingEngine.ts` | `OFFICIAL_ROUTE_PRICING` and `DAILY_RENTAL_PACKAGES` are code fallbacks; live Firestore pricing may override them. This dual-source policy must be made explicit before centralizing pricing. |
| Live catalog snapshots | Firestore collections hydrated by `src/App.tsx` | Runtime catalog data; cache and server snapshots are handled by `src/lib/catalogSync.ts`. |
| Customer-facing category copy and image galleries | `src/data/serviceCategoriesContent.ts` | Marketing/editorial content, not an authority for allocation or pricing despite repeated capacity copy. |
| SEO route metadata and static prerender content | `src/data/seoCatalog.ts` plus build metadata | SEO representation; must not become a second business-rule engine. |
| Airport route selector options | `src/data/airportRoutes.ts` | Shared list for route entry points; route eligibility and price remain owned by the booking domain. |
| Verified representative fleet metadata | `src/data/verifiedFleet.ts` | Curated model/representative metadata; operational fleet records live separately in Firestore `fleetVehicles`. |
| Internal operational vehicle assignment | `src/lib/bookingEngine.ts` plus Firestore `fleetVehicles` | Current static assignment pools coexist with dynamic fleet records. Reconciliation belongs to the fleet/assignment phase, not a silent phase-1 rewrite. |
| Auth SDK boundary | `src/lib/firebaseAuth.ts` | Intended Auth adapter. Direct Auth imports still exist in some screens and are a follow-up boundary violation to resolve under the Auth/infrastructure work. |

## Contract rules for future changes

- A category key is a stable domain identifier. Slugs, Arabic labels, English labels, legacy category IDs, and SEO paths are projections/adapters, not interchangeable identifiers.
- A vehicle category is not a physical vehicle. Customer-facing category choice and internal vehicle assignment must remain distinct.
- A price must carry its provenance: live administrative pricing, approved code fallback, or quote-required. A missing price must never be represented as a fabricated zero-price quote.
- Booking payload builders must preserve legacy Firestore compatibility until an explicit migration is designed and tested.
- Firestore documents are untrusted runtime input even when TypeScript interfaces exist. Runtime parsing/validation must be introduced at data boundaries before relying on the interfaces as enforcement.
- UI components must call domain functions and data services; they must not duplicate capacity, price, or lifecycle rules.
- No persisted field, collection, status, or existing customer workflow may be renamed or removed as part of a contract cleanup without a compatibility plan and migration tests.

## Confirmed gaps to close in later, separately reviewed phases

1. Category metadata, marketing copy, SEO copy, and capacity summaries repeat some business facts. Existing `scripts/verify-content-consistency.mjs` checks selected phrases by source-text matching; it is a regression guard, not a true shared source of truth.
2. Live Firestore catalog data and code fallback constants have a precedence relationship that must be made explicit and tested.
3. Operational fleet records and representative vehicle metadata are separate models; current UI defaults and the booking matrix need a shared validated contract before any data migration.
4. Daily rental booking persistence does not yet use the same complete input contract as transfer bookings.
5. `src/types.ts` provides compile-time shapes, not runtime Firestore validation.
6. Some UI modules still access Firebase SDKs directly; the adapter boundary is incomplete.

## Phase-1 acceptance criteria

- [x] TypeScript is declared directly because the repository's lint command invokes `tsc --noEmit`.
- [x] Bun workspace identity matches the package name.
- [x] Existing CI checks pass for the phase-1 toolchain change.
- [x] The source-of-truth inventory is reviewed and accepted.
- [x] No runtime behavior or production data is changed by this baseline document.

## Explicitly out of scope for this phase

No Firestore schema/rules migration, no collection renaming, no bulk data edits, no deletion of dependencies or files, no booking-engine behavior changes, no lifecycle/notification refactor, and no production deployment.
