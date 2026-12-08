# Phase 2 — Booking decision engine

## Scope of this increment

This increment introduces a pure, testable per-leg decision boundary and routes the existing transfer booking summary through it. Daily rental remains a separate package-pricing service, not a route leg; its approved package prices and payload are intentionally unchanged here. This increment does not change the approved transfer capacity matrix, route tariffs, Firestore schema/rules, booking status vocabulary, customer-facing wording, or submission channel.

## Decision contract

Each transfer leg is evaluated independently from:
- origin and destination;
- passenger and luggage counts;
- preferred service category;
- the supplied structured pricing-rule snapshot;
- additional stops, where applicable.

The resolver returns:
- capacity evaluation and effective service category;
- route quote result;
- pricing state: `fixed`, `quote_required`, `invalid`, or `not_applicable`;
- a fixed EGP amount only when the route/category is valid, a positive fare is configured, and there are no additional stops;
- price source: `provided_rules` or `approved_code_fallback`, otherwise `null`;
- separate price-review and vehicle-review flags.

`provided_rules` deliberately does not claim that data is live or fresh. The current UI receives pricing rules from cached, initial, and Firestore-backed catalog paths; those origins are not yet represented as metadata at the booking boundary. Freshness and offline/stale policy remain a catalog-layer concern.

## Runtime data boundary

- Firestore pricing documents and cached pricing entries are parsed from `unknown` before they enter the typed catalog.
- Documents without a stable ID and explicit route endpoints are ignored.
- Category fares must be finite positive numbers; malformed, string, zero, or negative values become `null` and therefore cannot become a fixed fare.
- A missing active flag defaults to active for compatibility; a malformed provided active flag fails closed. Bidirectional is enabled only by the literal boolean `true`.
- If a cache contains no usable structured pricing rules, the existing approved initial fallback remains available, matching the previous catalog fallback behavior.

## Compatibility guarantees

- Existing `computeBookingPricingSummary` output fields and current pricing behavior are retained, with additive internal pricing-state/source fields.
- The booking modal computes one summary and reuses it for the customer review, WhatsApp message, and persisted transfer record; no second fare calculation is introduced at submission time.
- A regression test feeds the same per-leg decision into the canonical record builder and verifies the persisted leg amounts and quote-required aggregate semantics.
- Outbound and return legs are passed through the same resolver but receive their own route, category, quote, and amount.
- A return leg is `not_applicable` when the booking is one-way; its existing capacity projection is retained for compatibility with current UI consumers.
- Aggregate price exists only when outbound and (if enabled) return prices are both fixed.
- Additional stops continue to invalidate the direct-route fare and require manual quote review.
- No Firestore fields, collections, rules, or persisted status values are changed.

## Known policy conflict — do not silently resolve

`SMART_BOOKING_PRODUCT_SCOPE.md` says Premium Mini Van is eligible up to four passengers, while the current capacity matrix and regression tests define Mini Van and Premium Mini Van for up to three passengers with five bags, or five passengers with one bag; a four-passenger Premium Mini Van preference currently escalates to Van. This increment preserves the tested runtime behavior. The product-policy statement must be reconciled with the business owner before changing eligibility or vehicle assignment.

## Focused verification added

- fixed price from supplied structured rules;
- fixed price from approved code fallback when no structured route rules are supplied;
- quote-required category and additional-stop behavior;
- invalid same-location route;
- independent outbound and return category pricing and provenance;
- one-way return state.

## Remaining work in Phase 2

- Define and test catalog freshness, cache-age, and stale/offline pricing behavior; the new source label intentionally does not claim freshness.
- Complete mobile end-to-end regression coverage for review, WhatsApp handoff, persistence success/failure, and one-way/return journeys before closing this phase.
- Keep daily-rental package pricing as its own domain contract; do not force it into the transfer-leg model.
