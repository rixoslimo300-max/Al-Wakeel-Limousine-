# Smart Booking — Product Scope and Delivery Contract

## 1. Product definition

Smart Booking is the end-to-end decision and orchestration flow that turns a customer's travel intent into a complete, understandable, price-aware and operationally actionable booking request.

Place autocomplete is one supporting capability. It is not the definition or the complete scope of Smart Booking.

The customer-facing product sells a service category and a transfer experience. It must not promise a specific vehicle model unless operations explicitly confirms that allocation.

## 2. Customer journey

The flow must adapt to the customer's answers rather than present an unnecessarily long static form.

### A. Understand the request
Collect and normalize:
- Service intent: airport transfer, city transfer, daily rental, or another supported service.
- Trip direction and route: pickup, destination, and any additional stops where supported.
- Date and time, with arrival-flight details only when relevant to airport pickup.
- One-way or return journey. A return is a separate leg with its own date, time, route, service category and price/quote result.
- Passenger count and luggage count.
- Customer contact details and optional notes.
- Support browser-native autofill for customer identity/contact fields and saved-address autofill where available; retain a clear manual-entry path.
- Restore a customer's locally saved, incomplete booking draft so previously entered trip details (route, dates, return leg, passengers and luggage) can be reused without re-entry. Never treat restored values as verified; revalidate capacity, route pricing, availability and time constraints before submission.

### B. Recommend a suitable service category
Use passenger and luggage capacity rules to determine eligible service categories, explain any restriction, and request operational review when the request falls outside configured capacity.
- More than 3 bags automatically moves the recommendation to Mini Van; a previously selected Sedan/SUV must not remain active after this capacity change.
- 5 or more passengers also requires Mini Van. Four passengers must not remain in Sedan; the flow moves to Premium unless an eligible Premium Mini Van is selected.
- Premium Mini Van is eligible only up to 4 passengers and 5 bags.
- Exactly 3 bags in Sedan triggers capacity review and must not be treated as a fixed-price automatic booking.
Do not silently retain an ineligible category. Do not promise a particular car model.
Capacity thresholds and category availability should be configurable by the authorized administrator in a later administration phase; avoid duplicating business policy as scattered UI constants.

### C. Resolve route and pricing
- Place search helps the customer identify a location; it does not itself authorize a fixed fare.
- The pricing engine must match a route and active pricing rule from the current catalog.
- A route/category with no configured price is a quote request, not a zero-price or guessed-price booking. Persist a null estimated fare plus an explicit quote-required state; never use zero as a real fare.
- A return leg is priced independently from the outbound leg. If either leg requires a quote, do not display or persist a misleading partial trip total.
- Capacity review, special arrangements, unsupported stops, or other configured exceptions must produce a clear quote/review state.
- The customer must see the final computed total, or a clear "quotation required" state, before submitting.
- Route and fare catalogs are to be administered later from the manager dashboard. Their completeness is not a blocker for building the booking architecture; the engine must consume managed data and must not depend on a permanent hard-coded route list.

### D. Validate and review
Before submission:
- Validate required fields and cross-field consistency, including valid time format and future time for same-day journeys.
- Explain missing or conflicting information beside the relevant field.
- Recalculate dependent values whenever route, dates, return option, passenger count, luggage count, or category changes.
- A return on the same date must be later than the outbound departure.
- Present a concise review of every leg, category, passenger/luggage counts, date/time, contact details, and price/quote status.
- Never show a confirmed booking state merely because a WhatsApp link was opened or a message was prepared.

### E. Submit and track
- Prepare a structured booking payload with a stable booking reference where supported.
- Preserve the distinction between a customer-submitted request, an administrator-reviewed quote, an accepted booking, and an operationally assigned trip.
- The current customer submission channel may be WhatsApp, with the final action labelled "إرسال الحجز". Do not imply server-side acceptance unless the backend confirms it.
- Keep customer personal and booking data out of public place-search providers and shared place caches.

## 3. Core domain capabilities

The implementation should keep these concerns separated so each can be tested:
1. Booking intent and trip-leg model.
2. Dynamic customer flow and field validation.
3. Capacity eligibility and service-category recommendation.
4. Place search and explicit place selection.
5. Route matching and configurable pricing.
6. Per-leg return-trip calculation and aggregate review.
7. Quote and manual-review states.
8. Structured submission and truthful submission status.
9. Admin-managed catalogs and delegated permissions (later phase).
10. Auditability for changes to managed routes, prices and permissions (later phase).

## 4. Delivery phases

### Phase 1 — Foundation (current PR context)
- Establish reliable place search and safe explicit place selection.
- Keep place-search results separate from fare authorization.
- Document the end-to-end booking contract and known boundaries.
- Do not claim that place search alone completes Smart Booking.

### Phase 2 — Booking decision engine
- Consolidate the trip/leg model, capacity eligibility, route matching, quote states and per-leg pricing behind testable domain functions.
- Ensure outbound and return legs are independently validated and calculated.
- Ensure the review step displays the same computed values that will be submitted.
- Add focused tests for valid, invalid, quote-required and capacity-review scenarios.

### Phase 3 — Adaptive booking experience
- Make the form conditional on service type, trip direction, airport pickup details, return trip, passenger/luggage counts and special requirements.
- Prevent stale pricing/recommendations after any dependent input changes.
- Make correction and review steps predictable on mobile.
- Provide consistent browser autofill hints for name, telephone, organization and address fields across transfer and daily-rental forms; verify that browser autofill updates controlled React state.
- Ensure restored draft data is user-editable, clearly reviewable and recalculated before submission.

### Phase 4 — Admin-managed business rules
- Add manager-controlled route/place catalog, service-category eligibility, pricing rules and quote-required settings.
- Add delegated permissions with least privilege and an audit trail.
- Ensure client-submitted values cannot override trusted server-side pricing or authorization decisions.

### Phase 5 — Operational lifecycle
- Add admin review, quote response, acceptance/rejection, assignment and status tracking as separately modelled states.
- Add notifications and operational integrations only after the underlying states and permissions are secure.

## 5. Acceptance criteria for the complete Smart Booking experience

The full experience is not complete until tests and a mobile end-to-end walkthrough demonstrate:
- A normal one-way transfer with a configured fare.
- A route or category without a configured fare producing a quote request.
- A return trip with independent outbound and return dates/times/routes and prices.
- Passenger/luggage changes updating category eligibility and price/quote state.
- A capacity exception producing review rather than a misleading fixed-price confirmation.
- Airport pickup conditionally requesting flight details without burdening other trip types.
- Invalid or contradictory fields blocking submission with actionable messages.
- Final review matching the structured submission payload.
- Submission status accurately distinguishing prepared/sent request from accepted booking.
- Place-search provider failure allowing safe manual entry without falsely treating the text as a priced route.
- Browser autofill populates customer name, phone and organization where the browser has saved data; address autofill remains compatible with explicit place selection and manual correction.
- A previously saved incomplete draft restores trip details without bypassing current validation or pricing checks.

Passing unit tests or CI for place search alone is not evidence that the complete Smart Booking experience is finished.

## 6. Current PR boundary

PR #11 is a place-search foundation contribution. It should be evaluated for its own correctness and safe integration, while this document governs the wider product direction and subsequent implementation phases. Do not expand the current PR into an unreviewable rewrite solely to make its title sound broader.
