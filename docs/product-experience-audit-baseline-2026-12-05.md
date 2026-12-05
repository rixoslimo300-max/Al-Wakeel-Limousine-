# Product Experience & Architecture Audit — Baseline
**Date:** 2026-12-05  
**Scope:** Evidence-backed baseline from `main`; this is an audit artifact, not a release approval.  
**Production status:** No production deployment or merge performed.

## Executive finding

The project is already a substantial service application—not a static marketing page. It combines a public acquisition site, route-aware service catalog, multi-step booking wizard, customer booking/profile surfaces, operational admin, Firebase persistence/auth, notification pathways, and SEO prerender/build verification.

The quality risk is therefore not a lack of decorative polish. It is **cross-surface consistency and change safety**: booking truth, public claims, customer status, administrative operations, accessibility, and visual tokens must remain synchronized.

## Architecture map (verified entry points)

- **Runtime:** React 19 + TypeScript, Vite 8, Tailwind CSS v4, Firebase 13, PWA plugin; Node engine >=20.19. See `package.json` and `vite.config.ts`.
- **Application composition:** `src/App.tsx` owns initial path interpretation, tab/page state, booking-modal lifecycle and preselection state, catalog state/cache and lazy-loading of admin/customer/category/booking surfaces.
- **Public experience:** Navbar, Hero, QuickBookingBar, ServicesSection, DailyRentalSection, WhyAlWakeelSection, FleetSection, DestinationsSection, ContactSection, FAQSection, Footer, WhatsAppFab.
- **Customer/private surfaces:** lazy CustomerBookings, CustomerProfilePage, lazy AdminDashboard; route paths include /profile, /my-bookings and /admin.
- **Booking domain:** `src/lib/bookingEngine.ts` owns service categories, official route pricing constants, capacity/vehicle allocation and eligible internal assignment pools. `src/lib/whatsappBooking.ts` contains validation, price summary and outbound message construction. `src/lib/bookingRecord.ts` builds booking records.
- **SEO/content pipeline:** `src/data/seoCatalog.ts` supplies category route metadata/content; `vite.config.ts` performs static SEO injection/prerender and schema generation; scripts verify generated PWA/SEO/content consistency.
- **Build/test contracts:** package scripts include lint (TypeScript), production build + PWA verification, booking tests, Firestore emulator rules tests, notification tests, auth proxy tests and place-search tests.

## Customer journeys requiring end-to-end acceptance

1. **Discover → understand service → choose category → start booking.** Deep links, category slug, quick-bar presets and page navigation must preserve intent and not silently reset selections.
2. **Quote/booking → validate → review → submit.** Required fields, passenger/luggage counts, capacity result, route price or quote-only state, return leg and review summary must be congruent.
3. **Submit → handoff → company confirmation.** A submitted request is explicitly not confirmed; copy, booking record, outbound message and customer-facing state must never imply confirmation prematurely.
4. **Returning customer → authenticate → inspect booking/profile.** Anonymous auth, account upgrade/sign-in and records must not leak or orphan data.
5. **Admin → observe requests → assign/operate → notify.** Empty/error/loading states must be distinct; permission/listener failure cannot masquerade as “no bookings.”
6. **Offline/slow connection → recover.** Catalog cache and offline indicator must not present stale pricing or a stale category as authoritative without clear status.

## Verified business-rule snapshot (from current main code; do not edit here)

- Public categories include Comfort Sedan, Premium, Mini Van, Premium Mini Van and Van.
- Route constants currently show Alexandria ↔ Borg El Arab: EGP 850 sedan / EGP 1,200 SUV; Alexandria ↔ Cairo and Sphinx: EGP 1,850 sedan / EGP 2,200 SUV. Other vehicle price fields may be null; UI must treat this as quote/review, not invent a price.
- Daily packages in code: 8 hours / 120 km at EGP 2,800; 12 hours / 150 km at EGP 3,600.
- Capacity logic and special model assignment are explicit in `allocateVehicleForTrip` and tests. The test suite asserts cases including 3 passengers + 4 bags → Premium SUV / S07 representative, 4 passengers + up to 3 bags → SUV / S07, 4 + 4 → Van, and 11 passengers → beyond standard vehicles. Treat the tested matrix as source of truth; do not copy an older remembered matrix into UI.
- Internal model pools are marked operational/admin-only in code. Customer booking should select a service category, not promise a specific car.
- Outbound booking flow currently uses WhatsApp links/message builders; package scripts and booking modal code show no online prepayment workflow.
- The engine includes explicit free waiting windows and fees/inclusions as public benefit strings. These must be verified against operational policy before any copy is amplified.

## Design-system and cascade risk (evidence-based)

- `src/index.css` is a large accumulated stylesheet (previous direct inspection: ~51.5 KB / 1,384 lines), with multiple `:root` blocks and repeated component selector families. Some repetition may be media/cascade intentional; do **not** delete by textual deduplication.
- Later “FINAL”/“VERIFIED” overrides are appended to compensate for earlier rules. This creates a fragile source-order contract: adding a new component or moving CSS can change appearance without touching its own styles.
- The global tactile button rule targets broad native `button`, `[role=button]`, and input selectors, then attempts exclusions for branded primary classes. This is high blast-radius styling: segmented controls, toggles, destructive actions, modal close buttons, and embedded widgets need explicit semantic visual variants and contrast/focus testing.
- Current brand direction is charcoal/graphite + metallic gold + warm white text. Gold should signal primary conversion, not every control; secondary/utility actions need neutral treatment and danger/status colors must remain semantically distinct.
- Visual audit cannot be considered complete from source CSS alone; actual screenshots at 360, 390, 430, tablet and desktop widths plus keyboard/screen-reader checks are still required.

## High-priority risk register

| ID | Risk | Evidence / why it matters | Priority | Acceptance evidence |
|---|---|---|---|
| R1 | Global CSS overrides cause component regressions | Broad native control selectors + appended override layers | P0 for redesign foundation | Component inventory; computed-style snapshots; visual regression at target breakpoints |
| R2 | App composition/state responsibilities concentrated in App | App imports and coordinates routes, preselection, catalog/cache, modal lifecycle | P1 | Route/state map; regression suite; no lost deep-link or popstate behavior |
| R3 | Booking truth can diverge across engine, UI, copy, record and outbound message | Multiple modules participate in quote/validation/record/handoff | P0 | Single scenario matrix exercised through UI, calculated summary, persisted record and outbound text |
| R4 | Catalog cache may surface stale values | LocalStorage cache stores services, vehicles and pricing with timestamp; read path shown without visible age policy in inspected excerpt | P1 | Define TTL/invalidations and stale/offline presentation; test price changes |
| R5 | Error states could be mistaken for empty states in data-backed surfaces | Known issue class; PR #91 addresses admin notification listener read failures specifically | P1 | Simulated permission/network failure yields visible error + retry, never “no items” |
| R6 | Booking confirmation semantics | Engine/public content explicitly says request is not confirmation | P0 | Copy + state + WhatsApp handoff + admin workflow use same status vocabulary |
| R7 | Accessibility incomplete unless verified across entire modal and app | PR #114 adds focus trap/Escape/restore on a draft only; no screen-reader evidence yet | P1 | Keyboard and NVDA/VoiceOver acceptance; focus order, labels, errors, reduced motion |
| R8 | SEO origin and canonical consistency | `seoCatalog.ts` default origin and index head both currently use al-wakeel-limousine.pages.dev | P1 release gate | Runtime, prerender, sitemap, canonical, OG and structured data all match approved production domain |

## Pull-request posture

- **PR #111** is open, draft, unmerged. It includes content/SEO/DBB and performance/build guards. Its description explicitly states no production deployment and lists pending release gates.
- **PR #114** is open, draft, unmerged, based directly on `main`, head `d68e5547eeb5ea1f01bd96b4ee2abb1388e72d59`. It changes Footer and BookingModal only (71 additions / 13 deletions). It adds accessible dialog focus lifecycle and removes visible phone-number copy while preserving call action per PR description. It is not approved or released. CI status for this exact head must be fetched before claiming validation.

## Decisions before design execution

1. Treat `main` as the audited baseline; keep PR #111 and #114 isolated until each is reviewed against this inventory.
2. Do not perform mass CSS cleanup. First inventory design tokens, selector ownership and component variants; then migrate one surface at a time with before/after screenshots and computed-style checks.
3. Establish one booking scenario contract (origin/destination, date/time, trip type, return, passengers, luggage, category, quote/pricing, confirmation semantics) and run it across all touchpoints.
4. Split future changes into small draft PRs: (a) audit/tests and token foundation, (b) public homepage surface, (c) booking wizard, (d) account/admin surfaces, (e) cleanup only after visual and functional parity.
5. Release gate: TypeScript, build/PWA/SEO/content guards, booking tests, Firestore rules tests, relevant notification/auth/place-search tests, keyboard/screen-reader pass, responsive visual review, and explicit owner approval. No merge/deploy before this gate.

## What remains unverified

- Complete file/route inventory and exact App navigation transitions.
- Full Firestore rule review and data-access ownership/authorization.
- Admin/driver operational lifecycle and notification delivery end-to-end.
- Actual production screenshots, mobile performance remeasurement, Core Web Vitals and real-device accessibility.
- CI outcomes for the current PR heads.
- Production-domain redirect/canonical behavior and deployment state.
