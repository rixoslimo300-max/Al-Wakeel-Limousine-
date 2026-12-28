# Al Wakeel booking experience — visual and UX specification

Date: 28 December 2026

## Objective
Present Al Wakeel as a premium private-transfer and chauffeur service through a calm charcoal/graphite and restrained metallic-gold visual system. The booking form is a conversion interface, not a decorative landing page. Preserve the existing booking, pricing, vehicle-capacity, route-validation, persistence, authentication, and WhatsApp handoff logic.

## Brand rules
- Core surfaces: near-black charcoal and graphite; no ivory page/card backgrounds.
- Accent: champagne/metallic gold only for selected states, key prices, progress, and primary actions.
- Text: warm white for primary content; readable cool gray for supporting copy. Maintain strong contrast.
- Cairo is reserved for headings and action controls; body copy remains a highly legible system sans-serif.
- Use restrained depth: thin borders, subtle highlights, low shadows. Avoid excessive glow, gradients, pulsing, or ornamental motion.
- Primary action buttons use a quiet metallic-gold treatment with a small tactile pressed state.

## Screen 1 — route and schedule
- Keep origin and destination empty unless the customer explicitly arrived with a route preselected.
- Show service type and a clear origin-to-destination hierarchy.
- Autocomplete must visibly confirm the selected place and city; a typed but unresolved suggestion must not be treated as a confirmed place.
- Keep date and time controls grouped with the route.
- Show the live route price as soon as the pricing engine can authoritatively calculate it. If a route needs manual review, say so instead of inventing a fare.
- Keep the next action visible without obscuring fields or the mobile keyboard.

## Screen 2 — passengers, luggage, vehicle and fare
- Use explicit passenger and luggage controls with clear minimum/maximum behavior.
- Recommend only categories that satisfy the central capacity matrix.
- Vehicle cards must communicate category, representative vehicle, passenger/luggage fit, and selection state.
- Keep the price visible beside the relevant vehicle choice and explain when the fare is subject to review.
- Do not change pricing rules or capacity logic as part of visual styling.

## Screen 3 — customer details and review
- Ask only for required contact information and keep labels persistent above fields.
- Present a compact, editable trip summary including direction, locations/cities, schedule, passenger/luggage counts, selected category, and the authoritative fare.
- Clearly distinguish a submitted booking request from a confirmed operational booking.
- Keep the final action label accurate and ensure the WhatsApp message receives the same server-authoritative price and booking data.
- Show privacy and contact reassurance without unsupported promises.

## Shared interaction rules
- One dominant primary action per stage; secondary actions remain visually quiet.
- Preserve entered values when moving backward or correcting a field.
- Place validation messages beside the field and move focus only when the customer explicitly advances or submits.
- Use visible keyboard focus, reduced-motion support, touch targets of at least 44px, and safe-area spacing on mobile.
- Avoid automatic keyboard opening on mobile unless the customer deliberately focuses a field.
- No fake urgency, fabricated availability, or unverified trust claims.

## Visual implementation scope
This change refines the existing booking CSS rules in place rather than appending a second theme layer, to avoid unnecessary bundle growth. It also adds one interaction refinement: desktop pointer/keyboard users retain guided first-field focus, while touch devices no longer trigger the on-screen keyboard automatically when the form opens. Route, fare, capacity, persistence, authentication, and WhatsApp business logic remain unchanged.

## Release acceptance checklist
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] Booking engine and pricing tests pass.
- [ ] Booking form consistency and route parity tests pass.
- [ ] Test route with a known fare (e.g. Sidi Gaber → Borg El Arab Airport) and verify the same fare in summary, persisted record, and WhatsApp message.
- [ ] Test an unpriced/unsupported route and verify no invented fare is shown.
- [ ] Test passenger/luggage combinations at category boundaries.
- [ ] Verify no default origin/destination appears for a fresh booking.
- [ ] Test 360px, 390px, 430px mobile widths and desktop.
- [ ] Verify keyboard navigation, visible focus, validation, back navigation, reduced motion, and safe-area footer.
- [ ] Run Lighthouse on the deployed production URL and compare against the last known baseline; do not release a regression in performance.
